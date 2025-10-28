const ffi = require('ffi-napi');
const ref = require('ref-napi');

const WDA_EXCLUDEFROMCAPTURE = 0x00000011;

const user32 = ffi.Library('user32', {
  'SetWindowDisplayAffinity': ['bool', ['pointer', 'uint32']],
});

function setWindowDisplayAffinity(windowHandle) {
  if (process.platform !== 'win32') {
    console.warn('SetWindowDisplayAffinity is only available on Windows');
    return false;
  }

  try {
    const hwnd = ref.ref(windowHandle);
    const result = user32.SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE);
    return result;
  } catch (error) {
    console.error('Failed to set window display affinity:', error);
    return false;
  }
}

module.exports = { setWindowDisplayAffinity };
