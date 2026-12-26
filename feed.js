import { createDeck } from './deck.js?v=2';

const $ = selector => document.querySelector(selector);
const track = $('.track');
const article = $('article');
const dialog = $('dialog');
const main = $('main');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let index = 0;
let words = [];
let scenes = [];
let deck;
let saved = new Set();
const storageKey = 'yapmaxxing.saved';
try {
  const local = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(local)) saved = new Set(local.filter(w => typeof w === "string"));
} catch { /* Still allow saving for this session. */ }

// Keep the system preference as the default. The preview link and the
// footer control opt into full slides for this site only.
const motionButton = $('#motion');
const motionKey = 'yapmaxxing.slides';
let optedIn = false;
try { optedIn = localStorage.getItem(motionKey) === 'on'; } catch {}
function slidesEnabled() {
  return !reducedMotion.matches || optedIn;
}
function updateMotionButton() {
  motionButton.hidden = !reducedMotion.matches;
  motionButton.textContent = optedIn ? 'Use fades' : 'Enable slides';
  motionButton.setAttribute('aria-pressed', optedIn);
}
function setSlides(on) {
  optedIn = on;
  try { localStorage.setItem(motionKey, on ? 'on' : 'off'); } catch {}
  updateMotionButton();
}
function previewSlides() {
  if (location.hash !== '#slide') return;
  setSlides(true);
  history.replaceState(history.state, '', location.pathname + location.search);
}
previewSlides();
updateMotionButton();
window.addEventListener('hashchange', previewSlides);
reducedMotion.addEventListener('change', updateMotionButton);
motionButton.onclick = () => setSlides(!optedIn);

function drawSaved(card = article, at = index) {
  const active = saved.has(words[at].word);
  card.querySelector('.save').setAttribute('aria-pressed', active);
  card.querySelector('.save span').textContent = active ? 'Saved' : 'Save word';
  if (card === article) $('#count').textContent = saved.size || '';
}

function drawChat(card = article, at = index) {
  const lines = words[at].scenes[scenes[at]];
  card.querySelector('.chat').replaceChildren(...lines.map((text, i) => {
    const row = document.createElement('div');
    row.className = 'line';
    const portrait = document.createElement('div');
    portrait.className = 'portrait';
    const img = new Image();
    img.alt = i === 1 ? 'Elizabeth' : 'Shakespeare';
    img.src = 'assets/' + (i === 1 ? 'ElizabethIEngraving1675.jpg' : 'Britannica_Shakespeare_Droeshout_Engraving.jpg');
    img.draggable = false;
    portrait.append(img);
    const bubble = document.createElement('p');
    text.split('*').forEach((part, j) => {
      if (j % 2 === 0) return bubble.append(part);
      const mark = document.createElement('mark');
      mark.textContent = part;
      bubble.append(mark);
    });
    row.append(portrait, bubble);
    return row;
  }));
}

function draw(card = article, at = index) {
  const {word, sound, type, meaning} = words[at];
  const heading = card.querySelector('h1');
  heading.textContent = word;
  heading.classList.toggle('descender', /[gjpqy]/.test(word));
  card.querySelector('.pronunciation').textContent = sound;
  card.querySelector('.type').textContent = type;
  card.querySelector('.meaning').textContent = meaning;
  drawChat(card, at);
  drawSaved(card, at);
  if (card === article) {
    $('#previous').disabled = destination(-1) === undefined;
    adapt();
  } else fitWord(card);
}

function fitWord(card = article) {
  const heading = card.querySelector('h1');
  const entry = card.querySelector('.entry');
  heading.style.removeProperty('--word-width');
  heading.style.whiteSpace = 'nowrap';
  // Keep the entire word on one line even with a late font swap.
  const room = entry.clientWidth - parseFloat(getComputedStyle(entry).paddingRight) - 4;
  if (heading.scrollWidth > room) {
    const size = parseFloat(getComputedStyle(heading).fontSize);
    heading.style.setProperty('--word-width', (room * size / heading.scrollWidth) + 'px');
  }
  heading.style.whiteSpace = '';
}

