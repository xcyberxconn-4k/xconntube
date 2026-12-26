// XconnTube HDR unlock.
//
// Hassan's Xconn/Aceconn receivers decode HDR in hardware (verified on
// satellite HDR channels), but the Chinese Android firmware does not
// declare full HDR capability, so YouTube caps HDR videos at 1440p60
// (HDR renditions appear, but no 2160p60 HDR; SDR 4K already works via
// the deterministic UA profile). 2160p60 HDR needs VP9 Profile 2 at
// level 5.1/5.2 (vp09.02.51 / vp09.02.52), so the patches below claim
// Profile 2 at ANY level, including 5.1/5.2, and decodingInfo answers
// supported/smooth for 2160p60 HDR configs. This module tells
// the YouTube player the device supports HDR codecs:
//   - VP9 Profile 2 (vp09.02.*, 10-bit, used for YouTube HDR)
//   - AV1 10-bit (av01.*.*.10, HDR-capable)
//   - explicit HDR transfer functions (PQ / HLG) in type/config
// Everything else delegates to the original implementations, and every
// patch is fail-open: any exception restores original behavior.
//
// Escape hatch: settings toggle 'forceHDR' (default on). If a model
// shows black screen / stutter on HDR, turn it off and restart the app.

import { configRead } from '../config.js';

// Pure helper (unit-tested): does this MIME/codec type string describe
// an HDR-capable stream?
export function isHDRType(type) {
    try {
        const t = String(type || '').toLowerCase();
        if (!t) return false;
        // VP9 Profile 2: vp09.02.* (also vp9.02 / vp09.2 variants)
        if (/vp0?9\.0?2(\.|"|;|\s|$)/.test(t)) return true;
        // AV1 10-bit: av01.<profile>.<level><tier>.10...
        if (/av01\.\d+\.\d+[mh]\.10(\.|"|;|\s|$)/.test(t)) return true;
        // Explicit HDR transfer characteristics in the type string.
        if (t.indexOf('smpte2084') !== -1) return true;
        if (t.indexOf('arib-std-b67') !== -1) return true;
        if (/transfer[-_ ]?function\s*=\s*"?(pq|hlg)/.test(t)) return true;
        return false;
    } catch (e) {
        return false;
    }
}

// Pure helper (unit-tested): does this mediaCapabilities decodingInfo
// config describe an HDR stream?
export function isHDRDecodingConfig(config) {
    try {
        if (!config || typeof config !== 'object') return false;
        const video = config.video || {};
        if (isHDRType(video.contentType)) return true;
        const tf = String(video.transferFunction || '').toLowerCase();
        if (tf === 'pq' || tf === 'hlg') return true;
        if (video.hdrMetadataType) return true;
        const cs = video.colorSpace || {};
        const transfer = String(cs.transfer || '').toLowerCase();
        if (transfer === 'pq' || transfer === 'hlg' ||
            transfer.indexOf('2084') !== -1 ||
            transfer.indexOf('b67') !== -1) return true;
        return false;
    } catch (e) {
        return false;
    }
}

// Install patches on a window-like environment. Exported for tests;
// returns true if patches were installed.
export function installForceHDR(env, enabled) {
    if (!enabled || !env) return false;
    let installed = false;

    try {
        const MS = env.MediaSource;
        if (MS && typeof MS.isTypeSupported === 'function' && !MS.__xconnHDR) {
            const original = MS.isTypeSupported;
            MS.isTypeSupported = function (type) {
                try {
                    if (isHDRType(type)) return true;
                } catch (e) { /* fall through to original */ }
                return original.call(MS, type);
            };
            MS.__xconnHDR = true;
            installed = true;
        }
    } catch (e) { /* fail open */ }

    try {
        const proto = env.HTMLMediaElement && env.HTMLMediaElement.prototype;
        if (proto && typeof proto.canPlayType === 'function' && !proto.__xconnHDR) {
            const original = proto.canPlayType;
            proto.canPlayType = function (type) {
                try {
                    if (isHDRType(type)) return 'probably';
                } catch (e) { /* fall through to original */ }
                return original.call(this, type);
            };
            proto.__xconnHDR = true;
            installed = true;
        }
    } catch (e) { /* fail open */ }

    try {
        const mc = env.navigator && env.navigator.mediaCapabilities;
        if (mc && typeof mc.decodingInfo === 'function' && !mc.__xconnHDR) {
            const original = mc.decodingInfo;
            mc.decodingInfo = function (config) {
                try {
                    if (isHDRDecodingConfig(config)) {
                        return Promise.resolve({
                            supported: true,
                            smooth: true,
                            powerEfficient: true
                        });
                    }
                } catch (e) { /* fall through to original */ }
                return original.call(mc, config);
            };
            mc.__xconnHDR = true;
            installed = true;
        }
    } catch (e) { /* fail open */ }

    return installed;
}

// Known/plausible YTTV HDR flag names. Only set a flag if it already
// exists in the runtime config map with a boolean value; never invent
// new keys.
const YTTV_MAX_HEIGHT_KEYS = [
    'MAX_VIDEO_HEIGHT',
    'MAX_RESOLUTION_HEIGHT',
    'MAX_PLAYBACK_HEIGHT',
    'MAX_HDR_HEIGHT',
    'HDR_MAX_HEIGHT'
];

const YTTV_HDR_KEYS = [
    'ENABLE_HDR',
    'HDR_ENABLED',
    'SUPPORTS_HDR',
    'ENABLE_VP9_HDR',
    'VP9_HDR_ENABLED',
    'ENABLE_HDR_PLAYBACK'
];

function enableYttvHDRFlags(attemptsLeft) {
    try {
        if (!window._yttv) {
            if (attemptsLeft > 0) {
                setTimeout(function () { enableYttvHDRFlags(attemptsLeft - 1); }, 250);
            }
            return;
        }
        const values = Object.values(window._yttv);
        for (let i = 0; i < values.length; i++) {
            const map = values[i];
            if (!(map instanceof Map)) continue;
            for (let j = 0; j < YTTV_HDR_KEYS.length; j++) {
                const key = YTTV_HDR_KEYS[j];
                if (map.has(key) && typeof map.get(key) === 'boolean') {
                    map.set(key, true);
                }
            }
            // Raise an existing numeric max-height cap to 2160 if present
            // (1440p60 HDR cap suspect); never invent new keys.
            for (let k = 0; k < YTTV_MAX_HEIGHT_KEYS.length; k++) {
                const hKey = YTTV_MAX_HEIGHT_KEYS[k];
                if (map.has(hKey) && typeof map.get(hKey) === 'number' &&
                    map.get(hKey) < 2160) {
                    map.set(hKey, 2160);
                }
            }
        }
    } catch (e) { /* fail open */ }
}

if (typeof window !== 'undefined') {
    try {
        if (configRead('forceHDR')) {
            installForceHDR(window, true);
            enableYttvHDRFlags(40);
        }
    } catch (e) { /* fail open: original behavior */ }
}
