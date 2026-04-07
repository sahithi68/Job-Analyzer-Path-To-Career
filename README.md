Job Analyzer — setup and run

Overview
- Frontend: plain HTML/CSS/JS served from `public`.
- Backend: `server.js` (Express) with session-based auth.
- DB: MongoDB via Mongoose (optional but recommended).

Quick start
1. Install dependencies

```bash
npm install
```

2. Create `.env` (or update the existing one) and set values. For a hosted database use MongoDB Atlas; the project already contains a connection string below.

```
# sample Atlas URI (replace with your credentials or use the one you generated):
MONGO_URI=mongodb+srv://Sahithi_68:sahithi123@cluster0.fa9n3yv.mongodb.net/?appName=Cluster0

SESSION_SECRET=replace_with_a_secret
PORT=5000
```

You can also point at a local MongoDB by using a `mongodb://...` URI instead.

3. (Optional) Seed sample data (requires `MONGO_URI` set)

```bash
npm run seed
```

Local Mongo with Docker (recommended for development)
1. Start a local MongoDB with Docker Compose:

```bash
docker compose up -d
```

2. Ensure `.env` either contains `MONGO_URI=mongodb://localhost:27017/job-analyzer` or leave it empty — `seed` will default to local Mongo.

3. Seed and start server:

```bash
npm install
npm run seed
npm start
```

4. Start the server

```bash
npm start
```

5. Open the app
- Visit `http://localhost:5000/` — login page
- To create a new account, click **Create Account** or visit `http://localhost:5000/register.html` directly
- Default seeded admin (if you ran seed): `admin` / `pass`

API endpoints (short)
- POST `/register` { username, email, password }
- POST `/login` { username, password }
- POST `/logout`
- GET `/api/jobs`
- GET `/api/jobs/:id`
- POST `/api/jobs` (auth)
- PUT `/api/jobs/:id` (auth)
- DELETE `/api/jobs/:id` (auth)
- GET `/api/profile` (auth)
- PUT `/api/profile` (auth)
- GET `/api/skillgap` (auth)
- GET `/api/recommend` (auth)
- GET `/api/trending`

Notes & next steps
- The frontend was kept intact; JavaScript in `public/javascript.js` now calls the backend routes. All modules (dashboard, profile, job search, recommendations, skill gap, trending) fetch live data when the user is logged in.
- A dedicated registration page (`register.html`) has been added; users can create accounts without altering the login UI.
- Unauthorized visitors are redirected to the login page when navigating modules.
- To persist data you must set `MONGO_URI` to a running MongoDB.

Troubleshooting
- **DNS errors (`querySrv ECONNREFUSED`)** happen when your network blocks SRV lookups. Try a different internet connection or disable VPN/firewall.
- Ensure your Atlas IP whitelist includes your current IP (or use `0.0.0.0/0` for testing) under **Network Access → IP Whitelist**.
- If DNS remains a problem, use the non-SRV connection string from Atlas (click “+srv disabled” on the connect dialog) and put that entire URI in `.env` as `MONGO_URI=`. This bypasses the SRV record lookup entirely.
- Run `nslookup -type=SRV _mongodb._tcp.cluster0.fa9n3yv.mongodb.net` to verify whether DNS resolution works on your machine.
- If seeding fails, check the message; the script now prints guidance about `MONGO_URI`, network access, and exits cleanly on connection failure.
- The server will attempt the next port if the chosen port is already in use (e.g. 5000→5001); just watch the startup log for the actual port number.
