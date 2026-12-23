const { Approval, Project, ProjectTimeline, User } = require('../models');
const { decideApproval } = require('../services/workflow.service');

async function list(req, res, next) {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status.toUpperCase();

    const approvals = await Approval.findAll({
      where,
      include: [{
        model: Project,
        attributes: ['id', 'name', 'department', 'priority', 'status'],
      },
      { model: User, as: 'submitter', attributes: ['name'] },
      { model: User, as: 'reviewer', attributes: ['name'] }],
      order: [['created_at', 'DESC']],
    });

    const timeline = await ProjectTimeline.findAll({
      where: { project_id: approvals.map(a => a.project_id) },
      order: [['created_at', 'ASC']],
      raw: true,
    });
    const historyByProject = {};
    for (const h of timeline) {
      (historyByProject[h.project_id] ||= []).push({
        stage: h.stage,
        actor: h.actor,
        action: h.action,
        timestamp: h.created_at,
        comment: h.comment,
      });
    }

    // Format to match frontend mock shape
    const data = approvals.map(a => {
      const aj = a.toJSON();
      return {
        id: aj.id,
        projectId: aj.project_id,
        projectName: aj.Project ? aj.Project.name : '',
        department: aj.Project ? aj.Project.department : '',
        status: aj.status,
        priority: aj.Project ? aj.Project.priority : '',
        submittedBy: aj.submitted_by,
        submittedByName: aj.submitter ? aj.submitter.name : null,
        submittedAt: aj.submitted_at,
        reviewedBy: aj.reviewed_by,
        reviewedByName: aj.reviewer ? aj.reviewer.name : null,
        reviewedAt: aj.reviewed_at,
        comment: aj.comment,
        currentStage: aj.Project ? aj.Project.status : '',
        history: historyByProject[aj.project_id] || [],
      };
    });

    return res.json({ data, total: data.length });
  } catch (err) {
    next(err);
  }
}

function decide(decision) {
  return async (req, res, next) => {
    try {
      const { projectId } = req.params;
      const { approval, project } = await decideApproval(projectId, decision, req.user, req.body.comment);

      const history = await ProjectTimeline.findAll({
        where: { project_id: projectId },
        order: [['created_at', 'ASC']],
        raw: true,
      });

      // Return approval shape matching frontend mock
      return res.json({
        id: approval.id,
        projectId: approval.project_id,
        projectName: project.name,
        department: project.department,
        status: decision,
        priority: project.priority,
        submittedBy: approval.submitted_by,
        submittedAt: approval.submitted_at,
        reviewedBy: req.user.id,
        reviewedAt: approval.reviewed_at,
        comment: approval.comment,
        currentStage: decision,
        history: history.map(h => ({
          stage: h.stage,
          actor: h.actor,
          action: h.action,
          timestamp: h.created_at,
          comment: h.comment,
        })),
      });
    } catch (err) {
      next(err);
    }
  };
}

const approve = decide('APPROVED');
const reject = decide('REJECTED');

async function getHistory(req, res, next) {
  try {
    const { projectId } = req.params;
    const history = await ProjectTimeline.findAll({
      where: { project_id: projectId },
      order: [['created_at', 'ASC']],
      raw: true,
    });

    // Match mock: returns array directly
    return res.json(history.map(h => ({
      stage: h.stage,
      actor: h.actor,
      action: h.action,
      timestamp: h.created_at,
      comment: h.comment,
    })));
  } catch (err) {
    next(err);
  }
}

module.exports = { list, approve, reject, getHistory };
