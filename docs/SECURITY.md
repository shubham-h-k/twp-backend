# Security Practices — TWP (Track Work Permit)

A running record of the security decisions made while building the backend, and
_why_ each one matters. Written so every choice can be defended in an interview.

Legend: ✅ in place · ⏳ planned

---

## Authentication

- ✅ **Passwords are hashed with bcrypt, never stored as plaintext.**
  The database only holds an irreversible hash, so nobody (not a developer, not an
  attacker with a copy of the database) can read a user's real password. This matters
  because people reuse passwords: a plaintext leak would expose their other accounts.

- ✅ **Hashing lives in exactly one place** (`utils/hashPassword.ts`).
  The seed script and the test helpers use it, and any endpoint that creates users will
  too. One place means one algorithm and one cost setting, and no risk of hashing a
  password twice (which would make every login fail).

- ✅ **Hashing is asynchronous, never the sync version.**
  Hashing is deliberately slow. The sync version would block Node's single main thread
  and freeze the server for every user while it runs.

- ✅ **Login verifies with `bcrypt.compare`, never by un-hashing.**
  A hash can't be reversed. `compare` hashes the attempt the same way and compares hashes.

- ✅ **JWTs are signed with `JWT_SECRET` and carry only non-sensitive identifiers**
  (user id, role, organization id).
  A JWT payload is only encoded, not encrypted: anyone can read it. The signature
  proves it wasn't tampered with; without it, a user could edit their token's `role`
  to `caseworker`. The secret is treated like a master password.

---

## Authorization & multi-tenancy

- ✅ **There is no public signup.**
  Signup used to let anyone create an account and choose its organization, so a stranger
  could join a customer's company and read its data. Checking the organization would not
  have helped: the server can't know whether a stranger really works there. The route was
  removed, and a test checks that it returns `404`, so it can't quietly come back.

- ✅ **Every protected route runs `requireAuth`, then `requireRole(...)`.**
  Authentication answers "who are you?"; role checks answer "may you do this?". Each
  route declares exactly which roles are allowed, and tests check that every other
  role gets `403`.

- ✅ **The organization always comes from the token, never from the request.**
  When org staff create employees or applications, or list them, the organization is
  taken from `req.user`. A client sending `organization` in the body is ignored. This
  prevents **mass assignment**: a user planting data in, or reading from, another
  company's account.

- ✅ **Cross-tenant references are checked.**
  Creating an application verifies the employee belongs to the caller's organization
  (compared with `.equals()` on ObjectIds). Another organization's employee gets the
  same `404` as a non-existent one, so the API doesn't confirm that it exists.

- ✅ **Invalid ids are rejected early with `400`.**
  `mongoose.Types.ObjectId.isValid` runs before any query, so malformed ids never
  reach the database.

- **Why this matters most:** the scariest multi-tenant bug throws no error at all. It
  returns another organization's data with a clean `200`. That's why tenant isolation
  has its own tests for every endpoint.

---

## Preventing information leakage

- ✅ **Identical login response for "unknown email" and "wrong password".**
  Same status (`401`) and same body. If they differed, an attacker could test emails
  and learn which ones are registered (**user enumeration**). A test compares the two
  responses directly.
  Known gap: response **time** can still differ, because the password is only compared
  when the user exists.

- ✅ **Sensitive fields never leave the server.**
  `password` and `passportNumber` use `select: false`, so queries leave them out by
  default. On create, `select: false` doesn't apply (the document is still in memory),
  so the employee controller removes `passportNumber` from the response explicitly.
  Tests send a passport number and assert it never comes back.

- ✅ **Clients get generic error messages; details are logged on the server only.**
  A global error handler (registered last, with 4 parameters) catches anything
  unhandled, logs it, and returns a clean message. No stack traces, file paths or
  database details reach the client.

- ✅ **Unknown routes return a JSON `404`, and malformed JSON returns a clean `400`**,
  instead of Express's default HTML error pages.

- ✅ **`x-powered-by` is disabled**, so responses don't advertise the framework.

---

## Data integrity (with security impact)

- ✅ **Emails are normalized before storing** (`lowercase` + `trim`), so
  `Anika@X.com ` and `anika@x.com` can't become two accounts.

- ✅ **Uniqueness is enforced by unique indexes in the database, not by a lookup in code.**
  A "does this email exist?" check can be beaten by two requests arriving at the same
  moment. The unique index checks during the write itself, so the second insert fails
  (`E11000` → `409`).

