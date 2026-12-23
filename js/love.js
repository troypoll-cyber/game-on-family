// Love Languages Quiz: each spouse picks which of two things would mean more,
// 30 times. Answers stay on this phone. The questions are our own, and the
// first screen always credits the author of the original idea.
import { ask } from './ask.js';
import { backButton, esc, shuffle, store } from './util.js';

const PINK = '#FFA9BC';

export function renderLove(root, { ways, questions, site }) {
  const wayOf = Object.fromEntries(ways.map((way) => [way.id, way]));
  let names = store.get('love-names', ['', '']);
  let results = store.get('love-results', [null, null]);
  let picks = store.get('love-picks', [[], []]);
  let progress = store.get('love-progress', null);
  let stage = 'intro';

  const nameOf = (i) => names[i] || (i === 0 ? 'Spouse 1' : 'Spouse 2');
  const saveProgress = () => store.set('love-progress', progress);

  const header = (title) => `
    <header class="bar-header" style="--accent:${PINK}">
      ${backButton}
      <h1>${title}</h1>
    </header>`;

  const credit = `
    <div class="love-note">
      <h2>Before you start</h2>
      <p>This quiz was made for Game On Family. It isn't created by, connected to or approved by the official <em>5 Love Languages®</em> program.</p>
      <p>The idea of love languages comes from Dr. Gary Chapman, and his books and website have great information. We strongly recommend reading his book together.</p>
      <a class="second-button" href="${esc(site)}" target="_blank" rel="noopener">Visit the official site</a>
    </div>`;

  const stages = {
    intro: () => `
      ${header('<span aria-hidden="true">💞</span> Love Languages Quiz')}
      <div class="page tool-page love-page">
        ${credit}
        <p class="hint">Each of you answers 30 quick questions on this phone, then you see your results side by side, with ideas for loving each other well. Answers stay on this phone.</p>
        <form id="names" class="love-names" autocomplete="off">
          ${[0, 1].map((i) => `
            <div><label for="name-${i}">${i === 0 ? 'First spouse' : 'Second spouse'}</label>
              <input id="name-${i}" maxlength="20" autocapitalize="words" value="${esc(names[i])}" placeholder="${i === 0 ? 'Spouse 1' : 'Spouse 2'}"></div>`).join('')}
        </form>
        ${results.some(Boolean) ? '<button type="button" class="second-button wide" data-do="results">See our results</button>' : ''}
      </div>
      <div class="action-bar">
        <button type="submit" form="names" class="pick-button">${progress?.order ? `Keep going: ${esc(nameOf(progress.who))}` : 'Start the quiz'}</button>
      </div>`,
    who: () => `
      ${header('Who\'s first?')}
      <div class="page tool-page love-page">
        <p class="hint">Hand the phone to whoever is taking it. Answer honestly. There are no wrong answers.</p>
        <div class="love-choices">
          ${[0, 1].map((i) => `
            <button type="button" class="pick-button" data-who="${i}">${esc(nameOf(i))}${results[i] ? ' (take it again)' : ''}</button>`).join('')}
        </div>
      </div>`,
    quiz: () => {
      const { who, order, answers } = progress;
      const [index, flip] = order[answers.length];
      const { a, b } = questions[index];
      const [first, second] = flip ? [b, a] : [a, b];
      return `
        ${header(esc(nameOf(who)))}
        <div class="page tool-page love-page">
          <p class="love-step">Question ${answers.length + 1} of ${order.length}</p>
          <div class="love-progress" aria-hidden="true"><span style="width:${(answers.length / order.length) * 100}%"></span></div>
          <h2 class="love-ask">Which would mean more to you?</h2>
          <div class="love-choices">
            <button type="button" class="love-option" data-way="${first[1]}">${esc(first[0])}</button>
            <button type="button" class="love-option" data-way="${second[1]}">${esc(second[0])}</button>
          </div>
          ${answers.length ? '<button type="button" class="quiet-button" data-do="undo">Go back one question</button>' : ''}
        </div>`;
    },
    handoff: () => {
      const other = 1 - progress.lastWho;
      return `
        ${header('All done!')}
        <div class="page tool-page love-page">
          <p class="love-big">Thanks, ${esc(nameOf(progress.lastWho))}! Now pass the phone to ${esc(nameOf(other))}.</p>
          <p class="hint">Try not to peek at each other's answers until you're both done.</p>
          <div class="love-choices">
            <button type="button" class="pick-button" data-who="${other}">Start ${esc(nameOf(other))}'s turn</button>
            <button type="button" class="second-button wide" data-do="results">See results now</button>
          </div>
        </div>`;
    },
    results: () => `
      ${header('Our results')}
      <div class="page tool-page love-page">
        ${[0, 1].map(resultCard).join('')}
        <div class="love-choices">
          <button type="button" class="second-button wide" data-do="again">Take the quiz again</button>
        </div>
        <p class="love-credit">Love languages are Dr. Gary Chapman's idea. To learn more, read his book or <a href="${esc(site)}" target="_blank" rel="noopener">visit the official site</a>.</p>
        <button type="button" class="quiet-button" data-do="clear">Clear our results</button>
      </div>`,
  };

  function topWays(scores) {
    const sorted = ways.map((way) => [way.id, scores[way.id] ?? 0]).sort((x, y) => y[1] - x[1]);
    // Their best, plus any within one point of it.
    return sorted.filter(([, score]) => score >= sorted[0][1] - 1).slice(0, 2).map(([id]) => id);
  }

  function resultCard(i) {
    const result = results[i];
    if (!result) {
      return `
        <section class="love-result">
          <h2>${esc(nameOf(i))}</h2>
          <p>Hasn't taken the quiz yet.</p>
          <button type="button" class="pick-button" data-who="${i}">Start ${esc(nameOf(i))}'s turn</button>
        </section>`;
    }
    const most = Math.max(...Object.values(result.scores), 1);
    const top = topWays(result.scores);
    const bars = ways.map((way) => [way, result.scores[way.id] ?? 0]).sort((x, y) => y[1] - x[1]);
    return `
      <section class="love-result">
        <h2>${esc(nameOf(i))}</h2>
        <p class="love-top">${top.map((id) => `${wayOf[id].icon} ${esc(wayOf[id].name)}`).join(' and ')}</p>
        <p>${esc(wayOf[top[0]].about)}</p>
        <ul class="love-bars">
          ${bars.map(([way, score]) => `
            <li><span class="love-bar-name">${way.icon} ${esc(way.name)}</span>
              <span class="love-bar" aria-hidden="true"><span style="width:${(score / most) * 100}%"></span></span>
              <span class="love-bar-score">${score}</span></li>`).join('')}
        </ul>
        <h3>Ways to love ${esc(nameOf(i))}</h3>
        <p class="hint">${esc(nameOf(1 - i))}, tap the ideas you'll try this week.</p>
        <ul class="love-ideas">
          ${top.flatMap((id) => wayOf[id].ideas).map((idea) => {
            const on = picks[i].includes(idea);
            return `<li><button type="button" class="love-idea" data-person="${i}" data-idea="${esc(idea)}" aria-pressed="${on}">
              <span class="love-tick" aria-hidden="true">${on ? '✓' : ''}</span>${esc(idea)}</button></li>`;
          }).join('')}
        </ul>
      </section>`;
  }

  function draw() {
    root.innerHTML = stages[stage]();
    window.scrollTo(0, 0);
  }

  function readNames() {
    names = [0, 1].map((i) => root.querySelector(`#name-${i}`)?.value.trim() ?? names[i]);
    store.set('love-names', names);
  }

  function begin(who) {
    progress = {
      who,
      answers: [],
      order: shuffle(questions.map((_, index) => [index, Math.random() < 0.5])),
    };
    saveProgress();
    stage = 'quiz';
    draw();
  }

  function answer(way) {
    progress.answers.push(way);
    if (progress.answers.length < progress.order.length) {
      saveProgress();
      // Redraw just the question, so the screen doesn't jump.
      root.innerHTML = stages.quiz();
      return;
    }
    const scores = Object.fromEntries(ways.map((one) => [one.id, 0]));
    progress.answers.forEach((id) => { scores[id] += 1; });
    results[progress.who] = { scores, date: new Date().toISOString().slice(0, 10) };
    store.set('love-results', results);
    const lastWho = progress.who;
    store.set('love-progress', null);
    if (results[1 - lastWho]) {
      progress = null;
      stage = 'results';
    } else {
      progress = { lastWho };
      stage = 'handoff';
    }
    draw();
  }

  const onSubmit = (event) => {
    event.preventDefault();
    readNames();
    if (progress?.order) stage = 'quiz';
    else stage = 'who';
    draw();
  };

  const onClick = async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button;
    if (dataset.way) answer(dataset.way);
    else if (dataset.who) begin(Number(dataset.who));
    else if (dataset.idea) {
      const person = Number(dataset.person);
      const list = picks[person];
      picks[person] = list.includes(dataset.idea) ? list.filter((idea) => idea !== dataset.idea) : [...list, dataset.idea];
      store.set('love-picks', picks);
      const on = picks[person].includes(dataset.idea);
      button.setAttribute('aria-pressed', String(on));
      button.querySelector('.love-tick').textContent = on ? '✓' : '';
    } else if (dataset.do === 'undo') {
      progress.answers.pop();
      saveProgress();
      root.innerHTML = stages.quiz();
    } else if (dataset.do === 'results') {
      if (stage === 'intro') readNames();
      stage = 'results';
      draw();
    } else if (dataset.do === 'again') {
      stage = 'who';
      draw();
    } else if (dataset.do === 'clear') {
      const sure = await ask({
        title: 'Clear your results?',
        text: 'This removes both quiz results and your picked ideas from this phone.',
        choices: [{ id: 'yes', label: 'Yes, clear them' }, { id: 'no', label: 'Keep them', quiet: true }],
      });
      if (sure !== 'yes') return;
      results = [null, null];
      picks = [[], []];
      store.set('love-results', results);
      store.set('love-picks', picks);
      stage = 'intro';
      draw();
    }
  };

  root.addEventListener('submit', onSubmit);
  root.addEventListener('click', onClick);
  draw();
  return () => {
    root.removeEventListener('submit', onSubmit);
    root.removeEventListener('click', onClick);
  };
}
