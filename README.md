# Riyaz

**Voice-controlled vocational skill training.** Learners speak naturally instead of typing or tapping menus, practice real-world trade tasks in a safe simulation, receive instant mentor feedback, and are assessed across **Safety**, **Procedure**, **Diagnosis**, and **Communication**.

---

## Key Features

- **Landing Page (`/`)**: Dynamic Next.js App Router landing page with EN / हिन्दी language toggle, interactive scenario demo card, Lenis smooth scrolling, and trade interest voting.
- **Authentication (`/auth`)**: Supabase Auth supporting Google OAuth, email/password sign-in, account creation, and password reset (`/auth/reset-password`), protected by [middleware.ts](file:///n:/demo/demo-vc/middleware.ts) and client-side `AuthGuard`.
- **2-Step Onboarding (`/onboarding`)**:
  1. Multi-select spoken language picker (14 Indian languages including English, हिन्दी, Hinglish, বাংলা, मराठी, తెలుగు, தமிழ், ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ, ଓଡ଼ିଆ, অসমীয়া, اردو).
  2. Live Web Audio microphone test with reactive audio bars (plus accessible tap-mode fallback).
- **Dashboard (`/dashboard`)**: Displays live and upcoming trade simulations — featuring **Blackout: The Night Shift** (Electrician Safety) alongside planned modules for Carpentry, Welding, Healthcare Aide, and Plumbing.
- **Voice-Controlled Simulation (`/play`)**: Interactive 3D (`@react-three/fiber`) and Lite 2D simulation powered by an XState v5 state machine (`blackoutMachine`), Web Audio VAD, barge-in cancellation, and spoken mentor dialogue.
- **Trainer View (`/trainer`)**: Class-wide attempt history, weighted scores, badges, and common mistake tracking.

---

## Voice & Scenario Architecture

The voice pipeline is scenario-driven and designed for low latency and zero hardcoding:

- **Scenario Registry (`src/engine/scenario/types.ts`, `src/scenarios/registry.ts`)**: Each trade simulation exports a `ScenarioSpec` manifest (`sttVocabulary`, `actions`, `intentAliases`) consumed dynamically by STT, intent resolution, and UI hints.
- **Resilient STT (`src/lib/voice/stt.ts`, `/api/transcribe`)**: Routes between **Wispr Flow** and **Groq Whisper (`whisper-large-v3-turbo`)**, seeded with the active scenario's vocabulary, with automatic fallback to Browser Web Speech API (`en-IN` / `hi-IN`).
- **Cascaded Intent Resolution (`src/game/intent/resolver.ts`, `src/lib/voice/interpret.ts`, `/api/interpret`)**:
  1. Local embedding similarity search (`ActionEmbeddingIndex`) + negation detection.
  2. Circuit-breaker-protected LLM interpretation (Groq / Anthropic) for English, Hindi, and Hinglish.
  3. Deterministic phrase-catalog fallback (`matchUtterance`) so valid commands never fail with a `5xx` error.
- **Unified Voice Turn (`/api/voice-turn`)**: Combines `Audio → STT → Intent` in a single round trip with per-stage timing telemetry.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript
- **Styling & Motion**: Tailwind CSS v4, Lenis (`lenis`)
- **Auth & Persistence**: Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **Game State & 3D**: XState v5 (`@xstate/react`), Three.js (`@react-three/fiber`, `@react-three/drei`)
- **Voice & NLP**: Wispr Flow, Groq (`whisper-large-v3-turbo`, LLM interpretation), Anthropic fallback, Fuse.js
- **Testing**: Vitest

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create `.env.local` in the project root:

```env
# Supabase (Dashboard -> Project Settings -> API)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key

# Voice STT & Intent Interpretation
GROQ_API_KEY=your-groq-api-key
WISPR_FLOW_API_KEY=your-wispr-flow-key          # optional
ANTHROPIC_API_KEY=your-anthropic-api-key        # optional fallback
```

### 3. Configure Supabase Auth

In your Supabase Dashboard:
1. **Authentication → Providers → Google**: Enable Google OAuth and copy the Supabase callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) into Google Cloud Console → **Authorised redirect URIs**.
2. **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: `http://localhost:3000/auth/callback**` and `http://localhost:3000/auth/reset-password`

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Or run with Docker (no secret keys required)

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The app starts and serves the main screen without any API keys; features that use optional keys show a clear configuration notice if unconfigured.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build + TypeScript check |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npx vitest run` | Run unit tests |
| `npm run eval:intents` | Run voice intent evaluation benchmark |

---

## Voice Intent Evaluation & Utterance Recording

- Open `/dev/voice` in the browser to test spoken or typed utterances against the live XState machine, inspect embedding similarity scores and latency breakdowns, toggle fallback simulations (`LLM down`, `network down`, `embedding unavailable`), or run the **Demo Rehearsal Helper**.
- Every spoken or typed utterance in `/dev/voice` is logged in memory (transcript and metadata only — no raw audio is stored) and can be exported via **Download JSON**.
- Curate labeled entries in `data/utterances.json` and run:

```bash
npm run eval:intents
# Optional: run only the legacy phrase-list baseline
npm run eval:intents -- --baseline
```
