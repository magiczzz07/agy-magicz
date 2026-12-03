'use strict';
// Parses Google accounts exported by other Antigravity account managers (Cockpit Tools, Antigravity
// Manager): a bare refresh token, one account object, an array of them, or `{ accounts: [...] }`.
// Messages never quote the input, since it holds long-lived refresh tokens.

const tokenPattern = /^[\x21-\x7e]{10,4096}$/;
const emailPattern = /^[^\s@]+@[^\s@]+$/;

function firstString(...values) {
  return values.find(value => typeof value === 'string' && value.trim())?.trim();
}
function itemsOf(text) {
  if (!/^[[{]/.test(text)) return [{ refresh_token: text }];
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Không thể phân tích JSON đã nhập.'); }
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.accounts)) return data.accounts;
  return [data];
}
function parseGoogleImport(text, email) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Vui lòng dán Refresh Token hoặc JSON đã xuất.');
  const items = itemsOf(text.trim());
  if (!items.length) throw new Error('Không có tài khoản nào để nhập.');
  const single = items.length === 1;
  const seen = new Set();
  const accounts = [];
  items.forEach((item, index) => {
    const where = single ? '' : `Mục thứ ${index + 1} `;
    const token = firstString(item?.refresh_token, item?.refreshToken, item?.token?.refresh_token, item?.token?.refreshToken);
    if (!token || !tokenPattern.test(token)) throw new Error(`${where}thiếu Refresh Token hợp lệ.`);
    const address = firstString(item?.email, item?.id_token_email, single ? email : undefined)?.toLowerCase();
    if (!address || !emailPattern.test(address)) {
      throw new Error(single ? 'Vui lòng nhập email Google tương ứng với Refresh Token này.' : `${where}thiếu email hợp lệ.`);
    }
    if (seen.has(address) || seen.has(token)) return;
    seen.add(address).add(token);
    accounts.push({ email: address, refreshToken: token });
  });
  return accounts;
}
module.exports = { parseGoogleImport };
