# Gotcha!

Lost and found web app for Universiti Malaya. Prototype for WIA2006 Systems Analysis and Design, OCC 10, group weshowspeed.
Student project concept, not an official UM service.

## Open it online

https://dejettss.github.io/WIA2006-GOTCHA-/

Every push to `main` is tested, built and published by `.github/workflows/deploy.yml`.
This needs **Settings > Pages > Source: GitHub Actions**. The data stays in your own browser, so you only see your own changes.

## Run it on your computer

You need Node.js 22 or newer.

```
npm install
npm run dev
```

Open http://localhost:5173 and use **Try the demo** on the login page. The sample accounts are in `src/data/seed.ts`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app for development |
| `npm test` | Tests the full claim journey, the matching and the privacy rules |
| `npm run build` | Checks the types and builds the app into `dist` |

## Demo in two tabs

1. Tab 1: log in as Sutrisno and report a lost item.
2. Tab 2: log in as Suparto and report the same item as found. Sutrisno gets a match.
3. Tab 1: open the match, then claim the item with a hidden detail.
4. Tab 2: sign out and log in as FCSIT office staff. Record the item as received, then approve the claim.
5. Tab 1: open the collection details and confirm the return.

**Reset sample data** on the login page puts everything back to the start.

## How it is built

React, TypeScript, Vite, Tailwind CSS and React Router. The design follows the group's Figma file.

```
src/pages      screens
src/ui         shared parts: menu, buttons, map, photo upload
src/services   the rules: login, reports, matching, claims, messages
src/data       local database, sample data, table types from the ERD
```

Screens only call `src/services`. The services read and write `src/data/db.ts`, which saves to the browser's localStorage.
When Supabase is added, only the services change.

`src/data/schema.ts` is generated from the final ERD in the report, so do not edit it by hand.

## How matching works

Each lost report is compared with each found report: same category (40), shared words in the name and description (up to 25),
same place (20) or same zone (12), and close dates (up to 15). 70 or more is a strong match, 45 to 69 is a possible match.

## Limits of this version

- Data stays in one browser. Two people on two computers do not share data yet.
- The rules run in the browser, so a technical user could get around them. Real protection comes with Supabase.
- No email is sent. "Forgot password" sets a new password directly.
