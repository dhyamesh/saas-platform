const nodemailer = require('nodemailer');
const logger = require('./logger');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.mailtrap.io',
    port: process.env.EMAIL_PORT || 2525,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const sendEmail = async ({ to, subject, html }) => {
  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail({
      from: `"SaaS Platform" <${process.env.EMAIL_FROM || 'noreply@saasplatform.com'}>`,
      to,
      subject,
      html,
    });
    logger.info(`Email sent to ${to}: ${info.messageId}`);
    return info;
  } catch (error) {
    logger.error(`Email sending failed: ${error.message}`);
    // Don't throw - email failure shouldn't break the app
  }
};

const sendWelcomeEmail = (user) => sendEmail({
  to: user.email,
  subject: 'Welcome to SaaS Platform!',
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #6366f1;">Welcome, ${user.name}! 🎉</h1>
      <p>Your account has been created successfully.</p>
      <p>Start by creating your first workspace and invite your team.</p>
      <a href="${process.env.CLIENT_URL}/dashboard" 
         style="background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 16px 0;">
        Go to Dashboard
      </a>
    </div>
  `
});

const sendInvitationEmail = ({ invitee, inviter, workspace, token }) => sendEmail({
  to: invitee,
  subject: `You're invited to join ${workspace.name}`,
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #6366f1;">You're Invited! 🚀</h1>
      <p><strong>${inviter.name}</strong> has invited you to join <strong>${workspace.name}</strong>.</p>
      <a href="${process.env.CLIENT_URL}/invite/${token}"
         style="background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 16px 0;">
        Accept Invitation
      </a>
      <p style="color: #666; font-size: 14px;">This invitation expires in 7 days.</p>
    </div>
  `
});

const sendPasswordResetEmail = ({ user, resetToken }) => sendEmail({
  to: user.email,
  subject: 'Password Reset Request',
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #6366f1;">Reset Your Password</h1>
      <p>Click the button below to reset your password. This link expires in 1 hour.</p>
      <a href="${process.env.CLIENT_URL}/reset-password/${resetToken}"
         style="background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 16px 0;">
        Reset Password
      </a>
      <p style="color: #666; font-size: 14px;">If you didn't request this, please ignore this email.</p>
    </div>
  `
});

module.exports = { sendEmail, sendWelcomeEmail, sendInvitationEmail, sendPasswordResetEmail };
