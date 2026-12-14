# PROJECT_CONTEXT: Job Portal Backend

Living record of what has been built, what is pending and why things were done this way.
Update this file whenever a feature is added or a decision changes.

## Completed features
- [x] Project scaffold: Express 5 + Mongoose 9, CommonJS, `app.js` / `server.js` split
- [x] Models: User (embedded education/experience), Job (embedded salaryRange), Application (embedded statusHistory, unique {job, applicant} index)
- [x] Middleware: `protect` (JWT cookie + DB user + blocked check), `authorize(...roles)`, `validateObjectId`, central `errorHandler` + 404
- [x] Auth: register (jobseeker/employer only), login, logout, me, update profile (whitelisted fields), change password
- [x] Jobs: public list with filters (open + not expired), get by id, employer create/update/delete own jobs (cascade delete applications)
- [x] Applications: apply (open + before deadline + no duplicates), my applications, view one (applicant/owner/admin), withdraw (only while `applied`)
- [x] Employer: own jobs with applicant count, applicants per job, update application status with history
- [x] Admin: list/filter users, view user, block/unblock, delete user (cascade), list/delete jobs, list applications, stats; cannot act on self or other admins
- [x] `scripts/createAdmin.js`: interactive, hidden password input, no credentials in files
- [x] `scripts/seedData.js`: sample employers, seekers, jobs (open/closed/expired) and applications; touches only `@example.com` data; refuses in production
- [x] `tests/apiTest.js`: 135 automated checks on an in-memory MongoDB (success, 400/401/403/404/409, ownership, cascade, cookie flags, password hashing)
- [x] Postman collection (64 requests, 7 folders, auto-saved IDs and status-code tests)
- [x] README.md with installation, API docs, schemas, viva notes
- [x] `.env.example`, `.gitignore`

## Verification status
- [x] All files pass a Node syntax check; models and validators were checked offline
- [x] Routes that don't need the database were smoke-tested (health, 404, malformed JSON, admin-registration block, 401 without/invalid token, 400 invalid ID)
- [ ] **Full automated test run (`npm run test:api`)**: pending. It must run on the developer's Mac, because the build environment could not download MongoDB
- [ ] Manual run against MongoDB Atlas + Postman Collection Runner

## Pending tasks
1. Copy the project to the Mac, run `npm install`
2. Create `.env` from `.env.example` with the Atlas URI and a generated JWT secret
3. `npm run test:api` → expect `Failed: 0` (fix anything that fails)
4. `npm run dev`, `npm run create-admin`, `npm run seed`
5. Import the Postman collection, set adminEmail/adminPassword (Current value), run the collection
6. `git init`, check `git status` doesn't list `.env`, first commit

## Implementation decisions
| Decision | Reason |
|---|---|
| Express 5 | Async errors go to the error handler automatically, so controllers need no try/catch |
| Single `users` collection with a `role` field | Simpler than three collections; roles share login logic |
| `protect` loads the user from the DB every request | Blocked/deleted users lose access instantly |
| JWT payload is only `{ id }` | The role is always read fresh from the DB, never trusted from the token |
| Cookie `httpOnly`, `sameSite: "strict"`, `secure` in production | XSS and CSRF protection |
| `password` has `select: false` + toJSON removes it | Hash can never leak in a response by accident |
| Hand-written `utils/validators.js` | No extra library; easy to explain; Mongoose rules are the second layer |
| `pickFields` whitelists | Users can't change `role`, `status`, `employer`, etc. via request bodies |
| Admins only via `npm run create-admin` | Public registration cannot create admins; password typed, never stored in a file |
| Admin can't block/delete self or other admins | Prevents locking the platform out of admins |
| Cascade deletes (job → applications, user → jobs/applications) | No orphaned data; supports data minimisation |
| Duplicate check in code (409) + unique index | Clear error message, plus protection against simultaneous requests |
| Job list hides closed/expired jobs; admin list shows all | Seekers see only actionable jobs |
| Employer status updates exclude going back to `applied`; withdraw only while `applied` | Keeps the application timeline meaningful |
| Response shape `{ success, message, data }` | Consistent and easy to test |
| Tests use mongodb-memory-server, never MONGO_URI | Running tests can't damage real data |
| Ownership mismatch returns 403 (not 404) | Clearer to explain in a viva; the resource exists but isn't yours |

## Change log
- 2026-12-14: Initial implementation of all features, scripts, tests, Postman collection and documentation.
