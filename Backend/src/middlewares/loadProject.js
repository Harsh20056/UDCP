const { Project } = require('../models');
const { isProjectVisible } = require('../services/project.service');

/**
 * Loads the project in /:id or /:projectId onto req.project, so authorize() can
 * check who owns it and what stage it is at. A project outside the user's
 * department is reported as not found, so its existence is not revealed.
 */
async function loadProject(req, res, next) {
  try {
    const id = req.params.id || req.params.projectId;
    const project = await Project.findByPk(id, { attributes: ['id', 'department', 'status'] });
    if (!project || !(await isProjectVisible(id, req.user))) return res.status(404).json({ message: 'Project not found' });
    req.project = project;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = loadProject;
