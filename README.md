# Dawn of Blocks

A blocky 3D survival and civilization game. Start as a lone caveman in the jungle, build a tribe, and lead it all the way to skyscrapers, rockets and a new planet.

The Windows game looks here for new versions: it updates itself when it starts, and asks "Update now / Later" when a new version comes out while you play.

## Playing together

One player opens their world in the menu and gets a 5-letter code. Friends choose "Play with a friend" on the title screen and type it in. The messages between the games go through a small meeting place that runs for free at Cloudflare (`wrangler.jsonc`, `cloud/worker.mjs`, `tools/relay.mjs`). It only passes messages on and stores nothing.

To put it online: Cloudflare dashboard, Workers & Pages, Create application, connect GitHub, choose this repository, keep all settings, Save and Deploy. The Worker has to be called `dawn-of-blocks`. The game looks for it at the address in `SERVER` at the top of `js/net.js`.

## Putting out a new version

1. Raise `VERSION` in `js/updates.js` and add what is new to the top of the list.
2. Run `node tools/release.mjs`. It writes `files.json`, the list the game compares itself with.
3. Push to `main`.

`NOTES.md` explains how the code is put together and how the Windows program is built.
