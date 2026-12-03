'use strict';

// The language server keeps the history open, so the choice applies on the next start.
function historyNote(mode, active) {
  if (mode !== active) return 'Có hiệu lực sau khi khởi động lại Lab.';
  return mode === 'shared' ? 'Dùng chung lịch sử hội thoại với bản gốc, vui lòng không chạy đồng thời cả hai ứng dụng.' : '';
}

function renderHistoryMode({ mode, active }) {
  $('historyMode').value = mode;
  $('historyNote').textContent = historyNote(mode, active);
}

$('historyMode').onchange = () => runBusy('Đang lưu…', async () => {
  await api.setHistoryMode($('historyMode').value);
  renderHistoryMode(await api.historyMode());
});
api.historyMode().then(renderHistoryMode, reportError);
