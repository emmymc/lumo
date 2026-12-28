// Lomo para computadora: abre la app publicada en su propia ventana.
// Los cambios de la web llegan solos; no hay que volver a instalar.
const { app, BrowserWindow, shell, Menu, nativeTheme } = require('electron');
const path = require('path');

const APP_URL = process.env.LOMO_URL || 'https://emmymc.github.io/lumo/';
const BASE = new URL('./', APP_URL).href;
const esWeb = u => /^https?:\/\//i.test(u);

let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function crea() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 560,
    title: 'Lomo', backgroundColor: nativeTheme.shouldUseDarkColors ? '#191012' : '#fffcf6', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'iconos/windows.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true }
  });
  const wc = win.webContents, muestra = () => { if (win && !win.isVisible()) win.show(); };
  win.once('ready-to-show', muestra); wc.on('did-finish-load', muestra); setTimeout(muestra, 4000);
  // los enlaces de tiendas y la página legal abren en el navegador
  wc.setWindowOpenHandler(({ url }) => { if (esWeb(url)) shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => {
    if (url.startsWith(BASE) || url.startsWith('file:')) return;
    e.preventDefault();
    if (esWeb(url)) shell.openExternal(url);
  });
  wc.on('did-fail-load', (e, codigo, desc, url, principal) => {
    if (principal && codigo !== -3) win.loadFile(path.join(__dirname, 'sin-conexion.html'), { query: { u: APP_URL } });
  });
  win.loadURL(APP_URL);
  win.on('closed', () => { win = null; });
}

function menu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'Archivo', submenu: [mac ? { role: 'close', label: 'Cerrar ventana' } : { role: 'quit', label: 'Salir' }] },
    { role: 'editMenu', label: 'Edición' },
    { label: 'Ver', submenu: [
      { role: 'reload', label: 'Recargar' }, { type: 'separator' },
      { role: 'resetZoom', label: 'Tamaño real' }, { role: 'zoomIn', label: 'Acercar' }, { role: 'zoomOut', label: 'Alejar' }, { type: 'separator' },
      { role: 'togglefullscreen', label: 'Pantalla completa' }
    ] },
    { role: 'windowMenu', label: 'Ventana' }
  ]));
}

app.whenReady().then(() => {
  menu(); crea();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) crea(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
