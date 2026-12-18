# Year Out

Year Out logs the hours of one student placement. The student writes the hours
of each week. The company supervisor confirms the week or sends it back with a
comment. The system adds up only the confirmed weeks, so the total can always
be explained week by week. The coordinator sees who is still short of the
required hours.

## Roles and rules

- Student: logs one week at a time (hours and a note). A week can be logged once.
  A week over 48 hours, or one that has not started yet, is refused.
- Supervisor: confirms a week or returns it with a comment. A returned week
  leaves the total until the student sends it again and it is confirmed.
- Coordinator: sees placements below the required hours, and can mark a
  placement completed only when the confirmed sum meets the agreement.

## Run it from a clean start

Requirements: Node.js 22 and Docker Desktop.

1. Install the packages: `npm ci`
2. Create `.env.local` from `.env.example` and set two values:
   - `SESSION_SECRET`: generate it with
     `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
   - `DEMO_PASSWORD`: any password of 12 or more characters. All demo accounts use it.
   - Keep the `DATABASE_URL` line from the example.
3. Start PostgreSQL 16 with Docker: `docker compose up -d --wait`
   (the same as `npm run db:up`). It listens only on `127.0.0.1:55432`.
4. Run the migrations: `npm run db:migrate`
5. Load the seed data: `npm run db:seed` (it can be run again at any time)
6. Start the app: `npm run dev` and open http://localhost:3000

To test from zero: `docker compose down -v`, then repeat steps 3 to 6.

## Demo accounts

All use the password you set in `DEMO_PASSWORD`.

| Role | Name | Email |
|---|---|---|
| Student | Yusuf Al-Hamdan | yusuf.alhamdan@yearout.test |
| Student | Layla Al-Najjar | layla.najjar@yearout.test |
| Supervisor | Khaled Al-Mansour | khaled.mansour@yearout.test |
| Supervisor | Rana Al-Shami | rana.shami@yearout.test |
| Coordinator | Salma Al-Khatib | salma.khatib@yearout.test |

The seed gives Yusuf 118 confirmed hours of 240, one returned week and one
waiting week. Layla has exactly 240 confirmed hours.

## How it is built

```
Browser -> pages and Server Actions -> Zod validation -> PlacementService (rules)
        -> repositories (src/lib/repositories) -> Drizzle ORM -> PostgreSQL 16
```

- `src/app`: pages and Server Actions. They never import the ORM.
- `src/domain`: types, Zod schemas, week and hours helpers.
- `src/server/service.ts`: business rules and role checks.
- `src/lib/repositories`: the only code that talks to the database
  (PostgreSQL repositories, and in-memory ones used by fast tests).
- `src/lib/db`: Drizzle schema and client.
- `db/migrations`: numbered SQL files. `db/seed.sql`: rerunnable seed.
- `db/queries`: the hours query and examples of the database refusing wrong rows.

## Database rules (constraints)

- One log per placement and calendar week: `UNIQUE (placement_id, week_start)`.
- A week starts on a Monday, hours are between 0.5 and 48 in half-hour steps.
- A returned week must have a comment, and a decided week must have a decision time.
- One active placement per student (partial unique index).

Try them: `npm run db:query -- db/queries/refuse_duplicate_week.sql`

## Useful commands

| Command | What it does |
|---|---|
| `npm test` | 67 tests (rules, repositories, login, logger) |
| `npm run db:check` | reads the hours through the repositories |
| `npm run db:query -- db/queries/hours.sql` | confirmed hours as a SQL sum |

## Docs

- Bug notes: `docs/bugs.md`
- Slides: `docs/slides/slides.pdf`

## Sources and tools

Next.js, React, Zod, Drizzle ORM, postgres.js and PostgreSQL documentation.
An AI assistant (Claude by Anthropic) helped explain concepts and write code.
I ran the code, tested it, and made the decisions described in the slides.