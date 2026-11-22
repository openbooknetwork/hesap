// Checks the line under the story's title of the counters family: each scene and look names how its figure moves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { string } from '../src/node.mjs';

test('counters: the lead fits the scene, the look and a challenge', async () => {
  // The browser half listens on the window as it loads, which Node lacks.
  globalThis.addEventListener ??= () => {};
  const { leadKey } = await import('../src/families/counters/client.js');
  const say = spec => string('en', `counters_${leadKey(spec)}`);
  const bt = f => ({ scene: 'base-ten', chart: true, ...f });
  assert.equal(say({ scene: 'bonds' }), 'Tap or drag the counters and watch the numbers change.');
  assert.match(say({ scene: 'count', challenge: { goal: 'fill-basket' } }), /then press Check\.$/);
  assert.match(say({ scene: 'bar' }), /bar/);
  assert.match(say({ scene: 'bar', challenge: { goal: 'bar-for-fact' } }), /then press Check\.$/);
  assert.match(say(bt({})), /rods and cubes on the chart/);
  assert.match(say(bt({ chart: false })), /count the tens first/);
  assert.match(say(bt({ take: true })), /take them away/);
  for (const look of ['jar', 'bakery', 'florist', 'shop', 'scoreboard', 'album']) assert.doesNotMatch(say(bt({ look })), /counters/, look);
  for (const goal of ['build-number', 'show-with-ones', 'fill-order', 'add-to-target', 'build-sum', 'take-to-target']) assert.match(say(bt({ challenge: { goal } })), /then press Check\.$/, goal);
  for (const spec of [{ scene: 'bar' }, bt({}), bt({ look: 'album' }), bt({ challenge: { goal: 'fill-order' } })]) assert.doesNotMatch(say(spec), /counter/);
});
