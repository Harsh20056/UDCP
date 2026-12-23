// The demo logins are public, so anyone can use them. These accounts can't be stopped, moved
// to another role or given a new password: one visitor would lock everybody else out.
const DEMO_EMAILS = [
  'admin@udcp.gov',
  'approver@udcp.gov',
  'engineer@udcp.gov',
  'citizen@udcp.gov',
  'planner@udcp.gov',
  'planner.water@udcp.gov',
  'planner.pwd@udcp.gov',
  'planner.electricity@udcp.gov',
  'planner.telecom@udcp.gov',
];

const isDemoAccount = (user) => DEMO_EMAILS.includes(user.email);

module.exports = { DEMO_EMAILS, isDemoAccount };
