const { Op, Sequelize } = require('sequelize');
const { Project, Conflict, User, ProjectTimeline, Approval, AuditLog, sequelize } = require('../models');
const { departmentScope } = require('../utils/access');
const { can } = require('../utils/permissions');
const conflictDetectionService = require('./conflictDetection.service');
const notificationService = require('./notification.service');

/**
 * Format a project row for API response — matches the frontend mock shape exactly.
 */
function formatProject(row) {
  const p = row.toJSON ? row.toJSON() : { ...row };
  
  // Parse location geometry to { lat, lng, address, roadName }
  if (p.location_geojson) {
    try {
      const geoj = typeof p.location_geojson === 'string' ? JSON.parse(p.location_geojson) : p.location_geojson;
      p.location = {
        lat: geoj.coordinates[1],
        lng: geoj.coordinates[0],
        address: p.address || '',
        roadName: p.road_name || '',
      };
    } catch (e) {
      p.location = { lat: 0, lng: 0, address: p.address || '', roadName: p.road_name || '' };
    }
  } else {
    p.location = { lat: 0, lng: 0, address: p.address || '', roadName: p.road_name || '' };
  }

  // Map snake_case DB fields to camelCase frontend fields
  return {
    id: p.id,
    name: p.name,
    department: p.department,
    description: p.description,
    budget: parseFloat(p.budget) || 0,
    budgetUtilized: parseFloat(p.budget_utilized) || 0,
    startDate: p.start_date,
    endDate: p.end_date,
    status: p.status,
    priority: p.priority,
    location: p.location,
    assignedOfficer: p.assigned_officer || '',
    createdBy: p.created_by_id,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    conflictIds: p.conflictIds || [],
    progressPercent: p.progress_percent || 0,
  };
}

/**
 * Raw SQL query helper that selects projects with ST_AsGeoJSON for the geometry column.
 */
const PROJECT_SELECT = `
  p.id, p.name, p.department, p.description, p.budget, p.budget_utilized,
  p.start_date, p.end_date, p.status, p.priority, p.address, p.road_name,
  p.progress_percent, p.assigned_officer, p.assigned_officer_id, p.created_by_id,
  p.created_at, p.updated_at,
  ST_AsGeoJSON(p.location) as location_geojson
`;

/**
 * SQL condition limiting projects to a department: its own, plus any that share
 * an open conflict with it. Needs the replacements from visibilityParams().
 */
const VISIBLE_TO_DEPARTMENT = `(
  p.department = :userDepartment
  OR p.id IN (
    SELECT pc.project_id
    FROM project_conflicts pc
    JOIN conflicts c ON c.id = pc.conflict_id
    WHERE c.status != 'RESOLVED'
      AND c.departments_involved @> :userDeptJson::jsonb
  )
)`;

function visibilityParams(department) {
  return { userDepartment: department, userDeptJson: JSON.stringify([department]) };
}

async function isProjectVisible(id, user) {
  const scope = departmentScope(user);
  if (scope === null) return true;
  const rows = await sequelize.query(
    `SELECT 1 FROM projects p WHERE p.id = :id AND ${VISIBLE_TO_DEPARTMENT}`,
    { replacements: { id, ...visibilityParams(scope) }, type: Sequelize.QueryTypes.SELECT }
  );
  return rows.length > 0;
}

/**
 * List projects with filters, search, and pagination.
 */
