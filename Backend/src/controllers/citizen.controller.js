const { Sequelize } = require('sequelize');
const { sequelize } = require('../models');
const { CommunicationLog } = require('../models');

// Projects past approval, optionally narrowed by an extra SQL condition
async function findPublicProjects(condition = 'TRUE', replacements = {}) {
  const rows = await sequelize.query(`
    SELECT p.id, p.name, p.department, p.description, p.budget, p.budget_utilized,
           p.start_date, p.end_date, p.status, p.priority, p.address, p.road_name,
           p.progress_percent, p.assigned_officer, p.created_at, p.updated_at,
           ST_AsGeoJSON(p.location) as location_geojson
    FROM projects p
    WHERE p.status IN ('IN_PROGRESS', 'SCHEDULED', 'APPROVED', 'COMPLETED') AND ${condition}
    ORDER BY p.updated_at DESC
  `, { replacements, type: Sequelize.QueryTypes.SELECT });

  return rows.map(r => {
    let location = { lat: 0, lng: 0, address: r.address || '', roadName: r.road_name || '' };
    if (r.location_geojson) {
      try {
        const geoj = JSON.parse(r.location_geojson);
        location = { lat: geoj.coordinates[1], lng: geoj.coordinates[0], address: r.address || '', roadName: r.road_name || '' };
      } catch (e) {}
    }
    return {
      id: r.id,
      name: r.name,
      department: r.department,
      description: r.description,
      budget: parseFloat(r.budget) || 0,
      budgetUtilized: parseFloat(r.budget_utilized) || 0,
      startDate: r.start_date,
      endDate: r.end_date,
      status: r.status,
      priority: r.priority,
      location,
      assignedOfficer: r.assigned_officer || '',
      progressPercent: r.progress_percent || 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

async function getPublicProjects(req, res, next) {
  try {
    const { search } = req.query;
    const data = search
      ? await findPublicProjects('(p.name ILIKE :search OR p.address ILIKE :search)', { search: `%${search}%` })
      : await findPublicProjects();

    return res.json({ data, total: data.length });
  } catch (err) {
    next(err);
  }
}

async function getPublicProjectById(req, res, next) {
  try {
    const [project] = await findPublicProjects('p.id::text = :id', { id: req.params.id });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    return res.json(project);
  } catch (err) {
    next(err);
  }
}

// Headline totals for the public landing page (counts only, no project details)
async function getPublicStats(req, res, next) {
  try {
    const [stats] = await sequelize.query(`
      SELECT
        COUNT(DISTINCT department)::int as "departments",
        (COUNT(*) FILTER (WHERE status IN ('APPROVED', 'SCHEDULED', 'IN_PROGRESS')))::int as "activeProjects",
        (COUNT(*) FILTER (WHERE status = 'COMPLETED'))::int as "completedProjects",
        (SELECT COUNT(*) FROM conflicts)::int as "conflictsDetected"
      FROM projects
    `, { type: Sequelize.QueryTypes.SELECT });

    return res.json(stats);
  } catch (err) {
    next(err);
  }
}

async function submitFeedback(req, res, next) {
  try {
    // Simulated — just acknowledge receipt
    return res.status(201).json({ message: 'Feedback submitted successfully. Thank you!' });
  } catch (err) {
    next(err);
  }
}

async function getEmailSmsLog(req, res, next) {
  try {
    const logs = await CommunicationLog.findAll({
      order: [['sent_at', 'DESC']],
      raw: true,
    });

    const data = logs.map(l => ({
      id: l.id,
      channel: l.channel,
      to: l.recipient,
      subject: l.subject,
      preview: l.body,
      triggeredBy: l.related_notification_id,
      sentAt: l.sent_at,
    }));

    return res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { getPublicStats, getPublicProjects, getPublicProjectById, submitFeedback, getEmailSmsLog };
