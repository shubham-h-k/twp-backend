# Engineering Decisions & Trade-offs

A record of notable decisions and _why_ they were made: the reasoning, the
alternatives, and what each choice trades off. Written as interview prep: each entry
is a short story for "why did you choose X?"

---

## Stack

### MongoDB now, PostgreSQL as V2

**Chose:** MongoDB Atlas with Mongoose for V1.
**Because:** it matches the day-job stack, so real production code was available as a
reference while learning backend fundamentals (requests, auth, RBAC, testing), which
were the actual gap.
**Honest trade-off:** TWP's data is fairly **relational** (organizations → users and
employees → applications, linked by ids, where a broken link is a real bug).
PostgreSQL would enforce those links itself (foreign keys, constraints, transactions).
With MongoDB:

- references (`ref`) are not enforced; nothing stops a dangling id,
- deleting an organization doesn't check for its employees,
- uniqueness is enforced only through indexes, and required fields only by Mongoose.

**Plan:** finish V1 on MongoDB, deploy it, then port the data layer to PostgreSQL as
V2. The port isolates one variable (the database), and the before/after comparison is
the point.
**Lesson:** choose a database by the **shape of the data** and how much integrity it
needs. Linked business records point to relational; self-contained documents point to
a document database.

### bcryptjs over bcrypt

**Chose:** `bcryptjs` (pure JavaScript).
**Because:** no native compilation, so it installs and deploys cleanly anywhere. The
speed difference is irrelevant at this scale (hashing happens only when a user is created or logs in).
**Principle:** "faster" isn't automatically "better". Deployment reliability wins here.

### REST over GraphQL / tRPC

**Chose:** REST.
**Because:** it's the dominant requirement in target roles, and this data doesn't suffer
REST's weaknesses (no deep nesting or over-fetching pain).
**Trade-off:** GraphQL solves over-fetching at the cost of a schema layer and harder
caching; tRPC gives end-to-end types but only between TypeScript apps.

### JWT (stateless) auth

**Chose:** JWT.
**Because:** a signed token carries identity, role and organization in each request,
so the server verifies it without a session store.
**Key property:** signed, not encrypted. The payload holds only non-sensitive ids.
**Trade-off:** tokens can't easily be revoked before expiry. Short expiry and refresh
tokens are later concerns.

### Vitest over Jest

**Chose:** Vitest + Supertest.
**Because:** originally, `ts-jest` didn't support the TypeScript version in use. (TS was
later pinned to 5.9 for `typescript-eslint` compatibility.) Vitest was kept because it
runs TypeScript natively, is fast, and shares Jest's API, so the knowledge transfers.
**Principle:** on a peer-dependency conflict, understand the cause and pick a compatible
tool instead of forcing it with `--force`.

---

## Structure

### Split `app.ts` from `index.ts`

**Chose:** `app.ts` builds and exports the Express app; `index.ts` connects to the
database and starts listening.
**Because:** tests need the app without a port. Supertest calls it in-memory.

### One config module (`env.ts`)

**Chose:** one module that loads, validates and exports a typed `env` object.
**Because:** validation happens once (fail fast), types are correct everywhere, and
there's one list of required variables. It also fixes load-order bugs: imports run
first, so reading `process.env` in a file imported before `dotenv` runs would read
`undefined`.

### Register every model through one barrel, imported by the app

**Chose:** `models/index.ts` imports every model; `app.ts` imports the barrel.
**Because:** a model referenced only by name (via `ref`) must be registered before
`populate` runs, or it throws `MissingSchemaError`. Tests had masked this because test
setup imported the models directly, so the dev server failed while tests passed.
A registration test now checks every model is registered.

### Constants objects for roles and statuses

**Chose:** `ROLE` and `APPLICATION_STATUS` objects (`as const`), with the list and the
type derived from them.
**Because:** each value is written exactly once; code uses `ROLE.CASEWORKER` and
`APPLICATION_STATUS.APPROVED`, so typos are compile errors and renames happen in one
place. Schema `enum`s use the derived lists.

---

## API & data

### Remove public signup

**Problem:** anyone could sign up and choose any organization, so a stranger could read a
customer's employees and applications.
**Chose:** delete signup completely. Organizations, caseworkers and the first staff users
are created by script.
**Rejected:** keeping signup and validating the organization, because the server can't
know whether a stranger really works there.
**Trade-off:** there is no self-serve onboarding, so each new company is set up by script.
That is acceptable for V1, since B2B customers are often set up by the vendor. Until
`POST /users` exists, adding a teammate needs a script too.
**Order of work:** the test helpers created users through signup, so they were changed
first. Every step ended with all tests passing.

### The organization always comes from the token

**Chose:** controllers read the tenant from `req.user`, never from the body or query.
**Because:** it makes cross-tenant access impossible by construction, rather than
depending on every endpoint validating input correctly.

