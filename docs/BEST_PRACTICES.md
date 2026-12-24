# Backend Best Practices — Reference

A categorized reference of the engineering best practices applied (or planned) in TWP,
with the _why_ for each. In an interview, lead with the **category**, then back it with
a **specific example** from this project.

Legend: ✅ applied · ⏳ planned

---

## 1. Security

See [`SECURITY.md`](SECURITY.md) for the full detail. Summary:

- ✅ bcrypt hashing in one shared function; async; identical login errors (no enumeration).
- ✅ JWT signed, carrying only non-sensitive ids.
- ✅ No public signup: users can't create their own account or choose an organization.
- ✅ `requireAuth` + `requireRole` on every protected route.
- ✅ Tenant taken from the token, never the request (no mass assignment).
- ✅ Sensitive fields (`password`, `passportNumber`) never returned.
- ✅ Global error handler; generic client errors; JSON 404; no stack traces.
- ✅ Secrets only in `.env`; fail fast on missing config; never log the connection string.
- ✅ Least-privilege database user per environment; admin database user deleted.
- ✅ Destructive scripts fail closed.
- ⏳ Zod validation, helmet, CORS, rate limiting, body size limit.

**Mindset:** defense in depth. The scariest bugs throw no error: another organization's
data returned with a clean `200`. "It didn't crash" never means "it's secure."

---

## 2. Error handling & resilience

- ✅ **`await` inside `try/catch` for database work.** A `try/catch` around a call that
  isn't awaited catches nothing; the error arrives after the block has exited.
- ✅ **4xx for client mistakes, 5xx for server faults.** Duplicate email → `409`,
  malformed id → `400`, missing resource → `404`. The frontend branches on these.
- ✅ **Global error handler as a safety net**, registered last with 4 parameters.
  Errors that carry a numeric `status` (like malformed JSON) keep it; everything else
  becomes a generic `500`.
- ✅ **Fail fast at startup** on missing configuration.
- ✅ **Scripts set `process.exitCode` instead of calling `process.exit()`**, so
  `finally` blocks (like disconnecting) still run, and the failure is still reported.
- ⏳ **`asyncHandler` wrapper** to forward errors with `next(err)` instead of repeating
  `try/catch` in every controller.

---

## 3. Input validation & data integrity

- ✅ **Never trust the client.** Required fields checked; ObjectIds validated before
  querying.
- ✅ **Constrain values in the schema** (`enum` for roles and statuses): invalid states
  can't be stored even if a check is missed.
- ✅ **Normalize before storing or comparing** (`lowercase` + `trim` on emails). A unique
  index is only as good as the values it receives.
- ⏳ **Store codes, not free text** (two-letter country codes for nationality), so
  "India", "Indian" and "IN" can't become three values. The seed already uses codes;
  the schema doesn't enforce them yet.
- ✅ **Know who enforces what.** Validators and transforms (`required`, `enum`, `trim`)
  run in Mongoose, in the app. Index rules (`unique`) are enforced by MongoDB. Writes
  that bypass Mongoose get no validation, only index rules.
- ⏳ **Zod** for every request body and query parameter: one declared shape, clear errors.
- ⏳ **`immutable: true` on ownership fields** (`organization`, `createdBy`).

---

## 4. Code organization

- ✅ **Separation of concerns:** routes (paths) / middleware (auth, roles) / controllers
  (request logic) / models (data) / config / constants / utils.
- ✅ **Single responsibility:** `db.ts` connects and throws; the caller decides what to do.
- ✅ **Thin `index.ts`:** it wires pieces together, nothing more.
- ✅ **Constants as single sources of truth:** `ROLE`, `APPLICATION_STATUS`, `MODELS`,
  `API_MESSAGES`. Each value is written once.
- ✅ **Model barrel** imported by the app, so every model is registered before use.

---

## 5. Naming & readability

- ✅ **Clear names** (`org_staff`, `ALLOWED_DB`, `DEMO_PASSWORD`, `dbName`).
- ✅ **Consistent response shapes** (`{ message, ... }`).
- ✅ **Readable test data:** fixed demo records with real-looking names, each chosen to
  demonstrate a rule.
- ⏳ Seed variables named after the records they hold (`anika`, `brightlane`) instead of
  numbers.

---

## 6. Data modeling

- ✅ **References over copied values:** `organization` stored as an ObjectId, not a name.
  One source of truth (normalization).
- ✅ **Optional where the domain says so:** caseworkers have no organization.
- ✅ **Uniqueness scoped to the real rule:** employee email unique **per organization**
  (compound index), and only when present (partial index).
- ✅ **`_id` inside the server, `id` in API responses**, via shared `toJSON` options.
- **Normalize by default; denormalize only for a specific slow read, and only data that
  rarely changes.**

---

## 7. Indexes & performance

- ✅ **An index is a sorted list of values pointing to documents.** It gives fast
  lookups, ranges, sorting and uniqueness, at the cost of slower writes and extra storage.
- ✅ **Every index must answer "which query uses me?"** Index the fields you filter,
  sort or enforce uniqueness on; not everything.
- ✅ **Match compound indexes to queries:** filter fields first, then sort fields. A
  compound index also serves queries on its leading field.
- ✅ **`ref` does not create an index.** Reference fields that are queried get one
  explicitly.
- ✅ **Indexes are synced deliberately** (`syncIndexes()` in scripts), not left to
  background `autoIndex`.
- ✅ **Deterministic sort with a unique tiebreaker** (`createdAt`, then `_id`) for
  pagination.
- ✅ **Pagination with a maximum page size** (capped at 100).
- ✅ **Never block the event loop:** async hashing; CPU-heavy work is Node's weak spot.
- ✅ **No N+1 queries:** `populate` fetches related documents in one extra query (`$in`),
  not one query per row.
