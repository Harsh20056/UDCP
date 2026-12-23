const { Sequelize } = require('sequelize');
const { Conflict, sequelize } = require('../models');
const notificationService = require('./notification.service');
const { MAP_CONFIG } = require('../config/constants');

/**
 * Score → Risk level mapping (same thresholds as frontend's conflictScoring.js).
 */
function scoreToRisk(score) {
  if (score >= 85) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 30) return 'MEDIUM';
  return 'LOW';
}

/**
 * Build suggested action text templates.
 */
function buildSuggestedActions(type, projectA, projectB) {
  const templates = {
    SAME_ROAD_EXCAVATION: [
      `Coordinate excavation windows with ${projectB.department} — their project on ${projectB.road_name} runs ${projectB.start_date} to ${projectB.end_date}.`,
      `Consider joint trenching to avoid duplicate excavation costs and road surface damage.`,
      `Designate a shared Coordination Officer for weekly joint site reviews.`,
      `Communicate combined traffic diversion plan to Traffic Police.`,
    ],
    LOCATION_OVERLAP: [
      `${projectA.department} and ${projectB.department} projects are within ${MAP_CONFIG.CONFLICT_RADIUS_M}m of each other.`,
      `Schedule pre-work coordination meeting between ${projectA.department} and ${projectB.department} project managers.`,
      `Ensure no heavy equipment access conflicts during overlapping periods.`,
    ],
    TIMELINE_OVERLAP: [
      `${projectA.name} and ${projectB.name} have overlapping timelines (${projectA.start_date}–${projectA.end_date}).`,
      `Consider staggering start dates by 2–4 weeks to reduce simultaneous disruption to the area.`,
      `Prepare a combined public communication plan for the affected locality.`,
    ],
    DUPLICATE_REQUEST: [
      `Similar work appears to be requested by two departments in the same area.`,
      `Review both project scopes — one may be redundant, or they can be merged for efficiency.`,
      `Escalate to City Manager for deduplication decision.`,
    ],
  };
  return templates[type] || [];
}

// Lowercase words separated by single spaces
const normaliseRoad = (name) => (name || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

// "Kolar Road, Bhopal" and "Kolar Road" are the same road. Only whole words count,
// and very short names are ignored because they would match almost anything.
function isSameRoad(nameA, nameB) {
  const [a, b] = [normaliseRoad(nameA), normaliseRoad(nameB)];
  return Math.min(a.length, b.length) >= 5 && (` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `));
}

/**
 * How much two projects' dates overlap, as a share of the shorter project (0 to 1).
 */
function dateOverlapShare(a, b) {
  const day = 24 * 60 * 60 * 1000;
  const days = (start, end) => (new Date(end) - new Date(start)) / day + 1;
  const start = Math.max(new Date(a.start_date), new Date(b.start_date));
  const end = Math.min(new Date(a.end_date), new Date(b.end_date));
  const shorter = Math.max(1, Math.min(days(a.start_date, a.end_date), days(b.start_date, b.end_date)));
  return Math.min(1, Math.max(0, days(start, end) / shorter));
}

/**
 * Work out how two projects with overlapping dates conflict, or null if they don't.
 */
function classifyConflict(project, other) {
  const near = MAP_CONFIG.CONFLICT_RADIUS_M;
  const far = near * 5;
  const distance = other.distance_m === null ? Infinity : Number(other.distance_m);

  if (isSameRoad(project.road_name, other.road_name)) {
    return { type: 'SAME_ROAD_EXCAVATION', score: Math.round(85 + 15 * dateOverlapShare(project, other)) };
  }
  if (distance <= near) {
    return { type: 'LOCATION_OVERLAP', score: Math.round(60 + 25 * (1 - distance / near)) };
  }
  if (distance <= far) {
    return { type: 'TIMELINE_OVERLAP', score: Math.round(30 + 30 * (1 - (distance - near) / (far - near))) };
  }
  return null;
}

