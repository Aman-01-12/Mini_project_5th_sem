const fs = require('fs');
const path = require('path');

console.log('\n========================================');
console.log('QuizMaster Electron App - Setup Validation');
console.log('========================================\n');

console.log('⚠️  IMPORTANT: This is an Electron desktop application.');
console.log('   It cannot run in the Replit web environment.\n');

const requiredFiles = [
  'package.json',
  'electron/main.js',
  'electron/preload.js',
  'src/main.tsx',
  'supabase/schema.sql',
  '.env.example',
];

const requiredDirs = [
  'electron',
  'src',
  'src/components',
  'src/pages',
  'src/services',
  'supabase',
];

console.log('✓ Checking project structure...\n');

let allValid = true;

requiredDirs.forEach(dir => {
  const exists = fs.existsSync(dir);
  console.log(`  ${exists ? '✓' : '✗'} ${dir}/`);
  if (!exists) allValid = false;
});

console.log('');

requiredFiles.forEach(file => {
  const exists = fs.existsSync(file);
  console.log(`  ${exists ? '✓' : '✗'} ${file}`);
  if (!exists) allValid = false;
});

console.log('\n========================================');
console.log('Setup Instructions for Local Machine:');
console.log('========================================\n');

console.log('1. Copy this entire project to your local machine');
console.log('2. Install dependencies:');
console.log('   npm install\n');

console.log('3. Set up Supabase:');
console.log('   - Create a project at https://supabase.com');
console.log('   - Copy .env.example to .env');
console.log('   - Add your Supabase URL and anon key to .env');
console.log('   - Run the SQL schema in supabase/schema.sql\n');

console.log('4. Run in development mode:');
console.log('   npm run dev\n');

console.log('5. Build for production:');
console.log('   npm run build:mac  (for macOS)');
console.log('   npm run build:win  (for Windows)\n');

console.log('========================================');
console.log(`Project Structure: ${allValid ? '✓ VALID' : '✗ INCOMPLETE'}`);
console.log('========================================\n');

console.log('📚 See README.md and replit.md for detailed documentation.\n');