- ⏳ `autoIndex: false` in production; index builds as a deploy step.

---

## 8. API design (REST)

- ✅ **Resource URLs, HTTP methods as verbs:** `GET /employees`, `POST /applications`.
- ✅ **Correct status codes:** 201, 400, 401, 403, 404, 409, 500. They're a contract.
- ✅ **Versioned prefix** `/api/v1`, so breaking changes can go to `/api/v2`.
- ✅ **Pragmatism over purity:** `/auth/login` is verb-shaped by convention, and that's fine.
- **REST vs GraphQL:** the answer is the trade-off, never "one is better."

---

## 9. Configuration & environments

- ✅ **One validated config module** (`env.ts`), exported as one typed object.
- ✅ **Load environment variables before anything reads them.**
- ✅ **Same code, different configuration per environment.** Development, test
  (in-memory) and production differ only in environment variables.
- ✅ **Separate projects, databases and users per environment** (`twp-dev` now,
  `twp-prod` later). The development password can't reach production.
- ✅ **`.env` never committed;** production secrets only in the hosting platform.

---

## 10. Testing

- ✅ **Tooling:** Vitest + Supertest, against `mongodb-memory-server` wiped between tests.
  Isolated, repeatable, no network, portable to CI.
- ✅ **Test what fails silently and harmfully.** Ask: "if someone deleted this line,
  would anything fail loudly?" If not, and the damage is real, it needs a test (tenant
  isolation, passport exposure, case-insensitive duplicate emails).
- ✅ **Tests have two jobs:** describe the rules (especially business rules) and catch
  silent breakage of rules everyone "knows."
- ⏳ **Role tests generated from the allowed list:** test every role that is _not_
  allowed, so a newly added role is covered automatically.
- ✅ **Avoid vacuous passes:** check the list length before asserting "every item…", or
  an empty list passes.
- ✅ **Use the API only for what you're testing; create everything else directly.** Test
  users are saved through the model by `createTestUser`, so a broken endpoint fails only
  its own tests. Whatever the API would have done, the helper must do too (hashing the
  password).
- ✅ **Setup fails loudly:** `loginAs` throws if login doesn't return `200`, instead of
  letting the test fail later with a confusing error.
- ✅ **Literals for expected results, shared fixtures for setup.** A test that imports the
  expected message from the code can't notice when that message changes by accident.
- ✅ **Regression tests** for bugs found (model registration, sparse-index duplicates,
  public signup).
- ✅ **Comparing two responses to each other** proves "identical response" claims
  better than checking each against a hardcoded string.
- **Limit:** a test proves the code matches your stated expectation; it can't catch a
  wrong expectation.

### Testability (a property of the production code)

- ✅ `app.ts` / `index.ts` split; the app is importable without a port.

---

## 11. Scripts that change data

- ✅ **Fail closed:** doing nothing is the default; destruction needs `--confirm`.
- ✅ **Check where you actually are,** not what you intended: compare the connected
  database's name, after connecting.
- ✅ **Show the target before acting** (host and database name, never the full URI).
- ✅ **Idempotent:** running the seed twice gives the same result; a half-finished run is
  fixed by running it again.
- ✅ **Self-verifying output:** counts read from the database, not hardcoded.
- ⏳ `scripts/` included in type-checking and linting.

---

## 12. Version control

- ✅ **Meaningful commit messages:** each reads as a one-line changelog.
- ✅ **`.gitignore`** excludes `node_modules`, `dist` and `.env`.
- ✅ **Commit per working milestone.**
- ✅ **Rewrite history only on personal branches** (`--force-with-lease`, never on
  shared branches).

---

## 13. Documentation

- ✅ **README:** what it is, how to run it, the API, demo logins, known limitations,
  roadmap.
- ✅ **SECURITY.md, DECISIONS.md, BEST_PRACTICES.md:** decisions and the _why_,
  including the honest trade-offs.
- **Principle:** document decisions and reasons, not every line.

---

## 14. Logging & observability

- ✅ **Log errors on the server; return generic messages to clients.**
- ✅ **Never log secrets** (connection strings, tokens, passwords).
- ⏳ Structured logging (pino) and request logging.
- ⏳ Atlas alerts on the production project only.

---

## 15. Type safety

- ✅ **`strict: true`.**
- ✅ **Let types narrow through checks** rather than overriding them with `!`.
- ✅ **`unknown` instead of `any` for errors,** narrowed before use, in the global error
  handler. ⏳ The same in every controller's `catch`.
- ✅ **Types derived from constants** (`Role`, `ApplicationStatus`), so the type and the
  runtime list can't drift apart.

---

## Job-description buzzword → evidence map

| JD buzzword           | Sections | Example to cite                                                                   |
| --------------------- | -------- | --------------------------------------------------------------------------------- |
| **Clean code**        | 4, 5     | Constants as single sources of truth; one job per file                            |
| **Maintainable**      | 4, 13    | Routes / middleware / controllers / models separation; decisions documented       |
| **Scalable**          | 7        | Indexes matched to queries; deterministic pagination with a cap; async hashing    |
| **Testable**          | 10       | `app.ts` / `index.ts` split; in-memory database; role tests from the allowed list |
| **Secure**            | 1        | No public signup; tenant from the token; least-privilege database users           |
| **Robust / reliable** | 2, 11    | Global error handler; fail-fast config; idempotent, guarded seed                  |
| **Well-designed API** | 8        | Versioned resource URLs; correct status codes; `id` not `_id` in responses        |

**Interview delivery:** lead with the category, then prove it with the example.
"Secure: the tenant always comes from the token, never the request body, and tests
check that a user from one organization can't read another's data."
