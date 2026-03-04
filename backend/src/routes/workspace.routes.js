const express = require('express');
const router = express.Router();
const workspaceController = require('../controllers/workspace.controller');
const { authenticate, requireWorkspace, checkPermission } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/', workspaceController.getMyWorkspaces);
router.post('/', workspaceController.createWorkspace);
router.post('/join/:token', workspaceController.joinWorkspace);

// Routes requiring workspace membership
router.get('/:workspaceId', requireWorkspace, workspaceController.getWorkspace);
router.put('/:workspaceId', requireWorkspace, checkPermission('MANAGE_WORKSPACE'), workspaceController.updateWorkspace);
router.get('/:workspaceId/stats', requireWorkspace, workspaceController.getWorkspaceStats);

// Member management
router.post('/:workspaceId/invite', requireWorkspace, checkPermission('INVITE_MEMBERS'), workspaceController.inviteMember);
router.delete('/:workspaceId/members/:userId', requireWorkspace, checkPermission('REMOVE_MEMBERS'), workspaceController.removeMember);

module.exports = router;
