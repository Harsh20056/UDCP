const { Approval, Project, ProjectTimeline, AuditLog, sequelize } = require('../models');
const { STATUS_TRANSITIONS } = require('../config/constants');
const { checkForConflicts } = require('./conflictDetection.service');
const notificationService = require('./notification.service');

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
    const project = await Project.findByPk(projectId, { transaction });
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
    project.updated_at = new Date();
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

    // 5. If transitioning to CONFLICT_ANALYSIS, run conflict detection
    if (newStatus === 'CONFLICT_ANALYSIS') {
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

module.exports = { transitionStatus, decideApproval };
