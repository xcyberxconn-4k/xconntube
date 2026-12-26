// XconnTube fork: updater disabled.
// The upstream TizenTube updater fetched official reisxd/TizenTubeCobalt
// releases and installed the official APK, which cannot update this
// rebranded build (different signing key). Update checks are therefore a
// no-op here. Config keys (enableUpdater, dontCheckUpdateUntil) are left
// untouched in stored settings so existing user configuration stays valid.

function checkForUpdates() {
    // Intentionally disabled in the XconnTube fork.
}

export default checkForUpdates;
