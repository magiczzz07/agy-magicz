'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const { app, session, BrowserWindow, MenuItem, ipcMain, shell, safeStorage, dialog } = require('electron');
const { registerDesktop, createDesktopAction } = require('./linux-desktop.cjs');
const { storageWarning } = require('./linux-storage-warning.cjs');
require('./zh.cjs').enableChinese(app, session);
// Runs before the language server starts, which reads these from the Lab's gemini directory.
require('./shared-config.cjs').linkSharedConfig(
  path.join(app.getPath('userData'), 'gemini'), path.join(require('node:os').homedir(), '.gemini'));
const history = require('./history-sync.cjs');
const historyMode = history.readMode(app.getPath('userData'));
history.applyHistoryMode(
  path.join(app.getPath('userData'), 'gemini', 'agy-magicz'), path.join(require('node:os').homedir(), '.gemini', 'antigravity'), historyMode);
if (historyMode === 'shared') history.warnIfOriginalRunning(app, dialog);
const connections = require('./connections.cjs');
const { generate } = require('./provider.cjs');
const { probeTools } = require('./tool-probe.cjs');
const { inventoryPath } = require('./cloud-proxy.cjs');
const { exportModelDiagnostics } = require('./model-diagnostics.cjs');

const settingsFile = path.join(__dirname, 'connections.html');
let settingsWindow;
let pendingTest;
let pendingSignIn;
const siwc = require('./siwc.cjs');
const accounts = require('./siwc-accounts.cjs');
const google = require('./google-accounts.cjs');
const { parseGoogleImport } = require('./google-import.cjs');
let discovery;

if (process.platform === 'linux') {
  app.on('ready', () => {
    if (safeStorage.getSelectedStorageBackend() === 'basic_text') safeStorage.setUsePlainTextEncryption(true);
  });
}

function register(command, fn) {
  ipcMain.handle('agy-lab:' + command, async (event, ...args) => {
    if (!settingsWindow || event.sender !== settingsWindow.webContents ||
        event.senderFrame !== event.sender.mainFrame ||
        event.senderFrame.url !== pathToFileURL(settingsFile).href) {
      throw new Error('Thao tác này chỉ dành cho cửa sổ cài đặt kết nối mô hình cục bộ.');
    }
    return fn(...args);
  });
}

async function runSiwcSignIn(operation) {
  if (pendingSignIn) throw new Error('Đang đăng nhập ChatGPT.');
  const controller = new AbortController();
  pendingSignIn = controller;
  try {
    return await operation({ signal: controller.signal, openBrowser: url => {
      const target = new URL(url);
      if (target.origin !== siwc.SIWC_ISSUER) throw new Error('Địa chỉ ủy quyền ChatGPT không hợp lệ.');
      return shell.openExternal(target.href);
    } });
  } finally { pendingSignIn = undefined; }
}
function accountId(id) {
  if (typeof id !== 'string') throw new Error('Tài khoản ChatGPT này đã bị xóa.');
  return id;
}
register('siwc-accounts', accounts.list);
register('siwc-add', () => runSiwcSignIn(options => accounts.add(options)));
register('siwc-signin', (id, reconsent) => {
  accountId(id);
  return runSiwcSignIn(options => accounts.signIn(id, { ...options, reconsent: reconsent === true }));
});
register('siwc-activate', id => accounts.setActive(accountId(id)));
register('siwc-remove', id => accounts.remove(accountId(id)));
register('siwc-cancel-signin', () => pendingSignIn?.abort());
function googleEmail(email) {
  if (typeof email !== 'string') throw new Error('Tài khoản Google này đã bị xóa.');
  return email;
}
register('google-accounts', google.list);
register('google-switch', email => google.switchTo(googleEmail(email)));
register('google-add', google.prepareAdd);
register('google-import', (text, email) => google.importAccounts(parseGoogleImport(text, email)));
register('google-remove', email => google.remove(googleEmail(email)));
register('storage-warning', () => process.platform === 'linux'
  ? storageWarning(safeStorage.getSelectedStorageBackend(), app.getPath('userData')) : undefined);
