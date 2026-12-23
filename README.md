# Game On Family

A free family game host that lives on your phone. No ads, accounts or payments.

## Change the name or tagline

Open `app.webmanifest` and edit the first three settings:

- `name`: the full app name
- `short_name`: the name under the phone icon (keep it under about 12 letters)
- `description`: the tagline

Then publish again (below). Anyone can also change the name and tagline for just
their own phone in the app's Settings.

## Add or change a game

Every game is one block in `data/games.json`. Copy a block, paste it after
another one (with a comma between them), and change the words.

| Setting | What to put |
| --- | --- |
| `id` | A unique short name: small letters, numbers and dashes |
| `modes` | Any of `family`, `road-trip`, `party`, `dinner`, `cards`, `date-night`, `seasonal` |
| `age` | Youngest age: `4`, `8`, `12` or `18` |
| `players` | `min` and `max`. Use `null` for no maximum |
| `minutes` | `min` and `max`. Use `60` for an hour or more |
| `places` | Any of `home`, `car`, `outside`, `out` |
| `supplies` | `[]` for nothing, or `paper`, `cards` |
| `tools` | Any of `deck`, `score`, `timer`, `first`, `teams`, `dice`, `coin` |
| `deck` | Only with the `deck` tool: a file name in `data/decks`, without `.json` |
| `timer` | Optional: seconds to set the timer to, such as `60` |
| `scoreBy` | Optional: `teams` or `players` |
| `play` | Optional: `turns` shows the cards in timed team turns with scores, and `tilt` is the same with the phone on a forehead. Some games have a special screen: `plates`, `alphabet`, `fancy`, `bingo`, `fishbowl`, `potato`, `werewolf`, `freeze`, `simon`, `lights`, `five`, `guess`, `hangman`, `questions`, `know`, `dreams`, `carol`, `survey` |
| `picture` | Optional: a drawing in `img`, with `pictureWords` to describe it for anyone who can't see it |

Bingo squares are in `data/bingo.json`, and the fancy car brands and points are in
`data/fancy-cars.json`. The Werewolf roles and story are in `data/werewolf.json`,
and Simon's commands are in `data/simon-says.json`.
Seasonal games only come up in "Pick a game for us" from November 15 to January 6,
and their tile moves to the top of Home during that time.
The date ideas in Just Us are in `data/dates.json`. Each idea has a `title`, a `cost`
(`free`, `low` or `any`), a `type` from the `types` list, a `place` (`home` or `out`),
about how many `minutes` it takes, `how` to do it, and a question to `talk` about.
Stay connected is in `data/connect.json`: the daily `questions`, `bedtime` prompts,
the weekly `checkin` steps and love `notes`. Each day shows the next line in each list.
The Love Languages Quiz is in `data/love.json`: the five `ways` (each with ideas to try)
and the `questions`, where each side names the way it counts toward. Keep the
disclaimer on the quiz's first screen if you change anything.
The Survey Showdown surveys are in `data/surveys.json`, in groups. Each survey is a
question and up to 8 answers, each with its points: `["Cookies", 52]`. List answers
from most points to fewest, with the points adding up to 100 or less.
The tunes for Name That Carol are in `data/carols.json`. Each note is written like
`E4:1`: the note, its octave (4 is middle C's octave), and how many beats it lasts.
Use `F#4` for sharps, `Bb4` for flats, and `R:1` for a rest. `bpm` sets the speed.
Only add songs that are old enough to be free to use.
The joke buttons on Home are in `data/jokes.json`. In Dad Jokes, put " | " before
the punch line so it stays hidden until someone taps.
Cards live in `data/decks`. Add a new line to the list, in quotes, with a comma
between cards. The preparation step below finds most mistakes and says where
they are.

## What's in this folder

| File or folder | What it does |
| --- | --- |
| `index.html` | The one page the app runs in |
| `app.webmanifest` | App name, tagline, colors and icons |
| `data/` | The games, kinds of games and card decks |
| `css/`, `js/` | The look and the behavior |
| `img/` | App icons |
| `sw.js`, `offline-files.js` | Keep a copy on the phone for offline use |
| `tools/` | Helpers that run on the computer only |

## Publish a change

1. Run the preparation step. It checks the files and stamps a new version:

   ```powershell
   powershell -ExecutionPolicy Bypass -File tools/prepare.ps1
   ```

2. Send the files to GitHub. The live site updates a minute or two later.
3. The next time someone opens the app with a signal, it offers **Update now**.

## Good to know

- Everything the family saves stays on that one phone, tied to the app's web
  address. Changing the address later would start everyone fresh.
- Install the app before saving anything in it. On iPhone, the installed app
  and Safari keep separate storage.
- A public GitHub repository shows the app's code to anyone. Family names,
  photos and scores never go there.

## Build progress

- [x] 1. App shell, install, offline and hosting: https://troypoll-cyber.github.io/game-on-family/
- [x] 2. Game format, home, filters, game screen and card decks, with 5 games
- [x] 3. Scorekeeper, timer, pickers, dice, coin and timed team turns
- [x] 4. Family streak, Memory Log with photos, Settings, export and import
- [x] 5a. Car games: Plate Hunt, Alphabet Hunt, Fancy Cars, Road Trip Bingo
- [x] 5b. Forehead Guess, Fishbowl, Werewolf, Hot Potato
- [x] 6a. Card games and the rest of the family games
- [x] 6b. The rest of the road trip, dinner table and party games
- [x] 6c. Date night games and the joke decks
- [x] 7. Airplane mode test on real phones
