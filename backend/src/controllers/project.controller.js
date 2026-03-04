const Project = require('../models/Project.model');
const Workspace = require('../models/Workspace.model');
const Task = require('../models/Task.model');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response.utils');
const { cacheDel } = require('../config/redis');

// @GET /api/projects?workspaceId=xxx
exports.getProjects = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const { status, search } = req.query;

    // ✅ TENANT ISOLATION: Always filter by tenantId
    const query = { tenantId: req.tenantId, isArchived: false };
    if (status) query.status = status;
    if (search) query.name = { $regex: search, $options: 'i' };

    const [projects, total] = await Promise.all([
      Project.find(query)
        .populate('createdBy', 'name avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Project.countDocuments(query)
    ]);

    return paginatedResponse(res, projects, {
      total, page, limit, pages: Math.ceil(total / limit)
    });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch projects', 500);
  }
};

// @POST /api/projects
exports.createProject = async (req, res) => {
  try {
    const { name, description, status, priority, color, icon, startDate, dueDate } = req.body;

    const project = await Project.create({
      tenantId: req.tenantId, // ✅ Tenant isolation enforced
      name,
      description,
      status,
      priority,
      color,
      icon,
      startDate,
      dueDate,
      createdBy: req.user._id,
      members: [req.user._id]
    });

    // Update workspace usage counter
    await Workspace.findByIdAndUpdate(req.tenantId, {
      $inc: { 'usage.projectCount': 1 }
    });

    await cacheDel(`stats:${req.tenantId}`);

    return successResponse(res, { project }, 'Project created', 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @GET /api/projects/:projectId
exports.getProject = async (req, res) => {
  try {
    // ✅ TENANT ISOLATION: Both projectId AND tenantId must match
    const project = await Project.findOne({
      _id: req.params.projectId,
      tenantId: req.tenantId
    })
    .populate('createdBy', 'name avatar email')
    .populate('members', 'name avatar email');

    if (!project) return errorResponse(res, 'Project not found.', 404);

    return successResponse(res, { project });
  } catch (error) {
    return errorResponse(res, 'Failed to fetch project', 500);
  }
};

// @PUT /api/projects/:projectId
exports.updateProject = async (req, res) => {
  try {
    const project = await Project.findOneAndUpdate(
      { _id: req.params.projectId, tenantId: req.tenantId }, // ✅ Tenant check
      { ...req.body },
      { new: true, runValidators: true }
    );

    if (!project) return errorResponse(res, 'Project not found.', 404);

    return successResponse(res, { project }, 'Project updated');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

// @DELETE /api/projects/:projectId
exports.deleteProject = async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.projectId,
      tenantId: req.tenantId // ✅ Tenant check
    });

    if (!project) return errorResponse(res, 'Project not found.', 404);

    // Clean up tasks
    await Task.deleteMany({ project: project._id, tenantId: req.tenantId });

    // Update usage counter
    await Workspace.findByIdAndUpdate(req.tenantId, {
      $inc: { 'usage.projectCount': -1 }
    });

    await cacheDel(`stats:${req.tenantId}`);

    return successResponse(res, {}, 'Project deleted');
  } catch (error) {
    return errorResponse(res, 'Failed to delete project', 500);
  }
};

// @GET /api/projects/:projectId/stats
exports.getProjectStats = async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      tenantId: req.tenantId
    });

    if (!project) return errorResponse(res, 'Project not found.', 404);

    const taskStats = await Task.aggregate([
      { $match: { project: project._id, tenantId: req.tenantId } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const stats = { todo: 0, in_progress: 0, in_review: 0, done: 0 };
    taskStats.forEach(s => { stats[s._id] = s.count; });
    const total = Object.values(stats).reduce((a, b) => a + b, 0);

    return successResponse(res, {
      project: { name: project.name, status: project.status },
      taskStats: stats,
      totalTasks: total,
      completionRate: total > 0 ? Math.round((stats.done / total) * 100) : 0
    });
  } catch (error) {
    return errorResponse(res, 'Failed to get stats', 500);
  }
};
