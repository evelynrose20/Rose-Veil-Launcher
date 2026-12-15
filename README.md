# Nocturne

Desktop game launcher for The Age of Dominion. Formerly Rose Veil Launcher; repository URL and installer app ID retained for compatibility.

## Development

Run `npm ci` then `npm start`. Package with `npm run dist -- --win --publish never`.

Version 2.0.0 rebrands the launcher, removes unrelated active game feeds and disables checksum bypass by default. The executable selection expects `The Age of Dominion.exe`; the public game package and release feed are not yet configured. The existing DLC patch implementation is not a full game installer and must not be used for Dominion releases. Full install/update/repair, public release assets and Windows QA remain pending.
