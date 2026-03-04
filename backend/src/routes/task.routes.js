const express = require('express');
const router = express.Router();
const taskController = require('../controllers/task.controller');
const { authenticate, requireWorkspace, checkPermission } = require('../middlewares/auth.middleware');

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', taskController.getTasks);
router.post('/', checkPermission('CREATE_TASK'), taskController.createTask);
router.put('/reorder', checkPermission('CREATE_TASK'), taskController.reorderTasks);
router.get('/:taskId', taskController.getTask);
router.put('/:taskId', taskController.updateTask);
router.delete('/:taskId', checkPermission('DELETE_TASK'), taskController.deleteTask);
router.post('/:taskId/comments', taskController.addComment);

module.exports = router;
