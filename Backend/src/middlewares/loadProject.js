const { Project } = require('../models');

/**
 * Loads the project in /:id onto req.project, so authorize() can check
 * who owns it and what stage it is at. Must run before authorize().
 */
async function loadProject(req, res, next) {
  try {
    const project = await Project.findByPk(req.params.id, { attributes: ['id', 'department', 'status'] });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    req.project = project;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = loadProject;