register('list', connections.describeConnections);
register('discover', async input => {
  discovery?.abort();
  const controller = new AbortController();
  discovery = controller;
  try {
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]);
    return await connections.discoverModels(input, signal);
  } finally {
    if (discovery === controller) discovery = undefined;
  }
});
// The language server reads the model catalogue at startup, so changes apply after a restart.
register('save-discovered', connections.saveDiscoveredModels);
register('remove', connections.removeConnection);
register('set-context', connections.setContextTokens);
register('set-efforts', connections.setReasoningEfforts);
register('set-wire-api', connections.setWireApi);
register('history-mode', () => ({ mode: history.readMode(app.getPath('userData')), active: historyMode }));
register('set-history-mode', mode => history.writeMode(app.getPath('userData'), mode));
register('test', async (id, mode) => {
  if (pendingTest) throw new Error('Đang kiểm tra kết nối.');
  const controller = new AbortController();
  pendingTest = controller;
  let text = '';
  try {
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]);
    const connection = await connections.resolveConnection(id, signal);
    if (mode === 'tools') {
      const result = await probeTools(connection, signal);
      return (result.ok ? 'Kiểm tra công cụ thành công. ' : 'Kiểm tra công cụ thất bại. ') + result.message;
    }
    await generate({
      connection,
      request: { contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }] },
      signal,
      onChunk: chunk => {
        for (const part of chunk.candidates?.[0]?.content?.parts || []) {
          if (part.text && !part.thought) text += part.text;
        }
      },
    });
    if (!text.trim()) throw new Error('Dịch vụ không trả về văn bản nào.');
    return text.trim().slice(0, 200);
  } finally {
    pendingTest = undefined;
  }
});

function openConnections() {
  if (settingsWindow) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    title: 'Tài khoản & Kết nối Mô hình',
    width: 580, height: 680, minWidth: 430, minHeight: 460,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'settings-preload.cjs'),
      sandbox: true, nodeIntegration: false, contextIsolation: true,
    },
  });
  if (process.platform === 'win32' || process.platform === 'linux') settingsWindow.setMenu(null);
  settingsWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  settingsWindow.webContents.on('will-navigate', event => event.preventDefault());
  settingsWindow.on('closed', () => {
    pendingTest?.abort();
    pendingSignIn?.abort();
    discovery?.abort();
    settingsWindow = undefined;
  });
  void settingsWindow.loadFile(settingsFile);
}

function showCloudInventory() {
  const file = inventoryPath();
  if (fs.existsSync(file)) shell.showItemInFolder(file);
  else void shell.openPath(path.dirname(file));
}

function showModelDiagnostics() {
  exportModelDiagnostics().then(file => shell.showItemInFolder(file), error => {
    require('electron').dialog.showErrorBox('Không thể xuất chẩn đoán mô hình', error.message);
  });
}

function labMenuItems() {
  return [
    { id: 'agy-lab-connections', label: 'Tài khoản & Kết nối Mô hình…', click: openConnections },
    { id: 'agy-lab-cloud-inventory', label: 'Hiển thị Danh sách Yêu cầu Đám mây', click: showCloudInventory },
    { id: 'agy-lab-model-diagnostics', label: 'Xuất Chẩn đoán Mô hình', click: showModelDiagnostics },
  ];
}

function addModelMenu(menu) {
  if (menu.getMenuItemById('agy-lab-connections')) return;
  const submenu = menu.items[0]?.submenu;
  if (!submenu) return;
  labMenuItems().forEach((item, index) => {
    submenu.insert(Math.min(index + 1, submenu.items.length), new MenuItem(item));
  });
}

function addTrayMenu(insertTrayMenuItem) {
  insertTrayMenuItem(3, { type: 'separator' });
  labMenuItems().forEach((item, index) => insertTrayMenuItem(4 + index, item));
}

function registerLinuxDesktop() {
  void registerDesktop().catch(error => console.warn('[agy-magicz] Could not register agy-magicz://:', error.message));
}

const linuxDesktopAction = createDesktopAction(openConnections);
module.exports = { addModelMenu, addTrayMenu, registerLinuxDesktop, linuxDesktopAction };
