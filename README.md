# QuizMaster - Secure Electron based Quiz Application

A cross-platform desktop quiz application built with Electron, React, TypeScript, and Supabase. Features secure kiosk-mode testing with anti-screenshot protection, teacher quiz authoring, and student quiz taking.

## 🎯 Features

### Teacher Panel
- ✅ Create and manage courses with enrollment codes
- ✅ Design quizzes with multiple question types (MCQ single/multiple, True/False, Short Answer, Numerical)
- ✅ Configure quiz settings: time limits, attempts, navigation modes, shuffle options
- ✅ Auto-grading for objective questions
- ✅ Manual grading interface for subjective questions
- ✅ Export results to CSV
- ✅ View student attempts and analytics

### Student Panel
- ✅ Join courses via enrollment codes
- ✅ View available quizzes
- ✅ Take quizzes in secure kiosk mode
- ✅ Auto-save answers every 10 seconds
- ✅ Timer with countdown
- ✅ Free or linear navigation modes
- ✅ View results and feedback

### Security Features
- ✅ **Kiosk Mode**: Fullscreen, always-on-top quiz window
- ✅ **Anti-Screenshot**: macOS `setContentProtection()` and Windows `SetWindowDisplayAffinity()`
- ✅ **Focus Detection**: Tracks window focus loss during quiz attempts
- ✅ **Disabled Shortcuts**: Blocks devtools, printing, copy/paste
- ✅ **Context Menu Disabled**: No right-click menu in quiz mode
- ✅ **Clipboard Protection**: Copy/paste operations blocked
- ✅ **Content Isolation**: Secure IPC with context isolation and sandboxing

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 18+ and npm
- **Git**
- **Supabase Account** (free tier available at [supabase.com](https://supabase.com))

### Platform-Specific Requirements

**macOS:**
- macOS 10.13 or later
- Xcode Command Line Tools: `xcode-select --install`

**Windows:**
- Windows 10 or later (with Desktop Window Manager enabled)
- Visual Studio Build Tools (for native modules: ffi-napi, ref-napi)
- **Note:** Windows anti-screenshot protection requires `SetWindowDisplayAffinity` API, which works on Windows 10+ with DWM (Desktop Window Manager) enabled. The application will log success/failure of screenshot protection to the console.

## 🚀 Installation & Setup

### Step 1: Clone or Download the Project

```bash
# If you have the project in a Git repository
git clone <your-repo-url>
cd quiz-master-electron

# Or download and extract the ZIP file
```

### Step 2: Install Dependencies

```bash
npm install
```

This will install all required packages including:
- Electron
- React and React Router
- Supabase client
- Tailwind CSS
- TypeScript
- And all other dependencies

### Step 3: Set Up Supabase

1. **Create a Supabase Project**
   - Go to [supabase.com](https://supabase.com)
   - Sign up or log in
   - Click "New Project"
   - Fill in project details and create

2. **Get Your Supabase Credentials**
   - Go to Project Settings → API
   - Copy your `Project URL` and `anon public` key

3. **Configure Environment Variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

4. **Set Up the Database**
   - Open Supabase Dashboard → SQL Editor
   - Copy the entire contents of `supabase/schema.sql`
   - Paste into the SQL Editor and run
   - This creates all tables, RLS policies, and functions

### Step 4: Run in Development Mode

```bash
npm run dev
```

This will:
1. Start the Vite dev server on port 5173
2. Launch the Electron app
3. Open DevTools automatically

**Test the Application:**
1. Sign up as a teacher or student
2. Teachers: Create courses and quizzes
3. Students: Join courses and take quizzes
4. Test kiosk mode by starting a quiz

## 🏗️ Building for Production

### Build for macOS

```bash
npm run build:mac
```

This creates:
- `dist-electron/mac/QuizMaster.app` - Application bundle
- `dist-electron/QuizMaster-1.0.0.dmg` - Disk image installer

**Note:** Building for macOS is only supported on macOS systems.

### Build for Windows

```bash
npm run build:win
```

This creates:
- `dist-electron/win-unpacked/` - Unpacked application
- `dist-electron/QuizMaster Setup 1.0.0.exe` - NSIS installer
- `dist-electron/QuizMaster 1.0.0.exe` - Portable executable

**Note:** Building for Windows is only supported on Windows systems.

### Cross-Platform Build

To build for all platforms, you'll need to use a CI/CD service like GitHub Actions or set up separate build machines for each platform.

## 🔐 Security Configuration

### macOS Entitlements

The file `build/entitlements.mac.plist` contains macOS security entitlements. For production builds, you may need to:

1. Sign the app with a Developer ID certificate
2. Notarize the app with Apple
3. Enable hardened runtime

### Windows Code Signing

For Windows production builds:

1. Obtain a code signing certificate
2. Configure electron-builder with certificate details
3. Sign the installer and executable

## 📖 User Guide

### For Teachers

1. **Create an Account**
   - Sign up with email and password
   - Select "Teacher" role

2. **Create a Course**
   - Go to "Courses" tab
   - Click "Create Course"
   - Set title, description, and generate a course code
   - Share the code with students

3. **Create a Quiz**
   - Go to "Quizzes" tab
   - Select a course
   - Click "Create Quiz"
   - Configure settings (time limit, attempts, navigation, etc.)
   - Add questions with answer options
   - Publish when ready

4. **Grade and Export**
   - Go to "Grading" tab
   - Select course and quiz
   - View all attempts
   - Export results to CSV

### For Students

1. **Create an Account**
   - Sign up with email and password
   - Select "Student" role

2. **Join a Course**
   - Click "Join Course"
   - Enter the course code provided by your teacher

3. **Take a Quiz**
   - Go to "Quizzes" tab
   - Click "Start Quiz" on an available quiz
   - Read and accept the consent form
   - Quiz opens in secure kiosk mode
   - Answer questions
   - Submit when complete

4. **View Results**
   - Go to "Results" tab
   - See scores and feedback (if enabled by teacher)

## 🛠️ Development

### Project Structure

```
quiz-master-electron/
├── electron/               # Electron main process
│   ├── main.js            # Main process entry point
│   ├── preload.js         # Secure preload script
│   └── windowsProtection.js  # Windows anti-screenshot
├── src/                   # React application
│   ├── components/        # Reusable components
│   ├── contexts/          # React contexts (Auth)
│   ├── pages/            # Page components
│   │   ├── teacher/      # Teacher panel pages
│   │   └── student/      # Student panel pages
│   ├── services/         # API service layer
│   ├── types/            # TypeScript types
│   ├── App.tsx           # Main app component
│   └── main.tsx          # React entry point
├── supabase/             # Database schema
│   └── schema.sql        # Database setup script
├── build/                # Build assets
└── scripts/              # Build scripts
```

### Available Scripts

- `npm run dev` - Run in development mode
- `npm run build` - Build React app for production
- `npm run build:electron` - Build Electron app for current platform
- `npm run build:mac` - Build for macOS
- `npm run build:win` - Build for Windows
- `npm run validate` - Validate project structure

### Adding New Features

1. **New Question Type:**
   - Update `src/types/index.ts` QuestionType
   - Modify `src/pages/teacher/QuizzesPage.tsx` question creation
   - Update `src/pages/student/QuizAttemptPage.tsx` to render new type
   - Add auto-grading logic if applicable

2. **New Quiz Setting:**
   - Update `src/types/index.ts` Quiz interface
   - Modify quiz creation form in teacher panel
   - Implement logic in quiz attempt page

## 🐛 Troubleshooting

### Issue: Electron app won't start

**Solution:**
- Delete `node_modules` and `package-lock.json`
- Run `npm install` again
- Make sure ports 5173 (Vite) is not in use

### Issue: Supabase connection errors

**Solution:**
- Verify `.env` file exists and has correct credentials
- Check Supabase project is active
- Verify RLS policies are set up correctly

### Issue: Kiosk mode not working

**Solution:**
- Kiosk mode only works in production builds, not dev mode
- Build the app and test: `npm run build:electron`
- For testing, check browser console for errors

### Issue: Windows anti-screenshot not working

**Solution:**
- Requires native modules (ffi-napi, ref-napi) - these are automatically installed
- Run `npm rebuild` to rebuild native modules if needed
- Only works on Windows 10+ with DWM (Desktop Window Manager) enabled
- Check the Electron console for "Windows screenshot protection successfully enabled" message
- If protection fails, the console will show a warning - this may occur on:
  - Windows versions older than Windows 10
  - Systems with DWM disabled
  - Virtual machines without proper graphics support

### Issue: Build fails on macOS

**Solution:**
- Install Xcode Command Line Tools: `xcode-select --install`
- Update electron-builder: `npm update electron-builder`
- Check build/entitlements.mac.plist exists

## 📝 License

MIT License - see LICENSE file for details

## 🤝 Contributing

This is a standalone project. For modifications:
1. Fork or copy the project
2. Make your changes
3. Test thoroughly
4. Build for your target platform

## 📞 Support

For issues related to:
- **Electron:** See [Electron docs](https://electronjs.org/docs)
- **Supabase:** See [Supabase docs](https://supabase.com/docs)
- **React:** See [React docs](https://react.dev)

## ⚠️ Important Notes

1. **Security:** This app implements best-effort security measures. For high-stakes testing, consider additional proctoring solutions.

2. **Cross-Platform:** Some security features work better on certain platforms:
   - macOS: Excellent screenshot protection
   - Windows: Good screenshot protection (Windows 10+)
   - Linux: Limited protection capabilities

3. **Testing:** Always test the built application, not just dev mode, as security features behave differently.

4. **Data Privacy:** Student quiz data is stored in your Supabase instance. Ensure you comply with relevant data protection regulations.

5. **Updates:** Keep dependencies updated for security patches:
   ```bash
   npm audit
   npm update
   ```

## 🎓 Educational Use

This application is designed for educational institutions. Recommended use cases:
- Classroom quizzes and tests
- Online assessments
- Practice tests
- Homework assignments
- Self-assessment tools

---

**Built with ❤️ using Electron, React, TypeScript, and Supabase**
