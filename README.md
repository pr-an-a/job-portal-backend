# Job Portal Backend API

A REST API for a job portal, built with **Node.js, Express 5, MongoDB Atlas and Mongoose**.
It supports three roles (**Job Seeker**, **Employer** and **Admin**) with JWT authentication stored in an HTTP-only cookie.
This is a backend-only college mini project. There is no frontend, and every endpoint is tested with Postman and an automated test script.

---

## 1. Features

### Job Seeker
- Register, log in, log out
- View and update profile (phone, skills, education, experience) and change password
- Browse open jobs with search (keyword, location, employment type)
- Apply for a job with a cover letter and resume link (only once per job)
- Track own applications, including the full status history
- Withdraw an application while it is still `applied`

### Employer
- Register (with company name), log in, log out, update profile
- Create, update and delete **own** job postings
- View own jobs with the number of applicants for each
- View applicants for an own job
- Move applications through `reviewed → shortlisted → hired / rejected`

### Admin
- Created only with a secure command-line script (`npm run create-admin`); public registration can never create an admin
- View all users (filter by role), view one user
- Block / unblock users (blocked users are logged out immediately and cannot log in)
- Delete users (their jobs and applications are removed too)
- View and delete any job; view all applications
- Platform statistics

### Security
- Passwords hashed with **bcrypt** (never stored or returned in plain text)
- JWT in an **HTTP-only, SameSite=Strict** cookie (`secure` in production)
- **Role-based authorization** and **resource ownership checks**
- Input validation (hand-written validators + Mongoose schema rules)
- Duplicate application prevention (code check + unique database index)
- Correct HTTP status codes and a central error handler that never leaks internal errors
- Credentials only in `.env`, which git ignores

---

## 2. Tech Stack

| Purpose | Package |
|---|---|
| Runtime | Node.js 20.19+ |
| Web framework | express 5 |
| Database | MongoDB Atlas |
| ODM | mongoose 9 |
| Authentication | jsonwebtoken |
| Password hashing | bcryptjs |
| Cookies | cookie-parser |
| Environment variables | dotenv |
| Dev: auto-restart | nodemon |
| Dev: test database | mongodb-memory-server |

---

## 3. Folder Structure

```
job-portal-backend/
├── config/
│   └── db.js                    # MongoDB connection
├── controllers/                 # Request handling logic
│   ├── authController.js
│   ├── jobController.js
│   ├── applicationController.js
│   ├── employerController.js
│   └── adminController.js
├── middleware/
│   ├── protect.js               # Is the user logged in? (verifies JWT cookie)
│   ├── authorize.js             # Does the user have the right role?
│   ├── validateObjectId.js      # Is :id a valid MongoDB ID?
│   └── errorHandler.js          # 404 handler + central error handler
├── models/                      # Mongoose schemas
│   ├── User.js
│   ├── Job.js
│   └── Application.js
├── routes/                      # URL → middleware → controller
│   ├── authRoutes.js
│   ├── jobRoutes.js
│   ├── applicationRoutes.js
│   ├── employerRoutes.js
│   └── adminRoutes.js
├── scripts/
│   ├── createAdmin.js           # Secure admin creation (interactive)
│   └── seedData.js              # Sample data for testing
├── tests/
│   └── apiTest.js               # Automated end-to-end tests
├── utils/
│   ├── validators.js            # Input validation functions
│   └── sendToken.js             # Creates JWT + sets the cookie
├── postman/
│   └── JobPortal.postman_collection.json
├── app.js                       # Express app (middleware + routes)
├── server.js                    # Entry point: connect DB + start server
├── .env.example                 # Template for environment variables
├── .gitignore
├── package.json
├── PROJECT_CONTEXT.md
└── README.md
```

---

## 4. Installation (macOS)

### Prerequisites
- **Node.js 20.19 or newer**. Check with `node -v` in Terminal. Install the LTS version from <https://nodejs.org> if needed.
- A free **MongoDB Atlas** account: <https://www.mongodb.com/cloud/atlas>
- **Postman** (desktop app): <https://www.postman.com/downloads/>
- VS Code (recommended)

### Step 1: Get the project
Unzip the project (or clone it), then open Terminal **in the project folder**:
```bash
cd ~/Projects/job-portal-backend
```

