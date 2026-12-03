'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { app, safeStorage } = require('electron');
const { normalizeBaseUrl } = require('./provider.cjs');
const { REASONING_EFFORTS, discoverModels: fetchModels, normalizeReasoningEfforts } = require('./model-discovery.cjs');
const { effortsFor, wireApiChoosable } = require('./reasoning.cjs');

const siwc = require('./siwc.cjs');
const accounts = require('./siwc-accounts.cjs');
const { DEFAULT_CONTEXT_TOKENS, contextTokensOf } = require('./native-models.cjs');

function filename() {
  return path.join(app.getPath('userData'), 'model-connections.json');
}

function records() {
  const file = filename();
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

function write(rows) {
  const file = filename();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(rows), { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
}

function publicRow({ id, model, baseUrl, reasoningEfforts, effortOverride, authType, contextTokens, wireApi }) {
  return {
    id, model, baseUrl: authType === 'siwc' ? siwc.SIWC_RESOURCE_URL : baseUrl,
    contextTokens: contextTokens || DEFAULT_CONTEXT_TOKENS,
    ...(authType === 'siwc' ? { authType } : {}),
    ...(wireApi ? { wireApi } : {}),
    ...(reasoningEfforts?.length ? { reasoningEfforts } : {}),
    ...(effortOverride ? { effortOverride } : {}),
  };
}

function listConnections() {
  return records().map(publicRow);
}

function getConnection(id) {
  const row = records().find(item => item.id === id);
  if (!row) throw new Error('Kết nối này đã bị xóa.');
  if (row.authType === 'siwc') throw new Error('Kết nối MagicZ ChatGPT cần lấy token bất đồng bộ.');
  const apiKey = row.key ? safeStorage.decryptString(Buffer.from(row.key, 'base64')) : '';
  return { ...publicRow(row), apiKey };
}

// The language server reads the catalogue at startup, so a new size applies after a restart.
function setContextTokens(id, value) {
  const contextTokens = contextTokensOf(value);
  if (!contextTokens) throw new Error('Kích thước ngữ cảnh phải nằm trong khoảng từ 8K đến 10M.');
  const rows = records();
  const row = rows.find(item => item.id === id);
  if (!row) throw new Error('Kết nối này đã bị xóa.');
  row.contextTokens = contextTokens;
  write(rows);
  return publicRow(row);
}

// What the connections window shows: the levels in effect and whether the user chose them.
function describeConnections() {
  return listConnections().map(row => ({
    ...row, efforts: effortsFor(row), customEfforts: Boolean(row.effortOverride), wireApiChoosable: wireApiChoosable(row),
  }));
}

// Sets the user's own levels for a connection, in the standard order; `null` returns to the
// reported or built-in ones. Like the context size, the catalogue picks it up on restart.
function setReasoningEfforts(id, value) {
  if (value !== null && (!Array.isArray(value) || value.some(item => !REASONING_EFFORTS.includes(item)))) {
    throw new Error('Mức suy luận không hợp lệ.');
  }
  const rows = records();
  const row = rows.find(item => item.id === id);
  if (!row) throw new Error('Kết nối này đã bị xóa.');
  if (value) row.effortOverride = REASONING_EFFORTS.filter(effort => value.includes(effort));
  else delete row.effortOverride;
  write(rows);
  return publicRow(row);
}

// Chooses the request format for a compatible provider; it applies from the next request.
// The subscription and the official OpenAI API keep their fixed rules.
function setWireApi(id, value) {
  if (value !== 'chat' && value !== 'responses') throw new Error('Định dạng API không hợp lệ.');
  const rows = records();
  const row = rows.find(item => item.id === id);
  if (!row) throw new Error('Kết nối này đã bị xóa.');
  if (!wireApiChoosable(row)) throw new Error('Không thể thay đổi định dạng API của kết nối này.');
  if (value === 'responses') row.wireApi = value;
  else delete row.wireApi;
  write(rows);
  return publicRow(row);
}

function removeConnection(id) {
  write(records().filter(item => item.id !== id));
}

async function resolveConnection(id, signal) {
  const row = records().find(item => item.id === id);
  if (!row) throw new Error('Kết nối này đã bị xóa.');
  if (row.authType !== 'siwc') return getConnection(id);
  return { ...publicRow(row), apiKey: await accounts.getAccessToken(signal) };
}

async function discoverModels(input, signal) {
  const connection = input.connectionId ? await resolveConnection(input.connectionId, signal)
    : input.authType === 'siwc' ? { authType: 'siwc', baseUrl: siwc.SIWC_RESOURCE_URL, apiKey: await accounts.getAccessToken(signal) } : input;
  return fetchModels(connection, signal);
}

function saveDiscoveredModels({ connectionId, baseUrl, apiKey, models, authType }) {
  if (!Array.isArray(models) || !models.length ||
      models.some(model => typeof model?.id !== 'string' || !model.id.trim())) {
    throw new Error('Vui lòng chọn mô hình cần thêm.');
  }
  const rows = records();
  let key;
  let isSiwc = authType === 'siwc';
  if (connectionId) {
    const source = rows.find(row => row.id === connectionId);
    if (!source) throw new Error('Kết nối này đã bị xóa, vui lòng chọn lại.');
    baseUrl = source.baseUrl;
    isSiwc = source.authType === 'siwc';
    key = source.key;
  } else if (!isSiwc) {
    baseUrl = normalizeBaseUrl(baseUrl.trim());
    if (apiKey) {
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Kho khóa hệ thống không khả dụng.');
      key = safeStorage.encryptString(apiKey).toString('base64');
    }
  }

  if (isSiwc) { baseUrl = siwc.SIWC_RESOURCE_URL; key = undefined; }
  const saved = [];
  const uniqueModels = new Map(models.map(model => [model.id.trim(), model]));
  for (const [model, details] of uniqueModels) {
    let row = rows.find(item => item.baseUrl === baseUrl && item.model === model && (item.authType === 'siwc') === isSiwc);
    if (!row) {
      row = { id: randomUUID(), baseUrl, model };
      rows.push(row);
    }
    // A size the service reports fills only an unset one, so a user's choice survives a refetch.
    const reported = contextTokensOf(details.contextTokens);
    if (reported && !row.contextTokens) row.contextTokens = reported;
    if (isSiwc) row.authType = 'siwc';
    if (key) row.key = key;
    else delete row.key;
    const reasoningEfforts = normalizeReasoningEfforts(details.reasoningEfforts);
    if (reasoningEfforts.length) row.reasoningEfforts = reasoningEfforts;
    else delete row.reasoningEfforts;
    saved.push(publicRow(row));
  }
  write(rows);
  return saved;
}

module.exports = {
  listConnections, describeConnections, getConnection, resolveConnection, removeConnection, setContextTokens,
  setReasoningEfforts, setWireApi,
  discoverModels, saveDiscoveredModels,
};
