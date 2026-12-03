'use strict';

// Third-party models on SSH hosts: the host's language server reaches this
// computer's model proxy through `ssh -R`. Anyone on the host can connect to
// that loopback port, so the gate here only takes proxy-form requests for
// CLOUD_HOST that carry the host's token in Proxy-Authorization. The token
// reaches the server in its HTTP_PROXY environment (readable only by the user
// and root), never on a command line, which every user of the host can read.
//
// The remote server persists across connections with the port and token it
// started with, so both are kept per host and every later connection forwards
// the same port. The bootstrap reports when a process of another user holds
// that port (it could collect the token): the host then gets a new port and
// token, and a server still running with the old ones can't reach any model
// until it restarts. A port our own stale session still holds is left alone.

const crypto = require('node:crypto');
const { ForwardStore } = require('./ssh-forward-store.cjs');
const http = require('node:http');

const CLOUD_HOST = 'agy-lab-cloud.invalid';
const CHECK_PREFIX = '/agy-lab-ssh-check/';
const CHECK_TTL_MS = 10 * 60 * 1000;

function proxyToken(header) {
  const match = /^Basic ([A-Za-z0-9+/=]+)$/.exec(header || '');
  if (!match) return '';
  const decoded = Buffer.from(match[1], 'base64').toString('utf8');
  return decoded.startsWith('lab:') ? decoded.slice(4) : '';
}

function reply(response, status, message) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify({ error: { code: status, message } }));
}

// `handle` resolves to the model proxy's request handler (cloud-proxy.cjs).
function createGate({ store, handle }) {
  const checks = new Map();
  let listening;
  let server;

  async function onRequest(request, response) {
    if (request.url.startsWith(CHECK_PREFIX)) {
      const id = request.url.slice(CHECK_PREFIX.length);
      const check = checks.get(id);
      if (!check) return reply(response, 404, 'Unknown check');
      checks.delete(id);
      clearTimeout(check.timer);
      response.writeHead(200, { 'content-type': 'text/plain' });
      response.end(check.value);
      return undefined;
    }
    let target;
    try {
      target = new URL(request.url);
    } catch {
      return reply(response, 400, 'Only proxy requests pass this gate');
    }
    if (target.protocol !== 'http:' || target.host !== CLOUD_HOST) {
      return reply(response, 403, 'AGY MagicZ: this proxy carries only the language server\'s Cloud Code requests; run this command without HTTP_PROXY');
    }
    if (!store.knows(proxyToken(request.headers['proxy-authorization']))) {
      return reply(response, 407, 'Proxy authorization required');
    }
    request.url = target.pathname + target.search;
    return (await handle())(request, response);
  }

  return {
    // The loopback port ssh -R forwards to; the gate starts on first use.
    port() {
      listening ??= new Promise((resolve, reject) => {
        server = http.createServer((request, response) => {
          onRequest(request, response).catch(error => {
            if (!response.headersSent) reply(response, 502, error.message);
            else response.destroy();
          });
        });
        server.requestTimeout = 0;
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve(server.address().port));
      }).catch(error => {
        listening = undefined;
        throw error;
      });
      return listening;
    },
    close() {
      for (const { timer } of checks.values()) clearTimeout(timer);
      checks.clear();
      server?.closeAllConnections();
      server?.close();
    },
    // A one-time answer proving to the bootstrap that its port reaches this gate.
    expectCheck() {
      const id = crypto.randomUUID();
      const value = crypto.randomBytes(16).toString('hex');
      const timer = setTimeout(() => checks.delete(id), CHECK_TTL_MS);
      timer.unref?.();
      checks.set(id, { value, timer });
      return { path: CHECK_PREFIX + id, value };
    },
  };
}

const FOREIGN_STATUS = 'agy-lab-forward-foreign';
const ALIAS_STATUS = 'agy-lab-forward-port:';
const UNKNOWN_STATUS = 'agy-lab-forward-unknown';

