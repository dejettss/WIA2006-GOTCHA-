# Gotcha!

Lost and found web app for Universiti Malaya. Prototype for WIA2006 Systems Analysis and Design, OCC 10, group weshowspeed.
Student project concept, not an official UM service.

## What it does

- Report a lost or found item with photos and a campus location
- Search and filter reports, or browse them on the campus map
- Suggest matches between lost and found reports, and notify the owner
- Claim an item with a hidden detail, which only the owner and campus staff can see
- Let staff record items at a counter, review claims and remove wrong listings
- Give the owner a collection reference, and close the report after the item is returned
- Chat inside the app without sharing contact details

## Open it online

https://dejettss.github.io/WIA2006-GOTCHA-/

Every push to `main` is tested, built and published by `.github/workflows/deploy.yml`.
This needs **Settings > Pages > Source: GitHub Actions**. The data stays in your own browser, so you only see your own changes.

## Run it on your computer

You need Git and Node.js 22.12 or newer.

```
git clone https://github.com/dejettss/WIA2006-GOTCHA-.git
cd WIA2006-GOTCHA-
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

Use two tabs of the same browser. Each tab can have a different account.

1. Tab 1: log in as Sutrisno and report a lost item.
2. Tab 2: log in as Suparto and report the same item as found. Sutrisno gets a match.
3. Tab 1: open the match, then claim the item with a hidden detail.
4. Tab 2: sign out and log in as FCSIT office staff. Open the claim, record the item as received, then approve it.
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

Screens read and save data only through `src/services`. The services read and write `src/data/db.ts`, which saves to the browser's localStorage.
If a shared database such as Supabase is added later, the screens can stay the same.

`src/data/schema.ts` is generated from the group's final ERD, so do not edit it by hand.

## How matching works

Each lost report is compared with each found report: same category (40), shared words in the name and description (up to 25),
same place (20) or same zone (12), and close dates (up to 15). An item found more than one day before the loss is never a match.
A score of 70 or more is a strong match, 45 to 69 is a possible match.

## Limits of this version

- Data stays in one browser. Two people on two computers do not share data yet.
- The rules run in the browser, so a technical user could get around them. Real protection needs a server.
- No email is sent. "Forgot password" sets a new password directly.
