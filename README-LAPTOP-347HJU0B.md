# Secure AI Hospital E-Report System

Production-ready full-stack healthcare platform with secure doctor/patient workflows and AI-assisted report summaries.

## 1) Full Backend Code

Backend folder: `backend/`

Implemented architecture:
- `backend/config/`
- `backend/controllers/`
- `backend/routes/`
- `backend/models/`
- `backend/middleware/`
- `backend/services/`
- `backend/utils/`
- `backend/uploads/`

Core features:
- Express + MongoDB Atlas (Mongoose)
- JWT access + refresh tokens with rotation and revocation
- bcrypt password hashing
- Role-based access control (`patient`, `doctor`, `admin`)
- Secure multer file uploads
- Input validation with `express-validator`
- Local LLM analysis endpoint `POST /api/ai/analyze` with safe fallback behavior
- Dataset export + training pipeline for local assistant (`npm run ai:dataset`, `npm run ai:train`)
- Helmet, CORS, rate limiting, structured error middleware

## 2) Full Frontend Code

Frontend folder: `frontend/`

Implemented architecture:
- `frontend/src/pages/`
- `frontend/src/components/`
- `frontend/src/layouts/`
- `frontend/src/context/`
- `frontend/src/hooks/`
- `frontend/src/services/api/`

Core features:
- React + Vite + Tailwind CSS
- React Router protected routes
- Context API authentication state
- Axios API layer with token refresh interceptor
- Doctor dashboard: patient creation, patient timeline, report workflows
- Patient dashboard: read-only records, uploads, AI summary panel
- Responsive SaaS-style UI

## 3) Setup Instructions

### Prerequisites
- Node.js 18+
- npm 9+
- MongoDB Atlas cluster
- Ollama (local model runtime)

### Backend setup
1. `cd backend`
2. `cp .env.example .env` (or create `.env` manually on Windows)
3. Fill in env values (Atlas URI, JWT secrets, local model config)
4. Start Ollama and pull your model once, for example:
   - `ollama pull llama3.2:3b-instruct-q4_K_M`
   - `ollama serve`
5. Build dataset and train the assistant index:
   - `npm run ai:train`
6. `npm install`
7. `npm run dev`

Backend runs on `http://localhost:5000`.

### Frontend setup
1. `cd frontend`
2. `cp .env.example .env` (or create `.env` manually on Windows)
3. Set `VITE_API_BASE_URL=http://localhost:5000/api`
4. `npm install`
5. `npm run dev`

Frontend runs on `http://localhost:5173`.

## 4) Environment Variables Template

### Backend (`backend/.env`)
Use `backend/.env.example`:
- `PORT`
- `NODE_ENV`
- `MONGODB_URI`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `JWT_ACCESS_EXPIRES_IN`
- `JWT_REFRESH_EXPIRES_IN`
- `LOCAL_LLM_ENABLED`
- `LOCAL_LLM_PROVIDER`
- `LOCAL_LLM_MODEL`
- `LOCAL_LLM_BASE_URL`
- `LOCAL_LLM_TIMEOUT_MS`
- `LOCAL_AI_DATASET_PATH`
- `LOCAL_AI_INDEX_PATH`
- `LOCAL_AI_TOP_K`
- `LOCAL_AI_MIN_SCORE`
- `FRONTEND_URL`
- `MAX_FILE_SIZE_MB`

### Frontend (`frontend/.env`)
Use `frontend/.env.example`:
- `VITE_API_BASE_URL`

## 5) Run Commands

### Local development
- Backend:
  - `cd backend`
  - `npm install`
  - `npm run ai:train`
  - `npm run dev`
- Frontend:
  - `cd frontend`
  - `npm install`
  - `npm run dev`

### Production build
- Backend:
  - `cd backend`
  - `npm install --omit=dev`
  - `npm start`
- Frontend:
  - `cd frontend`
  - `npm install`
  - `npm run build`
  - `npm run preview`

## 6) Deployment Steps

### MongoDB Atlas
1. Create cluster and database user.
2. Add network access (IP allowlist).
3. Copy connection string into backend `MONGODB_URI`.

### Backend on Render or Railway
1. Create new Web Service from `backend` directory.
2. Build command: `npm install`
3. Start command: `npm start`
4. Add backend env vars from `backend/.env.example`.
5. Set `NODE_ENV=production`.
6. Confirm health endpoint: `GET /health`.

### Backend via Docker
1. `cd backend`
2. `docker build -t secure-ai-hospital-backend .`
3. `docker run -p 5000:5000 --env-file .env secure-ai-hospital-backend`

### Frontend on Vercel
1. Import `frontend` directory as project.
2. Build command: `npm run build`
3. Output directory: `dist`
4. Add env var: `VITE_API_BASE_URL=https://<your-backend-domain>/api`
5. Deploy and verify login + dashboard flows.

## Key API Endpoints

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/patients/me` (patient)
- `POST /api/patients` (doctor/admin)
- `GET /api/patients` (doctor/admin)
- `GET /api/patients/:patientId` (doctor/admin)
- `PATCH /api/patients/:patientId` (doctor/admin)
- `POST /api/reports/doctor` (doctor/admin)
- `POST /api/reports/patient-upload` (patient)
- `GET /api/reports`
- `GET /api/reports/:reportId`
- `POST /api/ai/analyze`
- `POST /api/ai/train` (admin, retrain assistant index)

## AI Analyze Response Contract

`POST /api/ai/analyze` returns:

```json
{
  "clinical_summary": "...",
  "patient_friendly_summary": "...",
  "risk_flags": [],
  "recommended_followup": "..."
}
```

If AI fails, a safe fallback summary is returned and the app does not crash.
