# Bug notes

Method from Week 7: symptom, boundary, cause, fix, prevention.

## Bug 1: 13 tests failed after the seed names changed

**Symptom.** `npm test` showed 13 failed tests, with messages like
"no_active_placement: You do not have a placement yet" for a student who had one.

**Boundary.** The rules were not wrong. Tests that only checked a refusal
("forbidden") still passed, because they never read data. The tests that needed
real data failed. So the problem was between the test files and the seed data.

**Cause.** The seed users were renamed (new ids like `user-yusuf`). Two test files
still used the old ids and the old email, and one expected name was cut short.

**Fix.** Both test files were replaced with the new ids. All 42 tests passed.

**Prevention.** After a rename, run `npm test` before every commit.

## Bug 2: "Cannot find module" after the project folder was copied

**Symptom.** `npm run dev` failed with "Cannot find module caniuse-lite" and
"react-dom was not found". Tests failed with "Cannot find module zod/v4/classic/external.js".

**Boundary.** Every error pointed to a file inside `node_modules`, not to our own
`src` code. Test files that did not import zod still passed.

**Cause.** The project was copied to another folder with a half-copied `node_modules`.

**Fix.** `npm ci` deleted `node_modules` and reinstalled the exact versions from
`package-lock.json`.

**Prevention.** Never copy `node_modules`. Copy the project without it and run `npm ci`.

## Bug 3: the database refused my user, and then refused the port

**Symptom.** `npm run db:migrate` failed with "password authentication failed for
user yearout", although the Docker container was not even running. After Docker
started, `docker compose up` failed with "ports are not available: ... 5433 ...
forbidden by its access permissions".

**Boundary.** The error came from the connection step, before any of our SQL ran.
`Get-NetTCPConnection -LocalPort 5432` showed a `postgres` process: something else
was already answering on that port.

**Cause.** A PostgreSQL installed earlier on the PC listened on port 5432 and did
not know my user. Then Windows refused port 5433 because it sits inside a port
range reserved by the system.

**Fix.** Docker publishes the database on `127.0.0.1:55432`, and `DATABASE_URL`,
`.env.example` and the README use that port. The migrations and the hours query
then ran on the clean database.

**Prevention.** Bind the database to `127.0.0.1` only, choose an unusual port, and
test from zero with `docker compose down -v`.