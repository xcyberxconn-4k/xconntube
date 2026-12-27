// XconnTube Update Checker
//
// XconnTube fork: updates come ONLY from Hassan's own GitHub repository
// (xcyberxconn-4k/xconntube), never from the upstream project's
// releases. When upstream Cobalt releases a new version, we rebuild the
// arm XconnTube APK, publish it as a GitHub Release in that repo with the
// asset name "XconnTube-arm.apk", and this checker offers it to users.
//
// Version scheme: tags and APK versionName follow
// "<upstream-base>-xconn<revision>", e.g. v2.0.3-xconn1 (current build),
// v2.0.4-xconn1 (next upstream base), v2.0.3-xconn2 (re-spin of the same
// base). Comparison is numeric on the base segments first, then on the
// xconn revision (a missing revision counts as 0). An update is offered
// only when the latest release is strictly newer than the installed build.
//
// FORCED UPDATE (Hassan, 2026-12-27): when a newer release exists the
// update is mandatory. There is no "Update later" / remind-later / close
// option, Back/Escape does not dismiss it, and a previously stored
// dontCheckUpdateUntil or a disabled startup-check setting no longer
// skips the check. The only way forward is the Update button.

import { showToast } from '../ui/ytUI.js';
import { t } from 'i18next';

const RELEASES_API_URL = 'https://api.github.com/repos/xcyberxconn-4k/xconntube/releases/latest';
const UPDATE_ASSET_NAME = 'XconnTube-arm.apk';
const UPDATE_DOWNLOAD_PREFIX = 'https://github.com/xcyberxconn-4k/xconntube/releases/download/';

// If XconnTube is not running on Cobalt, do nothing.
// Add a timeout since reloading the home page while the updater pop up is shown causes the pop up to instantly disappear.
setTimeout(() => {
    if (window.h5vcc && window.h5vcc.tizentube) {
        checkForUpdates();
    }
}, 2500);

function parseVersion(version) {
    const match = String(version || '').trim().replace(/^v/i, '').match(/^(\d+(?:\.\d+)*)(?:-xconn(\d+))?/i);
    if (!match) return null;
    return {
        base: match[1].split('.').map(Number),
        revision: match[2] ? Number(match[2]) : 0
    };
}

// Returns > 0 if a is newer than b, < 0 if older, 0 if equal.
function compareVersions(a, b) {
    const parsedA = parseVersion(a);
    const parsedB = parseVersion(b);
    if (!parsedA || !parsedB) return 0;
    const length = Math.max(parsedA.base.length, parsedB.base.length);
    for (let i = 0; i < length; i++) {
        const diff = (parsedA.base[i] || 0) - (parsedB.base[i] || 0);
        if (diff !== 0) return diff;
    }
    return parsedA.revision - parsedB.revision;
}

function pickUpdateAsset(assets) {
    if (!Array.isArray(assets)) return null;
    return assets.find(asset => asset.name === UPDATE_ASSET_NAME)
        || assets.find(asset => asset.name.endsWith('.apk') && asset.name.includes('arm') && !asset.name.includes('arm64'))
        || null;
}

function getLatestRelease() {
    return fetch(RELEASES_API_URL)
        .then(response => {
            // No releases published yet: not an error, just nothing to offer.
            if (response.status === 404) return null;
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        });
}