### Step 2: Install dependencies
```bash
npm install
```
Expected: `added ... packages` and `found 0 vulnerabilities`. A `node_modules` folder appears.

### Step 3: Set up MongoDB Atlas
1. Log in to Atlas → **Create** a cluster → choose the free **M0** tier → Create.
2. **Database Access** → *Add New Database User* → choose a username and an auto-generated password → role *Read and write to any database*. Copy the password somewhere safe.
3. **Network Access** → *Add IP Address* → *Add Current IP Address*.
4. **Database** → *Connect* → *Drivers* → copy the connection string. It looks like:
   `mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

### Step 4: Create your `.env` file
```bash
cp .env.example .env
```
Generate a strong JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Open `.env` in VS Code and fill in:

| Variable | Example / meaning |
|---|---|
| `PORT` | `5000` |
| `MONGO_URI` | Your Atlas string with your username and password, and `job_portal` added as the database name: `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/job_portal?retryWrites=true&w=majority` |
| `JWT_SECRET` | The long random string from the command above |
| `JWT_EXPIRES_IN` | `1d` |
| `NODE_ENV` | `development` |

> ⚠️ Never share or commit `.env`. It is already listed in `.gitignore`.
> If your password contains special characters such as `@`, `:` or `/`, URL-encode them (for example `@` → `%40`).

### Step 5: Start the server
```bash
npm run dev
```
Expected output:
```
MongoDB connected: ac-xxxx-shard-00-01.xxxxx.mongodb.net
Server running at http://localhost:5000
```
Open <http://localhost:5000> in a browser. You should see `{"success":true,"message":"Job Portal API is running."}`.
Stop the server with **Ctrl + C**.

### Step 6: Create the admin account
In a **second Terminal tab** (Cmd + T), in the project folder:
```bash
npm run create-admin
```
Answer the prompts (the password is hidden while you type):
```
=== Create Admin Account ===
Admin name: Site Admin
Admin email: admin@jobportal.com
Admin password (min 8 characters, hidden):
Confirm password:
MongoDB connected: ...
Admin created successfully: admin@jobportal.com
```

### Step 7 (optional): Load sample data
```bash
npm run seed
```
This creates the following (it only ever deletes/recreates accounts ending in `@example.com`):

| Role | Email | Password |
|---|---|---|
| Employer | ravi.employer@example.com | Password@123 |
| Employer | priya.employer@example.com | Password@123 |
| Job Seeker | anil.seeker@example.com | Password@123 |
| Job Seeker | sneha.seeker@example.com | Password@123 |
| Job Seeker | kiran.seeker@example.com | Password@123 |

Plus 5 jobs (3 open, 1 closed, 1 expired) and 4 applications with different statuses.
These are **test passwords only**. The seed script refuses to run when `NODE_ENV=production`.

### Step 8: Run the automated tests
```bash
npm run test:api
```
The tests start their own temporary in-memory MongoDB, so **your Atlas data is never touched**.
The first run downloads MongoDB once (about 100 MB, so it may take a minute or two).
Expected ending:
```
==============================
Total: 135   Passed: 135   Failed: 0
==============================
```
(The exact total may differ slightly. What matters is `Failed: 0`.)

---

## 5. npm Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the server with Node |
| `npm run dev` | Start with nodemon (auto-restarts on file changes) |
| `npm run create-admin` | Create an admin account interactively |
| `npm run seed` | Insert sample data |
| `npm run test:api` | Run the automated end-to-end tests |

---

## 6. Database Schemas

### Relationships
```
User (employer) 1 ──── * Job            Job.employer        → User._id   (reference)
User (jobseeker) 1 ─── * Application    Application.applicant → User._id (reference)
Job 1 ──────────────── * Application    Application.job     → Job._id    (reference)
```
**References** are used when data is shared or grows independently (a job has many applications; a user has many jobs).
**Embedded documents** are used for small data that belongs to exactly one parent and is always read with it: education, experience, salary range and status history.

### User
| Field | Type | Rules |
|---|---|---|
| name | String | required, 2–50 chars |
| email | String | required, unique, lowercase, valid format |
| password | String | required, min 8, **bcrypt-hashed**, `select: false` |
| role | String | `jobseeker` \| `employer` \| `admin` (default `jobseeker`) |
| status | String | `active` \| `blocked` (default `active`) |
| phone | String | optional |
| skills | [String] | optional |
| education | [Embedded] | `{ institution, degree, year }` |
| experience | [Embedded] | `{ company, position, years }` |
| companyName | String | employers |
| createdAt / updatedAt | Date | automatic |

### Job
| Field | Type | Rules |
|---|---|---|
| title | String | required, 3–100 chars |
| companyName | String | required |
| description | String | required, 20–5000 chars |
| location | String | required |
| employmentType | String | `full-time` \| `part-time` \| `contract` \| `internship` |
| salaryRange | Embedded | `{ min, max, currency = "INR" }`, max ≥ min |
| requiredSkills | [String] | optional |
| experienceRequired | String | e.g. `"0-2 years"` (default `Fresher`) |
| applicationDeadline | Date | required, must be in the future when posted |
| status | String | `open` \| `closed` (default `open`) |
| employer | ObjectId → User | set from the logged-in employer |
| createdAt | Date | posted date (automatic) |

### Application
| Field | Type | Rules |
|---|---|---|
| job | ObjectId → Job | required |
| applicant | ObjectId → User | required |
| coverLetter | String | max 2000 chars |
| resumeLink | String | valid http(s) URL |
| status | String | `applied` \| `reviewed` \| `shortlisted` \| `rejected` \| `hired` |
| statusHistory | [Embedded] | `{ status, changedAt }`, starts with `applied` |
| createdAt | Date | applied date (automatic) |

**Unique index** `{ job: 1, applicant: 1 }` means a job seeker can apply to a job only once, even if two requests arrive at the same time.

---

## 7. API Documentation

**Base URL:** `http://localhost:5000/api`
**Auth:** after login/register the server sets a `token` cookie. Postman and browsers send it automatically.
**Response format:**
```json
{ "success": true, "message": "Job created.", "data": { } }
{ "success": false, "message": "Invalid input.", "errors": ["Title is required and must be 3-100 characters."] }
```

