# Unified Department Coordination Platform (UDCP)

> The Unified Department Coordination Platform (UDCP) is a full-stack solution for streamlining inter-departmental collaboration and infrastructure planning. Built with React, Node.js, and PostGIS, it features spatial conflict detection, multi-tier approvals, role-based dashboards, and a citizen portal for public transparency.

## 🌟 Key Features
- **Spatial Conflict Detection:** Identify overlapping infrastructure projects across different departments using geospatial data (PostGIS).
- **Multi-tier Approvals:** Automated workflow for project submission, review, and approval.
- **Role-based Dashboards:** Custom views for Admins, Department Planners, Approvers, Field Engineers, and Citizens.
- **Real-time Notifications:** Instant alerts using Socket.io when conflicts arise or project statuses change.
- **Analytics & Audit Logs:** Track completion rates, budget utilization, and maintain a history of actions.
- **Citizen Portal:** A public-facing interface for citizens to view ongoing infrastructure projects and submit feedback.

## 🛠️ Tech Stack
- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js, Socket.io
- **Database:** PostgreSQL, PostGIS (for geospatial queries)
- **ORM:** Sequelize

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20.19 or newer (22.12 or newer if you use version 22)
- npm
- PostgreSQL (v16+) with **PostGIS extension** installed

---

### 1. Database Setup (PostGIS)

**Option A: Using Docker (Recommended for quick setup)**
```bash
docker run -d \
  --name udcp-postgres \
  -e POSTGRES_PASSWORD=your_password \
  -e POSTGRES_DB=udcp_db \
  -p 5432:5432 \
  postgis/postgis:16-3.4
```

**Option B: Local Installation**
1. Install PostgreSQL 16+ and the PostGIS extension.
2. Open your SQL terminal (psql) and run:
```sql
CREATE DATABASE udcp_db;
\c udcp_db
CREATE EXTENSION IF NOT EXISTS postgis;
```

---

### 2. Backend Setup

Open a terminal and navigate to the backend directory:
```bash
cd Backend
```

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment variables:**
```bash
cp .env.example .env
```
Open `.env` and set `DATABASE_URL` to your own Postgres login and `JWT_SECRET` to a new secret. The file explains each setting, and the server won't start with the example secret.

3. **Database Migration & Seeding:**
Run the following commands to set up the tables and populate demo data:
```bash
npm run migrate  # creates the tables
npm run seed     # adds the demo data
```

4. **Start the backend server:**
```bash
npm run dev
```
The server will be running at `http://localhost:5000`.

---

### 3. Frontend Setup

Open a new terminal window and navigate to the frontend directory:
```bash
cd Frontend
```

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment variables:**
```bash
cp .env.example .env
```
The defaults work as they are. Set `VITE_USE_MOCK=true` to try the website on sample data, without a backend.

3. **Start the frontend application:**
```bash
npm run dev
```
The app will be running at `http://localhost:5173`.

---

## ☁️ Deployment (Neon + Render + Vercel)

1. **Neon:** create a database and copy its **direct** connection string (turn connection pooling off, so the host has no `-pooler`). End it with `?sslmode=verify-full`.
2. **Render:** create the backend from `render.yaml` (New > Blueprint). Set `DATABASE_URL` to the Neon string and `CLIENT_URL` to the website's address. The tables are created during the build.
3. **Vercel:** in `Frontend/vercel.json`, replace `YOUR-BACKEND.onrender.com` with the backend's address, then deploy the `Frontend` folder. The website calls `/api` on its own address and Vercel forwards it, which the login cookie needs.
4. **Demo data (optional):** run `npm run seed` in `Backend` with `DATABASE_URL` set to the Neon string. Never run `npm run reset` on a database you want to keep: it deletes everything first.
5. **Check visitor addresses:** enter a wrong password on the live site, then look at the activity log as admin. It must show your own address. If not, change `TRUST_PROXY` on Render, otherwise visitors share login limits.

---

## 🔑 Demo Credentials
After `npm run seed` you can log in with these accounts. Most are also one click away on the login page.

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@udcp.gov` | `Admin@123` |
| **Planner (PWD)** | `planner@udcp.gov`, `planner.pwd@udcp.gov` | `Staff@123` |
| **Planner (Water)** | `planner.water@udcp.gov` | `Staff@123` |
| **Planner (Electricity)** | `planner.electricity@udcp.gov` | `Staff@123` |
| **Planner (Telecom)** | `planner.telecom@udcp.gov` | `Staff@123` |
| **Approver** | `approver@udcp.gov` | `Staff@123` |
| **Field Engineer (Water)** | `engineer@udcp.gov` | `Staff@123` |
| **Citizen** | `citizen@udcp.gov` | `Citizen@123` |
| **Waiting for approval** | `pending.planner@udcp.gov`, `pending.engineer@udcp.gov` | `Staff@123` |

The last two can log in once the admin approves them under Settings > Staff Management. The shared demo accounts can't be stopped, moved to another role or given a new password, because that would lock everyone else out.

### Running the tests
```bash
cd Backend
npm test
```
They start the server on their own temporary database, which is deleted afterwards. Your data is not touched. PostgreSQL has to be running on your computer.

To start over with fresh demo data, run `npm run reset` in `Backend`. **It deletes everything in the database first.**

### Calling the API directly
Login sets a cookie that lasts 8 hours. With cURL, save it and send it back:
```bash
curl -c cookies.txt -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@udcp.gov", "password": "Admin@123"}'

curl -b cookies.txt http://localhost:5000/api/projects
```

---

## 📁 Project Structure

```
UDCP/
├── Backend/                 # Express server
│   ├── server.js            # Starts the server
│   ├── tests/               # Automatic tests (npm test)
│   ├── .env.example         # Settings to copy to .env
│   └── src/
│       ├── app.js           # Express setup
│       ├── config/          # Settings and constants
│       ├── routes/          # API addresses and who may use them
│       ├── middlewares/     # Login, permissions, limits, errors
│       ├── validators/      # Rules for incoming data
│       ├── controllers/     # Request handling
│       ├── services/        # Business logic
│       ├── models/          # Database tables
│       ├── migrations/      # Database changes
│       ├── seeders/         # Demo data
│       ├── sockets/         # Live notifications
│       └── utils/           # Small helpers
├── Frontend/                # React website (Vite)
│   ├── .env.example         # Settings to copy to .env
│   ├── vercel.json          # Vercel: forwarding and security headers
│   ├── public/              # Favicon
│   └── src/
│       ├── api/             # Calls to the server, and sample data (mock)
│       ├── components/      # Reusable parts
│       ├── config/          # Settings, constants, menu
│       ├── context/         # Shared state (login, theme, notifications)
│       ├── hooks/           # Shortcuts to the shared state
│       ├── layouts/         # Page frames, sidebar, top bar
│       ├── pages/           # One folder per section
│       ├── routes/          # Page addresses and access
│       └── utils/           # Small helpers
├── render.yaml              # Render: backend setup
└── README.md
```

## 📝 License
This project is licensed under the ISC License.
