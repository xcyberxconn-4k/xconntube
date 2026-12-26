// User-agent profile presented to YouTube.
//
// XconnTube change (2026-12-27): the upstream code picked a RANDOM
// profile on every launch (and re-randomized even when a stored UA
// existed, because location.reload() does not stop execution). A tester
// on an XCONN receiver + Sony TV got 4K with official TizenTube but not
// with XconnTube on the same hardware — consistent with landing on a
// profile YouTube caps below 2160p.
//
// We now deterministically use ONE 4K-capable TV profile for every
// install: TCL Smart TV Pro (merak, 2023, Android 12, armeabi-v7a).
// Rationale vs the other upstream profiles:
// - Sony SOV38: an arm64 PHONE (Xperia), Android 10, nonsense modelYear
//   (13140765) — most likely to be capped / treated as non-TV.
// - Amazon AFTMM: Android 7.1.2, modelYear 0 — oldest profile.
// - Google Chromecast (sabrina): 4K-capable, but a streaming stick
//   profile; kept as fallback candidate.
// - TCL Smart TV Pro: a real 2023 4K TV, 32-bit armeabi-v7a matching
//   XCONN receivers, recent Android — best match for 2160p serving.
// The Cobalt/v8/Starboard version tokens are left at upstream values:
// official TizenTube served 4K with the same tokens, so they are not
// the differentiator, and inventing mismatched version combos risks
// breaking YouTube feature detection.

const deviceProfiles = [
    {
        architecture: 'Linux arm64-v8a',
        os: 'Android 10',
        rasterizer: 'gles',
        manufacturer: 'Sony',
        deviceType: 'ATV',
        chipsetModel: 'sdm845',
        modelYear: 13140765,
        firmwareVersion: '52.1.C.0.268',
        brand: 'KDDI',
        model: 'SOV38'
    },
    {
        architecture: 'Linux armeabi-v7a',
        os: 'Android 14',
        rasterizer: 'gles',
        manufacturer: 'Google',
        deviceType: 'ATV',
        chipsetModel: 'sabrina',
        modelYear: 2020,
        firmwareVersion: 'UTTC.250917.004',
        brand: 'google',
        model: 'Chromecast'
    },
    {
        architecture: 'Linux armeabi-v7a',
        os: 'Android 12',
        rasterizer: 'gles',
        manufacturer: 'TCL',
        deviceType: 'ATV',
        chipsetModel: 'merak',
        modelYear: 2023,
        firmwareVersion: 'STT2.221228.001',
        brand: 'TCL',
        model: 'Smart TV Pro'
    },
    {
        architecture: 'Linux armeabi-v7a',
        os: 'Android 7.1.2',
        rasterizer: 'gles',
        manufacturer: 'Amazon',
        deviceType: 'ATV',
        chipsetModel: 'mt8695',
        modelYear: 0,
        firmwareVersion: 'NS6294',
        brand: 'Amazon',
        model: 'AFTMM'
    }
]

// Deterministic 4K profile: TCL Smart TV Pro (see rationale above).
export const CHOSEN_PROFILE = deviceProfiles[2];

const cobaltVersion = '25.lts.30.1034958-gold';
const v8Version = 'v8/8.8.278.17-jit';
const starboardVersion = '15';
const auxField = 'com.google.android.youtube.tv/5.30.301';

export function generateUserAgent(profile) {
    return `Mozilla/5.0 (${profile.architecture}; ${profile.os}) Cobalt/${cobaltVersion} (unlike Gecko) ${v8Version} ${profile.rasterizer} Starboard/${starboardVersion}, ${profile.manufacturer}_${profile.deviceType}_${profile.chipsetModel}_${profile.modelYear}/${profile.firmwareVersion} (${profile.brand}, ${profile.model}) ${auxField}`;
}

export const TARGET_USER_AGENT = generateUserAgent(CHOSEN_PROFILE);

// Pure migration decision (unit-tested):
//   storedUA:  localStorage 'userAgent' (null on fresh install, or an
//              old random-profile UA on existing installs)
//   currentUA: navigator.userAgent right now
// Returns 'none' (already on target, no reload) or 'apply'
// (store target, SetUserAgent, reload exactly once — after reload
// storedUA === currentUA === target, so it cannot loop).
export function planUserAgent(storedUA, currentUA) {
    if (storedUA === TARGET_USER_AGENT && currentUA === TARGET_USER_AGENT) {
        return 'none';
    }
    return 'apply';
}

if (typeof document !== 'undefined' &&
    document.querySelector('.content-container') &&
    window.h5vcc && window.h5vcc.tizentube && window.h5vcc.tizentube.SetUserAgent) {
    // Device gate blocked this device: don't churn reloads behind overlay.
    let gateBlocked = false;
    try {
        gateBlocked = window.localStorage.getItem('xconn-device-ok') === '0';
    } catch (e) { /* fail open */ }

    if (!gateBlocked) {
        const storedUA = localStorage.getItem('userAgent');
        if (planUserAgent(storedUA, navigator.userAgent) === 'apply') {
            localStorage.setItem('userAgent', TARGET_USER_AGENT);
            window.h5vcc.tizentube.SetUserAgent(TARGET_USER_AGENT);
            location.reload();
        }
    }
}