- ✅ **Employee email is unique per organization, through a partial unique index.**
  Two organizations can each have an employee with the same email; employees without
  an email don't clash.

- ⏳ **Ownership fields made `immutable`** (`organization` on employees and
  applications, `createdBy` on applications), so no future update endpoint can move
  a record into another organization.

---

## Configuration & secrets

- ✅ **Secrets live in `.env`, which is never committed.** `MONGO_URI` (contains the
  database password) and `JWT_SECRET` are environment variables.

- ✅ **The server fails fast at startup if required config is missing**, instead of
  signing tokens with `undefined` or failing on every request.

- ✅ **The connection string is never logged.** Scripts log only the host and the
  database name. The URI contains the password, and logs end up in terminals,
  screenshots and hosting dashboards.

- ✅ **Secrets are never shared in full when asking for help.** Configuration is shared
  with placeholders (`USER:PASSWORD@cluster0.xxxxx…`).

---

## Database access (MongoDB Atlas)

- ✅ **Separate Atlas projects per environment.** Development lives in project
  `twp-dev` (cluster `twp-dev`, database `twp_dev`). Production will live in its own
  project `twp-prod`. Database users and network rules are set per project, so a
  development password cannot reach production.

- ✅ **Least-privilege database user.** The app connects as `twp_dev_user`, with
  `readWrite` on `twp_dev` only, restricted to the `twp-dev` cluster. If its password
  leaked, only re-creatable seed data would be exposed.

- ✅ **The auto-created admin database user was deleted.** Atlas creates an
  "Atlas admin" user during setup, with access to every database in the project.
  Nothing needs it: managing Atlas uses the Atlas login, not a database user.

- ✅ **Two kinds of identity are kept separate.** The Atlas login (a person)
  manages projects and settings; database users (credentials inside the
  connection string) are only for programs.

- ✅ **IP access list.** Only listed IP addresses can connect. The home connection's
  public IP changes often, so it is re-added when needed.
  - **Development trade-off:** allowing all IPs (`0.0.0.0/0`) is acceptable only on
    `twp-dev`, because it holds only re-creatable fake data and its user can touch one
    database. Then the password is the only protection.
  - **Production:** never `0.0.0.0/0`. Only the backend host's addresses (or a private
    network connection when available).

- ⏳ **Production credentials live only in the hosting platform's environment
  variables**, never in a local `.env` and never on a laptop.

---

## Scripts that change data

- ✅ **The seed script fails closed.** It deletes all data, so by default it does
  nothing:
  1. refuses to run without `--confirm` (checked before connecting),
  2. after connecting, refuses any database other than `twp_dev`,
  3. prints the host and database name before deleting anything.
     Each check stops a different mistake: forgetting what the command does, being
     connected to the wrong database, and anything else (a human sees the target first).

- ✅ **Demo data can't belong to real people.** Emails use the reserved `.example`
  domain (it can never deliver mail to anyone), passport numbers start with `TEST`,
  and the demo password is used for demo accounts only.

---

## Mindset

- **Defense in depth: no single layer is "safe."** The database user's permissions,
  the IP list, the seed guard, the role checks, the tenant filter and the unique
  indexes each close some holes; none closes all of them.
- **"It didn't crash" never means "it's secure."** The worst bugs succeed quietly
  with the wrong data. Tests target exactly those.

---

## Still to implement

- ⏳ **Org staff add teammates** (`POST /users`). The server will set the role to
  `org_staff` and take the organization from the token, ignoring both in the request, so
  nobody can create a caseworker or a user in another organization.
- ⏳ **Input validation with Zod** for every body and query parameter. Today, login only
  checks that fields are present, not that they are strings. Zod also blocks
  **NoSQL operator injection** (a client sending `{ "$ne": null }` where a plain value
  is expected).
- ⏳ **Security middleware:** helmet (security headers), CORS limited to the frontend's
  origin, rate limiting on login, and a request body size limit.
- ⏳ **Production index builds as a deliberate deploy step** (`autoIndex: false` in
  production), so a server restart never triggers an expensive index build.
- ⏳ **For a real product:** encrypt `passportNumber` in the application before saving
  (field-level encryption), so even someone with full database access sees only
  scrambled data.
