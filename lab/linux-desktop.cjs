'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { homedir } = require('node:os');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const DESKTOP_ID = 'com.local.agy-magicz.desktop';
const HANDLER = 'x-scheme-handler/agy-magicz';
const ACTION = '--agy-magicz-open-connections';

function desktopEntry(executable) {
  if (!path.isAbsolute(executable) || /[\x00-\x1f\x7f]/.test(executable)) {
    throw new Error('Invalid MagicZ executable path for the desktop entry');
  }
  const command = '"' + executable.replace(/[%\\`"$]/g, char => char === '%' ? '%%' : '\\' + char)
    .replace(/\\/g, '\\\\') + '"';
  return `[Desktop Entry]
Type=Application
Name=AGY MagicZ
Exec=${command} %u
Terminal=false
MimeType=${HANDLER};
Actions=Connections;

[Desktop Action Connections]
Name=Tài khoản & Kết nối Mô hình…
Exec=${command} ${ACTION}
`;
}

async function registerDesktop({
  executable = process.execPath,
  dataHome = process.env.XDG_DATA_HOME || path.join(homedir(), '.local', 'share'),
  run = promisify(execFile),
} = {}) {
  const directory = path.join(dataHome, 'applications');
  const file = path.join(directory, DESKTOP_ID);
  const content = desktopEntry(executable);
  await fs.mkdir(directory, { recursive: true });
  const existing = await fs.readFile(file, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (existing !== content) {
    const staging = await fs.mkdtemp(path.join(directory, '.agy-magicz-'));
    try {
      const temporary = path.join(staging, DESKTOP_ID);
      await fs.writeFile(temporary, content);
      await fs.rename(temporary, file);
    } finally {
      await fs.rm(staging, { recursive: true, force: true });
    }
  }
  const options = { timeout: 5000 };
  const { stdout } = await run('xdg-mime', ['query', 'default', HANDLER], options);
  if (stdout.trim() !== DESKTOP_ID) await run('xdg-mime', ['default', DESKTOP_ID, HANDLER], options);
}

function createDesktopAction(open, launchArgs = process.argv) {
  const requested = args => args.slice(1).includes(ACTION);
  let ready = false;
  let pending = false;
  return {
    handle(args) {
      if (!requested(args)) return false;
      if (ready) open();
      else pending = true;
      return true;
    },
    ready() {
      if (ready) return;
      ready = true;
      if (pending || requested(launchArgs)) open();
    },
  };
}

module.exports = { registerDesktop, createDesktopAction };
