'use strict';
const $ = selector => document.querySelector(selector);
const shelf = $('#shelf'), room = $('#room'), friends = $('#friends');
const player = $('#player'), frame = $('#frame');
const chooser = $('#chooser'), doorButton = $('#open');
const soundButton = $('#audio'), shuffle = $('#shuffle');
const homeTitle = document.title;
const games = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let lastBook, schedule = [], audio, sound = true;
let guests = ['bear', 'fox', 'bunny'];

// The ordinary file links also work without a server. Keep the controls outside
// each game so they never block a corner of the playing field.
for (const book of shelf.querySelectorAll('.book')) {
  const id = book.dataset.game;
  const name = book.textContent.trim().replace(/\s+/g, ' ');
  games.set(id, {name, book, url:book.href});
  if (id === 'friends-over') {
    book.addEventListener('click', startSound);
    continue;
  }
  book.href = '#play/' + id;
  const copy = book.cloneNode(true);
  copy.href = '#friends-over/' + id;
  chooser.querySelector('nav').append(copy);
}

shuffle.hidden = false;
shuffle.addEventListener('click', () => {
  const books = Array.from(games.values());
  books[Math.floor(Math.random() * books.length)].book.click();
});

function startSound() {
  if (!sound) return;
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch { /* The visual knock also works without audio. */ }
}
function note(hz, duration, delay = 0, volume = .075, end = hz, type = 'sine') {
  if (!sound || !audio || document.hidden) return;
  const osc = audio.createOscillator(), gain = audio.createGain();
  const t = audio.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + .007);
  gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration + .02);
}
function knock() {
  if (room.dataset.step !== 'knock' || friends.hidden) return;
  for (const t of [0,.26,.53]) {
    note(205, .16, t, .23, 95, 'triangle');
    note(450, .085, t, .09, 280);
    note(1090, .04, t, .055, 560);
  }
  later(3800, knock);
}
function later(ms, fn) { schedule.push(setTimeout(fn, ms)); }
function stopVisit() {
  schedule.forEach(clearTimeout);
  schedule = [];
  $('.hello').textContent = '';
  room.removeAttribute('data-step');
  chooser.hidden = true;
  doorButton.hidden = true;
}
function makeFriends() {
  $('.visitors').replaceChildren(...guests.map(kind => {
    const pal = document.createElement('div'), img = new Image();
    pal.className = 'pal';
    img.src = 'art/' + kind + '.svg';
    img.alt = '';
    pal.append(img);
    return pal;
  }));
}
function visit() {
  stopVisit();
  makeFriends();
  room.dataset.step = 'knock';
  doorButton.hidden = false;
  doorButton.focus({preventScroll:true});
  later(155, knock);
}
function choose() {
  $('.hello').textContent = '';
  room.dataset.step = 'pick';
  doorButton.hidden = true;
  chooser.hidden = false;
  chooser.querySelector('h3').focus({preventScroll:true});
}
doorButton.addEventListener('click', () => {
  if (room.dataset.step !== 'knock') return;
  startSound();
  schedule.forEach(clearTimeout);
  schedule = [];
  doorButton.hidden = true;
  room.dataset.step = 'arriving';
  note(290,.19,0,.08,114,'triangle');
  note(520,.39,.09,.042,780);
  const fast = reduced.matches;
  later(fast ? 30 : 570, () => {
    $('.hello').textContent = 'Hello!';
    [392,523,659].forEach((pitch,i) => note(pitch,.25,i*.12,.09,pitch*1.1));
  });
  if (!fast) for (let i = 0; i < 5; i++) {
    later(1000+i*260, () => note(i%2 ? 271 : 210,.12,0,.08,128));
  }
  later(fast ? 680 : 2650, () => {
    history.replaceState(null,'','#friends-over/pick');
    choose();
    [523,659,784,1047].forEach((pitch,i) => note(pitch,.38,i*.093));
  });
});
$('#again').addEventListener('click', () => {
  startSound();
  guests.push(guests.shift());
  history.replaceState(null,'','#friends-over');
  visit();
});
soundButton.addEventListener('click', () => {
  sound = !sound;
  soundButton.setAttribute('aria-pressed',String(sound));
  if (sound) {
    startSound();
    note(660,.2);
  } else if (audio) {
    audio.close().catch(() => {});
    audio = null;
  }
});

const expand = $('#expand');
expand.hidden = !document.fullscreenEnabled;
expand.addEventListener('click', async () => {
  const child = frame.firstElementChild;
  try {
    if (child) await child.requestFullscreen();
    child?.focus();
  } catch {
    // An embedded browser may deny full screen. The direct file fills the tab.
    if (child) location.assign(child.src);
  }
});
function play(game, withFriends) {
  const back = $('#return');
  back.textContent = withFriends ? 'Friends' : 'Bookshelf';
  back.href = withFriends ? '#friends-over/pick' : '#shelf';
  lastBook = withFriends ? games.get('friends-over').book : game.book;
  $('#playing').textContent = game.name;
  document.title = game.name + ' · ' + homeTitle;
  player.hidden = false;
  const child = document.createElement('iframe');
  child.title = game.name;
  child.allowFullscreen = true;
  child.src = game.url;
  child.addEventListener('load', () => child.focus(), {once:true});
  frame.append(child);
}
function route() {
  const [page, id] = location.hash.slice(1).split('/');
  const withFriends = page === 'friends-over';
  stopVisit();
  frame.replaceChildren();
  player.hidden = friends.hidden = shelf.hidden = true;
  if ((page === 'play' || withFriends) && games.has(id) && id !== 'friends-over') {
    play(games.get(id), withFriends);
  } else if (withFriends) {
    document.title = 'Friends Over · ' + homeTitle;
    lastBook = games.get('friends-over').book;
    friends.hidden = false;
    if (id === 'pick') {
      makeFriends();
      choose();
    } else visit();
  } else {
    document.title = homeTitle;
    shelf.hidden = false;
    lastBook?.focus({preventScroll:true});
    lastBook = null;
  }
}
addEventListener('hashchange', route);
route();
