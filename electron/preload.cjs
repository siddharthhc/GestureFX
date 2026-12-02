'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// Minimal, explicit surface. No generic ipc passthrough.
contextBridge.exposeInMainWorld('gfx', Object.freeze({
  toggleFullscreen: () => ipcRenderer.invoke('gfx:toggle-fullscreen'),
  getInfo: () => ipcRenderer.invoke('gfx:get-info'),
  setPhoneUrl: (url) => ipcRenderer.invoke('gfx:set-phone-url', String(url)),
  saveRecording: (buffer, ext) => ipcRenderer.invoke('gfx:save-recording', buffer, ext === 'mp4' ? 'mp4' : 'webm'),
  onFullscreenChange: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const handler = (_e, value) => cb(!!value);
    ipcRenderer.on('gfx:fullscreen', handler);
    return () => ipcRenderer.removeListener('gfx:fullscreen', handler);
  }
}));
