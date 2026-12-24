// Validate the deployed feed. Optionally write a seed for local development.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const base = process.env.SITE_URL || 'https://yapmaxxing.pages.dev';
const response = await fetch(new URL('/api/words', base));
assert.equal(response.status, 200);
const entries = await response.json();
assert.ok(Array.isArray(entries) && entries.length >= 1000);
const names = new Set();
const scenes = new Set();
for (const item of entries) {
  const name = item.word.toLowerCase();
  assert.ok(/^[a-z]+$/.test(name) && !names.has(name), name);
  names.add(name);
  assert.ok(item.meaning?.trim() && item.type && item.sound && /[A-Z]/.test(item.sound), name);
  assert.ok(item.scenes.length >= 2, name);
  for (const lines of item.scenes) {
    assert.ok(lines.length === 3 && lines.every(t => t.trim().length > 0), name);
    const text = lines.join(' ').toLowerCase();
    assert.deepEqual(text.split('*').filter((_, i) => i % 2), [name], name);
    assert.ok(!scenes.has(text), name);
    scenes.add(text);
  }
}
console.log(`Verified ${names.size} words and ${scenes.size} conversations at ${base}.`);

if (process.argv.includes('--local-seed')) {
  const quote = value => "'" + value.replaceAll("'", "''") + "'";
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  const sql = entries.map(({word, sound, type, meaning, scenes}, i) => {
    const values = [word, sound, type, meaning, JSON.stringify(scenes)].map(quote);
    return `INSERT OR REPLACE INTO vocabulary (id, word, sound, type, meaning, scenes) VALUES (${i+1}, ${values.join(', ')});`;
  });
  await mkdir('.wrangler', {recursive:true});
  await writeFile('.wrangler/local-seed.sql', schema + sql.join('\n') + '\n');
}