/**
 * Find conflicts between a project and every other active one, using PostGIS for
 * distances. Pairs that already have an unresolved conflict are left out.
 *
 * @param {string} projectId - ID of the project to check
 * @param {object} transaction - Needed to see a project that isn't committed yet
 * @returns {Array} Array of detected conflicts
 */
async function detectConflicts(projectId, transaction) {
  const options = { replacements: { projectId }, type: Sequelize.QueryTypes.SELECT, transaction };

  const [project] = await sequelize.query(`
    SELECT id, name, department, start_date, end_date, road_name, address
    FROM projects
    WHERE id = :projectId AND status NOT IN ('DRAFT', 'COMPLETED', 'REJECTED')
  `, options);
  if (!project) return [];

  const others = await sequelize.query(`
    SELECT o.id, o.name, o.department, o.start_date, o.end_date, o.road_name, o.address,
           ST_Distance(o.location::geography, p.location::geography) AS distance_m
    FROM projects p
    JOIN projects o ON o.id != p.id
      AND o.department != p.department
      AND o.status NOT IN ('DRAFT', 'COMPLETED', 'REJECTED')
      AND o.start_date <= p.end_date AND o.end_date >= p.start_date
    WHERE p.id = :projectId
      AND NOT EXISTS (
        SELECT 1
        FROM project_conflicts mine
        JOIN project_conflicts theirs ON theirs.conflict_id = mine.conflict_id
        JOIN conflicts c ON c.id = mine.conflict_id
        WHERE mine.project_id = p.id AND theirs.project_id = o.id AND c.status != 'RESOLVED'
      )
  `, options);

  const conflicts = [];
  for (const other of others) {
    const found = classifyConflict(project, other);
    if (!found) continue;
    conflicts.push({
      conflictType: found.type,
      conflictScore: found.score,
      riskLevel: scoreToRisk(found.score),
      departmentsInvolved: [project.department, other.department],
      suggestedActions: buildSuggestedActions(found.type, project, other),
      locationDescription: project.address || project.road_name || 'Unknown location',
      roadName: project.road_name || other.road_name || '',
      involvedProjectIds: [projectId, other.id],
    });
  }
  return conflicts;
}

/**
 * Check a project for conflicts, save any that are new and tell the departments involved.
 */
async function checkForConflicts(project, transaction) {
  // One check at a time: otherwise two clashing projects saved at the same moment
  // would each be invisible to the other.
  await sequelize.query("SELECT pg_advisory_xact_lock(hashtext('conflict-detection'))", { transaction });

  const conflicts = await saveConflicts(await detectConflicts(project.id, transaction), transaction);
  for (const conflict of conflicts) {
    await notificationService.notifyConflictDetected(project, conflict, transaction);
  }
  return conflicts;
}

/**
 * Save detected conflicts to the database.
 * Creates conflict rows and project_conflicts join entries.
 */
async function saveConflicts(conflicts, transaction) {
  const savedConflicts = [];

  for (const c of conflicts) {
    const conflict = await Conflict.create({
      conflict_type: c.conflictType,
      conflict_score: c.conflictScore,
      risk_level: c.riskLevel,
      status: 'OPEN',
      departments_involved: c.departmentsInvolved,
      suggested_actions: c.suggestedActions,
      location_description: c.locationDescription,
      road_name: c.roadName,
      detected_at: new Date(),
    }, { transaction });

    // Create join table entries
    for (const pid of c.involvedProjectIds) {
      await sequelize.query(
        `INSERT INTO project_conflicts (project_id, conflict_id) VALUES (:pid, :cid) ON CONFLICT DO NOTHING`,
        { replacements: { pid, cid: conflict.id }, transaction }
      );
    }

    savedConflicts.push(conflict);
  }

  return savedConflicts;
}

module.exports = { checkForConflicts, detectConflicts, isSameRoad, scoreToRisk };
