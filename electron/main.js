const { app, BrowserWindow, ipcMain, globalShortcut } = require('electron');
const path = require('path');
const Store = require('electron-store');

const store = new Store();
let mainWindow = null;
let kioskWindow = null; 

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
      devTools: isDev,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createKioskWindow(quizData) {
  if (kioskWindow) {
    kioskWindow.focus();
    return;
  }

  kioskWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    fullscreen: true,
    kiosk: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    frame: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
      devTools: false,
    },
  });

  kioskWindow.setContentProtection(true);

  if (process.platform === 'win32') {
    try {
      const { setWindowDisplayAffinity } = require('./windowsProtection');
      setWindowDisplayAffinity(kioskWindow.getNativeWindowHandle());
    } catch (error) {
      console.error('Failed to set Windows display affinity:', error);
    }
  }

  kioskWindow.setMenu(null);

  registerKioskShortcuts();

  kioskWindow.webContents.on('before-input-event', (event, input) => {
    const blockedKeys = ['F12', 'F11', 'PrintScreen'];
    const blockedCombos = [
      { ctrl: true, shift: true, key: 'I' },
      { ctrl: true, shift: true, key: 'J' },
      { ctrl: true, shift: true, key: 'C' },
      { ctrl: true, key: 'U' },
      { ctrl: true, key: 'P' },
      { ctrl: true, key: 'S' },
      { meta: true, shift: true, key: 'I' },
      { meta: true, shift: true, key: 'J' },
      { meta: true, shift: true, key: 'C' },
      { meta: true, key: 'U' },
      { meta: true, key: 'P' },
      { meta: true, key: 'S' },
    ];

    if (blockedKeys.includes(input.key)) {
      event.preventDefault();
      return;
    }

    const isBlocked = blockedCombos.some(combo => {
      return (
        (combo.ctrl === input.control || combo.ctrl === undefined) &&
        (combo.shift === input.shift || combo.shift === undefined) &&
        (combo.meta === input.meta || combo.meta === undefined) &&
        combo.key.toLowerCase() === input.key.toLowerCase()
      );
    });

    if (isBlocked) {
      event.preventDefault();
    }
  });

  kioskWindow.webContents.on('context-menu', (event) => {
    event.preventDefault();
  });

  kioskWindow.webContents.on('will-prevent-unload', (event) => {
    event.preventDefault();
  });

  kioskWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  if (isDev) {
    kioskWindow.loadURL(`http://localhost:5173/#/quiz/${quizData.quizId}/attempt`);
  } else {
    kioskWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      hash: `/quiz/${quizData.quizId}/attempt`,
    });
  }

  kioskWindow.on('blur', () => {
    if (kioskWindow && !kioskWindow.isDestroyed()) {
      kioskWindow.webContents.send('window-focus-lost');
    }
  });

  kioskWindow.on('focus', () => {
    if (kioskWindow && !kioskWindow.isDestroyed()) {
      kioskWindow.webContents.send('window-focus-gained');
    }
  });

  kioskWindow.on('closed', () => {
    unregisterKioskShortcuts();
    kioskWindow = null;
  });

  return kioskWindow;
}

function registerKioskShortcuts() {
  const shortcuts = [
    'CommandOrControl+Q',
    'CommandOrControl+W',
    'CommandOrControl+R',
    'F5',
    'CommandOrControl+Shift+R',
    'Alt+F4',
  ];

  shortcuts.forEach(shortcut => {
    try {
      globalShortcut.register(shortcut, () => {});
    } catch (error) {
      console.warn(`Could not register shortcut ${shortcut}:`, error);
    }
  });
}

function unregisterKioskShortcuts() {
  globalShortcut.unregisterAll();
}

ipcMain.handle('store-get', (event, key) => {
  return store.get(key);
});

ipcMain.handle('store-set', (event, key, value) => {
  store.set(key, value);
});

ipcMain.handle('start-quiz-kiosk', (event, quizData) => {
  createKioskWindow(quizData);
  return { success: true };
});

ipcMain.handle('close-kiosk', () => {
  if (kioskWindow) {
    kioskWindow.close();
  }
  return { success: true };
});

ipcMain.handle('get-platform', () => {
  return process.platform;
});

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  unregisterKioskShortcuts();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  unregisterKioskShortcuts();
});

app.on('browser-window-created', (_, window) => {
  window.webContents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);
    const currentUrl = window.webContents.getURL();
    
    if (parsedUrl.origin !== new URL(currentUrl).origin) {
      event.preventDefault();
    }
  });
});
