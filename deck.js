// Fisher–Yates draws every word exactly once per round.
function shuffle(items, avoidFirst) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  if (items.length > 1 && items[0] === avoidFirst) {
    const j = 1 + Math.floor(Math.random() * (items.length - 1));
    [items[0], items[j]] = [items[j], items[0]];
  }
  return items;
}

const deckKey = 'yapmaxxing.deck';
const cursorKey = 'yapmaxxing.cursor';

export function createDeck(entries, storage) {
  const names = entries.map(entry => entry.word);
  const indices = new Map(names.map((name, i) => [name, i]));
  let state, cursor = 0, legacy;
  try {
    state = JSON.parse(storage.getItem(deckKey));
    cursor = Number(storage.getItem(cursorKey));
    if (!state) legacy = storage.getItem('yapmaxxing.currentWord');
  } catch { /* Start a fresh round if storage is unavailable or corrupt. */ }

  // Persist names so a change in D1 row order can't change a reader's queue.
  // Keep the previous round for Back. The cursor is relative to the current round.
  const history = Array.isArray(state?.history) ? state.history : [];
  const order = Array.isArray(state?.order) ? state.order : [];
  if (!Number.isInteger(cursor) || cursor < -history.length || cursor >= order.length) cursor = 0;
  let past = history.filter(name => indices.has(name));
  const remaining = new Set(names);
  let round = [];
  if (legacy && remaining.delete(legacy)) round.push(legacy);
  let position = cursor < 0 ? -history.slice(cursor).filter(name => indices.has(name)).length : 0;
  for (const [i, name] of order.entries()) {
    if (!remaining.delete(name)) continue;
    if (i < cursor) position++;
    round.push(name);
  }
  if (remaining.size && order.length) {
    // Keep the current card and history. Introduce a new word next, then
    // shuffle the other additions into the rest of this round.
    const unread = round.splice(Math.max(0, position + 1));
    const additions = [...remaining];
    const next = Math.floor(Math.random() * additions.length);
    round.push(additions.splice(next, 1)[0], ...shuffle([...unread, ...additions]));
  } else {
    round.push(...shuffle([...remaining]));
  }
  position = Math.min(position, round.length - 1);
  let upcoming;

  function persist(newRound) {
    try {
      if (newRound) storage.setItem(deckKey, JSON.stringify({ history: past, order: round }));
      storage.setItem(cursorKey, String(position));
    } catch { /* Swiping still works for the duration of this visit. */ }
  }
  persist(true);

  // A partial drag may be cancelled. Only advance once the swipe commits.
  function peek(direction = 0) {
    const at = position + direction;
    if (at < 0) return indices.get(past.at(at));
    if (at === round.length) {
      upcoming ??= shuffle(names.slice(), round.at(-1));
      return indices.get(upcoming[0]);
    }
    return indices.get(round[at]);
  }

  function move(direction) {
    const next = peek(direction);
    if (next === undefined) return;
    position += direction;
    const finished = position === round.length;
    if (finished) {
      past = round;
      round = upcoming;
      upcoming = undefined;
      position = 0;
    }
    persist(finished);
    return next;
  }

  return { peek, move };
}
