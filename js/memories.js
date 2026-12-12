// The Memory Log. Entries and photos are kept in this phone's own database.
// A memory is { id, created, date: "2026-12-31", title, gameId, note, hasPhoto }.
let database = null;
let memories = [];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('game-on', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('memories', { keyPath: 'id' });
      request.result.createObjectStore('photos');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Runs some work and waits until the phone has really saved it.
async function withStores(mode, work) {
  database ??= await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['memories', 'photos'], mode);
    const request = work(transaction.objectStore('memories'), transaction.objectStore('photos'));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.created - a.created;

export async function loadMemories() {
  memories = (await withStores('readonly', (entries) => entries.getAll())).sort(newestFirst);
}

export const allMemories = () => memories;
export const findMemory = (id) => memories.find((memory) => memory.id === id);

// photo: a Blob to save, null to remove, or leave it out to keep what's there.
export async function saveMemory(details, photo) {
  const old = findMemory(details.id);
  const memory = {
    created: Date.now(),
    gameId: null,
    note: '',
    ...old,
    ...details,
    id: details.id ?? `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
  };
  memory.hasPhoto = photo === undefined ? Boolean(old?.hasPhoto) : photo !== null;
  // Plain bytes are the most dependable way to keep a photo on an iPhone.
  const bytes = photo ? await photo.arrayBuffer() : null;

  await withStores('readwrite', (entries, photos) => {
    entries.put(memory);
    if (bytes) photos.put({ type: photo.type, bytes }, memory.id);
    else if (photo === null) photos.delete(memory.id);
  });
  memories = [...memories.filter((other) => other.id !== memory.id), memory].sort(newestFirst);
  // Ask the phone not to clear this when it runs low on space.
  navigator.storage?.persist?.().catch(() => {});
  return memory;
}

export async function deleteMemory(id) {
  await withStores('readwrite', (entries, photos) => {
    entries.delete(id);
    photos.delete(id);
  });
  memories = memories.filter((memory) => memory.id !== id);
}

export async function getPhoto(id) {
  const photo = await withStores('readonly', (_, photos) => photos.get(id));
  return photo ? new Blob([photo.bytes], { type: photo.type }) : null;
}

// Used by Import. Everything is saved together, or nothing is.
export async function addMemories(list, { replace }) {
  await withStores('readwrite', (entries, photos) => {
    if (replace) {
      entries.clear();
      photos.clear();
    }
    list.forEach(({ memory, photo }) => {
      entries.put(memory);
      if (photo) photos.put(photo, memory.id);
      else photos.delete(memory.id);
    });
  });
  await loadMemories();
}

// ---- Dates and the streak. Weeks run Monday to Sunday. ----

export function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// Numbers every week, so next week is always one more than this week.
export function weekOf(date) {
  const [year, month, day] = date.split('-').map(Number);
  const days = Date.UTC(year, month - 1, day) / 86_400_000;
  return Math.floor((days + 3) / 7);
}

export function dateWords(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function getStreak(list = memories, now = today()) {
  const thisWeek = weekOf(now);
  const weeks = new Set(list.map((memory) => weekOf(memory.date)));

  // The streak is safe until this week ends without a connection.
  let current = 0;
  for (let week = weeks.has(thisWeek) ? thisWeek : thisWeek - 1; weeks.has(week); week -= 1) current += 1;

  let best = 0;
  weeks.forEach((week) => {
    if (weeks.has(week - 1)) return;
    let run = 1;
    while (weeks.has(week + run)) run += 1;
    best = Math.max(best, run);
  });

  return {
    current,
    best,
    thisWeek: list.filter((memory) => weekOf(memory.date) === thisWeek).length,
    recent: Array.from({ length: 8 }, (_, i) => weeks.has(thisWeek - 7 + i)),
  };
}
