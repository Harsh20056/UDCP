const router = require('express').Router();
const projectController = require('../controllers/project.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const loadProject = require('../middlewares/loadProject');
const { projectChangeLimiter } = require('../middlewares/rateLimiters');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { createProjectSchema, updateProjectSchema, projectStatusSchema, projectProgressSchema, listProjectsSchema } = require('../validators/project.validator');

router.param('id', validId);

router.get('/', authenticate, authorize('project:view'), validate(listProjectsSchema, 'query'), projectController.list);
router.post('/', authenticate, projectChangeLimiter, authorize('project:create'), validate(createProjectSchema), projectController.create);
router.get('/:id', authenticate, authorize('project:view'), loadProject, projectController.getById);
router.put('/:id', authenticate, projectChangeLimiter, loadProject, authorize('project:edit'), validate(updateProjectSchema), projectController.update);
router.delete('/:id', authenticate, projectChangeLimiter, loadProject, authorize('project:delete'), projectController.remove);
router.post('/:id/submit', authenticate, projectChangeLimiter, loadProject, authorize('project:edit'), projectController.submit);
router.post('/:id/status', authenticate, projectChangeLimiter, loadProject, authorize('project:edit:status'), validate(projectStatusSchema), projectController.setStatus);
router.post('/:id/progress', authenticate, projectChangeLimiter, loadProject, authorize('project:edit:status'), validate(projectProgressSchema), projectController.setProgress);
router.get('/:id/timeline', authenticate, authorize('project:view'), loadProject, projectController.getTimeline);

module.exports = router;
