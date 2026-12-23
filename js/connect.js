// Stay connected: small habits for husband and wife. A question and a bedtime
// prompt for each day, a guided weekly check-in, and love note ideas.
import { say } from './ask.js';
import { dateWords, today } from './memories.js';
import { backButton, esc, store } from './util.js';

const PINK = '#FFA9BC';
const dayNumber = () => Math.floor(new Date(`${today()}T12:00:00`).getTime() / 86400000);

export function renderConnect(root, { questions, bedtime, checkin, notes }) {
  // "Another one" moves ahead from today's pick; tomorrow starts fresh.
  let day = store.get('connect-day', null);
  if (day?.number !== dayNumber()) day = { number: dayNumber(), question: 0, bedtime: 0, note: 0 };
  const saveDay = () => store.set('connect-day', day);
  let checks = store.get('connect-checkins', { last: null, count: 0 });
  let step = null;

  const pickFrom = (list, extra) => list[(day.number + extra) % list.length];

  const header = (title) => `
    <header class="bar-header" style="--accent:${PINK}">
      ${backButton}
      <h1>${title}</h1>
    </header>`;

  const card = (kind, title, text, buttons) => `
    <section class="connect-card" data-kind="${kind}">
      <h2>${title}</h2>
      <p class="connect-text">${esc(text)}</p>
      <div class="add-row">${buttons}</div>
    </section>`;

  function drawMenu() {
    const last = checks.last
      ? `Last check-in: ${esc(dateWords(checks.last))}. You've done ${checks.count}.`
      : 'Ten minutes, once a week, to get on the same page.';
    root.innerHTML = `
      ${header('<span aria-hidden="true">🌱</span> Stay connected')}
      <div class="page tool-page connect-page">
        ${card('question', 'Question of the day', pickFrom(questions, day.question),
          '<button type="button" class="second-button" data-next="question">Another question</button>')}
        ${card('bedtime', 'Before bed tonight', pickFrom(bedtime, day.bedtime),
          '<button type="button" class="second-button" data-next="bedtime">Another one</button>')}
        <section class="connect-card">
          <h2>Weekly check-in</h2>
          <p>${last}</p>
          <button type="button" class="pick-button" data-do="start">Start the check-in</button>
        </section>
        ${card('note', 'Love note idea', pickFrom(notes, day.note),
          `<button type="button" class="second-button" data-next="note">Another idea</button>
           <button type="button" class="pick-button" data-do="copy">Copy</button>`)}
        <p class="hint">Copy a note, paste it in a text and finish the sentence. Or write it on a sticky note for the mirror.</p>
      </div>`;
  }

  function drawStep() {
    const { title, prompt } = checkin[step];
    const last = step === checkin.length - 1;
    root.innerHTML = `
      ${header('Weekly check-in')}
      <div class="page tool-page connect-page">
        <p class="love-step">Step ${step + 1} of ${checkin.length}</p>
        <div class="love-progress" aria-hidden="true"><span style="width:${((step + 1) / checkin.length) * 100}%"></span></div>
        <section class="connect-card">
          <h2>${esc(title)}</h2>
          <p class="connect-text">${esc(prompt)}</p>
        </section>
      </div>
      <div class="action-bar connect-steps">
        ${step ? '<button type="button" class="second-button" data-do="back">Back</button>' : ''}
        <button type="button" class="pick-button" data-do="${last ? 'finish' : 'next'}">${last ? 'We did it!' : 'Next'}</button>
      </div>`;
  }

  const draw = () => {
    if (step === null) drawMenu();
    else drawStep();
  };

  async function copyNote() {
    const text = pickFrom(notes, day.note);
    try {
      await navigator.clipboard.writeText(text);
      say('Copied! Paste it in a text and finish the sentence.');
    } catch {
      say('This phone wouldn\'t copy it. Try writing it on a sticky note instead!');
    }
  }

  const onClick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { next, do: action } = button.dataset;
    if (next) {
      day[next] += 1;
      saveDay();
      button.closest('.connect-card').querySelector('.connect-text').textContent =
        pickFrom({ question: questions, bedtime, note: notes }[next], day[next]);
      return;
    }
    if (action === 'copy') {
      copyNote();
      return;
    }
    if (action === 'start') step = 0;
    else if (action === 'next') step += 1;
    else if (action === 'back') step -= 1;
    else if (action === 'finish') {
      checks = { last: today(), count: checks.count + 1 };
      store.set('connect-checkins', checks);
      step = null;
      say('Nice work, you two. See you next week!');
    } else return;
    draw();
    window.scrollTo(0, 0);
  };

  root.addEventListener('click', onClick);
  draw();
  return () => root.removeEventListener('click', onClick);
}
