# TWP — Track Work Permit (Backend)

A B2B case-management SaaS where employer organizations track their foreign
employees' work-permit applications through a staged workflow. Built to
demonstrate backend engineering: authentication, role-based access control,
multi-tenant data isolation, and a workflow state machine.

> **Note:** This is a portfolio project. All data is fictional. It is an internal
> case-management tool. It does **not** integrate with any government system or
> submit real permit applications.

---

## What it does

Employer organizations manage work-permit applications for the foreign staff they
hire. An application is a "case" that moves through defined stages:

```
draft → submitted → under_review → approved / rejected
```

Two kinds of users log in:

- **Organization staff (`org_staff`)** create employees and applications for their own
  organization, and track status. They see **only their own organization's data**.
- **Caseworkers (`caseworker`)** process applications across organizations. They
  belong to no organization.

Employees (the permit applicants) are **records**, not login users. The employer
manages everything on their behalf.

There is **no public signup**. In V1, organizations, caseworkers and the first staff
users are created by script.

---

## Tech stack & why

| Layer            | Choice                                         | Why                                                                                                                                                |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime          | **Node.js**                                    | Reuse existing JS/TS knowledge across the stack; heavily represented in target roles.                                                              |
| Language         | **TypeScript** (strict)                        | Type safety, catches bugs before runtime, table-stakes in the job market.                                                                          |
| Framework        | **Express**                                    | Minimal, most-documented Node framework; best for learning fundamentals.                                                                           |
| Database         | **MongoDB Atlas + Mongoose**                   | Matches the day-job stack. The data is fairly relational, so a PostgreSQL version is planned as V2 (see [`docs/DECISIONS.md`](docs/DECISIONS.md)). |
| Auth             | **JWT + bcryptjs**                             | Stateless auth; bcryptjs avoids native-compile issues on deploy.                                                                                   |
| Testing          | **Vitest + Supertest + mongodb-memory-server** | Fast, isolated API tests against a throwaway in-memory database.                                                                                   |
| Dev runner       | **tsx**                                        | Runs TypeScript directly with auto-restart.                                                                                                        |
| Deploy (planned) | **Railway/Render**                             | Free tiers, click-to-deploy; AWS deferred.                                                                                                         |

**Principle behind the choices:** pick the option that is widely used, well-documented,
and adequate for the actual problem, not the newest or theoretically fastest.

---

## Architecture

Each file has one job, which keeps the code navigable and testable.

```
src/
  config/
    env.ts                 # loads + validates env vars, exports a typed `env` object
    db.ts                  # database connection
  constants/
    roles.ts               # ROLE object, ROLES list, Role type
    application.status.ts  # APPLICATION_STATUS object, statuses list, type, default
    models.ts              # model names
    api.messages.ts        # all API response messages in one place
  models/
    User.ts, Organization.ts, Employee.ts, Application.ts
    schemaOptions.ts       # shared toJSON: `id` instead of `_id`, no `__v`
    index.ts               # barrel: registers every model
  middleware/
    auth.middleware.ts     # requireAuth: verifies the JWT, attaches the user
    rbac.middleware.ts     # requireRole: allows only the listed roles
  controllers/             # request handling: auth, employees, applications
  routes/                  # URL paths, delegating to controllers
  utils/
    hashPassword.ts        # the single place passwords are hashed
  app.ts                   # builds the Express app (no listening)
  index.ts                 # connects to the database and starts the server
  __tests__/               # API and model tests
scripts/
  seed.ts                  # guarded demo-data seed
  sync-indexes.ts          # make database indexes match the schemas
```

**Request flow (example: list employees):**

```
GET /api/v1/employees
  → express.json() parses the body
  → requireAuth verifies the JWT and attaches the user
  → requireRole(org_staff) rejects other roles with 403
  → controller queries employees filtered by the user's organization (from the token,
    never from the request), sorted and paginated
  → responds with JSON; any unhandled error reaches the global error handler
```

---

## API

All endpoints are under **`/api/v1`**. Protected endpoints need an
`Authorization: Bearer <token>` header.

| Method | Path            | Who                   | Purpose                                         | Success | Failure                      |
| ------ | --------------- | --------------------- | ----------------------------------------------- | ------- | ---------------------------- |
| POST   | `/auth/login`   | public                | Get a JWT                                       | 200     | 400, 401 invalid credentials |
| GET    | `/auth/me`      | any logged-in user    | Current user                                    | 200     | 401                          |
| POST   | `/employees`    | org_staff             | Create an employee in your organization         | 201     | 400, 401, 403, 409           |
| GET    | `/employees`    | org_staff             | List your organization's employees (paginated)  | 200     | 401, 403                     |
| POST   | `/applications` | org_staff             | Create an application for one of your employees | 201     | 400, 401, 403, 404           |
| GET    | `/applications` | org_staff, caseworker | List applications (see below)                   | 200     | 400, 401, 403                |

- **Org staff** see their own organization's applications.
- **Caseworkers** see applications across organizations, filterable with
  `?assigned=me` or `?assigned=none`.
- Unknown routes return a JSON `404`; malformed JSON returns a clean `400`.
- Responses use `id` (never `_id`), never include `__v`, and never include passport numbers.

---

## Running locally

```bash
npm install
# create a .env file (see below)
npm run dev
```

**Required environment variables** (`.env`, never committed):

