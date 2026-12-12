// Games with their own special screen. A game's "play" setting picks one.
import { findGame, findMode } from '../data.js';
import { renderAlphabet } from './alphabet.js';
import { renderBingo } from './bingo.js';
import { renderFancy } from './fancy.js';
import { renderPlates } from './plates.js';

const playScreens = { plates: renderPlates, alphabet: renderAlphabet, fancy: renderFancy, bingo: renderBingo };

export function renderPlay(root, context) {
  const game = findGame(context.id);
  const screen = playScreens[game?.play];
  if (!screen) return false;
  return screen(root, { ...context, game, color: findMode(game.modes[0])?.color ?? '#FFC928' });
}