async function listProjects(query, currentUser) {
  const { department, status, priority, search, page, limit } = query;
  const conditions = [];
  const replacements = {};

  const scope = departmentScope(currentUser);
  if (scope !== null) {
    conditions.push(VISIBLE_TO_DEPARTMENT);
    Object.assign(replacements, visibilityParams(scope));
  } else if (department) {
    conditions.push('p.department = :department');
    replacements.department = department;
  }
  if (status) {
    conditions.push('p.status = :status');
    replacements.status = status;
  }
  if (priority) {
    conditions.push('p.priority = :priority');
    replacements.priority = priority;
  }
  if (search) {
    conditions.push('(p.name ILIKE :search OR p.id::text ILIKE :search)');
    replacements.search = `%${search}%`;
  }

  const whereClause = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const offset = (page - 1) * limit;

  const countResult = await sequelize.query(
    `SELECT COUNT(*) as total FROM projects p ${whereClause}`,
    { replacements, type: Sequelize.QueryTypes.SELECT }
  );
  const total = parseInt(countResult[0].total);

  const rows = await sequelize.query(
    `SELECT ${PROJECT_SELECT} FROM projects p ${whereClause} ORDER BY p.updated_at DESC LIMIT :limit OFFSET :offset`,
    { replacements: { ...replacements, limit, offset }, type: Sequelize.QueryTypes.SELECT }
  );

  // Get conflict IDs for each project
  const projectIds = rows.map(r => r.id);
  let conflictMap = {};
  if (projectIds.length > 0) {
    const conflictRows = await sequelize.query(
      `SELECT pc.project_id, c.id as conflict_id FROM project_conflicts pc JOIN conflicts c ON c.id = pc.conflict_id WHERE pc.project_id IN (:projectIds)`,
      { replacements: { projectIds }, type: Sequelize.QueryTypes.SELECT }
    );
    for (const cr of conflictRows) {
      if (!conflictMap[cr.project_id]) conflictMap[cr.project_id] = [];
      conflictMap[cr.project_id].push(cr.conflict_id);
    }
  }

  const data = rows.map(r => {
    r.conflictIds = conflictMap[r.id] || [];
    return formatProject(r);
  });

  return { data, total, page, limit };
}

/**
 * Get a single project by ID.
 */
async function getProjectById(id, transaction = null) {
  const rows = await sequelize.query(
    `SELECT ${PROJECT_SELECT} FROM projects p WHERE p.id = :id`,
    { replacements: { id }, type: Sequelize.QueryTypes.SELECT, transaction }
  );

  if (!rows.length) {
    const err = new Error('Project not found');
    err.statusCode = 404;
    throw err;
  }

  // Get conflict IDs
  const conflictRows = await sequelize.query(
    `SELECT c.id as conflict_id FROM project_conflicts pc JOIN conflicts c ON c.id = pc.conflict_id WHERE pc.project_id = :id`,
    { replacements: { id }, type: Sequelize.QueryTypes.SELECT, transaction }
  );
  rows[0].conflictIds = conflictRows.map(cr => cr.conflict_id);

  return formatProject(rows[0]);
}

/**
 * Create a new project.
 */
async function createProject(data, userId) {
  const { lat, lng, address, roadName } = data.location || {};

  // Use a transaction to ensure all related records are created atomically
  return sequelize.transaction(async (transaction) => {
    const result = await sequelize.query(`
      INSERT INTO projects (id, name, department, description, budget, budget_utilized, start_date, end_date, status, priority, address, road_name, progress_percent, assigned_officer, created_by_id, location, created_at, updated_at)
      VALUES (gen_random_uuid(), :name, :department, :description, :budget, 0, :startDate, :endDate, :status, :priority, :address, :roadName, 0, :assignedOfficer, :createdById, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326), NOW(), NOW())
      RETURNING id
    `, {
      replacements: {
        name: data.name,
        department: data.department,
        description: data.description || '',
        budget: data.budget || 0,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status || 'DRAFT',
        priority: data.priority || 'MEDIUM',
        address: address || '',
        roadName: roadName || '',
        assignedOfficer: data.assignedOfficer || '',
        createdById: userId,
        lng: parseFloat(lng) || 0,
        lat: parseFloat(lat) || 0,
      },
      type: Sequelize.QueryTypes.INSERT,
      transaction,
    });

    const newId = result[0][0].id;
    const status = data.status || 'DRAFT';

    // Import necessary models and services
    const { ProjectTimeline, Approval } = require('../models');

    // Get user info for timeline
    const User = require('../models').User;
    const user = await User.findByPk(userId, { transaction });
    const actorName = user ? user.name : 'Unknown User';

    // 1. Create initial timeline entry
    await ProjectTimeline.create({
      project_id: newId,
      stage: status,
      actor: actorName,
      action: 'Project created',
      comment: null,
      changed_by_id: userId,
    }, { transaction });

    // 2. If submitted for review, create approval record
    if (status === 'SUBMITTED') {
      await Approval.create({
        project_id: newId,
        status: 'PENDING',
        submitted_by: userId,
        submitted_at: new Date(),
      }, { transaction });
    }

    // 3. Create notification for project submission
    if (status === 'SUBMITTED') {
      await notificationService.createNotification({
        type: 'PROJECT_SUBMITTED',
        title: `New Project Registered: ${data.name}`,
        message: `A new project "${data.name}" has been submitted for review by ${data.department}.`,
        related_project_id: newId,
        recipient_roles: ['admin', 'approver'],
        is_read: false,
      }, transaction);
    }

    // 4. Look for conflicts with other departments' projects
    await conflictDetectionService.checkForConflicts({ id: newId, name: data.name }, transaction);

    // Transaction will commit here, then we can read the project
    return newId;
  }).then(async (projectId) => {
    // After transaction commits, fetch and return the complete project
    return getProjectById(projectId);
  });
}