```
MONGO_URI=mongodb+srv://<user>:<password>@<cluster-host>/twp_dev?retryWrites=true&w=majority&appName=twp-dev
JWT_SECRET=<a long random string>
PORT=5001            # optional; defaults to 5001
```

The server fails fast at startup if `MONGO_URI` or `JWT_SECRET` is missing.

**Database setup (MongoDB Atlas):** development uses its own Atlas project and cluster
(`twp-dev`), with a database user that has `readWrite` on `twp_dev` only. Production
will live in a separate project with its own user, so development credentials can
never reach production data.

**Scripts:**

- `npm run dev`: run with auto-restart
- `npm run build` / `npm start`: compile to `dist/` and run the build
- `npm test` / `npm run test:run`: tests (watch mode / single run)
- `npm run typecheck`, `npm run lint`
- `npm run check`: lint + typecheck + tests in one command
- `npm run db:seed -- --confirm`: wipe and reseed the dev database with demo data
- `npm run db:sync-indexes`: make the database's indexes match the schemas

---

## Demo data

A seed script fills the development database with fictional demo data:
2 organizations, 5 users, 7 employees and 6 applications covering every status.

```bash
npm run db:seed -- --confirm
```

**Safety:** the script deletes all data before seeding, so it refuses to run
without `--confirm`, and refuses any database other than `twp_dev`.

**Demo logins** (all use the password `Demo@1234`):

| Email                       | Role       | Organization           |
| --------------------------- | ---------- | ---------------------- |
| `anika@brightlane.example`  | org_staff  | Brightlane Logistics   |
| `tom@brightlane.example`    | org_staff  | Brightlane Logistics   |
| `sofia@cedarfield.example`  | org_staff  | Cedarfield Engineering |
| `daniel@caseworker.example` | caseworker | —                      |
| `mei@caseworker.example`    | caseworker | —                      |

The data is chosen to demonstrate specific rules:

- **Tenant isolation:** Anika and Tom see only Brightlane's data; Sofia sees only Cedarfield's.
- **Shared organization access:** Tom created one Brightlane application, and Anika still sees it.
- **Per-organization email uniqueness:** the same employee email exists in both organizations.
- **Optional email:** two Brightlane employees have no email, allowed by a partial unique index.
- **Caseworker assignment:** some applications are assigned to a caseworker, others are unassigned.

All emails use the reserved `.example` domain, and passport numbers are prefixed
with `TEST`, so no demo value can belong to a real person.

---

## Testing

Tests run with Vitest + Supertest against an **in-memory MongoDB**
(`mongodb-memory-server`), wiped between tests, so they are isolated, repeatable,
need no network, and never touch a real database. The app is built in `app.ts`
separately from the server start in `index.ts`, so tests call it in-memory with no
open port.

What the suites cover:

- **Auth:** login, `/me`, missing fields, invalid tokens, identical errors for an unknown
  email and a wrong password, and that no public signup route exists.
- **Employees:** creation, tenant isolation, role restrictions, mass-assignment
  protection, passport number never exposed, per-organization email uniqueness,
  pagination limits, response shape (`id`, no `_id` / `__v`).
- **Applications:** creation for own employees only, role-based listing, caseworker
  `assigned` filters, cross-organization isolation.
- **Models:** every model is registered, every reference points to a registered model,
  and serialization rules hold for all models.

```bash
npm run test:run
```

---

## Known limitations (being worked on)

- **Staff can't add teammates yet.** New users can only be created by script. An endpoint
  for org staff to add staff to their own organization is next.
- **No onboarding for new companies.** A new organization and its first staff user are
  created by script; there is no self-serve registration or admin panel in V1.
- **Workflow transitions are not built yet.** Applications are created as `draft`;
  status changes with history come after that.
- **`scripts/` is not type-checked or linted** by `npm run check` (only `src/` is).

---

## Roadmap

1. Org staff add teammates to their own organization (`POST /users`)
2. Application detail + status transitions with history
3. Document upload
4. Request validation with Zod; security middleware (helmet, CORS, rate limiting)
5. Deployment (Railway/Render) with a separate production database, and a script that
   adds an organization with its first staff user
6. **V2:** port the data layer to PostgreSQL

---

## Key concepts demonstrated

- **Authentication:** bcrypt password hashing, stateless JWT sessions.
- **Authorization:** role-based access control as route middleware.
- **Multi-tenancy:** every query filtered by the organization from the token, never from the request.
- **Data modeling:** references, constraints, compound and partial unique indexes.
- **REST API design:** resource URLs, correct status codes, consistent JSON responses.
- **Error handling:** per-route handling plus a global safety net; no stack traces leak.
- **Configuration:** one validated, typed config module; separate dev and prod databases.
- **Security:** see [`docs/SECURITY.md`](docs/SECURITY.md).
- **Decisions & trade-offs:** see [`docs/DECISIONS.md`](docs/DECISIONS.md).
- **Best-practice reference:** see [`docs/BEST_PRACTICES.md`](docs/BEST_PRACTICES.md).

---

## Scope discipline

V1 intentionally covers **one** permit type and **one** workflow. Family members,
other permit types, relocation and payslips are deliberately deferred. Building one
workflow end-to-end demonstrates the same engineering (auth, RBAC, isolation, state
machine) as building ten; the extra ones add scope, not skill.
