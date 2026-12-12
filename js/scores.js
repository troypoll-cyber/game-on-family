// Scoreboards. Each game keeps its own, so switching games loses nothing.
import { COLORS } from './players.js';
import { store } from './util.js';

const TEAM_NAMES = ['Orange', 'Teal', 'Yellow', 'Pink'];

export const makeTeams = (count) =>
  TEAM_NAMES.slice(0, count).map((name, i) => ({ name: `${name} team`, color: COLORS[i], members: [] }));

const boards = () => store.get('scores', {});

export const getBoard = (key) => boards()[key] ?? null;

function saveBoard(key, board) {
  const all = boards();
  if (board) all[key] = board;
  else delete all[key];
  store.set('scores', all);
  return board;
}

// A side is a player or a team: { name, color, members }.
export const newBoard = (key, sides) =>
  saveBoard(key, { sides: sides.map((side) => ({ ...side, score: 0 })), log: [], turn: 0 });

export const removeBoard = (key) => saveBoard(key, null);

export function addPoints(key, index, points) {
  const board = getBoard(key);
  if (!board || points === 0) return board;
  board.sides[index].score += points;
  board.log = [...board.log, [index, points]].slice(-200);
  return saveBoard(key, board);
}

export function undoPoints(key) {
  const board = getBoard(key);
  const last = board?.log.pop();
  if (!last) return board;
  board.sides[last[0]].score -= last[1];
  return saveBoard(key, board);
}

export function zeroScores(key) {
  return newBoard(key, getBoard(key).sides);
}

export function setTurn(key, turn) {
  return saveBoard(key, { ...getBoard(key), turn });
}
