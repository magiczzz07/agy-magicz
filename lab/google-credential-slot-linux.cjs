'use strict';
const { execFile } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');

let helper;

function runCommand(command, args, input) {
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, { timeout: 10000 }, (error, stdout) => {
      if (error) reject(error);
      else resolve(stdout);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

function createLinuxCredentialSlot({ service, account, run = runCommand }) {
  function command(action, input) {
    helper ??= readFileSync(path.join(__dirname, 'google-credential-slot-linux.py'), 'utf8');
    return run('/usr/bin/python3', ['-I', '-c', helper, action, service, account], input);
  }
  async function isAvailable() {
    try {
      return await command('available') === 'login';
    } catch {
      return false;
    }
  }
  function payloadOf(value) {
    if (typeof value !== 'string' || !value || value.includes('\0')) throw new Error('Không thể nhận dạng định dạng đăng nhập Google của Lab.');
    return value;
  }
  async function execute(action, message, input) {
    try { return await command(action, input); } catch { throw new Error(message); }
  }
  async function read() {
    const value = await execute('read', 'Không thể đọc thông tin đăng nhập Google trong Kho khóa hệ thống.');
    if (value) {
      let data;
      try { data = JSON.parse(value); } catch {}
      if (data?.token !== null) return value;
    }
  }
  async function write(value) {
    payloadOf(value);
    const message = 'Không thể ghi thông tin đăng nhập Google vào Kho khóa hệ thống.';
    await execute('write', message, value);
    const written = await execute('read', message);
    if (written !== value) throw new Error(message);
  }
  async function remove() {
    await execute('remove', 'Không thể xóa thông tin đăng nhập Google trong Kho khóa hệ thống.');
  }
  return { isAvailable, read, write, remove, payloadOf, valueOf: payload => payload };
}

module.exports = { createLinuxCredentialSlot };
