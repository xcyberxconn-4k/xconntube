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

import { buttonItem, showModal, showToast, overlayPanelItemListRenderer, overlayMessageRenderer } from '../ui/ytUI.js';
import { configRead } from '../config.js';
import { t } from 'i18next';

const RELEASES_API_URL = 'https://api.github.com/repos/xcyberxconn-4k/xconntube/releases/latest';
const UPDATE_ASSET_NAME = 'XconnTube-arm.apk';

// If XconnTube is not running on Cobalt, do nothing.
// Add a timeout since reloading the home page while the updater pop up is shown causes the pop up to instantly disappear.
setTimeout(() => {
    if (window.h5vcc && window.h5vcc.tizentube && configRead('enableUpdater')) {
        const currentEpoch = Math.floor(Date.now() / 1000);
        if (configRead('dontCheckUpdateUntil') > currentEpoch) {
            console.info('Skipping update check until', new Date(configRead('dontCheckUpdateUntil') * 1000).toLocaleString());
        } else checkForUpdates();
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

function checkForUpdates(showNoUpdateToast) {
    if (!window.h5vcc || !window.h5vcc.tizentube) return;
    const currentAppVersion = window.h5vcc.tizentube.GetVersion();
    const currentEpoch = Math.floor(Date.now() / 1000);

    getLatestRelease()
        .then(release => {
            const latestVersion = release ? String(release.tag_name || '').replace(/^v/i, '') : null;
            const asset = release ? pickUpdateAsset(release.assets) : null;

            if (release && asset && compareVersions(latestVersion, currentAppVersion) > 0) {
                console.info(`New XconnTube version available: ${latestVersion} (current: ${currentAppVersion})`);
                const releaseDate = new Date(release.published_at).getTime() / 1000;
                const msg = `${t('settings.options.updater.releaseDate', { date: new Date(releaseDate * 1000).toLocaleString() })}\n${release.body || ''}`.replace(/#/g, '').replace(/\*/g, '').trim();

                const buttons = [
                    buttonItem(
                        { title: t('settings.options.updater.updateNow.title'), subtitle: t('settings.options.updater.updateNow.subtitle') },
                        { icon: 'DOWN_ARROW' },
                        [
                            {
                                customAction: {
                                    action: 'UPDATE_DOWNLOAD',
                                    parameters: asset.browser_download_url
                                }
                            },
                            {
                                signalAction: {
                                    signal: 'POPUP_BACK'
                                }
                            }
                        ]
                    ),
                    buttonItem(
                        { title: t('settings.options.updater.remindLater.title'), subtitle: t('settings.options.updater.remindLater.subtitle') },
                        { icon: 'SEARCH_HISTORY' },
                        [
                            {
                                customAction: {
                                    action: 'UPDATE_REMIND_LATER',
                                    parameters: currentEpoch + 86400
                                }
                            },
                            {
                                signalAction: {
                                    signal: 'POPUP_BACK'
                                }
                            }
                        ]
                    )
                ];

                // Add an empty message so the CSS doesn't get screwed after user input
                buttons.push(overlayMessageRenderer(' '));
                buttons.push(overlayMessageRenderer(msg));

                showModal(
                    {
                        title: t('settings.options.updater.updateAvailable.title'),
                        subtitle: t('settings.options.updater.updateAvailable.subtitle', { latestVersion, currentVersion: currentAppVersion })
                    },
                    overlayPanelItemListRenderer(buttons),
                    'tt-update-modal',
                    false
                )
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
