// The end of a game: who won, and "Log this as family time?"
import { ask, say } from './ask.js';
import { getStreak, saveMemory, today } from './memories.js';

export const weeksWords = (count) => `${count} ${count === 1 ? 'week' : 'weeks'}`;

function winnerWords(board) {
  if (!board?.log.length) return 'Good game!';
  const top = Math.max(...board.sides.map((side) => side.score));
  const winners = board.sides.filter((side) => side.score === top);
  return winners.length === 1 ? `${winners[0].name} wins with ${top}!` : `It's a tie at ${top}!`;
}

// Returns true if the game is over, or false if they went back to playing.
// A game can give its own title, and a note to save with the memory.
export async function finishGame(game, board = null, { title, note = '' } = {}) {
  const answer = await ask({
    title: title ?? winnerWords(board),
    text: 'Log this as family time?',
    choices: [
      { id: 'yes', label: 'Yes, log it' },
      { id: 'more', label: 'Add a photo or note', quiet: true },
      { id: 'no', label: 'No thanks', quiet: true },
    ],
  });
  if (answer === null) return false;
  if (answer === 'more') location.hash = `#/log${game ? `?game=${game.id}` : ''}`;
  if (answer === 'yes') {
    try {
      await saveMemory({ date: today(), title: game?.name ?? 'Game time', gameId: game?.id ?? null, note });
      say(`Logged! Your streak is ${weeksWords(getStreak().current)}.`);
    } catch (error) {
      console.error('Could not log the game', error);
      say('This phone couldn\'t save it. Check that it has free space.');
    }
  }
  return true;
}
