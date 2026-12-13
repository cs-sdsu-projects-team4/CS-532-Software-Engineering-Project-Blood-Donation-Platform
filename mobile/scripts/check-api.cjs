const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const source = ts.transpileModule(readFileSync(`${__dirname}/../src/api.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const storage = new Map();
const requests = [];
let handler;
const exportsObject = {};
vm.runInNewContext(source, {
  exports: exportsObject, process: { env: { EXPO_PUBLIC_API_BASE_URL: 'https://example.test/api' } },
  require: () => ({ getItemAsync: async key => storage.get(key), setItemAsync: async (key, value) => storage.set(key, value), deleteItemAsync: async key => storage.delete(key) }),
  AbortController, setTimeout, clearTimeout, URL, URLSearchParams,
  fetch: async (url, options) => { requests.push({ url, ...options }); return handler(url, options); },
});
const api = exportsObject;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
const tokens = { access_token: 'access', refresh_token: 'refresh' };
(async () => {
  handler = () => reply({ user: {}, verification_required: true });
  await api.registerDonor({ email: 'donor@example.test', phone: '123', age_18_or_older: true });
  assert.equal(storage.size, 0, 'registration must not start a session');
  assert.equal(requests.at(-1).headers.Authorization, undefined);
  handler = () => reply({ user: { role: 'clinic_admin' }, tokens });
  await api.login('a', 'b');
  assert.equal(storage.size, 1);
  await api.clearSession();
  handler = () => reply({ error: { code: 'email_not_verified', message: 'Verify email' } }, 403);
  await assert.rejects(api.login('a', 'b'), e => e.code === 'email_not_verified');
  handler = () => reply({ user: { role: 'donor' }, tokens });
  await api.login('a', 'b');
  assert.equal(storage.size, 1);
  let refreshCount = 0;
  handler = async (url, options) => {
    if (url.endsWith('/auth/refresh')) { refreshCount++; await new Promise(resolve => setTimeout(resolve, 5)); return reply({ access_token: 'new', refresh_token: 'next' }); }
    if (options.headers.Authorization === 'Bearer access') return reply({}, 401);
    assert.equal(options.headers.Authorization, 'Bearer new');
    return reply({ role: 'donor' });
  };
  await Promise.all([api.currentUser(), api.currentUser()]);
  assert.equal(refreshCount, 1, 'concurrent 401s must share one refresh');
  let expired = false;
  api.setSessionExpiredHandler(() => { expired = true; });
  handler = () => reply({ error: { message: 'Expired' } }, 401);
  await assert.rejects(api.currentUser(), /Expired/);
  assert.equal(storage.size, 0);
  assert.equal(expired, true);
  handler = () => { throw new Error('Network failure'); };
  await assert.rejects(api.forgotPassword('a'), /Could not reach the server/);
  handler = () => reply({ role: 'donor' });
  await api.loginWithTokens({ ...tokens, token_type: 'Bearer', expires_in: 900 });
  assert.equal(storage.size, 1);
  await api.clearSession();
  handler = () => reply({ role: 'system_admin' });
  await api.loginWithTokens(tokens);
  assert.equal(storage.size, 1, 'support staff Google sessions');
  await api.clearSession();
  handler = () => reply({ role: 'unknown_role' });
  await assert.rejects(api.loginWithTokens(tokens), /Unsupported account role/);
  assert.equal(storage.size, 0);
  console.log('Passed: registration, role-aware login, verification errors, secure storage, concurrent refresh, expired session, and network errors.');
})().catch(e => { console.error(e); process.exitCode = 1; });
