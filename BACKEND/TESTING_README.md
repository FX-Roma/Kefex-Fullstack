# KEFEX Backend Testing — Unit & HTTP Integration

This test refactor establishes a repeatable QA baseline for KEFEX's Node.js/Express backend while preserving its native ES Module setup.

## Why unit and integration tests are separated

- **Unit tests** call controller functions directly. They isolate business logic and use deterministic mocks for Mongoose and external dependencies.
- **HTTP integration tests** use Supertest against the real Express application and real route/middleware composition. Persistence is mocked, so these tests verify HTTP, routing, authentication, role gates, upload middleware, and response contracts without requiring MongoDB Atlas.
- **Middleware tests** exercise authentication and upload behavior at their own boundary.

The separation avoids testing the same concern twice and makes failures easier to diagnose. Unit tests should be fast; HTTP integration tests should focus on contracts and cross-layer behavior.

## Scope

The only controllers with active unit + HTTP integration suites are:

1. `Auth.controller.js`
2. `User-publications.controller.js`

The other 11 controllers have a `.unit.test.js` and `.integration.test.js` pair containing `test.todo(...)` entries and source-specific notes. They are scaffolding, not completed coverage.

The notification controller currently has no corresponding route file or mount in `src/server.js`; its integration template explicitly records that limitation rather than inventing an endpoint.

## Test inventory

```text
test/
├── controllers/
│   ├── Auth.controller.unit.test.js
│   ├── Auth.controller.integration.test.js
│   ├── User-publications.controller.unit.test.js
│   ├── User-publications.controller.integration.test.js
│   └── <11 controllers × unit + integration templates>
├── middleware/
│   ├── auth.middleware.unit.test.js
│   └── upload.middleware.integration.test.js
```

## Isolation and security

- No test connects to MongoDB Atlas or another live database.
- No production JWT secret, SMTP credentials, or real user accounts are required.
- HTTP tests import `src/server.js`, but do not start a TCP listener.
- Auth tests use a test-only `JWT_SECRET`.
- Upload tests use the backend's configured upload directory and remove files created during the test. Existing files are preserved.
- The upload middleware currently validates declared MIME type and size, not file magic bytes. Tests document the current contract; they do not imply spoofed MIME detection is implemented.

## Manual setup

From `BACKEND/`:

```bash
npm install
npm install -D jest@^30.2.0 supertest@^7.1.4
```

The delivered `package.json` includes Jest and Supertest in `devDependencies`. If you are applying the files to your own repository, run the commands above to synchronize `package-lock.json`. The existing `test/postman-collection.test.js` is outside Jest discovery and remains available through `npm run test:contract`. Its referenced Postman collection JSON was not present in the provided source archive, so that separate contract test could not be verified here.

Set test-only environment values in your terminal (PowerShell):

```powershell
$env:NODE_ENV = "test"
$env:JWT_SECRET = "kefex-test-secret-minimum-32-characters"
$env:POSTMAN_AUTH_BYPASS = "false"
```

Bash:

```bash
export NODE_ENV=test
export JWT_SECRET='kefex-test-secret-minimum-32-characters'
export POSTMAN_AUTH_BYPASS=false
```

Do **not** set Atlas credentials, production secrets, or SMTP credentials for these tests. The test modules provide their own isolated persistence mocks.

## Commands

```bash
# All Jest unit + HTTP integration + middleware tests
npm test

# Unit tests only
npm run test:unit

# HTTP integration tests only (including upload middleware)
npm run test:integration

# Coverage report
npm run test:coverage

```

To run only the two representative controllers:

```bash
npx jest --runInBand test/controllers/Auth.controller.unit.test.js test/controllers/Auth.controller.integration.test.js
npx jest --runInBand test/controllers/User-publications.controller.unit.test.js test/controllers/User-publications.controller.integration.test.js
```

## Clean coverage report

PowerShell:

```powershell
Remove-Item -Recurse -Force .\coverage -ErrorAction SilentlyContinue
npm run test:coverage
```

Bash:

```bash
rm -rf coverage
npm run test:coverage
```

Jest writes `coverage/lcov-report/index.html`, `coverage/lcov.info`, and `coverage/coverage-summary.json`.

The thresholds in `jest.config.json` are intentionally modest initial gates because most controllers remain `todo`. They are not a claim that the whole backend has strong coverage. Raise them after each controller's tests become active and the coverage report is reviewed.

## Current limitations and next QA steps

1. The integration tests mock Mongoose models. They do not validate MongoDB indexes, schema casting against a live server, transactions, or actual query plans.
2. Auth HTTP tests cover registration, login, role-specific login, change-password, and recovery enumeration behavior. Expand with token expiry, disabled accounts, duplicate-key races, and recovery-mail failures.
3. Publication HTTP tests cover public reads, JWT protection, multipart image upload, owner checks for updates, and admin-only deletion as currently mounted.
4. Upload tests cover MIME allowlist, field name, generated filenames, and the 5 MiB limit. The implementation does not inspect file signatures or perform malware scanning.
5. The route currently restricts publication deletion to admins before the controller executes, although the controller itself permits owner/admin. The integration test asserts the route's current behavior; this is a documented policy difference to decide separately.
6. Complete the 11 controller template pairs one module at a time. Do not turn `todo` cases into assertions until the real controller and route contract have been inspected.

## Engineering rationale

The suite uses **Jest 30 + ES Modules** (`--experimental-vm-modules`, `jest.unstable_mockModule`, dynamic imports) and **Supertest**. This keeps the current module system intact and follows the reference project's useful testing conventions without copying its product model or business logic.
