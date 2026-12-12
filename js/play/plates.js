// 50 States Plate Hunt. The family map lasts forever. A trip list is optional.
import { ask, say } from '../ask.js';
import { celebrate } from '../celebrate.js';
import { loadList } from '../data.js';
import { finishGame } from '../finish.js';
import { dateWords, today } from '../memories.js';
import { unlockSound } from '../sound.js';
import { esc, store } from '../util.js';
import { chipRow, playHeader, pressChips } from './shared.js';

// Saved as { life: { OH: "2026-07-04" }, trip: null or { started, found, added } }.
// "added" lists plates this trip put on the family map, so a mistake can be undone.
const load = () => store.get('plates', { life: {}, trip: null });

export async function renderPlates(root, { game, color, isCurrent }) {
  const { states, capital, canada } = await loadList('plates');
  if (!isCurrent()) return;

  const everywhere = [...states, capital, ...canada];
  let saved = load();
  let list = saved.trip ? 'trip' : 'life';
  let show = 'all';

  root.innerHTML = `
    ${playHeader(game, color)}
    <div class="page tool-page">
      <div id="lists"></div>
      <div>
        <p class="plate-count"><strong id="count"></strong> <span>of 50 states</span></p>
        <p id="extras"></p>
      </div>
      <div class="plate-map" id="map"></div>
      ${chipRow('show', [['all', 'All'], ['looking', 'Still looking'], ['found', 'Found']], 'Show')}
      <section><h2>States and DC</h2><div class="plate-list" id="states"></div></section>
      <section><h2>Bonus: Canada</h2><div class="plate-list" id="canada"></div></section>
      <div class="quiet-row" id="trip-actions"></div>
    </div>`;
  const $ = (selector) => root.querySelector(selector);
  const found = () => (list === 'trip' ? saved.trip.found : saved.life);
  const countIn = (places, from = found()) => places.filter((place) => from[place.code]).length;

  const plateButton = (place) => {
    const date = found()[place.code];
    if ((show === 'looking' && date) || (show === 'found' && !date)) return '';
    return `
      <button type="button" class="plate" data-code="${place.code}" aria-pressed="${Boolean(date)}">
        <strong>${esc(place.name)}</strong>
        ${date ? `<span>${esc(shortDate(date))}</span>` : ''}
      </button>`;
  };
  const shortDate = (date) => {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  function draw() {
    $('#lists').innerHTML = saved.trip
      ? chipRow('list', [['trip', 'This trip'], ['life', 'Family map']], 'Which list') : '';
    pressChips(root, { list, show });
    $('#count').textContent = countIn(states);
    $('#extras').textContent = `DC: ${found().DC ? 'found' : 'not yet'}. Canada: ${countIn(canada)} of 13.`;
    $('#map').innerHTML = [...states, capital].map((place) => `
      <button type="button" data-tile="${place.code}" style="grid-area:${place.row}/${place.column}" class="${found()[place.code] ? 'found' : ''}"
        aria-label="${esc(place.name)}, ${found()[place.code] ? 'found' : 'not found'}">${place.code}</button>`).join('');
    const listed = [...states, capital].sort((a, b) => a.name.localeCompare(b.name));
    $('#states').innerHTML = listed.map(plateButton).join('') || '<p>Nothing here yet.</p>';
    $('#canada').innerHTML = canada.map(plateButton).join('') || '<p>Nothing here yet.</p>';
    $('#trip-actions').innerHTML = saved.trip
      ? '<button type="button" class="second-button" data-trip="end">End this trip</button>'
      : '<button type="button" class="second-button" data-trip="start">Start a list for this trip</button>';
  }

  const save = () => store.set('plates', saved);

  async function mark(place) {
    const before = countIn(states);
    const canadaBefore = countIn(canada);
    const lifeBefore = countIn(states, saved.life);
    found()[place.code] = today();
    // A plate found on a trip goes on the family map too.
    const newToFamily = list === 'trip' && !saved.life[place.code];
    if (newToFamily) {
      saved.life[place.code] = today();
      saved.trip.added.push(place.code);
    }
    save();
    draw();
    say(newToFamily ? `${place.name}! New for the family map too.` : `${place.name}! That's ${countIn([...states, capital, ...canada])}.`);
    if (before < 50 && countIn(states) === 50) {
      await celebrate('All 50 states!', list === 'trip' ? 'In one trip! That\'s amazing.' : 'Your family map is complete.');
    } else if (lifeBefore < 50 && countIn(states, saved.life) === 50) {
      await celebrate('All 50 states!', 'This trip finished your family map.');
    } else if (canadaBefore < 13 && countIn(canada) === 13) {
      await celebrate('All of Canada!', 'Every province and territory.');
    }
  }

  async function touch(code, check) {
    unlockSound();
    const place = everywhere.find((other) => other.code === code);
    const date = found()[code];
    const alsoFamily = list === 'trip' && saved.trip.added.includes(code);
    if (!date) {
      // Map tiles are small, so check before marking from there.
      if (check && await ask({ title: `Found ${place.name}?`, choices: [{ id: 'yes', label: 'Yes, found it' }, { id: 'no', label: 'Cancel', quiet: true }] }) !== 'yes') return;
      mark(place);
      return;
    }
    const answer = await ask({
      title: place.name,
      text: `Found ${dateWords(date)}.`,
      choices: [{ id: 'keep', label: 'Keep it' }, { id: 'remove', label: alsoFamily ? 'Take it off this trip and the family map' : 'Take it off this list', quiet: true }],
    });
    if (answer !== 'remove') return;
    delete found()[code];
    if (alsoFamily) {
      delete saved.life[code];
      saved.trip.added = saved.trip.added.filter((other) => other !== code);
    }
    save();
    draw();
  }

  async function endTrip() {
    const total = countIn(everywhere, saved.trip.found);
    const done = await finishGame(game, null, {
      title: `${total} ${total === 1 ? 'plate' : 'plates'} this trip!`,
      note: `We found ${total} different plates on this trip.`,
    });
    if (!done) return;
    saved.trip = null;
    list = 'life';
    save();
    if (root.querySelector('#map')) draw();
  }

  root.querySelector('.tool-page').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button;
    if (dataset.code) touch(dataset.code, false);
    if (dataset.tile) touch(dataset.tile, true);
    if (dataset.trip === 'end') endTrip();
    if (dataset.list) { list = dataset.list; draw(); }
    if (dataset.show) { show = dataset.show; draw(); }
    if (dataset.trip === 'start') {
      saved.trip = { started: today(), found: {}, added: [] };
      list = 'trip';
      save();
      draw();
      window.scrollTo({ top: 0 });
      say('New trip list started. Finds also go on the family map.');
    }
  });
  draw();
}

// For combining two phones: keeps every plate, with the earliest date.
export function combinePlates(mine, theirs) {
  const good = Object.entries(theirs?.life ?? {}).filter(([code, date]) => /^[A-Z]{2}$/.test(code) && /^\d{4}-\d{2}-\d{2}$/.test(date));
  const life = { ...mine.life };
  good.forEach(([code, date]) => { if (!life[code] || date < life[code]) life[code] = date; });
  return { ...mine, life };
}
