import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDeck } from '../deck.js';

const entries = Array.from({ length: 1000 }, (_, i) => ({ word: 'word' + i }));
function memory() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
}

test('complete rounds, cancelled previews, reload and back across the boundary', () => {
  const store = memory();
  let deck = createDeck(entries, store);
  assert.equal(deck.move(-1), undefined);
  const first = [deck.peek()];
  for (let i = 1; i < entries.length; i++) {
    const preview = deck.peek(1);
    if (i === 501) deck = createDeck(entries, store);
    assert.equal(deck.peek(), first.at(-1));
    assert.equal(deck.move(1), preview);
    first.push(preview);
  }
  assert.equal(new Set(first).size, entries.length);
  const next = deck.peek(1);
  assert.notEqual(next, first.at(-1));
  assert.equal(deck.peek(), first.at(-1));
  assert.equal(deck.move(1), next);
  assert.equal(deck.move(-1), first.at(-1));
  deck = createDeck(entries, store);
  assert.equal(deck.peek(), first.at(-1));
  assert.equal(deck.move(1), next);
  const second = [next, ...entries.slice(1).map(() => deck.move(1))];
  assert.deepEqual(new Set(second), new Set(first));
  assert.notDeepEqual(first, second);
});

test('legacy word resumes first, D1 edits keep progress and include new words', () => {
  const store = memory();
  store.setItem('yapmaxxing.currentWord', 'word4');
  const deck = createDeck(entries.slice(0, 6), store);
  assert.equal(deck.peek(), 4);
  const removed = deck.move(1);
  const current = deck.move(1);
  const edited = entries.slice(0, 7).filter((_, i) => i !== removed).reverse();
  const resumed = createDeck(edited, store);
  assert.equal(edited[resumed.peek()].word, entries[current].word);
  assert.equal(edited[resumed.move(-1)].word, 'word4');
  assert.equal(new Set([resumed.peek(), ...edited.slice(1).map(() => resumed.move(1))]).size, edited.length);
});

test('storage unavailable or invalid still produces a full round', () => {
  const store = memory();
  store.setItem('yapmaxxing.deck', '{');
  for (const storage of [undefined, store]) {
    const deck = createDeck(entries, storage);
    assert.equal(new Set([deck.peek(), ...entries.slice(1).map(() => deck.move(1))]).size, entries.length);
  }
});
