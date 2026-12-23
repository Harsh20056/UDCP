// Demo logins offered on the login page. They match the accounts in the backend seeder.
export const DEMO_CREDENTIALS = [
  { role: 'Admin',              email: 'admin@udcp.gov',    password: 'Admin@123',   description: 'Full system access, user management, audit logs' },
  { role: 'Water Planner',      email: 'planner.water@udcp.gov', password: 'Staff@123',   description: 'Create & manage Water Department projects' },
  { role: 'PWD Planner',        email: 'planner.pwd@udcp.gov', password: 'Staff@123',   description: 'Create & manage PWD projects' },
  { role: 'Electricity Planner',email: 'planner.electricity@udcp.gov', password: 'Staff@123',   description: 'Create & manage Electricity projects' },
  { role: 'Telecom Planner',    email: 'planner.telecom@udcp.gov', password: 'Staff@123',   description: 'Create & manage Telecom projects' },
  { role: 'Approver',           email: 'approver@udcp.gov', password: 'Staff@123',   description: 'Review & approve projects, resolve conflicts' },
  { role: 'Public Viewer',      email: 'citizen@udcp.gov',  password: 'Citizen@123', description: 'View public projects, submit citizen feedback' },
];
