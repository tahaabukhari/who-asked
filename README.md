# Who Asked?

![The home page, with seven suspects against a yellow wall](docs/home.png)

A quiz party game for 3 to 30 people on their phones. One person makes a room, and the rest join with its four-letter code. Everyone writes two questions. The room answers each one, then guesses who asked it.

- **1 point** for the right answer
- **1 point** for picking the right suspect

You can't score on your own question, so tap an answer anyway and look innocent.

![Lobby, question, guess, reveal and final score on a phone](docs/game.png)

Semester project for Cloud Computing (DS, 7th semester). It runs on the new AWS Amplify, which hosts the website and the Postgres database.

## How it works

```
phone or projector ──► Next.js pages on Amplify's CDN
        │
        └── every 1.2 s ──► data API ──► Postgres functions ──► private tables
```

- **The rules live in the database.** The browser can only call the functions in [`migrations/`](migrations). The tables are in a schema that the API does not serve, so nobody can read the answers or the authors early.
- **No accounts.** Joining a room gives your browser a secret token, and the token is your seat.
- **No timer job.** Whichever player asks first after a phase has run out moves the room on, under a row lock. A sleeping backend therefore costs nothing.
- **Rooms delete themselves** after a day.

| Folder | Content |
| --- | --- |
| [`app/`](app) | Pages, styles and the `/health` route |
| [`components/`](components) | Lobby, question, guess, reveal and score screens |
| [`lib/`](lib) | Calls to the backend, polling, ranking |
| [`migrations/`](migrations) | Tables, game rules and access grants |
| [`tests/`](tests) | Unit tests, and backend tests that play whole games |
| [`scripts/crowd.mjs`](scripts/crowd.mjs) | Simulated players and the load test |

## Run it on your computer

You need Node.js 24, Docker, and an AWS CLI that has the `amplifygen3` commands. You don't need an AWS account for this.

```bash
npm ci
aws amplifygen3 local run    # Postgres and the data API in Docker
npm run dev                  # http://localhost:3000
```

Put the URL and key that the second command prints into `.env.local`:

```
AMPLIFY_BACKEND_URL=http://localhost:3001
AMPLIFY_BACKEND_PUBLISHABLE_KEY=<the publishable key>
```

To try the game alone, make a room and let bots join it:

```bash
node scripts/crowd.mjs KXQT 5
```

If you change the migration, empty the private schema before you reset, because the reset only clears `public`:

```bash
aws amplifygen3 local db query "drop schema if exists private cascade"
aws amplifygen3 local reset --yes
```

## Test it

```bash
npm run typecheck && npm run lint
npm test                 # unit tests
npm run test:backend     # plays whole games against the local backend, about a minute
node scripts/crowd.mjs load 10 10    # 10 rooms of 10 players for 40 seconds
```

GitHub Actions runs everything except the backend tests and the load test on every push.

## Deploy it

See [DEPLOY.md](DEPLOY.md).
