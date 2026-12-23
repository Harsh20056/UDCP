const router = require('express').Router();
const analyticsController = require('../controllers/analytics.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const canViewAnalytics = authorize('analytics:view:full', 'analytics:view:dept');

router.get('/completion-rate', authenticate, canViewAnalytics, analyticsController.getCompletionRate);
router.get('/conflict-trend', authenticate, canViewAnalytics, analyticsController.getConflictTrend);
router.get('/department-performance', authenticate, canViewAnalytics, analyticsController.getDepartmentPerformance);
router.get('/budget-utilization', authenticate, canViewAnalytics, analyticsController.getBudgetUtilization);

module.exports = router;
