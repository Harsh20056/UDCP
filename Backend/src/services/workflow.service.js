const { Approval, Project, ProjectTimeline, AuditLog, sequelize } = require('../models');
const { STATUS_TRANSITIONS } = require('../config/constants');
const { checkForConflicts } = require('./conflictDetection.service');
const notificationService = require('./notification.service');
const { can } = require('../utils/permissions');

const refuse = (statusCode, message) => Object.assign(new Error(message), { statusCode });

/**
 * Transition a project's status following the state machine.
 * Wrapped in a transaction: update project, insert timeline entry, audit log, notify.
 *
 * @param {string} projectId
 * @param {string} newStatus
 * @param {object} user - The user performing the transition
 * @param {string} [comment]
 * @param {object} [outerTransaction] - Join this transaction instead of starting one
 * @returns {object} Updated project
 */
async function transitionStatus(projectId, newStatus, user, comment = null, outerTransaction = null) {
  const run = async (transaction) => {
    const project = await Project.findByPk(projectId, { lock: transaction.LOCK.UPDATE, transaction });
    if (!project) {
      const err = new Error('Project not found');
      err.statusCode = 404;
      throw err;
    }

    const currentStatus = project.status;
    const allowed = STATUS_TRANSITIONS[currentStatus];
    if (!allowed || !allowed.includes(newStatus)) {
      const err = new Error(`Invalid transition from ${currentStatus} to ${newStatus}`);
      err.statusCode = 400;
      throw err;
    }

    const beforeState = project.toJSON();

    // 1. Update project status
    project.status = newStatus;
    if (newStatus === 'COMPLETED') project.progress_percent = 100;
    await project.save({ transaction });

    // 2. Insert timeline entry
    await ProjectTimeline.create({
      project_id: projectId,
      stage: newStatus,
      actor: user ? user.name : 'System',
      action: getActionLabel(newStatus),
      comment,
      changed_by_id: user ? user.id : null,
    }, { transaction });

    // 3. Insert audit log
    await AuditLog.create({
      user_id: user ? user.id : null,
      action: `PROJECT_STATUS_${newStatus}`,
      target_type: 'project',
      target_id: projectId,
      details: `Status changed from ${currentStatus} to ${newStatus}: ${project.name}`,
      before_state: beforeState,
      after_state: project.toJSON(),
    }, { transaction });

    // 4. Create notifications
    try {
      await notificationService.notifyStatusChange(project, currentStatus, newStatus, user, transaction);
    } catch (e) {
      console.error('Notification error (non-fatal):', e.message);
    }

    // 5. Look for conflicts. Rejected projects and drafts are not checked, so do it when they are sent in.
    if (['SUBMITTED', 'CONFLICT_ANALYSIS'].includes(newStatus)) {
      await checkForConflicts(project, transaction);
    }

    return project.toJSON();
  };

  return outerTransaction ? run(outerTransaction) : sequelize.transaction(run);
}

/**
 * Approve or reject a project that is waiting for a decision.
 * The project is locked, so of two decisions at once only the first counts and nothing
 * can change while deciding. A project changed since the approver loaded it is refused.
 *
 * @param {'APPROVED'|'REJECTED'} decision
 * @returns {{ approval: object, project: object }}
 */
