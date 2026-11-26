// Checks how the measure family looks and reads: every colour of its styles comes from the theme's tokens or the
// family's wood, and the line under the story's title fits the look and a challenge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { string } from '../src/node.mjs';

const css = fs.readFileSync(new URL('../src/families/measure/client.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('measure: every colour of a drawn object comes from the theme tokens', () => {
  const bare = css.replace(/var\(--z-measure-\w+,#[0-9a-f]{3,8}\)/gi, '');
  assert.deepEqual(bare.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|(?<=[:,\s(])(white|black)(?=[;}\s,)])/gi) ?? [], []);
});

test('measure: the lead fits the look, the tray and a challenge', async () => {
  globalThis.addEventListener ??= () => {};
  const { leadKey } = await import('../src/families/measure/client.js');
  const say = spec => string('en', `measure_${leadKey(spec)}`);
  const bench = objects => ({ scene: 'line-up', look: 'bench', objects });
  assert.match(say(bench([{ place: 1 }, { place: 2 }])), /^Drag the objects along their places/);
  assert.match(say(bench([{ place: 1, bent: true }, { place: 2 }])), /Drag or tap/);
  assert.match(say({ ...bench([{ place: 2 }]), spaces: [{ kind: 'posts', place: 1 }] }), /between the posts/);
  assert.match(say({ ...bench([{ place: 1 }]), string: true }), /ball of string/);
  assert.match(say({ scene: 'line-up', look: 'rooms', objects: [], string: true }), /string on the sofa/);
  assert.match(say({ scene: 'line-up', look: 'bench', challenge: { goal: 'fill' } }), /tap a stick/);
  assert.match(say(bench([{ place: 1 }, {}])), /tray/);
  assert.match(say({ scene: 'line-up', look: 'floor', objects: [] }), /floor/);
  assert.match(say({ scene: 'line-up', look: 'rooms', objects: [] }), /sofa/);
  assert.match(say({ scene: 'line-up', look: 'bench', challenge: { goal: 'in-order' } }), /then press Check\.$/);
  assert.equal(say(null), string('en', 'measure_lead'));
});