### `id` in responses, `_id` inside the server

**Chose:** shared `toJSON` options for all schemas: add the `id` string, remove `_id`
and `__v`.
**Rule:** `_id` (an ObjectId) for anything sent **to MongoDB** (filters, references,
sorts); `id` (a string) for anything **leaving the server** (responses, JWT payloads).
**Because:** consistent, clean API responses; and never depending on Mongoose silently
converting strings. That conversion doesn't happen everywhere: aggregation pipelines
compare a string id against an ObjectId and silently match nothing.

### Partial unique index instead of sparse for employee email

**Chose:** unique index on `{ organization, email }` with
`partialFilterExpression: { email: { $type: "string" } }`.
**Because:** the first attempt used `sparse: true`, which doesn't skip documents in a
**compound** index unless every field is missing. Two employees without email both
indexed as `(organization, null)` and the second was rejected (`E11000`). A partial
index includes only employees that have an email, so the rule becomes exactly "if an
employee has an email, it's unique within the organization."

### Deterministic pagination order

**Chose:** every list sorts by `{ createdAt: -1, _id: -1 }`.
**Because:** without a sort, MongoDB promises no order, so pages can repeat or skip
items. `createdAt` gives newest-first; `_id` is unique, so ties are always broken the
same way.

### Indexes only where a query uses them

**Chose:** single-field indexes on `applications.organization` and
`applications.caseworker` (used by the list endpoints), unique indexes for uniqueness
rules, and the compound employees index (which also serves "employees of one
organization", because a compound index serves queries on its leading field).
**Principle:** every index must answer "which query uses me?", because each index
slows every write. Atlas's index usage statistics will show whether
`applications.employee` earns its place.

---

## Environments & data setup

### Atlas: project per product and environment

**Chose:** Atlas organization named after the owner; projects named
`<product>-<env>` (`twp-dev` now, `twp-prod` at deploy); database names `twp_dev` /
`twp_prod`; one least-privilege database user per environment.
**Because:** database users, network rules and alerts are set per project, so the
development password cannot reach production, and production can have stricter rules
and louder alerts.
**Skipped deliberately:** a staging environment. For a solo project it's a second
deployment to maintain with little benefit.

### Seed script: guarded, fixed, self-verifying

**Chose:**

- a fail-closed guard (`--confirm`, database-name check, print target first);
- `deleteMany` (keeps collections and indexes), then `syncIndexes()`, then inserts;
- fixed, hand-written demo data instead of random generated data;
- a summary that counts what's actually in the database.

**Because:**

- **`syncIndexes()` after cleaning, before inserting:** on empty collections, index
  builds are instant and can't fail on old data. It must run before inserts so the
  unique rules are in place.
- **Not relying on `autoIndex`:** Mongoose builds indexes in the background. In a short
  script that disconnects quickly, one index was observed missing. Awaiting
  `syncIndexes()` is deterministic and also removes indexes no longer in the schemas.
- **Fixed data:** demo logins in the README always work, and each record demonstrates a
  rule (same email in two organizations, employees without email, an application
  created by a second staff member).
- **Counting:** a hardcoded "7 employees" would print even if an insert silently failed.

### In-memory test database

**Chose:** `mongodb-memory-server`, wiped between tests.
**Because:** tests stay isolated and repeatable, need no network, and can't touch real
data. They also run in CI without setup.

### Test users created through the model, not the API

**Chose:** a `createTestUser` helper that hashes the password and saves with the model;
`loginAs` uses it and then logs in through the real login endpoint.
**Because:** setup shouldn't depend on an endpoint the test isn't about, and tests need
users no endpoint can create, such as caseworkers.
**Trade-off:** skipping the API skips what the API does, so the helper must hash the
password itself.

---

## Process

### Write the backend by hand, use AI as tutor and reviewer

**Because:** the durable skill is judgment: being able to read, debug, defend and
design a system, and to tell when generated code is wrong. That comes from writing and
understanding the code. Boilerplate can be generated; schemas, auth, RBAC and workflow
are written by hand.

### Scope: one workflow, not many

**Chose:** one permit type and one workflow end-to-end; family members, other permit
types, relocation and payslips deferred.
**Because:** they're the same pattern repeated. One finished, defensible workflow
beats a sprawling unfinished one.

### Simple hosting now, AWS later

**Chose:** Railway/Render + Atlas for V1; AWS as a separate, later chapter.
**Because:** infrastructure work teaches operations, not the backend fundamentals
that are the current gap, and it can eat momentum before the app exists.

---

## Open decisions (to settle when building the feature)

- **Status history:** an array inside the application document (one document per
  change, so atomic without a transaction) vs a separate collection (needs a
  transaction to keep status and history in step).
- **A `changes_requested` status** for sending an application back to the employer.
- **Whether `applications.employee` stays indexed**, based on real query usage.