/**
 * Lock a project until the transaction ends, then check that the user may still do this.
 * The check before the request reached here can be out of date: an approval may have come in between.
 */
async function lockForChange(id, user, action, context, transaction) {
  const project = await Project.findByPk(id, {
    attributes: ['id', 'department', 'status'],
    lock: transaction.LOCK.UPDATE,
    transaction,
  });
  const refuse = (statusCode, message) => Object.assign(new Error(message), { statusCode });
  if (!project) throw refuse(404, 'Project not found');
  if (!can(user, action, { ...context, project })) {
    throw refuse(403, 'This project was just updated by someone else and can no longer be changed.');
  }
}

/**
 * Update a project.
 */
async function updateProject(id, data, user) {
  return sequelize.transaction(async (transaction) => {
    await lockForChange(id, user, 'project:edit', { department: data.department }, transaction);
    return saveProjectChanges(id, data, user, transaction);
  });
}

const EDITABLE = {
  name: 'name',
  department: 'department',
  budget: 'budget',
  startDate: 'start date',
  endDate: 'end date',
  priority: 'priority',
  assignedOfficer: 'assigned officer',
  description: 'description',
  location: 'location',
};

/** What an edit changed: the old and new values, and a sentence describing them. */
function describeChanges(before, after) {
  const changed = Object.keys(EDITABLE).filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  const pick = (project) => Object.fromEntries(changed.map(k => [k, project[k]]));
  const text = changed.map(k => (
    // Too long to spell out; the log keeps both versions
    ['description', 'location'].includes(k) ? EDITABLE[k] : `${EDITABLE[k]} from ${before[k] || 'none'} to ${after[k] || 'none'}`
  )).join(', ');
  return { changed, before: pick(before), after: pick(after), text };
}

/** Log an edit with its old and new values, and tell approvers if they are deciding on this project. */
async function recordEdit(existing, updated, user, transaction) {
  const changes = describeChanges(existing, updated);
  if (changes.changed.length === 0) return;

  await AuditLog.create({
    user_id: user.id,
    action: 'PROJECT_UPDATED',
    target_type: 'project',
    target_id: updated.id,
    details: `Updated project: ${updated.name}. Changed ${changes.text}.`,
    before_state: changes.before,
    after_state: changes.after,
  }, { transaction });

  const waiting = await Approval.count({ where: { project_id: updated.id, status: 'PENDING' }, transaction });
  if (waiting) {
    await notificationService.createNotification({
      type: 'PROJECT_UPDATED',
      title: `Changed During Review: ${updated.name}`,
      message: `${user.name} changed ${changes.text}. Please check it before deciding.`,
      related_project_id: updated.id,
      recipient_roles: ['admin', 'approver'],
      is_read: false,
    }, transaction);
  }
}

