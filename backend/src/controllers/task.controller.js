const Task = require('../models/Task.model');
const Project = require('../models/Project.model');
const Workspace = require('../models/Workspace.model');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response.utils');
const { cacheDel } = require('../config/redis');

// @GET /api/tasks?workspaceId=xxx&projectId=xxx
exports.getTasks = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;
    const { projectId, status, priority, assignee, search } = req.query;

    // ✅ TENANT ISOLATION
    const query = { tenantId: req.tenantId };
    if (projectId) query.project = projectId;
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (assignee) query.assignee = assignee;
    if (search) query.title = { $regex: search, $options: 'i' };

    const [tasks, total] = await Promise.all([
      Task.find(query)
        .populate('assignee', 'name avatar email')
        .populate('createdBy', 'name avatar')
        .sort({ position: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Task.countDocuments(query)
    ]);

    return paginatedResponse(res, tasks, {
      total, page, limit, pages: Math.ceil(total / limit)
    });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch tasks', 500);
  }
};

// @POST /api/tasks
exports.createTask = async (req, res) => {
  try {
    const { title, description, projectId, status, priority, assignee, dueDate, tags } = req.body;

    // Verify project belongs to this tenant
    const project = await Project.findOne({ _id: projectId, tenantId: req.tenantId });
    if (!project) return errorResponse(res, 'Project not found.', 404);

    const taskCount = await Task.countDocuments({ project: projectId, tenantId: req.tenantId });

    const task = await Task.create({
      tenantId: req.tenantId, // ✅ Tenant isolation
      project: projectId,
      title,
      description,
      status,
      priority,
      assignee,
      dueDate,
      tags,
      createdBy: req.user._id,
      position: taskCount
    });

    const populatedTask = await Task.findById(task._id)
      .populate('assignee', 'name avatar email')
      .populate('createdBy', 'name avatar');

    // Update workspace usage
    await Workspace.findByIdAndUpdate(req.tenantId, {
      $inc: { 'usage.taskCount': 1 }
    });
    await cacheDel(`stats:${req.tenantId}`);

    return successResponse(res, { task: populatedTask }, 'Task created', 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @GET /api/tasks/:taskId
exports.getTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.taskId, tenantId: req.tenantId })
      .populate('assignee', 'name avatar email')
      .populate('createdBy', 'name avatar')
      .populate('comments.author', 'name avatar');

    if (!task) return errorResponse(res, 'Task not found.', 404);
    return successResponse(res, { task });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch task', 500);
  }
};

// @PUT /api/tasks/:taskId
exports.updateTask = async (req, res) => {
  try {
    const { status, ...rest } = req.body;
    const updateData = { ...rest };

    if (status) {
      updateData.status = status;
      if (status === 'done') updateData.completedAt = new Date();
      else updateData.completedAt = null;
    }

    const task = await Task.findOneAndUpdate(
      { _id: req.params.taskId, tenantId: req.tenantId }, // ✅ Tenant check
      updateData,
      { new: true, runValidators: true }
    )
    .populate('assignee', 'name avatar email')
    .populate('createdBy', 'name avatar');

    if (!task) return errorResponse(res, 'Task not found.', 404);
    return successResponse(res, { task }, 'Task updated');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @DELETE /api/tasks/:taskId
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({
      _id: req.params.taskId,
      tenantId: req.tenantId // ✅ Tenant check
    });

    if (!task) return errorResponse(res, 'Task not found.', 404);

    await Workspace.findByIdAndUpdate(req.tenantId, {
      $inc: { 'usage.taskCount': -1 }
    });
    await cacheDel(`stats:${req.tenantId}`);

    return successResponse(res, {}, 'Task deleted');
  } catch (error) {
    return errorResponse(res, 'Failed to delete task', 500);
  }
};

// @POST /api/tasks/:taskId/comments
exports.addComment = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.taskId, tenantId: req.tenantId });
    if (!task) return errorResponse(res, 'Task not found.', 404);

    task.comments.push({ author: req.user._id, content: req.body.content });
    await task.save();

    const updated = await Task.findById(task._id)
      .populate('comments.author', 'name avatar');

    return successResponse(res, { comments: updated.comments }, 'Comment added', 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @PUT /api/tasks/reorder - Drag & drop reordering
exports.reorderTasks = async (req, res) => {
  try {
    const { tasks } = req.body; // [{ id, position, status }]

    const bulkOps = tasks.map(({ id, position, status }) => ({
      updateOne: {
        filter: { _id: id, tenantId: req.tenantId }, // ✅ Tenant check
        update: { position, ...(status && { status }) }
      }
    }));

    await Task.bulkWrite(bulkOps);
    return successResponse(res, {}, 'Tasks reordered');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};
