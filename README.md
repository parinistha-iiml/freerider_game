# The Group Project: React + Neon version

The same game as the artifact (5 weeks, 3 bot teammates, hidden grade rule, whole-number happiness, the reporting treatment and the Organiser analysis). This version runs as a normal website, so **anyone with the link can play and their result saves straight to your database**. Nobody has to send you a code.

- **Frontend:** React 18 + Vite (`src/`)
- **Backend:** two serverless functions on Vercel (`api/`) talking to a free Neon Postgres database
- **Game logic:** `lib/engine.js`, shared by both. When a game is saved, the server replays it from the player's own choices, so scores and bot moves can't be faked.
- **Organiser page:** `https://<your-site>/#organiser`, protected by a password you set

Everything below uses free tiers (Neon Free + Vercel Hobby). Allow about 15 minutes.

---

## 1. Create the database (Neon)

1. Go to https://neon.tech and sign up (Google sign-in is fine).
2. Click **Create project**. Any name works, for example `group-project-game`. Pick the region closest to you (for India, choose **AWS Asia Pacific (Singapore)**).
3. In the project, open **SQL Editor**. Paste the whole contents of `schema.sql`, then click **Run**. You should see "CREATE TABLE".
4. Open **Dashboard → Connect**. Make sure **Connection pooling** is on, then copy the connection string. It starts with `postgresql://` and contains `-pooler`. You will paste it in step 2.

## 2. Put the code online (Vercel)

### Option A: through GitHub (no terminal needed)

1. Create a new **private** repository on https://github.com/new, for example `group-project-game`.
2. On the empty repo page, click **uploading an existing file**. Drag in everything inside this `react-app` folder: `api`, `lib`, `src`, `index.html`, `package.json`, `package-lock.json`, `schema.sql`, `vite.config.js`, `README.md`, `.gitignore`. Do not upload `node_modules` or `.env`. Then click **Commit changes**.
3. Go to https://vercel.com, sign up with GitHub and click **Add New… → Project**. Import the repository.
4. Vercel detects **Vite** on its own. Before you click Deploy, open **Environment Variables** and add these two:
   - `DATABASE_URL` = the Neon connection string from step 1.4
   - `ADMIN_PASSWORD` = any password for the organiser page
5. Click **Deploy**. After about a minute you get a link like `https://group-project-game.vercel.app`.

### Option B: from a terminal

```bash
cd react-app
npm install
npx vercel login
npx vercel link                      # create a new project when it asks
npx vercel env add DATABASE_URL      # paste the Neon string; choose Production, Preview and Development
npx vercel env add ADMIN_PASSWORD
npx vercel --prod
```

## 3. Check it works

1. Open your link and play one game. At the end it should say **"Result saved."**
2. Open `https://<your-site>/#organiser`, enter your `ADMIN_PASSWORD`, and your play should be listed.
3. Click **Exclude** next to your own trial games so they stay out of the analysis. They are kept in the database with `excluded = true` and don't count toward the rule balance.
4. Share the main link with your class.

## How the data is collected

- Players enter a name or roll number. Each finished game becomes one row in the `plays` table. The full record is in the `data` JSON column: hours by week, the team, reports, the score breakdown, the scores from always giving 0 or 10 hours against the same team, the stated motive and the guessed grade rule.
- **Rule assignment is balanced random.** Each new game gets whichever rule (reporting or no reporting) has fewer saved, non-excluded plays. A tie is a coin flip. Players can't choose their rules.
- The organiser page shows effort by week against Nash (0) and the optimum (10), results by teammate type, the effect of reporting and the equilibrium checks. It also has two CSV downloads: one row per play, and one row per person per week.
- For your own SQL, the optional `play_weeks` view gives one row per play per week:
  `SELECT mode, week, AVG(player_hours) FROM play_weeks WHERE NOT excluded GROUP BY 1,2 ORDER BY 1,2;`

## Payoff (hidden from players until the end)

| | |
|---|---|
| Hour kept | +15 happiness (players are told this) |
| Course mark | +40 happiness (players are told this; the project is worth 30 marks) |
| Project grade | 0.5% per team hour (200 hours = 100%), hidden |
| Each team hour, to each member | 0.15 marks = 6 happiness, hidden |
| Return on an hour given | 6 / 15 = 0.4, the same as a 1.6× multiplier shared by 4 (Fehr & Gächter 2000) |
| Reporting | costs the reporter 40, costs the person reported 120 |
| All work / all slack | 1,200 / 750 each |

## Run it on your computer (optional)

```bash
npm install
npm test            # engine checks
npx vercel dev      # runs the site and the API together at http://localhost:3000 (needs step 2B's env vars)
```

`npm run dev` on its own starts only the frontend. Saving fails there because the `/api` functions aren't running.

## Files

```
api/plays.js     GET balance counts, POST a finished game (validated and replayed on the server)
api/admin.js     GET all plays, PATCH include/exclude (needs the x-admin-password header)
lib/engine.js    game rules, bots, scoring, record builder, server-side validation
lib/db.js        Neon connection
src/             React app (Game.jsx, Organiser.jsx, styles.css)
schema.sql       table + optional view
.env.example     the two environment variables
```
