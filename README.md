# Habit Tracker

A simple, offline-first daily habit tracker built with plain HTML, CSS, and vanilla JavaScript, with optional Supabase authentication and per-user PostgreSQL + RLS sync. Guest habits are persisted locally in `localStorage` under `habitTracker.v1`, while signed-in accounts sync isolated habits and theme preferences to Supabase.

## Folder Structure

```text
habit-tracker/
├── index.html            # Main habit tracker page
├── login.html            # Sign-in page
├── signup.html           # Account creation page
├── forgot-password.html  # Password reset request & recovery page
├── scheme.sql            # Supabase PostgreSQL schema, triggers, RLS, and RPCs
├── css/
│   └── style.css         # Design tokens (light/dark), Inter typography, layout, auth UI
├── js/
│   ├── utils.js          # Local date helpers and ID generator
│   ├── storage.js        # localStorage (guest) & Supabase CRUD/RPC wrapper
│   ├── supabase-client.js# Supabase client singleton & instant sign-out helper
│   ├── habits.js         # Business logic (per-user/guest state + operations)
│   ├── ui.js             # Rendering + delegated DOM event handlers
│   ├── app.js            # Entry point: initialization and visibilitychange reset
│   └── auth.js           # Shared auth page controller (login, signup, reset)
├── architecture.md       # Layered technical architecture
├── pr.md                 # Product requirements
├── pages.md              # UI states and Stitch design prompts
├── stitch/               # Exported Google Stitch reference screens (HTML + PNG)
└── README.md
```

## Running Locally

Open `index.html` directly in your browser for offline guest mode, or serve the folder over HTTP (required for Supabase Auth redirects and session testing), e.g. `npx serve .` or a local Node static server on `http://localhost:3000`.
