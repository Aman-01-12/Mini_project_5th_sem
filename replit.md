# QuizMaster - Electron Quiz Application

## Project Overview
A secure, cross-platform quiz and test application built with Electron, React, TypeScript, and Supabase. Features separate Teacher and Student panels with kiosk-mode quiz taking and advanced security measures.

## Important Note
This is an **Electron desktop application** that must be run on your local machine (macOS or Windows). It cannot run in the Replit web environment.

## Architecture
- **Frontend**: React 18 + TypeScript + Tailwind CSS
- **Desktop Framework**: Electron 28
- **Backend**: Supabase (Auth, PostgreSQL, Storage)
- **State Management**: Zustand
- **Build Tool**: Vite
- **Packaging**: electron-builder

## Project Structure
```
quiz-master-electron/
├── electron/              # Electron main process files
│   ├── main.js           # Main process entry point
│   ├── preload.js        # Secure preload script for IPC
│   └── kiosk.js          # Kiosk mode window manager
├── src/                  # React application source
│   ├── components/       # Reusable UI components
│   ├── pages/           # Page components (Teacher/Student panels)
│   ├── contexts/        # React contexts for auth and state
│   ├── services/        # Supabase service layer
│   ├── types/           # TypeScript type definitions
│   └── utils/           # Utility functions
├── supabase/            # Database schema and migrations
├── build/               # Build assets (icons, entitlements)
└── scripts/             # Build and validation scripts
```

## Recent Changes
- Initial project setup with complete Electron + React + Supabase architecture
- Implemented secure IPC communication with preload script
- Created database schema with RLS policies
- Built Teacher Panel with course/quiz/question management
- Built Student Panel with quiz taking and kiosk mode
- Added anti-screenshot protection for macOS and Windows
- Implemented auto-save, timer, and grading systems

## Local Setup Instructions

### Prerequisites
- Node.js 18+ and npm
- Git
- Supabase account and project

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Configure Supabase
1. Create a new Supabase project at https://supabase.com
2. Copy `.env.example` to `.env` and add your Supabase credentials:
   ```
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

### Step 3: Set Up Database
Run the SQL schema in `supabase/schema.sql` in your Supabase SQL editor to create all tables and RLS policies.

### Step 4: Run Development Mode
```bash
npm run dev
```
This starts both the React dev server and Electron app.

### Step 5: Build for Production
```bash
# For macOS
npm run build:mac

# For Windows
npm run build:win
```

## Key Features Implemented
- ✅ Teacher Panel: Course/Quiz/Question CRUD
- ✅ Student Panel: Quiz browsing and taking
- ✅ Supabase Auth with role-based access
- ✅ Kiosk mode with anti-screenshot protection
- ✅ Auto-save every 10 seconds
- ✅ Timer and countdown
- ✅ Auto-grading for objective questions
- ✅ Manual grading queue for subjective
- ✅ CSV export of results
- ✅ Focus loss detection
- ✅ Security hardening (disabled devtools, clipboard, printing)

## Security Features
- Content protection API for macOS (prevents screenshots)
- SetWindowDisplayAffinity for Windows (excludes from capture)
- Kiosk mode with fullscreen and always-on-top
- Disabled devtools in production
- Blocked context menu, clipboard, and printing
- Global shortcut interception
- Secure IPC with context isolation

## Tech Stack
- Electron 28 (cross-platform desktop framework)
- React 18 with TypeScript
- Tailwind CSS for styling
- Supabase for auth and database
- Zustand for state management
- React Hook Form for forms
- Vite for fast builds
