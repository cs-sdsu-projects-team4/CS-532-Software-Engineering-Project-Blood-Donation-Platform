const { readFileSync } = require('node:fs');
const { strict: assert } = require('node:assert');
const vm = require('node:vm');
const ts = require('typescript');
function moduleAt(name, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(`${__dirname}/../src/${name}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => dependencies[name], Date, Number, Promise });
  return exports;
}
(async () => {
  const rules = moduleAt('booking-rules');
  const now = Date.parse('2026-12-13T12:00:00Z');
  assert.equal(rules.withinBookingWindow(new Date(now), null, now), false);
  assert.equal(rules.withinBookingWindow(new Date(now + 1), null, now), true);
  assert.equal(rules.withinBookingWindow(new Date('2026-12-14T12:00:00Z'), '2026-12-14T12:00:00Z', now), true);
  assert.equal(rules.withinBookingWindow(new Date('2026-12-14T12:00:01Z'), '2026-12-14T12:00:00Z', now), false);
  assert.equal(rules.withinBookingWindow(new Date('invalid'), null, now), false);
  assert.equal(rules.isExpired('2026-12-13T11:59:59Z', now), true);
  assert.equal(rules.isExpired(null, now), false);
  assert.equal(rules.inCooldown('2026-10-18', Date.parse('2026-12-13T00:00:00Z')), false);
  assert.equal(rules.inCooldown('2026-10-19', Date.parse('2026-12-13T00:00:00Z')), true);
  const calls = [];
  let pages = false;
  const api = moduleAt('donor-api', { './api': { request: async (path, options) => {
    calls.push({ path, options });
    if (pages) return path.endsWith('offset=0') ? Array.from({length:200}, (_,i) => ({ id:i, status:'completed' })) : [{id:201, status:'scheduled'}];
    if (path.includes('/open-requests/') && options?.body.decision === 'accept') return {match_id:42};
    return {};
  } } });
  await api.bookingOptions({request_id:7});
  assert.equal(calls[0].path, '/donor/open-requests/7/respond');
  assert.equal(calls[0].options.body.decision, 'accept');
  assert.equal(calls[1].path, '/donor/matches/42/booking-options');
  await api.book(42, {slot_id:9});
  assert.equal(calls[2].path, '/donor/matches/42/appointment');
  assert.equal(calls[2].options.body.slot_id, 9);
  await api.cancelAppointment(8);
  assert.equal(calls[3].options.method, 'PATCH');
  pages = true;
  const active = await api.activeAppointments();
  assert.equal(active.length, 1);
  assert.equal(active[0].id, 201);
  console.log('Passed booking deadline/past-time bounds, cooldown boundary, open-request resolution, booking/cancellation requests and active-booking pagination.');
})().catch(error => { console.error(error); process.exitCode=1; });
