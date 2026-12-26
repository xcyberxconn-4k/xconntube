# XconnTube

XconnTube is a rebranded fork of [TizenTube](https://github.com/reisxd/TizenTube)
by Reis Can (reisxd), providing the in-app settings/mods script for the
XconnTube Android TV app (arm build).

Changes from upstream:

- Visible branding renamed from TizenTube to XconnTube.
- The in-app "Support TizenTube" / social-links section was removed.
- The in-app updater is repointed to this repository only
  (`xcyberxconn-4k/xconntube` GitHub Releases); it never fetches or
  installs upstream builds.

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

## How updates work

There are two update channels, and neither talks to upstream servers:

1. **Settings/mods script (automatic):** the app loads `u.js` from this
   repository (via jsDelivr) on every launch, so pushing a new build of
   the script to `main` updates every installed app without an APK
   update (jsDelivr may cache `@main` for up to ~12 hours).
2. **App APK (in-app prompt):** when upstream Cobalt publishes a new
   release, the maintainer rebuilds the arm XconnTube APK from it
   (same package name and signing key, so it installs over the previous
   build) and publishes it here as a GitHub Release:
   - Tag / APK `versionName`: `<upstream-base>-xconn<revision>`,
     e.g. `v2.0.4-xconn1` for the next upstream base, or
     `v2.0.3-xconn2` for a re-spin of the same base. The app compares
     the base version numerically first, then the `xconn` revision, and
     only offers strictly newer releases.
   - Release asset name: exactly `XconnTube-arm.apk`.
   The in-app updater checks this repository's latest release on
   startup (configurable in XconnTube settings) and offers to download
   and install that asset. Until the first release is published, the
   check simply finds nothing and stays silent.