async function decideApproval(projectId, decision, user, { comment, projectUpdatedAt }) {
  return sequelize.transaction(async (transaction) => {
    const current = await Project.findByPk(projectId, {
      attributes: ['id', 'updatedAt'],
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const approval = current && await Approval.findOne({ where: { project_id: projectId }, transaction });
    if (!approval) {
      const err = new Error('Approval not found');
      err.statusCode = 404;
      throw err;
    }
    if (approval.status !== 'PENDING') {
      const err = new Error(`This project has already been ${approval.status.toLowerCase()}.`);
      err.statusCode = 409;
      throw err;
    }

    if (approval.escalated_at && !can(user, 'approval:decide:escalated')) {
      const err = new Error('This project was escalated to the Board, so only an administrator can decide on it.');
      err.statusCode = 403;
      throw err;
    }

    if (current.updatedAt.getTime() !== Date.parse(projectUpdatedAt)) {
      const err = new Error('This project was changed after you opened this page. Please check the new details before deciding.');
      err.statusCode = 409;
      throw err;
    }

    approval.status = decision;
    approval.reviewed_by = user.id;
    approval.reviewed_at = new Date();
    approval.comment = comment || null;
    await approval.save({ transaction });

    const project = await transitionStatus(projectId, decision, user, comment, transaction);

    await AuditLog.create({
      user_id: user.id,
      action: `PROJECT_${decision}`,
      target_type: 'project',
      target_id: projectId,
      details: decision === 'REJECTED' ? `Rejected ${project.name}: ${comment}` : `Approved ${project.name}`,
    }, { transaction });

    return { approval, project };
  });
}

/** Lock a project for a change and check the user may still make it. */
async function lockProject(projectId, user, action, transaction) {
  const project = await Project.findByPk(projectId, { lock: transaction.LOCK.UPDATE, transaction });
  if (!project) throw refuse(404, 'Project not found');
  if (!can(user, action, { project })) throw refuse(403, 'You can no longer change this project. Please refresh the page.');
  return project;
}

/** Send a draft or rejected project in for approval, again if needed. */
async function submitProject(projectId, user) {
  return sequelize.transaction(async (transaction) => {
    const project = await lockProject(projectId, user, 'project:edit', transaction);
    if (!['DRAFT', 'REJECTED'].includes(project.status)) {
      throw refuse(409, 'This project has already been sent for approval.');
    }

    // One approval per project: earlier decisions stay in the project's timeline
    const request = {
      status: 'PENDING',
      submitted_by: user.id,
      submitted_at: new Date(),
      reviewed_by: null,
      reviewed_at: null,
      comment: null,
      escalated_at: null,
      escalated_by: null,
      escalation_note: null,
    };
    const approval = await Approval.findOne({ where: { project_id: projectId }, transaction });
    if (approval) await approval.update(request, { transaction });
    else await Approval.create({ project_id: projectId, ...request }, { transaction });

    await transitionStatus(projectId, 'SUBMITTED', user, null, transaction);
  });
}

/** Move an approved project on: scheduled, in progress, completed. */
async function advanceProject(projectId, newStatus, user, comment) {
  return sequelize.transaction(async (transaction) => {
    const project = await lockProject(projectId, user, 'project:edit:status', transaction);
    if (!STATUS_TRANSITIONS[project.status].includes(newStatus)) {
      throw refuse(409, 'This project is not at the right stage for that. Please refresh the page.');
    }
    await transitionStatus(projectId, newStatus, user, comment, transaction);
  });
}

/** Record how far the work is and what it has cost so far. */
async function updateProgress(projectId, { progressPercent, budgetUtilized, comment }, user) {
  return sequelize.transaction(async (transaction) => {
    const project = await lockProject(projectId, user, 'project:edit:status', transaction);
    if (!['IN_PROGRESS', 'COMPLETED'].includes(project.status)) {
      throw refuse(409, 'Progress can only be updated once work has started.');
    }
    // Final bills can still come in, but finished work stays finished
    if (project.status === 'COMPLETED' && progressPercent !== undefined && progressPercent !== 100) {
      throw refuse(409, 'This project is completed, so its progress stays at 100%.');
    }

    const before = { progress_percent: project.progress_percent, budget_utilized: Number(project.budget_utilized) };
    const after = {
      progress_percent: progressPercent ?? before.progress_percent,
      budget_utilized: budgetUtilized ?? before.budget_utilized,
    };
    const parts = [];
    if (after.progress_percent !== before.progress_percent) parts.push(`progress from ${before.progress_percent}% to ${after.progress_percent}%`);
    if (after.budget_utilized !== before.budget_utilized) parts.push(`spending from ₹${before.budget_utilized} to ₹${after.budget_utilized}`);
    if (parts.length === 0) return;

    await project.update(after, { transaction });
    await ProjectTimeline.create({
      project_id: projectId,
      stage: project.status,
      actor: user.name,
      action: `Updated ${parts.join(' and ')}`,
      comment: comment || null,
      changed_by_id: user.id,
    }, { transaction });
    await AuditLog.create({
      user_id: user.id,
      action: 'PROJECT_PROGRESS_UPDATED',
      target_type: 'project',
      target_id: projectId,
      details: `${project.name}: changed ${parts.join(' and ')}`,
      before_state: before,
      after_state: after,
    }, { transaction });
  });
}

/** Hand a waiting project to the Board, so only an administrator can decide on it. */
async function escalateApproval(projectId, user, note) {
  return sequelize.transaction(async (transaction) => {
    const project = await Project.findByPk(projectId, { lock: transaction.LOCK.UPDATE, transaction });
    const approval = project && await Approval.findOne({ where: { project_id: projectId }, transaction });
    if (!approval) throw refuse(404, 'Approval not found');
    if (approval.status !== 'PENDING') throw refuse(409, `This project has already been ${approval.status.toLowerCase()}.`);
    if (approval.escalated_at) throw refuse(409, 'This project has already been escalated.');

    await approval.update({ escalated_at: new Date(), escalated_by: user.id, escalation_note: note }, { transaction });
    await ProjectTimeline.create({
      project_id: projectId,
      stage: project.status,
      actor: user.name,
      action: 'Escalated to the Board',
      comment: note,
      changed_by_id: user.id,
    }, { transaction });
    await AuditLog.create({
      user_id: user.id,
      action: 'PROJECT_ESCALATED',
      target_type: 'project',
      target_id: projectId,
      details: `Escalated ${project.name} to the Board: ${note}`,
    }, { transaction });
    await notificationService.createNotification({
      type: 'PROJECT_SUBMITTED',
      title: `Escalated to the Board: ${project.name}`,
      message: `${user.name} asks for your decision: ${note}`,
      related_project_id: projectId,
      recipient_roles: ['admin'],
      is_read: false,
    }, transaction);
    return approval;
  });
}

function getActionLabel(status) {
  const labels = {
    DRAFT: 'Returned to draft',
    SUBMITTED: 'Submitted for review',
    CONFLICT_ANALYSIS: 'Conflict analysis started',
    DEPT_NOTIFIED: 'Departments notified',
    UNDER_REVIEW: 'Taken for review',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
    SCHEDULED: 'Scheduled',
    IN_PROGRESS: 'Work started',
    COMPLETED: 'Completed',
  };
  return labels[status] || status;
}

module.exports = { transitionStatus, decideApproval, submitProject, advanceProject, updateProgress, escalateApproval };
