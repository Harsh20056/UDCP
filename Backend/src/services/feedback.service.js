const { Feedback, Project, User, AuditLog, sequelize } = require('../models');
const { ROLES, PUBLIC_PROJECT_STATUSES, FEEDBACK_CATEGORIES } = require('../config/constants');
const { maskEmail, maskPhone } = require('../utils/privacy');
const { departmentScope } = require('../utils/access');
const notificationService = require('./notification.service');

const refuse = (statusCode, message) => Object.assign(new Error(message), { statusCode });

/** Save feedback and tell the admins, plus the planners of the department it is about. */
async function createFeedback(data) {
  return sequelize.transaction(async (transaction) => {
    const project = data.projectId
      ? await Project.findOne({
        where: { id: data.projectId, status: PUBLIC_PROJECT_STATUSES },
        attributes: ['id', 'name', 'department'],
        transaction,
      })
      : null;
    if (data.projectId && !project) throw refuse(400, 'This project could not be found. Please choose another one.');

    const feedback = await Feedback.create({
      project_id: project?.id ?? null,
      category: data.category,
      name: data.name || null,
      email: data.email || null,
      phone: data.phone || null,
      message: data.message,
    }, { transaction });

    await notificationService.createNotification({
      type: 'SYSTEM',
      title: `Citizen Feedback: ${project ? project.name : 'General'}`,
      message: `A citizen sent feedback (${FEEDBACK_CATEGORIES[data.category].toLowerCase()}). Read it on the Citizen Feedback page.`,
      related_project_id: project?.id ?? null,
      recipient_roles: project ? [ROLES.ADMIN, ROLES.DEPARTMENT_PLANNER] : [ROLES.ADMIN],
      recipient_departments: project ? [project.department] : [],
      is_read: false,
    }, transaction);

    return feedback;
  });
}

const withDetails = [
  { model: Project, as: 'project', attributes: ['id', 'name', 'department'] },
  { model: User, as: 'reviewer', attributes: ['name'] },
];

function format(f) {
  return {
    id: f.id,
    category: f.category,
    name: f.name,
    email: maskEmail(f.email),
    phone: maskPhone(f.phone),
    message: f.message,
    projectId: f.project?.id ?? null,
    projectName: f.project?.name ?? null,
    department: f.project?.department ?? null,
    createdAt: f.createdAt,
    reviewedAt: f.reviewed_at,
    reviewedByName: f.reviewer?.name ?? null,
  };
}

/** Planners only get feedback about their own department's projects. */
function visibleTo(user) {
  const scope = departmentScope(user);
  return scope === null ? {} : { '$project.department$': scope };
}

async function listFeedback({ status, page, limit }, user) {
  const where = visibleTo(user);
  if (status) where.reviewed_at = status === 'NEW' ? null : { [sequelize.Sequelize.Op.ne]: null };

  const { count, rows } = await Feedback.findAndCountAll({
    where,
    include: withDetails,
    order: [['created_at', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    subQuery: false,
  });
  return { data: rows.map(format), total: count, page, limit };
}

async function reviewFeedback(id, user) {
  const find = () => Feedback.findOne({ where: { id, ...visibleTo(user) }, include: withDetails });
  if (!(await find())) throw refuse(404, 'Feedback not found');

  // Of two people at once only the first counts
  const [count] = await Feedback.update(
    { reviewed_by: user.id, reviewed_at: new Date() },
    { where: { id, reviewed_at: null } }
  );
  if (!count) throw refuse(409, 'This feedback has already been reviewed.');

  await AuditLog.create({
    user_id: user.id,
    action: 'FEEDBACK_REVIEWED',
    target_type: 'feedback',
    target_id: id,
    details: 'Marked citizen feedback as reviewed',
  });
  return format(await find());
}

module.exports = { createFeedback, listFeedback, reviewFeedback };