// Non-dismissible forced-update overlay: a single Update button.
// Back / Escape / every other key is swallowed in the capture phase
// before the app sees it; only OK/Enter (or a click) on the Update
// button does anything. The overlay re-appends itself if removed.
function showForcedUpdateOverlay(latestVersion, currentAppVersion, msg, downloadUrl) {
    const OVERLAY_ID = 'xconn-forced-update-overlay';
    if (document.getElementById(OVERLAY_ID)) return;

    function startUpdate() {
        // Only ever install from Hassan's own GitHub releases.
        if (typeof downloadUrl === 'string' && downloadUrl.startsWith(UPDATE_DOWNLOAD_PREFIX)) {
            window.h5vcc.tizentube.InstallAppFromURL(downloadUrl);
            showToast(t('settings.options.updater.downloading.title'), t('settings.options.updater.downloading.subtitle'));
        } else {
            console.error('XconnTube: refusing update download from unexpected URL:', downloadUrl);
        }
    }

    function buildOverlay() {
        const overlay = document.createElement('div');
        overlay.id = OVERLAY_ID;
        overlay.setAttribute('style',
            'position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;' +
            'background:#000;color:#fff;z-index:2147483647;display:flex;' +
            'flex-direction:column;align-items:center;justify-content:center;' +
            'text-align:center;font-family:sans-serif;padding:5%;box-sizing:border-box;');
        const badge = document.createElement('div');
        badge.setAttribute('style',
            'background:#f00;color:#fff;border-radius:18px;width:120px;height:84px;' +
            'line-height:84px;font-size:44px;margin-bottom:36px;');
        badge.textContent = '▶';
        const title = document.createElement('div');
        title.setAttribute('style', 'font-size:40px;font-weight:bold;margin-bottom:16px;');
        title.textContent = 'XconnTube';
        const ar = document.createElement('div');
        ar.setAttribute('style', 'font-size:32px;margin-bottom:10px;direction:rtl;');
        ar.textContent = 'يوجد تحديث إجباري، حدّث الآن للمتابعة';
        const en = document.createElement('div');
        en.setAttribute('style', 'font-size:26px;color:#ccc;margin-bottom:10px;');
        en.textContent = t('settings.options.updater.updateAvailable.subtitle', { latestVersion, currentVersion: currentAppVersion });
        const notes = document.createElement('div');
        notes.setAttribute('style', 'font-size:20px;color:#999;max-width:80%;max-height:30%;overflow:hidden;margin-bottom:32px;white-space:pre-line;');
        notes.textContent = msg;
        const button = document.createElement('button');
        button.id = 'xconn-forced-update-button';
        button.setAttribute('style',
            'background:#f00;color:#fff;border:4px solid #ff0;border-radius:12px;' +
            'font-size:32px;font-weight:bold;padding:18px 64px;cursor:pointer;');
        button.textContent = 'تحديث الآن / ' + t('settings.options.updater.updateNow.title');
        button.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            startUpdate();
        }, true);
        overlay.appendChild(badge);
        overlay.appendChild(title);
        overlay.appendChild(ar);
        overlay.appendChild(en);
        if (msg) overlay.appendChild(notes);
        overlay.appendChild(button);
        return overlay;
    }

    function ensureOverlay() {
        if (!document.body) return;
        if (!document.getElementById(OVERLAY_ID)) {
            document.body.appendChild(buildOverlay());
        }
        const button = document.getElementById('xconn-forced-update-button');
        if (button && document.activeElement !== button) {
            try { button.focus(); } catch (e) { /* focus is best-effort */ }
        }
    }

    // Swallow all input before the app sees it, except OK/Enter which
    // starts the update. Back (27/8/461/10009) therefore never dismisses.
    const onKey = function (event) {
        const code = event.keyCode || event.which;
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        if (event.type === 'keydown' && (code === 13 || code === 32)) {
            startUpdate();
        }
        return false;
    };
    const swallow = function (event) {
        // Clicks on the Update button are handled by its own listener.
        if (event.target && event.target.id === 'xconn-forced-update-button') return;
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        return false;
    };
    const keyEvents = ['keydown', 'keyup', 'keypress'];
    const otherEvents = ['click', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel'];
    for (let i = 0; i < keyEvents.length; i++) {
        document.addEventListener(keyEvents[i], onKey, true);
        window.addEventListener(keyEvents[i], onKey, true);
    }
    for (let i = 0; i < otherEvents.length; i++) {
        document.addEventListener(otherEvents[i], swallow, true);
        window.addEventListener(otherEvents[i], swallow, true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureOverlay);
    } else {
        ensureOverlay();
    }
    // Re-append if the app removes it.
    setInterval(ensureOverlay, 1000);
    if (typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver(ensureOverlay);
        const start = function () {
            if (document.body) {
                observer.observe(document.body, { childList: true });
            }
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', start);
        } else {
            start();
        }
    }
}

function checkForUpdates(showNoUpdateToast) {
    if (!window.h5vcc || !window.h5vcc.tizentube) return;
    const currentAppVersion = window.h5vcc.tizentube.GetVersion();

    getLatestRelease()
        .then(release => {
            const latestVersion = release ? String(release.tag_name || '').replace(/^v/i, '') : null;
            const asset = release ? pickUpdateAsset(release.assets) : null;

            if (release && asset && compareVersions(latestVersion, currentAppVersion) > 0) {
                console.info(`New XconnTube version available (forced): ${latestVersion} (current: ${currentAppVersion})`);
                const releaseDate = new Date(release.published_at).getTime() / 1000;
                const msg = `${t('settings.options.updater.releaseDate', { date: new Date(releaseDate * 1000).toLocaleString() })}\n${release.body || ''}`.replace(/#/g, '').replace(/\*/g, '').trim();
                showForcedUpdateOverlay(latestVersion, currentAppVersion, msg, asset.browser_download_url);
            } else {
                console.info('You are using the latest version of XconnTube.');
                if (showNoUpdateToast) {
                    showToast(t('settings.options.updater.upToDate.title'), t('settings.options.updater.upToDate.subtitle', { version: currentAppVersion }), null);
                }
            }
        })
        .catch(error => {
            console.error('Error fetching the latest XconnTube release:', error);
            // Only surface failures on a manual check; never spam on startup.
            if (showNoUpdateToast) {
                showToast(t('settings.options.updater.checkFailed.title'), t('settings.options.updater.checkFailed.subtitle'), null);
            }
        });
}

export default checkForUpdates;
