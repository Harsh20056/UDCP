const router = require('express').Router();
const projectController = require('../controllers/project.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const loadProject = require('../middlewares/loadProject');
const validate = require('../middlewares/validate');
const { createProjectSchema, updateProjectSchema } = require('../validators/project.validator');

router.get('/', authenticate, authorize('project:view'), projectController.list);
router.post('/', authenticate, authorize('project:create'), validate(createProjectSchema), projectController.create);
router.get('/:id', authenticate, authorize('project:view'), loadProject, projectController.getById);
router.put('/:id', authenticate, loadProject, authorize('project:edit'), validate(updateProjectSchema), projectController.update);
router.delete('/:id', authenticate, loadProject, authorize('project:delete'), projectController.remove);
router.get('/:id/timeline', authenticate, authorize('project:view'), loadProject, projectController.getTimeline);

module.exports = router;
