// Settings: names, backups and clearing this phone.
import { ask, say } from './ask.js';
import { clearEverything, handOver, makeBackup, readBackup, useBackup } from './backup.js';
import { saveConfig } from './config.js';
import { allMemories, dateWords, today } from './memories.js';
import { esc, store } from './util.js';

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

// Shows a message after the app restarts itself.
function restart(message) {
  sessionStorage.setItem('game-on:message', message);
  location.hash = '#/settings';
  location.reload();
}

export function renderSettings(root, { config }) {
  let backup = null;
  const last = store.get('last-backup', null);

  root.innerHTML = `
    <header class="bar-header tab-header" style="--accent:#FFC928"><h1>Settings</h1></header>
    <div class="page tool-page settings">
      <section>
        <h2>Family players</h2>
        <a class="second-button" href="#/tool/players">Add or change names</a>
      </section>

      <section>
        <h2>Back up this phone</h2>
        <p>Streaks, memories, photos and names are only on this phone. Save a backup somewhere safe, such as your email or cloud drive.</p>
        <p class="hint" id="last">${last ? `Last backup: ${esc(dateWords(last))}` : 'No backup yet.'}</p>
        <button type="button" class="pick-button" id="export">Make a backup</button>
      </section>

      <section>
        <h2>Bring in a backup</h2>
        <p>Restore this phone, or combine memories from another family phone.</p>
        <label class="second-button">
          Choose a backup file
          <input type="file" id="import" accept=".json,application/json" class="file-input">
        </label>
      </section>

      <form id="names">
        <h2>App name and tagline</h2>
        <div><label for="app-name">Name</label>
          <input id="app-name" maxlength="30" autocomplete="off" value="${esc(config.name)}"></div>
        <div><label for="app-tagline">Tagline</label>
          <input id="app-tagline" maxlength="60" autocomplete="off" value="${esc(config.tagline)}"></div>
        <p class="hint">This changes the app on this phone. The name under the icon stays the same.</p>
        <button type="submit" class="second-button">Save name and tagline</button>
      </form>

      <section>
        <h2>Start over</h2>
        <button type="button" class="second-button" id="clear">Delete everything on this phone</button>
      </section>
    </div>`;

  const exportButton = root.querySelector('#export');
  exportButton.addEventListener('click', async () => {
    // Phones only open the share sheet right after a tap. Photos can take a
    // while to gather, so making and saving the file are two separate taps.
    if (!backup) {
      exportButton.disabled = true;
      exportButton.textContent = 'Gathering your memories...';
      try {
        backup = await makeBackup();
        const size = backup.size > 1_000_000 ? `${(backup.size / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(backup.size / 1000))} KB`;
        exportButton.textContent = `Save the backup file (${size})`;
      } catch (error) {
        console.error('Backup failed', error);
        exportButton.textContent = 'Make a backup';
        say('The backup didn\'t work. Close other apps and try again.');
      }
      exportButton.disabled = false;
      return;
    }
    if (await handOver(backup)) {
      store.set('last-backup', today());
      root.querySelector('#last').textContent = `Last backup: ${dateWords(today())}`;
      backup = null;
      exportButton.textContent = 'Make a backup';
    }
  });

  root.querySelector('#import').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    let found;
    try {
      found = await readBackup(file);
    } catch (error) {
      say(error.message);
      return;
    }
    const answer = await ask({
      title: 'Use this backup?',
      text: `It has ${count(found.memories.length, 'memory', 'memories')} and ${count(found.players.length, 'player', 'players')}. This phone has ${count(allMemories().length, 'memory', 'memories')}.`,
      choices: [
        { id: 'combine', label: 'Combine with this phone' },
        { id: 'replace', label: 'Replace what\'s on this phone', quiet: true },
        { id: 'no', label: 'Cancel', quiet: true },
      ],
    });
    if (answer !== 'combine' && answer !== 'replace') return;
    if (answer === 'replace' && allMemories().length > 0) {
      const sure = await ask({
        title: 'Replace everything?',
        text: `This deletes the ${count(allMemories().length, 'memory', 'memories')} on this phone now. You can't undo it.`,
        choices: [{ id: 'yes', label: 'Replace it all' }, { id: 'no', label: 'Cancel', quiet: true }],
      });
      if (sure !== 'yes') return;
    }
    try {
      await useBackup(found, { replace: answer === 'replace' });
      restart(answer === 'replace' ? 'Backup restored.' : 'Memories combined.');
    } catch (error) {
      console.error('Import failed', error);
      say('This phone couldn\'t save the backup. Check that it has free space.');
    }
  });

  root.querySelector('#names').addEventListener('submit', (event) => {
    event.preventDefault();
    saveConfig(config, root.querySelector('#app-name').value, root.querySelector('#app-tagline').value);
    root.querySelector('#app-name').value = config.name;
    root.querySelector('#app-tagline').value = config.tagline;
    say('Name and tagline saved.');
  });

  root.querySelector('#clear').addEventListener('click', async () => {
    const answer = await ask({
      title: 'Delete everything?',
      text: `This deletes ${count(allMemories().length, 'memory', 'memories')}, every photo, your streak, players and scores from this phone. You can't undo it. Make a backup first if you might want them.`,
      choices: [{ id: 'yes', label: 'Delete everything' }, { id: 'no', label: 'Keep it all', quiet: true }],
    });
    if (answer !== 'yes') return;
    await clearEverything();
    restart('Everything was deleted from this phone.');
  });
}
