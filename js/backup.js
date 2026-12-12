// Backups: everything on this phone in one JSON file, photos included.
import { addMemories, allMemories, getPhoto, today } from './memories.js';
import { combinePlates } from './play/plates.js';
import { store } from './util.js';

const APP = 'game-on-family';
const FORMAT = 1;

const asText = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export async function makeBackup() {
  const start = JSON.stringify({ app: APP, format: FORMAT, exported: today(), settings: store.all() });
  const parts = [`${start.slice(0, -1)},"memories":[`];
  // One memory at a time, so lots of photos don't fill up the phone's memory.
  for (const [i, memory] of allMemories().entries()) {
    const photo = memory.hasPhoto ? await getPhoto(memory.id) : null;
    parts.push(new Blob([i ? ',' : '', JSON.stringify({ ...memory, photo: photo ? await asText(photo) : null })]));
  }
  parts.push(']}');
  return new File(parts, `game-on-backup-${today()}.json`, { type: 'application/json' });
}

// Opens the share sheet on phones that allow it. Otherwise downloads the file.
export async function handOver(file) {
  const onPhone = matchMedia('(pointer: coarse)').matches;
  if (onPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      console.warn('Sharing failed, downloading instead', error);
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}

function readPhoto(text) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(text);
  if (!match) return null;
  return { type: match[1], bytes: Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0)).buffer };
}

const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));

// Checks a chosen file. Throws an error with plain words if it's no good.
export async function readBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn\'t a Game On Family backup.');
  }
  if (data?.app !== APP || !Array.isArray(data.memories) || typeof data.settings !== 'object' || data.settings === null) {
    throw new Error('That file isn\'t a Game On Family backup.');
  }
  if (data.format > FORMAT) throw new Error('That backup is from a newer version. Update the app first, then try again.');

  const memories = data.memories.map((entry) => {
    if (typeof entry?.id !== 'string' || typeof entry.title !== 'string' || !isDate(entry.date)) {
      throw new Error('That backup is damaged, so nothing was changed.');
    }
    const photo = typeof entry.photo === 'string' ? readPhoto(entry.photo) : null;
    return {
      memory: {
        id: entry.id,
        created: Number(entry.created) || 0,
        date: entry.date,
        title: entry.title,
        gameId: typeof entry.gameId === 'string' ? entry.gameId : null,
        note: typeof entry.note === 'string' ? entry.note : '',
        hasPhoto: photo !== null,
      },
      photo,
    };
  });
  const players = (Array.isArray(data.settings.players) ? data.settings.players : [])
    .filter((player) => typeof player?.id === 'string' && typeof player.name === 'string' && typeof player.color === 'string');
  return { exported: data.exported, settings: { ...data.settings, players }, players, memories };
}

// "replace" makes this phone match the backup. Otherwise the two are combined.
export async function useBackup(backup, { replace }) {
  if (replace) {
    await addMemories(backup.memories, { replace: true });
    store.clear();
    Object.entries(backup.settings).forEach(([key, value]) => store.set(key, value));
    return;
  }
  // A memory that is already here wins, so later edits aren't undone.
  const have = new Set(allMemories().map((memory) => memory.id));
  await addMemories(backup.memories.filter(({ memory }) => !have.has(memory.id)), { replace: false });

  const mine = store.get('players', []);
  const names = new Set(mine.map((player) => player.name.toLowerCase()));
  const ids = new Set(mine.map((player) => player.id));
  store.set('players', [...mine, ...backup.players.filter((player) => !names.has(player.name.toLowerCase()) && !ids.has(player.id))]);
  if (backup.settings.plates) {
    store.set('plates', combinePlates(store.get('plates', { life: {}, trip: null }), backup.settings.plates));
  }
  const here = store.all();
  Object.entries(backup.settings).forEach(([key, value]) => { if (!(key in here)) store.set(key, value); });
}

export async function clearEverything() {
  await addMemories([], { replace: true });
  store.clear();
}