// Only the current article is interactive. A temporary neighbor shares its
// track, so the gap between the two words stays constant throughout a swipe.
const translate = y => 'translate3d(0,' + y + 'px,0)';
let neighbor, animation, incomingFade, drag;
function clearTrack() {
  animation?.cancel();
  animation = null;
  incomingFade?.cancel();
  incomingFade = null;
  neighbor?.remove();
  neighbor = null;
  track.style.transform = '';
  track.classList.remove('moving', 'dissolve');
}

function beside(at = index) {
  neighbor = article.cloneNode(true);
  neighbor.inert = true;
  neighbor.setAttribute('aria-hidden', 'true');
  neighbor.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  track.append(neighbor);
  if (at !== index) draw(neighbor, at);
  track.classList.add('moving');
}

// On tall screens, leave just enough space to keep the next word offscreen.
function positionNeighbor(direction) {
  const height = main.getBoundingClientRect().height;
  const tallest = Math.max(article.offsetHeight, neighbor.offsetHeight);
  const stride = Math.min(height, (height + tallest) / 2 + 16);
  neighbor.style.transform = 'translateY(calc(-50% + ' + direction * stride + 'px))';
  return stride;
}

function settle(from, duration, easing) {
  track.style.transform = '';
  if (Math.abs(from) < 1 || !slidesEnabled()) return clearTrack();
  animation = track.animate(
    [{transform:translate(from)}, {transform:translate(0)}],
    {duration, easing}
  );
  animation.onfinish = event => {
    if (event.target === animation) clearTrack();
  };
}

function show(next, direction = 1, offset = 0, speed = 0) {
  drag = null;
  clearTrack();
  if (next === undefined || next === index) return;
  beside();
  index = next;
  draw();
  if (!slidesEnabled()) {
    // When spatial motion is reduced, keep the page change visible in place.
    track.classList.add('dissolve');
    const timing = {duration:220, easing:'ease-in-out', fill:'both'};
    incomingFade = article.animate([{opacity:0}, {opacity:1}], timing);
    animation = neighbor.animate([{opacity:1}, {opacity:0}], timing);
    animation.onfinish = event => {
      if (event.target === animation) clearTrack();
    };
  } else {
    // Recenter the track on the new word without moving either visible card.
    const stride = direction * positionNeighbor(-direction);
    const remaining = stride + offset;
    const fraction = Math.abs(remaining / stride);
    const duration = Math.max(150, 170 + 210 * fraction - Math.min(95, speed * 46));
    const curve = offset ? 'cubic-bezier(.22,.62,.24,1)' : 'cubic-bezier(.32,.08,.17,1)';
    settle(remaining, duration, curve);
  }
}
// A bookmark is a temporary review. It never jumps the queue past unseen words.
function destination(direction, commit = false) {
  if (index !== deck.peek() && direction < 0) return deck.peek();
  return commit ? deck.move(direction) : deck.peek(direction);
}

