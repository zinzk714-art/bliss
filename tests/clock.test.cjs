const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const context = vm.createContext({ Date, Math, Number });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/clock.js'), 'utf8'), context);
const { createClock, sunlightAt, weatherAt } = context;
const date = new Date(2026, 0, 1, 23, 45);
const clock = createClock();
assert.equal(clock.hour(0, date), 23.75);
clock.scroll({ deltaY: -100, deltaMode: 0 });
for (let i = 0; i < 300; i++) clock.hour(1/60, date);
assert.equal(clock.hour(0, date), 0.25);
clock.scroll({ deltaY: 100, deltaMode: 0 });
for (let i = 0; i < 300; i++) clock.hour(1/60, date);
assert.equal(clock.hour(0, date), 23.75);
assert.equal(sunlightAt(12).daylight, 1);
assert.equal(sunlightAt(0).daylight, 0.06);
assert.equal(weatherAt(0).storm, 0);
assert.equal(weatherAt(284).flash, 1);
for (let h = 0; h < 24; h += 0.01) {
  const light = sunlightAt(h);
  assert.ok(light.daylight >= 0 && light.daylight <= 1);
  assert.ok(light.twilight >= 0 && light.twilight <= 1);
}
console.log('Clock and weather tests passed.');
