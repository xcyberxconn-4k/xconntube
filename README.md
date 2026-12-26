# XconnTube

XconnTube is a rebranded fork of [TizenTube](https://github.com/reisxd/TizenTube)
by Reis Can (reisxd), providing the in-app settings/mods script for the
XconnTube Android TV app (arm build).

Changes from upstream:

- Visible branding renamed from TizenTube to XconnTube.
- The in-app "Support TizenTube" / social-links section was removed.
- The upstream auto-updater is disabled; updates are handled by the
  XconnTube maintainer merging upstream changes into this fork.

Original author attribution ("Made by Reis Can (reisxd)") is preserved
in the app and in this repository.

## License

GPL-3.0-only, same as upstream. See [LICENSE](./LICENSE).
The corresponding source for `userScript.js` is in this repository
(`mods/`); build with `cd mods && npm ci && npm run build`, which
produces `dist/userScript.js`. The copy at the repository root
(`userScript.js`) and its identical twin `u.js` are the files served
to the app: the app loads
`https://cdn.jsdelivr.net/gh/xcyberxconn-4k/xconntube@main/u.js`
(the short name keeps the URL within the app's native string budget).
`u.js` and `userScript.js` must always be kept identical — update
both in the same commit.
