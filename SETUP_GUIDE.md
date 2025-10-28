# QuizMaster Setup Guide

## Quick Start (5 Minutes)

### 1. Install Node.js
Download and install from [nodejs.org](https://nodejs.org) (choose LTS version)

### 2. Download This Project
- Download the ZIP file or clone from Git
- Extract to a folder on your computer

### 3. Install Dependencies
Open Terminal (Mac) or Command Prompt (Windows) in the project folder:
```bash
npm install
```

### 4. Set Up Supabase (Free)

**A. Create Supabase Account**
1. Go to [supabase.com](https://supabase.com)
2. Sign up (free tier is sufficient)
3. Create a new project
   - Project name: `QuizMaster` (or any name)
   - Database password: Choose a strong password
   - Region: Choose closest to you
   - Wait 2-3 minutes for project to be ready

**B. Get API Credentials**
1. In your Supabase project, go to Settings → API
2. Copy two values:
   - **Project URL** (looks like: `https://xxxxx.supabase.co`)
   - **anon public key** (long string starting with `eyJ...`)

**C. Configure App**
1. In the project folder, find `.env.example`
2. Copy it and rename to `.env`
3. Open `.env` in a text editor
4. Replace the values:
   ```
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-actual-anon-key
   ```
4. Save the file

**D. Set Up Database**
1. In Supabase Dashboard, click "SQL Editor" (left sidebar)
2. Open the file `supabase/schema.sql` from this project
3. Copy ALL the contents (Ctrl+A, Ctrl+C / Cmd+A, Cmd+C)
4. Paste into Supabase SQL Editor
5. Click "Run" button (or press Ctrl+Enter / Cmd+Enter)
6. Wait for "Success. No rows returned" message

### 5. Run the App
```bash
npm run dev
```

The app will open automatically!

## First Use

### Create Teacher Account
1. Click "Sign Up"
2. Enter email and password
3. Select "Teacher" role
4. Click "Sign Up"

### Create Student Account
1. Sign out from teacher account
2. Click "Sign Up"
3. Enter different email and password
4. Select "Student" role
5. Click "Sign Up"

### Test the Flow
**As Teacher:**
1. Create a course (note the course code)
2. Create a quiz in that course
3. Add some questions
4. Publish the quiz

**As Student:**
1. Join course using the code
2. Take the quiz
3. View results

## Building Installable App

### For macOS:
```bash
npm run build:mac
```
Find the `.dmg` file in `dist-electron/` folder

### For Windows:
```bash
npm run build:win
```
Find the installer in `dist-electron/` folder

## Common Issues

### "Cannot find module..."
```bash
rm -rf node_modules package-lock.json
npm install
```

### "Supabase connection error"
- Check your `.env` file has correct credentials
- Make sure you ran the `schema.sql` in Supabase
- Check your Supabase project is not paused

### "Port 5173 already in use"
- Close other instances of the app
- Or change port in `vite.config.ts`

### Build fails
- Make sure you have Xcode Command Line Tools (Mac)
- Make sure you have Visual Studio Build Tools (Windows)

## Getting Help

1. Check the main README.md for detailed documentation
2. Check error messages in the console
3. Verify all steps were followed correctly
4. Make sure Node.js version is 18+

## Next Steps

Once you have the app running:
1. Read the full README.md for advanced features
2. Explore teacher and student panels
3. Test kiosk mode by building the production app
4. Customize the app for your needs

---

**Estimated setup time:** 10-15 minutes including Supabase account creation
