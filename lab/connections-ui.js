'use strict';
const api = window.modelConnections;
const $ = id => document.getElementById(id);

let busy = false;
let sourceId;
let sourceMode = 'custom';
let accounts = [];
let signingIn = false;
let availableModels = [];
const selectedModels = new Set();
const activeAccount = () => accounts.find(account => account.active);
const accountName = account => account.account?.email || account.account?.name || 'Tài khoản ChatGPT';

function reportError(error) {
  $('status').textContent = error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

function updateControls() {
  $('googleAccounts').querySelectorAll('button').forEach(control => { control.disabled = busy; });
  $('googleAdd').disabled = busy;
  $('googleImport').querySelectorAll('input, button').forEach(control => { control.disabled = busy; });
  $('googleImportOpen').disabled = busy;
  $('historyMode').disabled = busy;
  $('baseUrl').disabled = busy || sourceMode !== 'custom';
  $('apiKey').disabled = busy || sourceMode !== 'custom';
  $('fetchModels').disabled = busy || (sourceMode === 'siwc' && !activeAccount()?.sharing);
  $('siwcAdd').disabled = busy;
  $('siwcCancel').hidden = !signingIn;
  $('siwcModels').disabled = busy || !activeAccount()?.sharing;
  $('siwcAccounts').querySelectorAll('button').forEach(control => { control.disabled = busy; });
  $('newSource').hidden = sourceMode === 'custom';
  $('newSource').disabled = busy;
  $('picker').hidden = !availableModels.length;
  $('filter').disabled = busy;
  $('selectAll').disabled = busy || !visibleModels().length;
  $('models').querySelectorAll('input').forEach(control => { control.disabled = busy; });
  $('list').querySelectorAll('input, select').forEach(control => { control.disabled = busy; });
  $('save').disabled = busy || !selectedModels.size;
  $('list').querySelectorAll('button').forEach(control => { control.disabled = busy; });
}

function visibleModels() {
  const query = $('filter').value.toLocaleLowerCase().trim();
  return availableModels.filter(model => `${model.id} ${model.displayName || ''}`.toLocaleLowerCase().includes(query));
}

function updateSelection() {
  const visible = visibleModels();
  const chosen = visible.filter(model => selectedModels.has(model.id)).length;
  $('selectAll').checked = visible.length > 0 && chosen === visible.length;
  $('selectAll').indeterminate = chosen > 0 && chosen < visible.length;
  $('modelCount').textContent = `Đã chọn ${selectedModels.size} / ${availableModels.length}`;
  updateControls();
}

function renderModels() {
  $('models').replaceChildren(...visibleModels().map(model => {
    const row = document.createElement('label');
    const box = document.createElement('input');
    const name = document.createElement('span');
    row.className = 'check';
    box.type = 'checkbox';
    box.value = model.id;
    box.checked = selectedModels.has(model.id);
    name.textContent = model.displayName || model.id;
    row.append(box, name);
    if (model.displayName && model.displayName !== model.id) {
      const id = document.createElement('span');
      id.className = 'id';
      id.textContent = model.id;
      row.append(id);
    }
    return row;
  }));
  updateSelection();
}

function clearModels() {
  availableModels = [];
  selectedModels.clear();
  $('filter').value = '';
  renderModels();
}

function sourceInput() {
  if (sourceMode === 'siwc') return { authType: 'siwc' };
  return sourceId
    ? { connectionId: sourceId }
    : { baseUrl: $('baseUrl').value, apiKey: $('apiKey').value };
}

async function runBusy(message, operation) {
  if (busy) return;
  busy = true;
  updateControls();
  $('status').textContent = message;
  try {
    await operation();
  } catch (error) {
    reportError(error);
  } finally {
    busy = false;
    updateControls();
  }
}

// Edits the context size in thousands of tokens; the language server picks it up on restart.
function contextField(row) {
  const field = document.createElement('label');
  const input = document.createElement('input');
  field.className = 'context';
  field.title = 'Kích thước ngữ cảnh, có hiệu lực sau khi khởi động lại Lab';
  input.type = 'number';
  input.min = '8';
  input.max = '10000';
  input.step = 'any';
  input.value = String(row.contextTokens / 1000);
  input.disabled = busy;
  input.onchange = () => runBusy('Đang lưu…', async () => {
    try {
      const saved = await api.setContext(row.id, Math.round(Number(input.value) * 1000));
      $('status').textContent = `Ngữ cảnh của ${row.model} đã đặt thành ${saved.contextTokens / 1000}K, có hiệu lực sau khi khởi động lại Lab.`;
    } finally {
      await renderConnections();
    }
  });
  field.append('Ngữ cảnh', input, 'K');
  return field;
}

// Picks the request format of a compatible provider; it applies from the next request.
function wireApiField(row) {
  const select = document.createElement('select');
  select.className = 'wire';
  select.title = 'Định dạng API';
  select.disabled = busy;
  for (const [value, label] of [['chat', 'Chat'], ['responses', 'Responses']]) {
    select.append(new Option(label, value, false, (row.wireApi || 'chat') === value));
  }
  select.onchange = () => runBusy('Đang lưu…', async () => {
    try {
      await api.setWireApi(row.id, select.value);
      $('status').textContent = `${row.model} đã chuyển sang API ${select.value === 'responses' ? 'Responses' : 'Chat Completions'}.`;
    } finally {
      await renderConnections();
    }
  });
  return select;
}

const EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

// Chooses the reasoning levels a model is offered with. Unchecking all of them offers the
// plain model, which sends no reasoning parameter.
function effortsField(row) {
  const field = document.createElement('details');
  const summary = document.createElement('summary');
  const panel = document.createElement('div');
  const boxes = EFFORTS.map(effort => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    label.className = 'check';
    box.type = 'checkbox';
    box.value = effort;
    box.checked = row.efforts.includes(effort);
    box.disabled = busy;
    label.append(box, effort.charAt(0).toUpperCase() + effort.slice(1));
    return { label, box };
  });
  const describe = count => { summary.textContent = count ? `Suy luận ${count} mức` : 'Suy luận Không'; };
  field.className = 'efforts';
  summary.title = 'Mức suy luận, có hiệu lực sau khi khởi động lại Lab';
  describe(row.efforts.length);
  const reset = button('Khôi phục tự động nhận diện', () => runBusy('Đang lưu…', async () => {
    await api.setEfforts(row.id, null);
    await renderConnections();
    $('status').textContent = `Mức suy luận của ${row.model} đã khôi phục tự động nhận diện, có hiệu lực sau khi khởi động lại Lab.`;
  }));
  reset.hidden = !row.customEfforts;
  panel.onchange = () => runBusy('Đang lưu…', async () => {
    const chosen = boxes.filter(({ box }) => box.checked).map(({ box }) => box.value);
    try {
      await api.setEfforts(row.id, chosen);
    } catch (error) {
      await renderConnections();
      throw error;
    }
    describe(chosen.length);
    reset.hidden = false;
    $('status').textContent = `Đã cập nhật mức suy luận của ${row.model}, có hiệu lực sau khi khởi động lại Lab.`;
  });
  panel.append(...boxes.map(({ label }) => label), reset);
  field.append(summary, panel);
  return field;
}

