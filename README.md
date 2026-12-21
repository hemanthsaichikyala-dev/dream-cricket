# IPL Fantasy Tournament Simulator

A multiplayer IPL fantasy tournament simulator built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **MongoDB (Mongoose)**, **Socket.IO**, and minimal **Framer Motion**.

**No authentication required.** Friends create or join rooms instantly using a display name and a unique 6-character room code. Temporary participant identity is stored only in browser `sessionStorage`.

## Features

- **Instant Multiplayer Rooms**: Create a tournament room, share the 6-char room code, see real-time lobby updates, ready status, disconnect/reconnect handling, duplicate-name prevention, and lock joining after team selection begins.
- **IPL Player Database & Ratings**:
  - Includes a built-in **DEMO** player dataset (clearly labeled `isDemo: true`).
  - Admin-friendly **CSV/JSON import** at `/players` to load verified historical IPL datasets across multiple seasons.
  - Configurable rating formulas for **Batting**, **Bowling**, **Fielding**, and **Overall** ratings (0–100) in both **Career** and **Recent Form** modes.
- **3 Team Selection Modes**: Live **Auction Mode** (with purse tracking & real-time bidding), **Snake Draft Mode**, and **Free Selection Mode** — all with strict backend validation (11 players, max 4 overseas, ≥1 WK, balanced batting/bowling, C/VC selection).
- **Ball-by-Ball T20 Simulation Engine**: Simulates every delivery internally factoring in player ability, matchups, powerplay/middle/death overs, pitch type, required run rate pressure, bowling limits (4 overs/bowler), extras, wickets, run-outs, strike rotation, and **Super Overs**.
- **Automatic Highlights & Full Scorecards**: Extracts sixes, fours, wickets, run-outs, hat-tricks, fifties, centuries, five-wicket hauls, consecutive boundaries, last-over thrillers, super overs, and winning moments with commentary templates. Full batting/bowling scorecards and Player of the Match are saved in MongoDB.
- **Full Tournament Flow**: Round-robin fixtures, automatic **Points Table with Net Run Rate (NRR)**, **Qualifier 1**, **Eliminator**, **Qualifier 2**, **Grand Final**, and **Champion** page.

## MongoDB Collections

- `Players`
- `Tournaments`
- `TournamentParticipants`
- `FantasyTeams`
- `Auctions`
- `Matches`
- `MatchEvents`
- `Scorecards`
- `TournamentStandings`

## Local Installation

```bash
npm run install:all
cp .env.example server/.env
```

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 (API + Socket.IO on http://localhost:4000)
npm run dev:server

# Terminal 2 (Frontend on http://localhost:5173)
npm run dev:client
```

> If `MONGODB_URI` is left empty or unreachable in local dev, the server automatically starts an in-memory MongoDB instance (`mongodb-memory-server`) so you can run and test immediately. Set `MONGODB_URI` in `server/.env` for persistent storage.

## Importing Real IPL Player Datasets (CSV / JSON)

Go to `/players` and click **Import CSV / JSON**. Supported column/field names include:

`name`, `iplTeam`, `nationality`, `role` (`BAT`/`BOWL`/`AR`/`WK`), `battingStyle`, `bowlingStyle`, `season`, `basePrice`, `matches`, `runs`, `ballsFaced`, `battingAverage`, `strikeRate`, `fours`, `sixes`, `boundaryPct`, `fifties`, `hundreds`, `consistency`, `overs`, `wickets`, `bowlingAverage`, `economy`, `bowlingStrikeRate`, `dotBallPct`, `catches`, `stumpings`, `runOuts`.

## Deployment

- **Backend**: Deploy `server/` to Render, Railway, or Fly.io with `MONGODB_URI` (e.g. MongoDB Atlas), `PORT`, and `CLIENT_ORIGIN` set.
- **Frontend**: Deploy `client/` (`npm run build`, output `dist/`) to Vercel or Netlify with `VITE_API_URL` pointing to your deployed backend URL.

