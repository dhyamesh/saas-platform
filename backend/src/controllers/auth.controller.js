const crypto = require('crypto');
const User = require('../models/User.model');
const Workspace = require('../models/Workspace.model');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt.utils');
const { successResponse, errorResponse } = require('../utils/response.utils');
const { sendWelcomeEmail, sendPasswordResetEmail } = require('../utils/email.utils');
const logger = require('../utils/logger');

// Helper to set refresh token cookie
const setRefreshCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
};

// @POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return errorResponse(res, 'Email already registered.', 400);
    }

    const user = await User.create({ name, email, password });

    // Create default workspace for new user
    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-workspace-${Date.now()}`;
    const workspace = await Workspace.create({
      name: `${name}'s Workspace`,
      slug,
      owner: user._id,
      members: [{ user: user._id, role: 'owner' }],
      usage: { memberCount: 1 }
    });

    user.lastActiveWorkspace = workspace._id;
    await user.save();

    // Generate tokens
    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Store refresh token
    user.refreshTokens = [refreshToken];
    await user.save();
    setRefreshCookie(res, refreshToken);

    // Send welcome email (non-blocking)
    sendWelcomeEmail(user).catch(() => {});

    logger.info(`New user registered: ${user.email}`);

    return successResponse(res, {
      user,
      workspace,
      accessToken,
    }, 'Registration successful', 201);
  } catch (error) {
    logger.error(`Register error: ${error.message}`);
    return errorResponse(res, error.message, 500);
  }
};

// @POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return errorResponse(res, 'Invalid email or password.', 401);
    }

    if (!user.isActive) {
      return errorResponse(res, 'Account deactivated. Contact support.', 401);
    }

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Rotate refresh tokens (keep last 5)
    user.refreshTokens = [...(user.refreshTokens || []).slice(-4), refreshToken];
    await user.save();
    setRefreshCookie(res, refreshToken);

    // Fetch user's workspaces
    const workspaces = await Workspace.find({ 'members.user': user._id, isActive: true })
      .select('name slug logo subscription.plan usage');

    logger.info(`User logged in: ${user.email}`);

    return successResponse(res, {
      user,
      workspaces,
      accessToken,
      lastActiveWorkspace: user.lastActiveWorkspace
    }, 'Login successful');
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    return errorResponse(res, 'Login failed', 500);
  }
};

// @POST /api/auth/refresh
exports.refreshToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return errorResponse(res, 'Refresh token not found.', 401);

    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.userId);

    if (!user || !user.refreshTokens?.includes(token)) {
      return errorResponse(res, 'Invalid refresh token.', 401);
    }

    const newAccessToken = generateAccessToken(user._id);
    const newRefreshToken = generateRefreshToken(user._id);

    // Rotate
    user.refreshTokens = user.refreshTokens.filter(t => t !== token);
    user.refreshTokens.push(newRefreshToken);
    await user.save();
    setRefreshCookie(res, newRefreshToken);

    return successResponse(res, { accessToken: newAccessToken }, 'Token refreshed');
  } catch (error) {
    return errorResponse(res, 'Invalid or expired refresh token.', 401);
  }
};

// @POST /api/auth/logout
exports.logout = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (token && req.user) {
      req.user.refreshTokens = (req.user.refreshTokens || []).filter(t => t !== token);
      await req.user.save();
    }
    res.clearCookie('refreshToken');
    return successResponse(res, {}, 'Logged out successfully');
  } catch (error) {
    return errorResponse(res, 'Logout failed', 500);
  }
};

// @GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const workspaces = await Workspace.find({ 'members.user': req.user._id, isActive: true })
      .select('name slug logo subscription.plan usage');
    return successResponse(res, { user: req.user, workspaces });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch user', 500);
  }
};

// @POST /api/auth/forgot-password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    // Always return success to prevent email enumeration
    if (!user) {
      return successResponse(res, {}, 'If that email exists, a reset link has been sent.');
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.passwordResetExpire = Date.now() + 60 * 60 * 1000; // 1 hour
    await user.save();

    sendPasswordResetEmail({ user, resetToken }).catch(() => {});

    return successResponse(res, {}, 'If that email exists, a reset link has been sent.');
  } catch (error) {
    return errorResponse(res, 'Failed to process request', 500);
  }
};

// @POST /api/auth/reset-password/:token
exports.resetPassword = async (req, res) => {
  try {
    const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpire: { $gt: Date.now() }
    });

    if (!user) return errorResponse(res, 'Invalid or expired reset token.', 400);

    user.password = req.body.password;
    user.passwordResetToken = undefined;
    user.passwordResetExpire = undefined;
    user.refreshTokens = []; // Invalidate all sessions
    await user.save();

    return successResponse(res, {}, 'Password reset successful. Please log in.');
  } catch (error) {
    return errorResponse(res, 'Password reset failed', 500);
  }
};