async function saveProjectChanges(id, data, user, transaction) {
  const existing = await getProjectById(id, transaction);

  // Only one of the dates may have been sent, so compare against the stored one
  if ((data.endDate ?? existing.endDate) < (data.startDate ?? existing.startDate)) {
    const err = new Error('The end date cannot be earlier than the start date.');
    err.statusCode = 400;
    throw err;
  }

  const updates = [];
  const replacements = { id };

  if (data.name !== undefined) { updates.push('name = :name'); replacements.name = data.name; }
  if (data.department !== undefined) { updates.push('department = :department'); replacements.department = data.department; }
  if (data.description !== undefined) { updates.push('description = :description'); replacements.description = data.description; }
  if (data.budget !== undefined) { updates.push('budget = :budget'); replacements.budget = data.budget; }
  if (data.startDate !== undefined) { updates.push('start_date = :startDate'); replacements.startDate = data.startDate; }
  if (data.endDate !== undefined) { updates.push('end_date = :endDate'); replacements.endDate = data.endDate; }
  if (data.priority !== undefined) { updates.push('priority = :priority'); replacements.priority = data.priority; }
  if (data.assignedOfficer !== undefined) { updates.push('assigned_officer = :assignedOfficer'); replacements.assignedOfficer = data.assignedOfficer; }

  if (data.location) {
    const { lat, lng, address, roadName } = data.location;
    if (lat !== undefined && lng !== undefined) {
      updates.push('location = ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)');
      replacements.lat = parseFloat(lat);
      replacements.lng = parseFloat(lng);
    }
    if (address !== undefined) { updates.push('address = :address'); replacements.address = address; }
    if (roadName !== undefined) { updates.push('road_name = :roadName'); replacements.roadName = roadName; }
  }

  updates.push('updated_at = NOW()');

  if (updates.length > 1) {
    await sequelize.query(
      `UPDATE projects SET ${updates.join(', ')} WHERE id = :id`,
      { replacements, transaction }
    );

    const updated = await getProjectById(id, transaction);
    const whereAndWhen = ({ department, startDate, endDate, location: { lat, lng, roadName } }) =>
      JSON.stringify([department, startDate, endDate, lat, lng, roadName]);
    if (whereAndWhen(updated) !== whereAndWhen(existing)) {
      await conflictDetectionService.checkForConflicts(updated, transaction);
    }
    await recordEdit(existing, updated, user, transaction);
  }

  return getProjectById(id, transaction);
}

/**
 * Delete a project, along with its notifications and any conflict that no longer
 * involves two projects. Its timeline and approvals go with it (ON DELETE CASCADE).
 */
async function deleteProject(id, user) {
  await sequelize.transaction(async (transaction) => {
    await lockForChange(id, user, 'project:delete', {}, transaction);
    const { conflictIds } = await getProjectById(id, transaction);

    await sequelize.query('DELETE FROM notifications WHERE related_project_id = :id', { replacements: { id }, transaction });
    await sequelize.query('DELETE FROM projects WHERE id = :id', { replacements: { id }, transaction });

    for (const conflictId of conflictIds) {
      const remaining = await sequelize.query(
        'SELECT p.department FROM project_conflicts pc JOIN projects p ON p.id = pc.project_id WHERE pc.conflict_id = :conflictId',
        { replacements: { conflictId }, type: Sequelize.QueryTypes.SELECT, transaction }
      );

      if (remaining.length < 2) {
        await sequelize.query('DELETE FROM notifications WHERE related_conflict_id = :conflictId', { replacements: { conflictId }, transaction });
        await sequelize.query('DELETE FROM conflicts WHERE id = :conflictId', { replacements: { conflictId }, transaction });
      } else {
        const departments = [...new Set(remaining.map(r => r.department))];
        await sequelize.query(
          'UPDATE conflicts SET departments_involved = CAST(:departments AS jsonb), updated_at = NOW() WHERE id = :conflictId',
          { replacements: { conflictId, departments: JSON.stringify(departments) }, transaction }
        );
      }
    }
  });

  return { message: 'Project deleted.' };
}

/**
 * Get project timeline (approval/status history).
 */
async function getProjectTimeline(projectId) {
  const entries = await ProjectTimeline.findAll({
    where: { project_id: projectId },
    order: [['created_at', 'ASC']],
    raw: true,
  });

  return entries.map(e => ({
    stage: e.stage,
    actor: e.actor,
    action: e.action,
    timestamp: e.created_at,
    comment: e.comment,
  }));
}

module.exports = { listProjects, isProjectVisible, getProjectById, createProject, updateProject, deleteProject, getProjectTimeline, formatProject, PROJECT_SELECT };
