# VendorFlow

A vendor onboarding, approval and contract renewal tracker powered by a user's own Claude plan through a remote MCP server. The app itself contains no AI APIs.

## Structure
- `frontend/`: React + Vite dashboard
- `backend/`: Express API + remote MCP server
- `database/schema.sql`: Supabase schema and demo policies

## 1. Create Supabase database
1. Create a Supabase project.
2. Open SQL Editor and run `database/schema.sql`.
3. Copy Project URL, anon/public key, and service-role key from Project Settings > API.

## 2. Configure backend
In `backend/`, copy `.env.example` to `.env` and fill:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `MCP_API_KEY` (create a long random secret)
- `PORT` (Render supplies this automatically)

Then:
```bash
cd backend
npm install
npm start
```
Health check: `http://localhost:3001/health`

## 3. Configure frontend
In `frontend/`, copy `.env.example` to `.env` and fill:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Then:
```bash
cd frontend
npm install
npm run dev
```

## 4. Deploy
### Backend on Render
- New > Web Service; connect your GitHub repository.
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`
- Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MCP_API_KEY`.
- Deploy. Confirm `/health` works.
- MCP endpoint is `https://YOUR-SERVICE.onrender.com/mcp`.

### Frontend on Vercel
- Import the same GitHub repository.
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`
- Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Deploy.

## 5. Connect Claude
In Claude, open Settings / Customize > Connectors > Add custom connector. Choose Custom > Web, enter the deployed MCP URL ending in `/mcp`, then select API key / Bearer authentication and provide the same `MCP_API_KEY`. Connect the connector and enable it in a conversation.

Claude's UI labels may vary. Remote MCP requires a publicly reachable HTTPS endpoint on port 443.

## 6. Demo prompts
- "Add a vendor named ABC Technologies, category Software, email accounts@abc.com, annual contract value 240000 INR, renewal date 2027-12-30, status pending."
- "Show me all pending vendors."
- "Update ABC Technologies to approved."
- "Change the renewal date for ABC Technologies to 2027-11-30."
- "Delete ABC Technologies."

## Important demo security note
The SQL file includes permissive anon policies to make the assignment demo easy to access without login. This is for a disposable demo dataset only, not production. Do not store real vendor banking details, tax IDs, confidential contracts or personal data. The service-role key must remain only in backend environment variables and must never be put in the frontend.
