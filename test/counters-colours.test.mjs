// Checks that the counters family draws its objects in the theme's tokens: every raw colour of its styles is the
// fallback of a family counter colour or one of the hues the theme has no token for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/families/counters/client.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('counters: every colour of a drawn object comes from the theme tokens', () => {
  const bare = css.replace(/var\(--z-counters-\w+,#[0-9a-f]{3,8}\)/gi, '').replace(/--counters-hue-\w+:#[0-9a-f]{3,8}/gi, '');
  assert.deepEqual(bare.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|(?<=[:,\s(])(white|black)(?=[;}\s,)])/gi) ?? [], []);
  assert.deepEqual([...css.matchAll(/--counters-hue-(\w+):/g)].map(m => m[1]), ['score'], 'the hues no token gives');
});