### Endpoint summary

| # | Method | Endpoint | Access |
|---|---|---|---|
| 1 | POST | `/auth/register` | Public |
| 2 | POST | `/auth/login` | Public |
| 3 | POST | `/auth/logout` | Public |
| 4 | GET | `/auth/me` | Logged in |
| 5 | PUT | `/auth/profile` | Logged in |
| 6 | PUT | `/auth/password` | Logged in |
| 7 | GET | `/jobs` | Public |
| 8 | GET | `/jobs/:id` | Public |
| 9 | POST | `/jobs` | Employer |
| 10 | PUT | `/jobs/:id` | Employer (owner) |
| 11 | DELETE | `/jobs/:id` | Employer (owner) |
| 12 | POST | `/jobs/:id/apply` | Job Seeker |
| 13 | GET | `/applications/my` | Job Seeker |
| 14 | GET | `/applications/:id` | Applicant, job owner or admin |
| 15 | DELETE | `/applications/:id` | Job Seeker (own, only while `applied`) |
| 16 | GET | `/employer/jobs` | Employer |
| 17 | GET | `/employer/jobs/:id/applications` | Employer (owner) |
| 18 | PATCH | `/employer/applications/:id/status` | Employer (owner of the job) |
| 19 | GET | `/admin/stats` | Admin |
| 20 | GET | `/admin/users?role=` | Admin |
| 21 | GET | `/admin/users/:id` | Admin |
| 22 | PATCH | `/admin/users/:id/status` | Admin |
| 23 | DELETE | `/admin/users/:id` | Admin |
| 24 | GET | `/admin/jobs` | Admin |
| 25 | DELETE | `/admin/jobs/:id` | Admin |
| 26 | GET | `/admin/applications` | Admin |

### Auth

**1. POST `/auth/register`**: register as job seeker (default) or employer, and log in.
```json
{ "name": "Anil Reddy", "email": "anil@example.com", "password": "Password@123", "role": "jobseeker" }
```
```json
{ "name": "Ravi Kumar", "email": "ravi@example.com", "password": "Password@123", "role": "employer", "companyName": "TechCorp" }
```
- `201` registered and the cookie is set · `400` invalid input or `role: "admin"` · `409` email already exists

