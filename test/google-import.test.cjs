'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseGoogleImport } = require('../lab/google-import.cjs');

const token = n => `1//0g-fixture_${n}`;

test('accepts a bare token with an email and the export shapes of other account managers', () => {
  assert.deepEqual(parseGoogleImport(`  ${token(1)}\n`, ' A@Example.test '), [{ email: 'a@example.test', refreshToken: token(1) }]);
  assert.deepEqual(parseGoogleImport(JSON.stringify({ refresh_token: token(1) }), 'a@example.test'),
    [{ email: 'a@example.test', refreshToken: token(1) }]);
  const exported = [
    { email: 'a@example.test', refresh_token: token(1) },
    { id_token_email: 'b@example.test', token: { refresh_token: token(2) } },
    { email: 'c@example.test', refreshToken: token(3) },
    { email: 'a@example.test', refresh_token: token(4) },
  ];
  const expected = [1, 2, 3].map(n => ({ email: `${'abc'[n - 1]}@example.test`, refreshToken: token(n) }));
  assert.deepEqual(parseGoogleImport(JSON.stringify(exported), 'ignored@example.test'), expected);
  assert.deepEqual(parseGoogleImport(JSON.stringify({ accounts: exported }, null, 2)), expected);
});

test('rejects unusable input without echoing it', () => {
  const cases = [
    [[''], /Vui lòng dán/],
    [[token(1)], /email Google tương ứng/],
    [[token(1), 'not-an-email'], /email Google tương ứng/],
    [['{"refresh_token":'], /Không thể phân tích/],
    [['[]'], /Không có tài khoản/],
    [[JSON.stringify({ refresh_token: 'short' }), 'a@example.test'], /Refresh Token hợp lệ/],
    [[JSON.stringify([{ email: 'a@example.test', refresh_token: token(1) }, { refresh_token: token(2) }])], /Mục thứ 2 thiếu email hợp lệ/],
    [[JSON.stringify([{ email: 'a@example.test' }, { refresh_token: token(2) }])], /Mục thứ 1 thiếu Refresh Token hợp lệ/],
  ];
  for (const [args, message] of cases) {
    assert.throws(() => parseGoogleImport(...args), error => message.test(error.message) && !error.message.includes('1//'));
  }
});
