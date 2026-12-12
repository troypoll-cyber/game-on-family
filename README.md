# Game On Family

A free family game host that lives on your phone. No ads, accounts or payments.

## Change the name or tagline

Open `app.webmanifest` and edit the first three settings:

- `name`: the full app name
- `short_name`: the name under the phone icon (keep it under about 12 letters)
- `description`: the tagline

Then publish again (below).

## What's in this folder

| File or folder | What it does |
| --- | --- |
| `index.html` | The one page the app runs in |
| `app.webmanifest` | App name, tagline, colors and icons |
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
- [ ] 2. Game format, home, filters and game screen with 5 games
- [ ] 3. Scorekeeper, timer and pickers
- [ ] 4. Family streak, Memory Log, export and import
- [ ] 5. Special game screens
- [ ] 6. All 50 games and every deck
- [ ] 7. Airplane mode test on real phones