function step(direction, offset = 0, speed = 0) {
  show(destination(direction, true), direction, offset, speed);
}
$('#next').onclick = $('#advance').onclick = () => step(1);
$('#previous').onclick = () => step(-1);
$('#againBtn').onclick = () => {
  scenes[index] = (scenes[index] + 1) % words[index].scenes.length;
  drawChat();
  adapt();
  if (!reducedMotion.matches) {
    $('#againBtn svg').animate([{transform:'rotate(-180deg)'},{transform:'rotate(0)'}],{duration:280});
  }
};
$('#save').onclick = () => {
  const key = words[index].word;
  if (saved.has(key)) saved.delete(key);
  else saved.add(key);
  drawSaved();
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]));
  } catch {
    $('#status').textContent = 'Saved words will only last for this visit.';
    setTimeout(() => { $('#status').textContent = ''; }, 3500);
  }
};
$('#shelf').onclick = () => {
  const list = $('#list');
  list.replaceChildren();
  if (!saved.size) list.textContent = 'Choose “Save word” on any conversation to revisit it here.';
  for (const word of [...saved].reverse()) {
    const at = words.findIndex(item => item.word === word);
    const button = document.createElement('button');
    const label = document.createElement('strong');
    label.textContent = word;
    if (at < 0) {
      // Keep old bookmarks visible if a word has been retired from the feed.
      button.append(label, 'Archived word · Remove from saved');
      button.onclick = () => {
        saved.delete(word);
        try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch {}
        button.remove();
        drawSaved();
        if (!saved.size) dialog.close();
      };
      list.append(button);
      continue;
    }
    button.append(label, words[at].meaning);
    button.onclick = () => {
      dialog.close();
      if (at === deck.peek(1)) step(1);
      else show(at);
    };
    list.append(button);
  }
  dialog.showModal();
};
$('#dismiss').onclick = () => dialog.close();
dialog.onclick = e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
};

window.addEventListener('keydown', e => {
  if (!words.length || dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' && e.target.closest('button')) return;
  const next = ['ArrowDown','PageDown',' '].includes(e.key);
  if (!next && !['ArrowUp','PageUp'].includes(e.key)) return;
  e.preventDefault();
  if (!e.repeat) step(next ? 1 : -1);
});

// Leave native scrolling available if enlarged text makes the page taller.
function allowScroll(direction) {
  const root = document.scrollingElement;
  return direction > 0 ? root.scrollHeight - root.clientHeight > root.scrollTop + 1 : root.scrollTop > 1;
}
// A trackpad can send a long tail of shrinking deltas after the fingers lift.
// Let steady wheel turns continue through the feed without replaying that tail.
let lastWheel = 0, lastTurn = -Infinity, lastDelta = 0, distance = 0;
window.addEventListener('wheel', e => {
  if (!words.length || dialog.open || drag || e.ctrlKey || e.metaKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || allowScroll(e.deltaY)) return;
  e.preventDefault();
  const now = performance.now();
  const delta = e.deltaY * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? innerHeight : 1);
  const magnitude = Math.abs(delta);
  const reversed = delta * lastDelta < 0;
  const fresh = now - lastWheel > 140 || reversed;
  const fading = magnitude < 8 || magnitude < Math.abs(lastDelta) * .95;
  lastWheel = now;
  lastDelta = delta;
  if (fresh) distance = 0;
  if (!fresh && (now - lastTurn < 385 || fading)) return;
  distance += delta;
  if (Math.abs(distance) < 30) return;
  lastTurn = now;
  distance = 0;
  step(Math.sign(delta));
}, {passive:false});

function cancelDrag() {
  if (!drag) return;
  const offset = drag.offset;
  drag = null;
  if (offset) settle(offset, 220, 'cubic-bezier(.18,.75,.22,1)');
}

function startSwipe(e) {
  if (!words.length || (e.touches && e.touches.length !== 1) || dialog.open || main.style.touchAction === 'auto') {
    cancelDrag();
    return;
  }
  const {clientX:x, clientY:y} = e.touches?.[0] ?? e;
  drag = {x, y, lastY:y, time:e.timeStamp, speed:0, offset:0, stride:main.clientHeight};
}

