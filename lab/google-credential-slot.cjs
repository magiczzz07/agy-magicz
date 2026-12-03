'use strict';
const childProcess = require('node:child_process');
const { promisify } = require('node:util');
const { createLinuxCredentialSlot } = require('./google-credential-slot-linux.cjs');
const { createWindowsCredentialSlot } = require('./google-credential-slot-windows.cjs');
const execFile = promisify(childProcess.execFile);
const format = /^go-keyring-base64:[A-Za-z0-9+/]+={0,2}$/;

function createKeychainSlot({ service, account }) {
  function payloadOf(value) {
    if (typeof value !== 'string' || !format.test(value)) throw new Error('Không thể nhận dạng định dạng đăng nhập Google của Lab.');
    return Buffer.from(value.slice('go-keyring-base64:'.length), 'base64').toString('utf8');
  }
  const valueOf = payload => 'go-keyring-base64:' + Buffer.from(payload, 'utf8').toString('base64');
  async function read() {
    try {
      const { stdout } = await execFile('/usr/bin/security', ['find-generic-password', '-s', service, '-a', account, '-w']);
      return stdout.replace(/\r?\n$/, '');
    } catch (error) {
      if (error.code === 44) return undefined;
      throw new Error('Không thể đọc thông tin đăng nhập Google trong Chuỗi khóa (Keychain).');
    }
  }
  async function write(value) {
    if (typeof value !== 'string' || !format.test(value)) throw new Error('Không thể nhận dạng định dạng đăng nhập Google của Lab.');
    const quote = value => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    if (/[\r\n]/.test(service) || /[\r\n]/.test(account)) throw new Error('Không thể ghi thông tin đăng nhập Google vào Chuỗi khóa (Keychain).');
    await new Promise((resolve, reject) => {
      const process = childProcess.spawn('/usr/bin/security', ['-i'], { stdio: ['pipe', 'ignore', 'ignore'] });
      const fail = () => reject(new Error('Không thể ghi thông tin đăng nhập Google vào Chuỗi khóa (Keychain).'));
      process.on('error', fail);
      process.stdin.on('error', fail);
      process.on('close', code => code === 0 ? resolve() : fail());
      process.stdin.end(`add-generic-password -U -s ${quote(service)} -a ${quote(account)} -w ${value}\n`);
    });
    const written = await read().catch(() => { throw new Error('Không thể ghi thông tin đăng nhập Google vào Chuỗi khóa (Keychain).'); });
    if (written !== value) throw new Error('Không thể ghi thông tin đăng nhập Google vào Chuỗi khóa (Keychain).');
  }
  async function remove() {
    try {
      await execFile('/usr/bin/security', ['delete-generic-password', '-s', service, '-a', account]);
    } catch (error) {
      if (error.code !== 44) throw new Error('Không thể xóa thông tin đăng nhập Google trong Chuỗi khóa (Keychain).');
    }
  }
  return { read, write, remove, payloadOf, valueOf };
}
function labSlot() {
  if (process.platform === 'darwin') return createKeychainSlot({ service: 'gemini', account: 'agy-mgz-001' });
  if (process.platform === 'win32') return createWindowsCredentialSlot({ target: 'gemini:agy-mgz-001', user: 'agy-mgz-001' });
  if (process.platform === 'linux') return createLinuxCredentialSlot({ service: 'gemini', account: 'agy-mgz-001' });
  return undefined;
}
module.exports = { createKeychainSlot, createWindowsCredentialSlot, labSlot };
