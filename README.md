# Dawn of Blocks

A blocky 3D survival and civilization game. Start as a lone caveman in the jungle, build a tribe, and lead it all the way to skyscrapers, rockets and a new planet.

The Windows game looks here for new versions: it updates itself when it starts, and asks "Update now / Later" when a new version comes out while you play.

## Putting out a new version

1. Raise `VERSION` in `js/updates.js` and add what is new to the top of the list.
2. Run `node tools/release.mjs`. It writes `files.json`, the list the game compares itself with.
3. Push to `main`.

`NOTES.md` explains how the code is put together and how the Windows program is built.
