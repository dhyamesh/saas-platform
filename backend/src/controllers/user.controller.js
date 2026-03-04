const User = require('../models/User.model');
const { successResponse, errorResponse } = require('../utils/response.utils');

// @GET /api/users/profile
exports.getProfile = async (req, res) => {
  return successResponse(res, { user: req.user });
};

// @PUT /api/users/profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, avatar } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, avatar },
      { new: true, runValidators: true }
    );
    return successResponse(res, { user }, 'Profile updated');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @PUT /api/users/password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!(await user.comparePassword(currentPassword))) {
      return errorResponse(res, 'Current password is incorrect.', 400);
    }

    user.password = newPassword;
    user.refreshTokens = []; // Invalidate all sessions
    await user.save();

    return successResponse(res, {}, 'Password changed. Please log in again.');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @PUT /api/users/last-workspace
exports.updateLastWorkspace = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      lastActiveWorkspace: req.body.workspaceId
    });
    return successResponse(res, {}, 'Last workspace updated');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};