function moveSwipe(e) {
  if (!drag || (e.touches && e.touches.length !== 1)) return;
  const {clientX, clientY} = e.touches?.[0] ?? e;
  const dy = clientY - drag.y;
  if (!drag.offset && (Math.abs(dy) < 5 || Math.abs(dy) <= Math.abs(clientX - drag.x))) return;

  // Sample the recent motion, so a quick flick works even over a short distance.
  const elapsed = Math.max(1, e.timeStamp - drag.time);
  drag.speed = (clientY - drag.lastY) / elapsed;
  drag.lastY = clientY;
  drag.time = e.timeStamp;
  let offset = dy;
  if (slidesEnabled()) {
    if (Math.sign(offset) !== Math.sign(drag.offset)) {
      clearTrack();
      const direction = -Math.sign(offset);
      if (direction) {
        const next = destination(direction);
        if (next === undefined || next === index) {
          drag.offset = 0;
          return;
        }
        beside(next);
        drag.stride = positionNeighbor(direction);
      }
    }
    offset = Math.max(-drag.stride, Math.min(drag.stride, dy));
    track.style.transform = translate(offset);
  }
  drag.offset = offset;
}

function endSwipe(e) {
  if (!drag || e.touches?.length || dialog.open) return cancelDrag();
  const {offset, speed, time, stride} = drag;
  const distance = Math.abs(offset);
  const recentSpeed = e.timeStamp - time < 100 ? speed : 0;
  const flick = distance > 20 && Math.abs(recentSpeed) > .5 && recentSpeed * offset > 0;
  const reversed = Math.abs(recentSpeed) > .5 && recentSpeed * offset < 0;
  if (distance > 5 && e.cancelable) e.preventDefault();
  if (!reversed && (flick || distance >= Math.min(100, stride * .16))) {
    const direction = -Math.sign(offset);
    step(direction, offset, Math.abs(recentSpeed));
  } else cancelDrag();
}

for (const area of [main, $('footer')]) {
  area.addEventListener('touchstart', startSwipe, {passive:true});
  area.addEventListener('touchmove', moveSwipe, {passive:true});
  area.addEventListener('touchcancel', cancelDrag);
  area.addEventListener('touchend', endSwipe, {passive:false});
}

// Desktop drag uses identical distance and velocity rules to a touch swipe.
main.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button') || e.shiftKey) return;
  startSwipe(e);
  if (!drag) return;
  main.setPointerCapture(e.pointerId);
  e.preventDefault();
});
main.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && main.hasPointerCapture(e.pointerId)) moveSwipe(e);
});
main.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse' && main.hasPointerCapture(e.pointerId)) endSwipe(e);
});
main.addEventListener('lostpointercapture', e => {
  if (e.pointerType === 'mouse') cancelDrag();
});

function adapt() {
  if (!words.length) return;
  fitWord();
  const overflow = document.body.scrollHeight > innerHeight + 1;
  main.style.touchAction = overflow ? 'auto' : '';
}
async function loadFeed() {
  const hint = $('#loadState span');
  const retry = $('#retry');
  retry.hidden = true;
  hint.textContent = 'Loading words…';
  try {
    const response = await fetch('/api/words', {signal: AbortSignal.timeout(15000)});
    if (response.status === 429) {
      hint.textContent = 'Too many requests. Try again in a minute.';
      retry.hidden = false;
      return;
    }
    if (!response.ok) throw new Error('Feed unavailable');
    const entries = await response.json();
    if (!Array.isArray(entries) || !entries.length || !entries.every(item =>
      item.word && item.meaning && item.sound && item.type &&
      Array.isArray(item.scenes) && item.scenes.length >= 2 &&
      item.scenes.every(s => Array.isArray(s) && s.length === 3 && s.every(t => typeof t === 'string'))
    )) throw new Error('Invalid vocabulary data');
    words = entries;
    scenes = words.map(() => 0);
    let storage;
    try { storage = localStorage; } catch {}
    deck = createDeck(words, storage);
    index = deck.peek();
    document.body.classList.remove('loading');
    draw();
    document.fonts.ready.then(adapt);
  } catch {
    words = [];
    document.body.classList.add('loading');
    hint.textContent = 'Couldn’t load the vocabulary. Please try again.';
    retry.hidden = false;
  }
}
$('#retry').onclick = loadFeed;
loadFeed();
window.addEventListener('resize', () => {
  drag = null;
  clearTrack();
  adapt();
});