**2. POST `/auth/login`**
```json
{ "email": "anil@example.com", "password": "Password@123" }
```
- `200` logged in and the cookie is set · `400` missing fields · `401` wrong email or password · `403` account blocked

**3. POST `/auth/logout`**: clears the cookie → `200`

**4. GET `/auth/me`**: current user's profile → `200` · `401` not logged in / invalid or expired token · `403` blocked

**5. PUT `/auth/profile`**: allowed fields: `name, phone, skills, education, experience` (+ `companyName` for employers). `role`, `status`, `email` and `password` are ignored.
```json
{
  "phone": "9876543210",
  "skills": ["Node.js", "MongoDB"],
  "education": [{ "institution": "JNTU Hyderabad", "degree": "B.Tech CSE", "year": 2026 }],
  "experience": [{ "company": "WebWorks", "position": "Intern", "years": 1 }]
}
```
- `200` updated · `400` invalid data or no allowed fields

**6. PUT `/auth/password`**
```json
{ "currentPassword": "Password@123", "newPassword": "NewPassword@123" }
```
- `200` changed · `400` new password too short or same as old · `401` current password wrong

### Jobs

**7. GET `/jobs`**: open jobs whose deadline has not passed, newest first.
Optional query: `keyword` (title, description, skills), `location`, `type` (`full-time`, `part-time`, `contract`, `internship`).
Example: `/jobs?keyword=node&location=hyderabad&type=full-time` → `200`

**8. GET `/jobs/:id`** → `200` · `400` invalid ID · `404` not found

**9. POST `/jobs`** (employer)
```json
{
  "title": "Backend Developer (Node.js)",
  "companyName": "TechCorp Solutions",
  "description": "Build and maintain REST APIs using Node.js, Express and MongoDB.",
  "location": "Hyderabad",
  "employmentType": "full-time",
  "salaryRange": { "min": 400000, "max": 700000, "currency": "INR" },
  "requiredSkills": ["Node.js", "Express", "MongoDB"],
  "experienceRequired": "0-2 years",
  "applicationDeadline": "2027-03-31"
}
```
- `201` created · `400` invalid input (e.g. past deadline, max < min) · `401` not logged in · `403` not an employer

**10. PUT `/jobs/:id`** (owner): send only the fields to change, e.g. `{ "status": "closed" }`
- `200` updated · `400` invalid input · `403` not the owner · `404` not found

**11. DELETE `/jobs/:id`** (owner): also deletes the job's applications → `200` · `403` · `404`

**12. POST `/jobs/:id/apply`** (job seeker): body is optional:
```json
{ "coverLetter": "I have built REST APIs with Express.", "resumeLink": "https://example.com/resume.pdf" }
```
- `201` applied · `400` job closed/expired or invalid input · `403` not a job seeker · `404` job not found · `409` already applied

### Applications

**13. GET `/applications/my`**: your applications with job details and status history → `200`

**14. GET `/applications/:id`**: visible to the applicant, the employer who owns the job, or an admin → `200` · `403` · `404`

**15. DELETE `/applications/:id`**: withdraw your own application while it is still `applied` → `200` · `400` already processed · `403` not yours · `404`

### Employer

**16. GET `/employer/jobs`**: your jobs, each with `applicantCount` → `200`

**17. GET `/employer/jobs/:id/applications`**: applicants with name, email, phone, skills, education, experience → `200` · `403` not your job · `404`

**18. PATCH `/employer/applications/:id/status`**
```json
{ "status": "shortlisted" }
```
Allowed: `reviewed`, `shortlisted`, `rejected`, `hired`. Each change is added to `statusHistory`.
- `200` updated · `400` invalid or unchanged status · `403` not your job · `404`

### Admin

**19. GET `/admin/stats`**: user counts by role, blocked users, total/open jobs, applications by status
**20. GET `/admin/users?role=employer`**: all users (role filter optional) → `200` · `400` invalid role
**21. GET `/admin/users/:id`** → `200` · `404`
**22. PATCH `/admin/users/:id/status`**: `{ "status": "blocked" }` or `{ "status": "active" }`
- `200` · `400` invalid status or acting on yourself · `403` target is an admin · `404`

