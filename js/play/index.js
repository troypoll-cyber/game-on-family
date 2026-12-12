// Games with their own special screen. A game's "play" setting picks one.
import { findGame, findMode } from '../data.js';
import { renderAlphabet } from './alphabet.js';
import { renderBingo } from './bingo.js';
import { renderCaller } from './caller.js';
import { renderFancy } from './fancy.js';
import { renderFive } from './five.js';
import { renderFishbowl } from './fishbowl.js';
import { renderPlates } from './plates.js';
import { renderPotato } from './potato.js';
import { renderWerewolf } from './werewolf.js';

const playScreens = {
  plates: renderPlates, alphabet: renderAlphabet, fancy: renderFancy, bingo: renderBingo,
  fishbowl: renderFishbowl, potato: renderPotato, werewolf: renderWerewolf,
  freeze: renderCaller, simon: renderCaller, lights: renderCaller, five: renderFive,
};

export function renderPlay(root, context) {
  const game = findGame(context.id);
  const screen = playScreens[game?.play];
  if (!screen) return false;
  return screen(root, { ...context, game, color: findMode(game.modes[0])?.color ?? '#FFC928' });
}
