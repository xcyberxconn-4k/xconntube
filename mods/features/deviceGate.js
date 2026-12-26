// XconnTube device gate: this build is for Xconn / Aceconn devices only.
//
// How it works:
// - On a fresh install the original Cobalt user agent still contains the
//   real device model (e.g. "Amlogic/Forever X-CYBER"), because
//   userAgentSpoofing.js has not replaced it yet. This module is imported
//   FIRST in mods/userScript.js so it evaluates that original UA.
// - The decision is persisted in localStorage 'xconn-device-ok'
//   ('1' allowed / '0' blocked) so later launches (with a spoofed UA)
//   keep the same verdict.
// - FAIL OPEN for existing installs: if the first-seen UA is already one
//   of our spoofed profiles (or is otherwise unrecognizable / not a
//   Cobalt UA), the real model is unknowable, so the device is
//   grandfathered as allowed. Never block existing customers.
// - Blocked devices get a full-screen overlay and input is swallowed.
//
// To allow a new brand/model, add its normalized marker (lowercase,
// alphanumerics only) to ALLOWED_MARKERS below.

export const ALLOWED_MARKERS = [
    'xconn',   // Xconn production line
    'aceconn', // Aceconn production line
    'acecon',  // Acecon (single-n spelling variant)
    'xcyber',  // Forever X-CYBER / XCyber Plus (device string lacks brand)
    'acemax',  // XCON AceMax
    'xray'     // XCON X-Ray
];

// Markers of the spoofed profiles from userAgentSpoofing.js. If the UA
// contains one of these, it is not the device's real identity.
export const SPOOFED_MARKERS = [
    'sov38',        // Sony profile
    'sabrina',      // Chromecast profile
    'merak',        // TCL profile
    'smarttvpro',   // TCL profile model
    'aftmm'         // Amazon profile
];

export function normalizeUA(ua) {
    return String(ua || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function containsAny(normalized, markers) {
    for (let i = 0; i < markers.length; i++) {
        if (normalized.indexOf(markers[i]) !== -1) return true;
    }
    return false;
}

// Pure decision logic (unit-tested):
//   stored: current localStorage 'xconn-device-ok' value (null/'1'/'0')
//   ua:     navigator.userAgent at first evaluation
// Returns { allowed: boolean, persist: '1'|'0'|null }
export function decideDevice(stored, ua) {
    if (stored === '1') return { allowed: true, persist: null };
    if (stored === '0') return { allowed: false, persist: null };

    const normalized = normalizeUA(ua);

    // Real Xconn/Aceconn device (brand or known model in original UA).
    if (containsAny(normalized, ALLOWED_MARKERS)) {
        return { allowed: true, persist: '1' };
    }

    // Existing install: UA already spoofed, model unknowable -> grandfather.
    if (containsAny(normalized, SPOOFED_MARKERS)) {
        return { allowed: true, persist: '1' };
    }

    // Unrecognizable UA (not a Cobalt TV UA): fail open, do not persist,
    // so a later recognizable UA can still be evaluated.
    if (normalized.indexOf('cobalt') === -1) {
        return { allowed: true, persist: null };
    }

    // Fresh install on some other brand's Cobalt device -> block.
    return { allowed: false, persist: '0' };
}

function showBlockedOverlay() {
    const OVERLAY_ID = 'xconn-device-gate-overlay';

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
        title.setAttribute('style', 'font-size:40px;font-weight:bold;margin-bottom:20px;');
        title.textContent = 'XconnTube';
        const ar = document.createElement('div');
        ar.setAttribute('style', 'font-size:32px;margin-bottom:14px;direction:rtl;');
        ar.textContent = 'هذا التطبيق خاص بأجهزة Xconn و Aceconn';
        const en = document.createElement('div');
        en.setAttribute('style', 'font-size:26px;color:#ccc;');
        en.textContent = 'This app is for Xconn and Aceconn devices only';
        overlay.appendChild(badge);
        overlay.appendChild(title);
        overlay.appendChild(ar);
        overlay.appendChild(en);
        return overlay;
    }

    function ensureOverlay() {
        if (!document.body) return;
        if (!document.getElementById(OVERLAY_ID)) {
            document.body.appendChild(buildOverlay());
        }
    }

    // Swallow remote/keyboard/mouse/touch input before the app sees it.
    const swallow = function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        return false;
    };
    const events = ['keydown', 'keyup', 'keypress', 'click', 'mousedown',
        'mouseup', 'touchstart', 'touchend', 'wheel'];
    for (let i = 0; i < events.length; i++) {
        document.addEventListener(events[i], swallow, true);
        window.addEventListener(events[i], swallow, true);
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

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
        const stored = window.localStorage.getItem('xconn-device-ok');
        const decision = decideDevice(stored, window.navigator.userAgent);
        if (decision.persist) {
            window.localStorage.setItem('xconn-device-ok', decision.persist);
        }
        if (!decision.allowed) {
            showBlockedOverlay();
        }
    } catch (e) {
        // Fail open on any error: never break the app for customers.
        if (window.console && console.warn) {
            console.warn('[XconnTube] device gate error, allowing:', e);
        }
    }
}
