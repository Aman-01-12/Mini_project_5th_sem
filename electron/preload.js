const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  storeGet: (key) => ipcRenderer.invoke('store-get', key),
  storeSet: (key, value) => ipcRenderer.invoke('store-set', key, value),
  
  startQuizKiosk: (quizData) => ipcRenderer.invoke('start-quiz-kiosk', quizData),
  closeKiosk: () => ipcRenderer.invoke('close-kiosk'), 
  
  getPlatform: () => ipcRenderer.invoke('get-platform'),
  
  onWindowFocusLost: (callback) => {
    ipcRenderer.on('window-focus-lost', callback);
  },
  
  onWindowFocusGained: (callback) => {
    ipcRenderer.on('window-focus-gained', callback);
  },
  
  removeWindowFocusListeners: () => {
    ipcRenderer.removeAllListeners('window-focus-lost');
    ipcRenderer.removeAllListeners('window-focus-gained');
  },
});

window.addEventListener('DOMContentLoaded', () => {
  document.addEventListener('copy', (e) => {
    if (window.location.hash.includes('/attempt')) {
      e.preventDefault();
      return false;
    }
  });

  document.addEventListener('cut', (e) => {
    if (window.location.hash.includes('/attempt')) {
      e.preventDefault();
      return false;
    }
  });

  document.addEventListener('contextmenu', (e) => {
    if (window.location.hash.includes('/attempt')) {
      e.preventDefault();
      return false;
    }
  });

  document.addEventListener('selectstart', (e) => {
    if (window.location.hash.includes('/attempt')) {
      e.preventDefault();
      return false;
    }
  });

  document.addEventListener('dragstart', (e) => {
    if (window.location.hash.includes('/attempt')) {
      e.preventDefault();
      return false;
    }
  });
});
