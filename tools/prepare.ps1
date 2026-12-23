# Run this before publishing. It lists every file the app needs offline and
# stamps a version, so phones know when there is something new.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$files = @('index.html', 'app.webmanifest')
foreach ($folder in 'css', 'js', 'img', 'data') {
    $path = Join-Path $root $folder
    if (Test-Path $path) {
        $files += Get-ChildItem $path -Recurse -File | ForEach-Object {
            $_.FullName.Substring($root.Length + 1).Replace('\', '/')
        }
    }
}
$files = $files | Sort-Object

# Every JSON file must be readable, or the app would break on the phone.
foreach ($file in $files | Where-Object { $_ -match '\.(json|webmanifest)$' }) {
    try { Get-Content (Join-Path $root $file) -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null }
    catch { throw "$file has a typo in it: $($_.Exception.Message)" }
}

# Look for mistakes in the games, modes and decks.
function Read-Data([string]$Name) { Get-Content (Join-Path $root "data/$Name") -Raw -Encoding UTF8 | ConvertFrom-Json }
$modes = Read-Data 'modes.json'
$games = Read-Data 'games.json'
$problems = @()

foreach ($group in $games | Group-Object id | Where-Object Count -gt 1) { $problems += "Two games share the id '$($group.Name)'." }
foreach ($game in $games) {
    $name = "Game '$($game.id)'"
    foreach ($field in 'id', 'name', 'icon', 'modes', 'age', 'players', 'minutes', 'places', 'supplies', 'win', 'setup', 'steps', 'variations', 'tools') {
        if ($game.PSObject.Properties.Name -notcontains $field) { $problems += "$name is missing '$field'." }
    }
    if ($game.id -notmatch '^[a-z0-9-]+$') { $problems += "$name needs an id with only small letters, numbers and dashes." }
    if (@($game.modes).Count -eq 0 -or @($game.steps).Count -eq 0) { $problems += "$name needs at least one mode and one step." }
    if ($game.age -notin 4, 8, 12, 18) { $problems += "$name needs an age of 4, 8, 12 or 18." }
    foreach ($mode in $game.modes) { if ($mode -notin $modes.id) { $problems += "$name uses an unknown mode: $mode" } }
    foreach ($place in $game.places) { if ($place -notin 'home', 'car', 'outside', 'out') { $problems += "$name uses an unknown place: $place" } }
    foreach ($item in $game.supplies) { if ($item -notin 'paper', 'cards') { $problems += "$name uses an unknown supply: $item" } }
    foreach ($tool in $game.tools) { if ($tool -notin 'deck', 'score', 'timer', 'first', 'teams', 'dice', 'coin', 'play') { $problems += "$name uses an unknown tool: $tool" } }
    if ($game.scoreBy -and $game.scoreBy -notin 'players', 'teams') { $problems += "$name needs scoreBy to be players or teams." }
    if ($null -ne $game.timer -and $game.timer -isnot [int]) { $problems += "$name needs a timer in whole seconds." }
    if ($game.play -and $game.play -notin 'turns', 'tilt', 'plates', 'alphabet', 'fancy', 'bingo', 'fishbowl', 'potato', 'werewolf', 'freeze', 'simon', 'lights', 'five', 'guess', 'hangman', 'questions', 'know', 'dreams', 'carol', 'survey') { $problems += "$name uses an unknown play setting: $($game.play)" }
    if ($game.play -in 'turns', 'tilt', 'potato', 'five', 'questions', 'know' -and -not $game.deck) { $problems += "$name needs a deck for its play setting." }
    if (('play' -in $game.tools) -ne [bool]($game.play -and $game.play -notin 'turns', 'tilt')) { $problems += "$name needs both the play tool and a play setting." }
    if ($game.picture -and (-not $game.pictureWords -or -not (Test-Path (Join-Path $root "img/$($game.picture)")))) { $problems += "$name needs its picture in img, and pictureWords to describe it." }
    if ('deck' -in $game.tools -and -not $game.deck) { $problems += "$name has the deck tool but doesn't say which deck." }
    if ($game.deck -and -not (Test-Path (Join-Path $root "data/decks/$($game.deck).json"))) { $problems += "$name uses a missing deck: $($game.deck)" }
}

foreach ($file in Get-ChildItem (Join-Path $root 'data/decks') -Filter *.json) {
    $deck = Read-Data "decks/$($file.Name)"
    $groups = if ($deck.groups) { $deck.groups } else { @([pscustomobject]@{ name = 'All'; cards = $deck.cards }) }
    foreach ($group in $groups) {
        if (@($group.cards).Count -eq 0) { $problems += "Deck $($file.Name) has no cards in '$($group.name)'." }
        $same = $group.cards | ForEach-Object { if ($deck.type -eq 'choice') { "$($_.a) / $($_.b)" } elseif ($deck.type -eq 'forbidden') { $_.Split(':')[0] } elseif ($deck.type -eq 'joke') { $_.Split('|')[0] } else { $_ } } | Group-Object | Where-Object Count -gt 1
        if ($deck.type -eq 'forbidden') { foreach ($card in $group.cards) { if ($card -notmatch '^[^:]+:([^,:]+,){3}[^,:]+$') { $problems += "Deck $($file.Name) needs a word, a colon and 4 words with commas: $card" } } }
        if ($deck.type -eq 'joke') { foreach ($card in $group.cards) { if ($card -notmatch '^[^|]+ \| [^|]+$') { $problems += "Deck $($file.Name) needs one ' | ' before the punch line: $card" } } }
        foreach ($repeat in $same) { $problems += "Deck $($file.Name) repeats: $($repeat.Name)" }
    }
}
$jokes = Read-Data 'jokes.json'
foreach ($joke in $jokes) { if (-not (Test-Path (Join-Path $root "data/decks/$($joke.id).json"))) { $problems += "jokes.json uses a missing deck: $($joke.id)" } }
foreach ($group in (Read-Data 'surveys.json').groups) {
    foreach ($survey in $group.cards) {
        $points = @($survey.a | ForEach-Object { $_[1] })
        if (-not $survey.q -or $points.Count -lt 3 -or $points.Count -gt 8) { $problems += "surveys.json, '$($survey.q)': needs a question and 3 to 8 answers." }
        if (($points | Measure-Object -Sum).Sum -gt 100) { $problems += "surveys.json, '$($survey.q)': the points add up to more than 100." }
        for ($i = 1; $i -lt $points.Count; $i++) { if ($points[$i] -gt $points[$i - 1]) { $problems += "surveys.json, '$($survey.q)': list the answers from most points to fewest." } }
    }
}
$dateData = Read-Data 'dates.json'
$budgetIds = @($dateData.budgets | ForEach-Object { $_[0] })
$typeIds = @($dateData.types | ForEach-Object { $_[0] })
foreach ($date in $dateData.dates) {
    if (-not $date.title -or -not $date.how -or -not $date.talk) { $problems += "dates.json, '$($date.title)': needs a title, how and talk." }
    if ($budgetIds -notcontains $date.cost) { $problems += "dates.json, '$($date.title)': cost should be one of $($budgetIds -join ', ')." }
    if ($typeIds -notcontains $date.type) { $problems += "dates.json, '$($date.title)': type should be one of $($typeIds -join ', ')." }
    if (@('home', 'out') -notcontains $date.place) { $problems += "dates.json, '$($date.title)': place should be home or out." }
    if ($date.minutes -isnot [int] -or $date.minutes -lt 5) { $problems += "dates.json, '$($date.title)': minutes should be a whole number." }
}
if (@($dateData.dates | Group-Object title | Where-Object Count -gt 1).Count) { $problems += 'dates.json has two ideas with the same title.' }
$love = Read-Data 'love.json'
$wayIds = @($love.ways | ForEach-Object { $_.id })
if ($wayIds.Count -ne 5 -or $love.site -notmatch '^https://') { $problems += 'love.json needs 5 ways and an https site link.' }
foreach ($way in $love.ways) { if (-not $way.name -or -not $way.about -or @($way.ideas).Count -lt 5) { $problems += "love.json, '$($way.id)': needs a name, about and at least 5 ideas." } }
foreach ($question in $love.questions) {
    foreach ($side in @($question.a, $question.b)) { if (-not $side[0] -or $wayIds -notcontains $side[1]) { $problems += "love.json: '$($side[0])' needs one of these ways: $($wayIds -join ', ')." } }
}
$connect = Read-Data 'connect.json'
foreach ($list in 'questions', 'bedtime', 'notes') {
    $items = @($connect.$list)
    if ($items.Count -lt 7 -or @($items | Where-Object { -not "$_".Trim() }).Count) { $problems += "connect.json: '$list' needs at least 7 lines, none of them blank." }
}
foreach ($step in $connect.checkin) { if (-not $step.title -or -not $step.prompt) { $problems += 'connect.json: every check-in step needs a title and a prompt.' } }
$carols = Read-Data 'carols.json'
foreach ($carol in $carols) {
    if (-not $carol.title -or $carol.bpm -isnot [int]) { $problems += "carols.json needs a title and a whole-number bpm for every song." }
    foreach ($token in "$($carol.notes)".Trim() -split '\s+') { if ($token -notmatch '^([A-G][#b]?\d|R):\d+(\.\d+)?$') { $problems += "carols.json, $($carol.title): '$token' should look like E4:1 or R:0.5" } }
}
if (@((Read-Data 'plates.json').states).Count -ne 50) { $problems += 'plates.json needs exactly 50 states.' }
$bingo = Read-Data 'bingo.json'
if (@($bingo).Count -lt 24) { $problems += 'bingo.json needs at least 24 items.' }
foreach ($repeat in $bingo | Group-Object text | Where-Object Count -gt 1) { $problems += "bingo.json repeats: $($repeat.Name)" }
if ($problems) { throw ("Please fix these first:`n - " + ($problems -join "`n - ")) }
"Checked $(@($games).Count) games. No mistakes found."

# sw.js is part of the version too.
$hashes = (@($files) + 'sw.js') | ForEach-Object { $_ + (Get-FileHash (Join-Path $root $_) -Algorithm SHA256).Hash }
$bytes = [Text.Encoding]::UTF8.GetBytes($hashes -join "`n")
$version = ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($bytes)) -replace '-', '').Substring(0, 12).ToLower()

$list = (@('./') + $files | ForEach-Object { "  '$_'," }) -join "`n"
$text = "// Written by tools/prepare.ps1. Don't edit by hand.`nself.OFFLINE_VERSION = '$version';`nself.OFFLINE_FILES = [`n$list`n];`n"
[IO.File]::WriteAllText((Join-Path $root 'offline-files.js'), $text)
"Ready: version $version, $($files.Count) files saved for offline use."