**23. DELETE `/admin/users/:id`**: deleting an employer removes their jobs and those jobs' applications; deleting a job seeker removes their applications
- `200` · `400` deleting yourself · `403` target is an admin · `404`

**24. GET `/admin/jobs`**: all jobs, including closed and expired
**25. DELETE `/admin/jobs/:id`**: also deletes its applications → `200` · `404`
**26. GET `/admin/applications`**: all applications with job and applicant names

All admin routes return `401` when not logged in and `403` for non-admins.

---

## 8. HTTP Status Codes

| Code | Meaning in this API |
|---|---|
| 200 | Success |
| 201 | Created (register, new job, new application) |
| 400 | Invalid input, invalid ID, malformed JSON, business rule (e.g. job closed) |
| 401 | Not logged in, invalid/expired token, wrong credentials |
| 403 | Wrong role, not the owner, blocked account, acting on an admin |
| 404 | Resource or route not found |
| 409 | Duplicate email or duplicate application |
| 500 | Unexpected server error (details only logged on the server) |

---

## 9. Testing with Postman

1. Start the server: `npm run dev`.
2. Create an admin: `npm run create-admin`.
3. Postman → **Import** → choose `postman/JobPortal.postman_collection.json`.
4. Click the collection → **Variables** tab → in the **Current value** column fill `adminEmail` and `adminPassword` with the admin you created → **Save**.
   (Use *Current value*, not *Initial value*, so the password is never exported or shared.)
5. Click the collection → **Run** → **Run Job Portal Backend API**.
   The requests run in order: register → employer creates a job → public browsing → seeker applies → employer reviews → admin manages → logout & security checks.
6. Every request has automatic tests (status code + checks). All should be green.

The collection registers new users with unique emails every run, so you can run it as many times as you like.
Because Postman keeps **one cookie per server**, requests run as whoever logged in last. That's why each folder starts with a login.

---

## 10. How a Request Flows (viva notes)

```
Request
  → express.json() / cookieParser()        parse body and cookies
  → route (routes/*.js)                    match URL + method
  → protect                                verify JWT cookie, load user, block check
  → authorize("employer")                  role check
  → validateObjectId                       check :id format
  → controller (controllers/*.js)          validation, ownership check, business logic
  → model (models/*.js)                    Mongoose talks to MongoDB
  → JSON response
Errors anywhere → errorHandler.js → proper status code + message
```

**Common viva questions**
- *Why an HTTP-only cookie instead of localStorage?* JavaScript in the browser can't read it, so an XSS attack can't steal the token.
- *Why bcrypt?* It's a slow, salted hash. Even if the database leaks, the original passwords are very hard to recover.
- *Why load the user in `protect` on every request?* So a blocked or deleted user loses access immediately, not only when the token expires.
- *How are duplicate applications prevented?* A check in the controller returns 409, plus a unique compound index on `{job, applicant}` in MongoDB as a safety net.
- *How is ownership checked?* The controller compares `job.employer` with `req.user._id`. If they don't match, it returns 403.
- *Why can't anyone register as admin?* The validator only accepts `jobseeker` or `employer`. Admins are created by `scripts/createAdmin.js`, run by someone with server access.
- *Why `app.js` and `server.js` separately?* `app.js` only builds the app, so the tests can reuse it with a test database. `server.js` connects to Atlas and starts listening.
- *Why no try/catch in controllers?* Express 5 automatically forwards errors from async functions to the error handler.

---

## 11. Security Notes (ISO 27001 / GDPR-minded practices)
- Secrets live only in `.env` (git-ignored); `.env.example` has placeholders.
- Passwords are hashed, never logged, never returned.
- Only the fields needed are returned (e.g. employers see applicant contact and profile data only for their own jobs).
- Data minimisation: deleting a user also deletes their related data.
- For a real deployment you would add HTTPS (`NODE_ENV=production` makes the cookie `secure`), rate limiting on login, access logging/audit trails, and restricted Atlas network access instead of "anywhere".

---

## 12. Project Status
See `PROJECT_CONTEXT.md` for completed features, pending tasks and implementation decisions.
