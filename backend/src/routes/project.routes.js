const express = require('express');
const router = express.Router();
const projectController = require('../controllers/project.controller');
const { authenticate, requireWorkspace, checkPermission } = require('../middlewares/auth.middleware');
const { checkFeatureLimit } = require('../middlewares/subscription.middleware');

router.use(authenticate);
router.use(requireWorkspace); // All project routes need workspace context

router.get('/', checkPermission('VIEW_PROJECT'), projectController.getProjects);

router.post('/',
  checkPermission('CREATE_PROJECT'),
  checkFeatureLimit('projectCount'), // ← Feature gating!
  projectController.createProject
);

router.get('/:projectId', checkPermission('VIEW_PROJECT'), projectController.getProject);
router.put('/:projectId', checkPermission('EDIT_PROJECT'), projectController.updateProject);
router.delete('/:projectId', checkPermission('DELETE_PROJECT'), projectController.deleteProject);
router.get('/:projectId/stats', checkPermission('VIEW_PROJECT'), projectController.getProjectStats);

module.exports = router;
