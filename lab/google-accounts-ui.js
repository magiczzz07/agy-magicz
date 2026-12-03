'use strict';

let googleAccounts = [];
function renderGoogleAccounts(result) {
  $('googleSection').hidden = !result.supported;
  if (!result.supported) return;
  googleAccounts = result.accounts;
  $('googleAccounts').replaceChildren(...googleAccounts.map(account => {
    const row = document.createElement('li');
    const title = document.createElement('div');
    const name = document.createElement('div');
    title.className = 'grow';
    name.className = 'name';
    if (account.current) {
      const current = document.createElement('span');
      current.className = 'current';
      current.textContent = 'Hiện tại';
      name.append(current);
    }
    name.append(document.createTextNode(account.email));
    title.append(name);
    row.append(title);
    if (!account.current) row.append(button('Chuyển', () => runBusy('Đang chuyển…', async () => {
      renderGoogleAccounts(await api.googleSwitch(account.email));
      $('status').textContent = `Đã chuyển sang ${account.email}, cửa sổ chính sẽ tải lại.`;
    })));
    row.append(button('Xóa', () => runBusy('Đang xóa…', async () => {
      renderGoogleAccounts(await api.googleRemove(account.email));
      $('status').textContent = account.current
        ? `Đã xóa ${account.email}, cửa sổ chính đã đăng xuất.` : `Đã xóa ${account.email}.`;
    }), 'quiet danger'));
    return row;
  }));
  $('googleEmpty').hidden = googleAccounts.length > 0;
  updateControls();
}
async function refreshGoogleAccounts() {
  try { renderGoogleAccounts(await api.googleAccounts()); } catch (error) { reportError(error); }
}
$('googleAdd').onclick = () => runBusy('Đang chuẩn bị đăng nhập…', async () => {
  const hadCurrent = googleAccounts.some(account => account.current);
  renderGoogleAccounts(await api.googleAdd());
  $('status').textContent = hadCurrent
    ? 'Đã giữ lại tài khoản hiện tại. Vui lòng đăng nhập tài khoản Google khác ở cửa sổ chính, quay lại đây bạn sẽ thấy nó.'
    : 'Vui lòng đăng nhập tài khoản Google ở cửa sổ chính.';
});
$('googleImportOpen').onclick = () => {
  $('googleImport').hidden = !$('googleImport').hidden;
  if (!$('googleImport').hidden) $('googleToken').focus();
};
$('googleImport').onsubmit = event => {
  event.preventDefault();
  const token = $('googleToken'), email = $('googleImportEmail');
  void runBusy('Đang nhập…', async () => {
    const result = await api.googleImport(token.value, email.value);
    token.value = '';
    email.value = '';
    $('googleImport').hidden = true;
    renderGoogleAccounts(result);
    $('status').textContent = result.skipped
      ? `Đã nhập ${result.imported} tài khoản, bỏ qua ${result.skipped} tài khoản đã có. Có thể dùng sau khi chuyển.`
      : `Đã nhập ${result.imported} tài khoản, có thể dùng sau khi chuyển.`;
  });
};
window.addEventListener('focus', () => { if (!busy) void refreshGoogleAccounts(); });
void refreshGoogleAccounts();