function button(label, action, className = 'quiet') {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = className;
  control.textContent = label;
  control.onclick = action;
  control.disabled = busy;
  return control;
}

async function fetchModels() {
  if (sourceMode === 'custom' && !$('baseUrl').reportValidity()) return;
  const input = sourceInput();
  clearModels();
  await runBusy('Đang lấy danh sách mô hình…', async () => {
    availableModels = await api.discover(input).finally(() => { if (input.authType === 'siwc' || sourceMode === 'siwc') return refreshAccounts(); });
    renderModels();
    $('status').textContent = availableModels.length ? '' : 'Dịch vụ không trả về mô hình khả dụng nào.';
  });
}

function useSavedSource(row) {
  sourceMode = row.authType === 'siwc' ? 'siwc' : 'saved';
  sourceId = row.id;
  $('baseUrl').value = row.baseUrl;
  $('apiKey').value = '';
  $('apiKey').placeholder = sourceMode === 'siwc' ? 'Dùng ủy quyền MagicZ ChatGPT' : 'Dùng khóa đã lưu';
  clearModels();
  return fetchModels();
}

async function renderConnections() {
  const rows = await api.list();
  $('list').replaceChildren();
  for (const row of rows) {
    const item = document.createElement('li');
    const title = document.createElement('div');
    const name = document.createElement('div');
    const address = document.createElement('div');
    title.className = 'grow';
    name.className = 'name';
    address.className = 'address';
    name.textContent = row.model;
    address.textContent = row.authType === 'siwc' ? `MagicZ ChatGPT · ${row.baseUrl}` : row.baseUrl;
    title.append(name, address);
    const add = button('Lấy danh sách mô hình', () => useSavedSource(row));
    const test = mode => runBusy('Đang kiểm tra ' + row.model + '…', async () => {
      const result = await api.test(row.id, mode).finally(() => { if (row.authType === 'siwc') return refreshAccounts(); });
      $('status').textContent = row.model + ': ' + result;
    });
    const chat = button('Kiểm tra hội thoại', () => test('chat'));
    const tools = button('Kiểm tra công cụ', () => test('tools'));
    const remove = button('Xóa', () => runBusy('Đang xóa…', async () => {
      await api.remove(row.id);
      if (sourceId === row.id) {
        sourceId = undefined;
        sourceMode = 'custom';
        $('apiKey').placeholder = 'Có thể để trống với mô hình cục bộ';
        clearModels();
      }
      $('status').textContent = 'Đã xóa ' + row.model;
      await renderConnections();
    }), 'quiet danger');
    item.append(title);
    if (row.wireApiChoosable) item.append(wireApiField(row));
    item.append(effortsField(row), contextField(row), add, chat, tools, remove);
    $('list').append(item);
  }
}

