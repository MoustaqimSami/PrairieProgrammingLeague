# Deploying to Vercel

The site runs on Vercel as two parts:

- **The React site** is built once (`npm run build`) into static files in `client/dist`, which Vercel serves from its CDN.
- **The Express API** runs as one *serverless function*, `api/index.js`. Instead of a server that's always on, Vercel starts the function when a request to `/api/...` arrives.

The database lives outside Vercel, on **Neon** (hosted Postgres), which you add from Vercel's Storage tab in a couple of clicks.

## What's already set up in the repo

| File | What it does |
| --- | --- |
| `vercel.json` | Tells Vercel how to build (`npm run build`), where the built site is (`client/dist`), and how to route: `/api/*` goes to the function, everything else to `index.html` so React Router can show the right page |
| `api/index.js` | The serverless function. It just exports the same Express app the local server uses |
| `server/src/db/pool.js` | Uses 1 database connection per function instance on Vercel, so lots of instances don't exhaust the database |

## Steps

### 1. Import the project

1. Go to [vercel.com](https://vercel.com) and sign up with your GitHub account.
2. **Add New… → Project**, then pick `PrairieProgrammingLeague` (if it isn't listed, click "Adjust GitHub App Permissions" and allow the repo).
3. On the configure screen, set **Framework Preset** to **Other** and make sure **Root Directory** is the repo root (`./`), **not** `client`. Vercel may suggest `client` because it spots the React app there; if you accept it, `vercel.json` is ignored and the build fails with "No Output Directory named dist". Leave the build and output overrides off: `vercel.json` sets them.
4. Click **Deploy**. In a minute you'll have a URL like `prairie-programming-league.vercel.app`.

The pages will load, but the schedule will say it can't load yet: there's no database.

### 2. Add a database

1. In your project, open the **Storage** tab → **Create Database** → choose **Neon** (Serverless Postgres) → pick the free plan and a region close to the prairies (e.g. US East or Canada if offered).
2. Connect it to the project for all environments (Production, Preview, Development).
3. Check **Settings → Environment Variables**: you should see `DATABASE_URL`. That's the one our code reads.

### 3. Create the tables and the schedule

The database starts empty, so run our migrations and seed against it from your computer:

```sh
npm install -g vercel          # Vercel's command-line tool
vercel login
vercel link                    # run in the repo folder; pick the project you just made
vercel env pull server/.env --environment=production   # downloads DATABASE_URL into server/.env (Git ignores it)
npm run db:migrate
npm run db:seed
```

Both scripts print `database: <host>` first. Check it's a Neon host (`...neon.tech`), not `localhost`. If the pull only shows `VERCEL_OIDC_TOKEN`, the database variable isn't set for the environment you pulled; the `--environment=production` flag above avoids that.

Careful: after this, your local `server/.env` points at the **live** database. To go back to your local one, change `DATABASE_URL` back (or keep the live one in a separate file).

### 4. Redeploy

Environment variables only reach deployments made after they were added. Go to **Deployments**, open the menu on the latest one, and click **Redeploy**.

Then check:

- `https://<your-url>/api/health` shows `{"ok":true}`
- the Schedule page lists the six contests
- the Leaderboard shows the countdown

### 5. Custom domain

The site lives at **https://prairieprogrammingleague.com**. To change or add a domain: **Settings → Domains → Add**, type the domain, and follow the DNS instructions Vercel shows for wherever the domain was bought. If the main domain changes, also update `siteUrl` in `client/src/config.js` and the `og:image`, `og:url` and canonical URLs in `client/index.html`, so link previews keep working.

## After that

- **Every push to `main` deploys automatically.** Pull requests get their own preview URL.
- **Adding Kattis links:** with `server/.env` pointing at the live database, run
  `npm run scrape -- --links --round 2 --contest <in-person url> --upsolve <upsolve url>`.

## Turning on the live leaderboard

The scraper doesn't run on Vercel: Vercel's free cron jobs only run once a day, which is
too slow during a contest. Instead GitHub runs it for free (the repo is public) from
`.github/workflows/scrape.yml`. It needs to know where the database is:

1. **Give GitHub the database address.** Copy the `DATABASE_URL` value from `server/.env`
   (or Vercel → Settings → Environment Variables). On GitHub open the repo →
   **Settings → Secrets and variables → Actions → New repository secret**, name it
   `DATABASE_URL`, paste the value and save. Secrets are hidden from logs and from
   anyone reading the repo.
2. **Run it once by hand.** GitHub → **Actions** tab → **Update leaderboard from Kattis**
   → **Run workflow**. Type `1` in the contest box to read Contest 1 now. Each run first
   applies any new database migrations (`npm run db:migrate`), then scrapes. Open the run:
   the log should say `contest 1: saved N teams` and `contest 1 upsolve: saved N teams`.
3. **Check the site.** The Leaderboard page now shows the standings. No redeploy is needed:
   the site reads the database on every visit.

From then on it runs by itself. If a run fails, GitHub emails you, and the log says why
(for example "Kattis returned 403" if Kattis blocks the bot). GitHub pauses scheduled
workflows in a repo with no commits for 60 days; if that happens, the Actions tab has an
"Enable workflow" button.
- Vercel's free Hobby plan is for non-commercial projects, which fits a student league.

## Connecting the attendance sheet

The leaderboard counts tickets, and in-person attendance comes from the coaches' Google Sheet.
The scheduled GitHub job copies it into the database before each scrape (`npm run sheet:sync`).
It reads the sheet the same way as anyone with the link, so no Google account setup is needed.

1. Copy the sheet's id from its link: the long part between `/d/` and `/edit`.
2. GitHub → the repo → Settings → Secrets and variables → Actions → New repository secret.
   Name: `ATTENDANCE_SHEET_ID`, value: the id. (It's a secret because anyone with the id can read the sheet.)
3. Actions → "Update leaderboard from Kattis" → Run workflow. The "Copy the attendance sheet"
   step lists rows worth fixing, such as a Kattis ID that is an email address.

The sheet is only read, never changed. A link in its "Contest Links" tab is saved for that month's
contest; an empty cell leaves the saved link alone.

## The admin area (/admin)

Coaches sign in at `/admin` (there's a "Coaches" link in the footer) to add contests,
add students and check people in. Each in-person check-in is worth 10 tickets and
shows on the leaderboard straight away. No secrets or settings are needed: admins,
hashed passwords and sign-in sessions all live in the database.

**First admin.** Migration `010_first_admin.sql` creates Sami's admin account (the password
was shared privately; change it and the sign-in email under **Account**). To add an admin
or reset a password from the command line instead: on your computer, with `server/.env` pointing at the live
database (the same `DATABASE_URL` Vercel uses):

```bash
npm run db:migrate          # adds the admin tables (the scheduled job also does this)
npm run admin:create -- --email you@example.com --name "Your Name"
```

It prints a random password. Sign in at https://prairieprogrammingleague.com/admin/login,
then change it under **Account**. Owners add other coaches under **Admins** (tick "Owner" to let them manage admins too); each gets a
random first password to send them privately. Running `admin:create` again for the
same email resets that admin's password, if someone gets locked out.

**The Google Sheet is retired** once the first admin exists: `npm run sheet:sync` skips
itself from then on, so it can never overwrite edits made on the site. Everyone already
copied from the sheet stays, with their attendance.