function createSshProxy({ store, gate, hasConnections, warn = () => {}, warnAlias = () => {}, log = console.error }) {
  return {
    // What one connection to `hostId` forwards, checks and offers a new server, or null.
    async prepare(hostId, route, existing) {
      if (!hostId) return null;
      const enable = hasConnections();
      try {
        const known = store.has(hostId, route);
        if (existing && !store.knowsMarker(existing.marker, existing.port)) {
          throw new Error('Bản ghi chuyển tiếp của dịch vụ từ xa đã thay đổi.');
        }
        if (!existing && !enable && !known) return null;
        const gatePort = await gate.port();
        const forward = existing ? { ...existing, token: '' } : store.get(hostId, route);
        const { port, token, marker } = forward;
        return {
          forward: `127.0.0.1:${port}:127.0.0.1:${gatePort}`,
          port,
          token,
          marker,
          check: gate.expectCheck(),
          offer: enable && !existing,
        };
      } catch (error) {
        log('[agy-lab] Máy chủ SSH không thể dùng mô hình bên thứ ba: ' + error.message);
        return null;
      }
    },
    // Whether `text` was the bootstrap's report for Lab; acts on it if so.
    statusLine(hostId, text, lab, route) {
      if (text === UNKNOWN_STATUS) {
        warnAlias();
        return true;
      }
      if (text.startsWith(ALIAS_STATUS)) {
        const match = /^agy-lab-forward-port:([0-9]{1,5}):([0-9a-f-]{36})$/.exec(text);
        const port = Number(match?.[1]);
        const marker = match?.[2];
        if (!marker || !store.knowsMarker(marker, port)) {
          warnAlias();
          return true;
        }
        return { port, marker };
      }
      if (text !== FOREIGN_STATUS) return false;
      if (lab && !store.knowsMarker(lab.marker, lab.port)) return true;
      if (!lab && (!hostId || !store.has(hostId, route))) return true;
      log('[agy-lab] Cổng chuyển tiếp trên máy chủ SSH đang bị người dùng khác chiếm dụng, đang đổi cổng và token.');
      try {
        if (lab) store.rotateMarker(lab.marker, lab.port);
        else store.rotate(hostId, route);
      } catch (error) {
        log('[agy-lab] Không thể đổi cổng chuyển tiếp SSH: ' + error.message);
        return true;
      }
      warn();
      return true;
    },
  };
}

let shared;

function sshProxy() {
  if (shared) return shared;
  const path = require('node:path');
  const { app, dialog, safeStorage } = require('electron');
  const { sharedProxy } = require('./cloud-proxy.cjs');
  const { LS_CLOUD_CODE_ENDPOINT } = require('../lsDefaults');
  const store = new ForwardStore({
    file: path.join(app.getPath('userData'), 'ssh-forwards.json'),
    encryption: {
      isAvailable: () => safeStorage.isEncryptionAvailable(),
      encrypt: s => safeStorage.encryptString(s),
      decrypt: b => safeStorage.decryptString(b),
    },
  });
  let warned = false;
  let warnedAlias = false;
  shared = createSshProxy({
    store,
    gate: createGate({ store, handle: async () => (await sharedProxy(LS_CLOUD_CODE_ENDPOINT)).handle }),
    hasConnections: () => require('./connections.cjs').listConnections().length > 0,
    warnAlias() {
      if (warnedAlias) return;
      warnedAlias = true;
      void dialog.showMessageBox({
        type: 'warning',
        title: 'Không thể tiếp tục chuyển tiếp mô hình SSH',
        message: 'Không thể xác nhận chuyển tiếp mô hình của dịch vụ hiện có từ xa thuộc về máy tính này.',
        detail: 'Bạn có thể kết nối lại bằng địa chỉ SSH ban đầu, hoặc dừng máy chủ ở cửa sổ từ xa rồi kết nối lại.',
        buttons: ['Đã hiểu'],
      });
    },
    warn() {
      if (warned) return;
      warned = true;
      void dialog.showMessageBox({
        type: 'warning',
        title: 'Đã đổi cổng chuyển tiếp SSH',
        message: 'Cổng chuyển tiếp mô hình của Lab trên máy chủ SSH đã bị tiến trình của người dùng khác chiếm dụng; đã đổi sang cổng và token mới cho máy chủ này.',
        detail: 'Dịch vụ ngôn ngữ Lab đang chạy trên máy chủ sẽ không thể gọi bất kỳ mô hình nào cho đến khi khởi động lại. Chỉ cần dừng máy chủ ở cửa sổ từ xa rồi kết nối lại.',
        buttons: ['Đã hiểu'],
      });
    },
  });
  return shared;
}

module.exports = {
  CLOUD_HOST,
  FOREIGN_STATUS,
  ALIAS_STATUS,
  UNKNOWN_STATUS,
  createGate,
  createSshProxy,
  proxyToken,
  prepare: (hostId, route, existing) => sshProxy().prepare(hostId, route, existing),
  statusLine: (hostId, text, lab, route) => sshProxy().statusLine(hostId, text, lab, route),
};
