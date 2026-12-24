<div align="center">

# 🏙️ UDCP

### Unified Department Coordination Platform

**One City. One Platform. One Plan.**

A full-stack web app that warns city departments *before* they dig up the same road twice.

### [🚀 Try the live demo](https://udcp-bhopal.vercel.app)

Click any demo account on the [login page](https://udcp-bhopal.vercel.app/login) to look around. No sign-up needed.<br>
<sub>It runs on free hosting, so the first visit after a quiet period can take up to a minute.</sub>

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0F172A?logo=tailwindcss&logoColor=38BDF8)
![Node.js](https://img.shields.io/badge/Node.js-215732?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_+_PostGIS-4169E1?logo=postgresql&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=white)

[The problem](#-the-problem) · [Screenshots](#-screenshots) · [How it works](#-how-it-works) · [Engineering highlights](#-engineering-highlights) · [Run it](#-run-it-yourself)

<img src="docs/screenshots/landing.png" alt="UDCP landing page with the headline One City, One Platform, One Plan" width="900">

</div>

---

## 🚧 The problem

The roads department resurfaces a street. Weeks later the water department digs it up for a pipe, and then the telecom team digs it up again for cable. The city pays more than once, and residents live with the closures.

It happens because each department plans on its own and can't easily see what the others have planned.

## 💡 The solution

UDCP puts every department's projects on **one shared map**. When a planner submits a project, the platform compares it with the other departments' work, scores each clash out of 100 and tells the departments involved, while the plans can still change.

It was built for a hackathon in Bhopal, India, and then developed further into a tested, secured application.

| For | What they get |
| :--- | :--- |
| 🏛️ **City administrators** | One dashboard for all departments, staff management and an activity log |
| 📐 **Department planners** | Clash warnings on submission, and feedback from citizens about their projects |
| ✅ **Approvers** | A review queue where they approve, reject with a reason, or escalate |
| 👷 **Field engineers** | A simple way to report progress and spending |
| 👥 **Citizens** | A public portal showing current works and closures, with no login needed |

---

## 📸 Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/map.png" alt="Map of Bhopal with projects and clash zones"><br><b>Live map</b>: every project in Bhopal, with clash zones in red</td>
    <td width="50%"><img src="docs/screenshots/conflict.png" alt="Details of a clash between three departments"><br><b>Clash details</b>: the score, the projects involved and what to do next</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/dashboard.png" alt="Operations dashboard"><br><b>Dashboard</b>: what needs attention today</td>
    <td><img src="docs/screenshots/approvals.png" alt="List of projects waiting for approval"><br><b>Approvals</b>: review, comment and decide</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/analytics.png" alt="Charts of completion, clashes and budgets"><br><b>Analytics</b>: completion, clashes and budgets</td>
    <td><img src="docs/screenshots/citizen.png" alt="Public citizen portal"><br><b>Citizen portal</b>: open to everyone</td>
  </tr>
</table>

<div align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Dashboard on a phone" width="240">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-conflicts.png" alt="Clash list on a phone" width="240">
  <br><b>Works on phones too</b>, and every page has a light and a dark mode
</div>

---

## 🔍 How it works

### From idea to finished road

```mermaid
flowchart LR
    A[Planner submits<br/>a project] --> B{Automatic<br/>clash check}
    B -->|clash found| C[Departments<br/>are notified]
    B -->|no clash| D[Approver reviews]
    C --> D
    D -->|approved| E[Scheduled]
    D -->|rejected| A
    D -->|escalated| F[Admin decides]
    F -->|approved| E
    F -->|rejected| A
    E --> G[In progress] --> H[Completed]
```

### How a clash is found

Two projects are compared when they belong to **different departments** and their **dates overlap**. PostGIS measures the real distance between them:

| What the platform finds | Score | Risk |
| :--- | :---: | :--- |
| Both are on the same road | 85–100 | 🔴 Critical |
| Within 150 m of each other | 60–85 | 🟠 High (critical at 85) |
| Within 750 m of each other | 30–60 | 🟡 Medium (high at 60) |

Closer projects score higher. On the same road, a longer overlap in dates scores higher.

### Architecture

```mermaid
flowchart LR
    U([Staff and citizens]) --> W[React website]
    W -->|REST API| S[Express server]
    S -->|live notifications| W
    S --> R[Permissions<br/>and validation]
    R --> L[Business logic]
    L --> D[(PostgreSQL<br/>+ PostGIS)]
```

---

## 🧠 Engineering highlights

The parts that took the most thought:

- **Simultaneous requests are safe.** If two clashing projects are submitted at the same moment, neither check would normally see the other. A database lock runs the checks one at a time, so the clash is still found.
- **Approvers approve what they actually read.** If a project is edited while someone is reviewing it, their decision is refused until they have seen the new version.
- **Permissions are enforced on the server.** There are five roles with department-level rules. The website uses the same rules to decide what to show, and a test fails if the two ever differ.
- **Notifications arrive live.** They are sent only after the change is saved, and the website falls back to checking regularly if the connection drops.
- **The first download is 60% smaller.** Splitting the JavaScript by page cut it from 466 KB to 187 KB compressed. Charts and maps load only where they are used.
- **Accessibility is measured.** The landing page scores 100 for Accessibility, Best Practices and SEO in Lighthouse, tested locally on a production build.

### 🔒 Security

- Passwords are hashed with bcrypt, and common passwords are refused
- Logins use an HttpOnly, SameSite cookie, so page scripts can't read them. They end on logout or a password change
- All incoming data is validated with Zod
- Login, sign-up, feedback and other sensitive actions are rate limited
- Strict security headers, including a Content Security Policy
- New staff accounts need an admin's approval, and important actions are recorded in an activity log

### 🧪 Tests

The tests start the real server on a temporary database. They cover the project life cycle, escalation, permissions, feedback, staff accounts and passwords, and the scoring rules.

---

## 🛠️ Tech stack

| Layer | Tools |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS, React Router, React Hook Form, Leaflet, Recharts, Framer Motion |
| **Backend** | Node.js, Express 5, Sequelize, Socket.IO, Zod, JSON Web Tokens |
| **Database** | PostgreSQL with PostGIS |
| **Hosting** | Vercel (website), Render (server), Neon (database) |

---

## 🚀 Run it yourself

You need [Node.js](https://nodejs.org) 20.19 or newer (22.12 or newer if you use version 22).

### Quick look, no database needed

```bash
git clone https://github.com/Harsh20056/UDCP.git
cd UDCP/Frontend
npm install
cp .env.example .env
```

Set `VITE_USE_MOCK=true` in `.env`, run `npm run dev` and open <http://localhost:5173>. The website then runs on built-in sample data. Click one of the demo accounts on the login page to look around.

### Full setup

**1. Database.** Install [PostgreSQL](https://www.postgresql.org/download/) 16 or newer with the [PostGIS](https://postgis.net/documentation/getting_started/) extension. Then run this in `psql`:

```sql
CREATE DATABASE udcp_db;
\c udcp_db
CREATE EXTENSION IF NOT EXISTS postgis;
```

**2. Server.** From the project folder:

```bash
cd Backend
npm install
cp .env.example .env
```

In `.env`, set `DATABASE_URL` to your database and `JWT_SECRET` to a new secret. The file explains both, and the server won't start with the example secret. Then:

```bash
npm run migrate   # creates the tables
npm run seed      # adds the demo data
npm run dev       # starts http://localhost:5000
```

**3. Website.** In a second terminal, from the project folder:

```bash
cd Frontend
npm install
cp .env.example .env
npm run dev       # starts http://localhost:5173
```

If you did the quick look first, set `VITE_USE_MOCK` back to `false`.

### 🔑 Demo accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@udcp.gov` | `Admin@123` |
| **Approver** | `approver@udcp.gov` | `Staff@123` |
| **Planner, roads (PWD)** | `planner.pwd@udcp.gov` | `Staff@123` |
| **Planner, water** | `planner.water@udcp.gov` | `Staff@123` |
| **Field engineer, water** | `engineer@udcp.gov` | `Staff@123` |
| **Citizen** | `citizen@udcp.gov` | `Citizen@123` |

They are shared on purpose, so nobody can lock them, change their role or change their password. All names, projects and figures are made-up demo data.

**Try this:** log in as the roads planner and submit a project on *Kolar Road* with dates that overlap the water department's sewer upgrade there. The clash appears straight away.

### Useful commands

Run these in `Backend`:

| Command | What it does |
| :--- | :--- |
| `npm test` | Runs the tests on a temporary database. PostgreSQL must be running |
| `npm run migrate` | Updates an existing database after pulling new code |
| `npm run reset` | ⚠️ **Deletes everything**, then adds fresh demo data |

<details>
<summary><b>☁️ Deploying to Neon, Render and Vercel</b></summary>

1. **Neon:** create a database in **Singapore** (the region `render.yaml` uses) and copy its **direct** connection string (turn connection pooling off, so the host has no `-pooler`). End it with `?sslmode=verify-full`.
2. **Render:** create the server from `render.yaml` (New > Blueprint). Set `DATABASE_URL` to the Neon string, `CLIENT_URL` to the website's address and `PROXY_KEY` to a random key of at least 32 letters and digits. The server only answers requests that carry this key. The tables are created during the build.
3. **Vercel:** in the project's settings, add `BACKEND_URL` (the server's address) and `PROXY_KEY` (the same key as on Render), then deploy the `Frontend` folder. Vercel forwards `/api` to the server, which the login cookie needs.
4. **Demo data (optional):** run `npm run seed` in `Backend` with `DATABASE_URL` set to the Neon string.
5. **Check visitor addresses:** enter a wrong password on the live site, then open the activity log as admin. It must show the first half of your own address. If not, change `TRUST_PROXY` on Render, otherwise visitors share login limits.
6. **Visit statistics (optional):** set `VITE_GA_ID` in Vercel to a Google Analytics ID (`G-...`). Visitors are asked first, and no names, emails or searches are sent.

</details>

<details>
<summary><b>📁 Project structure</b></summary>

```
UDCP/
├── Backend/
│   ├── server.js            # Starts the server
│   ├── tests/               # Automatic tests
│   └── src/
│       ├── routes/          # API addresses and who may use them
│       ├── middlewares/     # Login, permissions, limits, errors
│       ├── validators/      # Rules for incoming data
│       ├── controllers/     # Request handling
│       ├── services/        # Business logic, including clash detection
│       ├── models/          # Database tables
│       ├── migrations/      # Database changes
│       ├── seeders/         # Demo data
│       ├── sockets/         # Live notifications
│       ├── config/          # Settings and constants
│       └── utils/           # Small helpers
├── Frontend/
│   ├── vercel.mjs           # Forwarding and security headers
│   └── src/
│       ├── pages/           # One folder per section
│       ├── components/      # Reusable parts
│       ├── layouts/         # Page frames, sidebar, top bar
│       ├── routes/          # Page addresses and access
│       ├── context/         # Shared state: login, theme, notifications
│       ├── hooks/           # Shortcuts to the shared state
│       ├── api/             # Calls to the server, and sample data
│       ├── config/          # Settings, constants, menu
│       └── utils/           # Small helpers
├── docs/screenshots/        # Images in this file
└── render.yaml              # Server setup for Render
```

</details>

---

## 👋 About

Created by **Harsh Shrivastava** · [GitHub](https://github.com/Harsh20056)

UDCP is a demonstration project and not an official government service. Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

Licensed under the ISC License.
