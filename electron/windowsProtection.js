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
    const hwndPtr = ref.reinterpret(windowHandle, ref.sizeof.pointer);
    
    const result = user32.SetWindowDisplayAffinity(hwndPtr, WDA_EXCLUDEFROMCAPTURE);
    
    if (!result) {
      console.warn('SetWindowDisplayAffinity returned false - screenshot protection may not be active');
      console.warn('This may occur on older Windows versions or systems without DWM support');
      return false;
    }
    
    console.log('Windows screenshot protection successfully enabled');
    return true;
  } catch (error) {
    console.error('Failed to set window display affinity:', error);
    console.error('Screenshot protection is NOT active on this Windows system');
    console.error('Error details:', error.message);
    return false;
  }
}

module.exports = { setWindowDisplayAffinity };