function renderAccounts(next) {
  accounts = next;
  $('siwcAccounts').replaceChildren(...accounts.map(account => {
    const item = document.createElement('li');
    const title = document.createElement('div');
    const name = document.createElement('div');
    const address = document.createElement('div');
    title.className = 'grow';
    name.className = 'name';
    address.className = 'address';
    if (account.active) {
      const current = document.createElement('span');
      current.className = 'current';
      current.textContent = 'Hiện tại';
      name.append(current);
    }
    name.append(document.createTextNode(accountName(account)));
    address.textContent = account.status === 'connected'
      ? (account.sharing ? 'Đã ủy quyền chia sẻ MagicZ ChatGPT' : 'Đã đăng nhập, chưa ủy quyền chia sẻ MagicZ ChatGPT') : 'Phiên đăng nhập đã hết hạn';
    title.append(name, address);
    item.append(title);
    if (!account.active) item.append(button('Chuyển', () => runBusy('Đang chuyển tài khoản…', async () => {
      renderAccounts(await api.siwcActivate(account.id));
      if (sourceMode === 'siwc') clearModels();
      $('status').textContent = `Đã chuyển sang ${accountName(account)}, các yêu cầu tiếp theo sẽ dùng tài khoản này.`;
    })));
    item.append(button(account.status === 'connected' ? 'Ủy quyền lại' : 'Đăng nhập lại',
      () => signIn(() => api.siwcSignIn(account.id, account.status === 'connected'))));
    item.append(button('Xóa', () => runBusy('Đang xóa tài khoản ChatGPT…', async () => {
      const result = await api.siwcRemove(account.id);
      renderAccounts(result.accounts);
      if (sourceMode === 'siwc') clearModels();
      $('status').textContent = result.warning || `Đã xóa ${accountName(account)}.`;
    }), 'quiet danger'));
    return item;
  }));
  $('siwcEmpty').hidden = accounts.length > 0;
  $('siwcAdd').textContent = accounts.length ? 'Thêm tài khoản ChatGPT' : 'Đăng nhập với ChatGPT';
  updateControls();
}
async function refreshAccounts() {
  try { renderAccounts(await api.siwcAccounts()); } catch { /* Preserve the request result. */ }
}
function signIn(operation) {
  return runBusy('Vui lòng hoàn tất ủy quyền ChatGPT trong trình duyệt hệ thống…', async () => {
    signingIn = true;
    updateControls();
    try {
      renderAccounts(await operation());
      if (sourceMode === 'siwc') clearModels();
      $('status').textContent = 'Đã hoàn tất đăng nhập ChatGPT.';
    } finally { signingIn = false; await refreshAccounts(); }
  });
}
$('siwcAdd').onclick = () => signIn(() => api.siwcAdd());
$('siwcCancel').onclick = () => api.siwcCancelSignIn().catch(reportError);
$('siwcModels').onclick = () => {
  sourceMode = 'siwc';
  sourceId = undefined;
  $('baseUrl').value = 'https://api.openai.com/v1';
  $('apiKey').value = '';
  $('apiKey').placeholder = 'Dùng ủy quyền MagicZ ChatGPT';
  return fetchModels();
};
document.addEventListener('click', event => {
  for (const field of $('list').querySelectorAll('.efforts[open]')) {
    if (!field.contains(event.target)) field.open = false;
  }
});
$('fetchModels').onclick = fetchModels;
$('newSource').onclick = () => {
  sourceMode = 'custom';
  sourceId = undefined;
  $('baseUrl').value = '';
  $('apiKey').value = '';
  $('apiKey').placeholder = 'Có thể để trống với mô hình cục bộ';
  $('status').textContent = '';
  clearModels();
  $('baseUrl').focus();
};
$('baseUrl').oninput = clearModels;
$('apiKey').oninput = clearModels;
$('filter').oninput = renderModels;
$('models').onchange = event => {
  if (event.target.checked) selectedModels.add(event.target.value);
  else selectedModels.delete(event.target.value);
  updateSelection();
};
$('selectAll').onchange = () => {
  const select = $('selectAll').checked;
  for (const model of visibleModels()) {
    if (select) selectedModels.add(model.id);
    else selectedModels.delete(model.id);
  }
  renderModels();
};
$('form').onsubmit = event => {
  event.preventDefault();
  const input = { ...sourceInput(), models: availableModels.filter(model => selectedModels.has(model.id)) };
  runBusy('Đang thêm mô hình…', async () => {
    const saved = await api.saveDiscovered(input);
    sourceMode = saved[0].authType === 'siwc' ? 'siwc' : 'saved';
    sourceId = saved[0].id;
    $('baseUrl').value = saved[0].baseUrl;
    $('apiKey').value = '';
    $('apiKey').placeholder = sourceMode === 'siwc' ? 'Dùng ủy quyền MagicZ ChatGPT' : 'Dùng khóa đã lưu';
    selectedModels.clear();
    renderModels();
    await renderConnections();
    const host = new URL(saved[0].baseUrl);
    const cleartext = host.protocol === 'http:' && !/^(localhost|127\.[\d.]+|\[::1\])$/.test(host.hostname);
    $('status').textContent = `Đã thêm ${saved.length} mô hình. Sau khi khởi động lại AGY MagicZ, bạn có thể chọn trong menu mô hình và Orchestrator Settings.` +
      (cleartext ? ' Địa chỉ này dùng HTTP không mã hóa; API Key và hội thoại sẽ được truyền dạng văn bản thuần trong mạng nội bộ.' : '');
  });
};
Promise.all([renderConnections(), api.siwcAccounts().then(renderAccounts)]).catch(reportError);
api.storageWarning().then(warning => {
  const notice = $('weakStorage');
  if (warning === 'legacy') {
    notice.textContent = 'Lab đã phát hiện kho khóa hệ thống, nhưng một số thông tin xác thực đã lưu trước đây vẫn dùng bảo vệ yếu hơn. Việc bật kho khóa không tự động cập nhật thông tin xác thực cũ.';
  }
  notice.hidden = !warning;
}).catch(reportError);
updateControls();
