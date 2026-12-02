'use strict';
const { app, BrowserWindow, ipcMain, protocol, session, dialog, desktopCapturer, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const DEV_URL = process.env.GESTUREFX_DEV_URL || '';
const DIST = path.join(__dirname, '..', 'dist');
const APP_ORIGIN = 'app://gesturefx';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm',
  '.task': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.data': 'application/octet-stream', '.woff2': 'font/woff2'
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

// GPU friendliness on Linux (Mesa / proprietary). Safe flags only.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

const isTrusted = (url) => typeof url === 'string' && (url.startsWith(APP_ORIGIN + '/') || (DEV_URL && url.startsWith(DEV_URL)));

let mainWindow = null;
let phoneUrl = '';

// Phone streams must stay on the local network: nothing leaves the LAN.
const isPrivateHost = (h) => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(h) || h.endsWith('.local') || h === '[::1]';
function parsePhoneUrl(u) {
  try {
    const x = new URL(String(u));
    if (!['http:', 'https:'].includes(x.protocol) || !isPrivateHost(x.hostname)) return null;
    return x.href;
  } catch { return null; }
}
let cameraDecision = null; // remembered for this session only

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 860, minWidth: 1024, minHeight: 640,
    backgroundColor: '#05060a', title: 'GESTUREFX', autoHideMenuBar: true, show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      allowRunningInsecureContent: false, backgroundThrottling: false, spellcheck: false
    }
  });
  mainWindow.removeMenu();
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e, url) => { if (!isTrusted(url)) e.preventDefault(); });
  const notify = () => mainWindow && !mainWindow.isDestroyed() &&
    mainWindow.webContents.send('gfx:fullscreen', mainWindow.isFullScreen());
  mainWindow.on('enter-full-screen', notify);
  mainWindow.on('leave-full-screen', notify);
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(DEV_URL || APP_ORIGIN + '/index.html');
}

app.whenReady().then(() => {
  // Serve built files over a secure custom origin so WASM/model fetches work (file:// blocks them).
  protocol.handle('app', async (request) => {
    try {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/__phone') {
        // Same-origin relay of the phone's MJPEG stream (avoids mixed-content and canvas tainting).
        if (!phoneUrl) return new Response('No phone URL set', { status: 404 });
        try {
          const r = await net.fetch(phoneUrl, { signal: request.signal });
          return new Response(r.body, { status: r.status, headers: {
            'content-type': r.headers.get('content-type') || 'multipart/x-mixed-replace',
            'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
        } catch { return new Response('Phone stream unavailable', { status: 502 }); }
      }
      if (rel === '/' || rel === '') rel = '/index.html';
      const file = path.normalize(path.join(DIST, rel));
      if (!file.startsWith(DIST + path.sep)) return new Response('Forbidden', { status: 403 });
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });

  // Permissions: ONLY camera (video, no audio), ONLY for our own pages, ONLY after an explicit dialog.
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => (permission === 'media' || permission === 'display-capture') && isTrusted(origin + '/'));
  // Screen recording of THIS window only (no desktop picker, no other windows).
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    if (!mainWindow || !isTrusted(request.frame && request.frame.url)) return callback({});
    desktopCapturer.getSources({ types: ['window'] }).then((srcs) => {
      const s = srcs.find((x) => x.id === mainWindow.getMediaSourceId());
      callback(s ? { video: s } : {});
    }).catch(() => callback({}));
  });
  session.defaultSession.setPermissionRequestHandler(async (wc, permission, callback, details) => {
    if (permission === 'display-capture' && isTrusted(details.requestingUrl)) return callback(true);
    if (permission !== 'media' || !isTrusted(details.requestingUrl)) return callback(false);
    const types = details.mediaTypes || [];
    if (types.some((t) => t !== 'video')) return callback(false);
    if (cameraDecision !== null) return callback(cameraDecision);
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'question', buttons: ['Allow camera', 'Deny'], defaultId: 0, cancelId: 1, title: 'Camera access',
      message: 'GESTUREFX wants to use your webcam.',
      detail: 'Video is processed locally on this computer and is never sent anywhere.'
    });
    cameraDecision = response === 0;
    callback(cameraDecision);
  });

  // IPC with sender validation
  ipcMain.handle('gfx:toggle-fullscreen', (e) => {
    if (!isTrusted(e.senderFrame && e.senderFrame.url)) return false;
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win) return false;
    win.setFullScreen(!win.isFullScreen());
    return win.isFullScreen();
  });
  ipcMain.handle('gfx:get-info', (e) => {
    if (!isTrusted(e.senderFrame && e.senderFrame.url)) return null;
    return { version: app.getVersion(), platform: process.platform, electron: process.versions.electron, chrome: process.versions.chrome };
  });

  ipcMain.handle('gfx:set-phone-url', (e, u) => {
    if (!isTrusted(e.senderFrame && e.senderFrame.url)) throw new Error('Untrusted sender');
    const p = parsePhoneUrl(u);
    if (!p) throw new Error('Use a local network address, for example http://192.168.1.5:8080/video');
    phoneUrl = p;
    return true;
  });
  ipcMain.handle('gfx:save-recording', async (e, data, ext) => {
    if (!isTrusted(e.senderFrame && e.senderFrame.url)) return null;
    const buf = Buffer.isBuffer(data) ? data : ArrayBuffer.isView(data) ? Buffer.from(data.buffer, data.byteOffset, data.byteLength) : data instanceof ArrayBuffer ? Buffer.from(data) : null;
    if (!buf || buf.length === 0 || buf.length > 2 * 1024 ** 3) return null;
    const dir = path.join(app.getPath('videos'), 'GestureFX');
    await fs.promises.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const file = path.join(dir, `GestureFX-${stamp}.${ext === 'mp4' ? 'mp4' : 'webm'}`);
    await fs.promises.writeFile(file, buf);
    return file;
  });

  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (e) => e.preventDefault());
});
app.on('window-all-closed', () => app.quit());
