const { Sequelize } = require('sequelize');
const { sequelize } = require('../models');

/**
 * Completion rate — overall and by department.
 * Returns the exact shape the frontend mock expects.
 */
async function getCompletionRate() {
  const totalResult = await sequelize.query(`SELECT COUNT(*) as total FROM projects`, { type: Sequelize.QueryTypes.SELECT });
  const completedResult = await sequelize.query(`SELECT COUNT(*) as completed FROM projects WHERE status = 'COMPLETED'`, { type: Sequelize.QueryTypes.SELECT });
  const total = parseInt(totalResult[0].total) || 1;
  const completed = parseInt(completedResult[0].completed) || 0;
  const overall = Math.round((completed / total) * 100);

  // By department
  const byDeptResult = await sequelize.query(`
    SELECT department as dept,
           COUNT(*) as total,
           COUNT(*) FILTER (WHERE status = 'COMPLETED') as completed
    FROM projects
    GROUP BY department
    ORDER BY department
  `, { type: Sequelize.QueryTypes.SELECT });

  const byDepartment = byDeptResult.map(d => ({
    dept: d.dept,
    rate: d.total > 0 ? Math.round((parseInt(d.completed) / parseInt(d.total)) * 100) : 0,
  }));

  return { overall, byDepartment };
}

/**
 * Conflicts detected and resolved per month over the last 12 months, plus all-time totals.
 * Pass a department to count only the conflicts it is involved in.
 */
async function getConflictTrend(department = null) {
  const options = {
    replacements: { dept: department === null ? null : JSON.stringify([department]) },
    type: Sequelize.QueryTypes.SELECT,
  };
  const scope = department === null ? 'TRUE' : 'c.departments_involved @> :dept::jsonb';

  const trend = await sequelize.query(`
    SELECT
      to_char(m.month, 'Mon') as month,
      (SELECT COUNT(*) FROM conflicts c
        WHERE ${scope} AND date_trunc('month', c.detected_at) = m.month)::int as conflicts,
      (SELECT COUNT(*) FROM conflicts c
        WHERE ${scope} AND c.status = 'RESOLVED' AND date_trunc('month', c.resolved_at) = m.month)::int as resolved
    FROM generate_series(
      date_trunc('month', NOW()) - INTERVAL '11 months',
      date_trunc('month', NOW()),
      INTERVAL '1 month'
    ) as m(month)
    ORDER BY m.month
  `, options);

  const [totals] = await sequelize.query(`
    SELECT COUNT(*)::int as total,
           (COUNT(*) FILTER (WHERE c.status = 'RESOLVED'))::int as resolved
    FROM conflicts c
    WHERE ${scope}
  `, options);

  return { trend, total: totals.total, resolved: totals.resolved };
}

/**
 * Department performance — projects count, completion, conflict rate.
 */
async function getDepartmentPerformance() {
  const result = await sequelize.query(`
    SELECT
      p.department as dept,
      COUNT(*) as projects,
      COUNT(*) FILTER (WHERE p.status = 'COMPLETED') as completed,
      COUNT(*) FILTER (WHERE p.status = 'IN_PROGRESS') as "inProgress"
    FROM projects p
    GROUP BY p.department
    ORDER BY p.department
  `, { type: Sequelize.QueryTypes.SELECT });

  // Get conflict rates
  const conflictResult = await sequelize.query(`
    SELECT
      c.dept,
      COUNT(DISTINCT c.conflict_id) as conflict_count,
      COUNT(DISTINCT c.project_id) as project_count
    FROM (
      SELECT pc.project_id, pc.conflict_id, p.department as dept
      FROM project_conflicts pc
      JOIN projects p ON p.id = pc.project_id
    ) c
    GROUP BY c.dept
  `, { type: Sequelize.QueryTypes.SELECT });

  const conflictMap = {};
  for (const cr of conflictResult) {
    conflictMap[cr.dept] = Math.round((parseInt(cr.conflict_count) / Math.max(1, parseInt(cr.project_count))) * 100);
  }

  const departments = result.map(d => ({
    dept: d.dept,
    projects: parseInt(d.projects),
    completed: parseInt(d.completed),
    inProgress: parseInt(d.inProgress || d['inProgress']),
    conflictRate: conflictMap[d.dept] || 0,
  }));

  return { departments };
}

/**
 * Budget utilization — total and by department.
 */
async function getBudgetUtilization() {
  const result = await sequelize.query(`
    SELECT
      COALESCE(SUM(budget), 0) as "totalBudget",
      COALESCE(SUM(budget_utilized), 0) as "totalUtilized"
    FROM projects
  `, { type: Sequelize.QueryTypes.SELECT });

  const totalBudget = parseFloat(result[0].totalBudget) || 0;
  const totalUtilized = parseFloat(result[0].totalUtilized) || 0;
  const utilizationPercent = totalBudget > 0 ? Math.round((totalUtilized / totalBudget) * 100) : 0;

  const byDeptResult = await sequelize.query(`
    SELECT
      department as dept,
      COALESCE(SUM(budget), 0) as budget,
      COALESCE(SUM(budget_utilized), 0) as utilized
    FROM projects
    GROUP BY department
    ORDER BY department
  `, { type: Sequelize.QueryTypes.SELECT });

  const byDepartment = byDeptResult.map(d => ({
    dept: d.dept,
    budget: parseFloat(d.budget) || 0,
    utilized: parseFloat(d.utilized) || 0,
  }));

  return { totalBudget, totalUtilized, utilizationPercent, byDepartment };
}

module.exports = { getCompletionRate, getConflictTrend, getDepartmentPerformance, getBudgetUtilization };
