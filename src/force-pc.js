// Force Desktop / PC mode on all devices (including iPadOS, iOS, and Android with keyboards)
// Prevents PlayCanvas and Crazy Cars' DeviceManager.patchPlatform() from switching to Mobile HUD
// or hiding 2-Player Split-Screen, while keeping touchscreen taps & builder touch gestures working!
(function () {
    'use strict';
    if (!window.pc || !pc.platform) return;

    const locked = {
        mobile: false,
        desktop: true,
        ios: false,
        android: false
    };

    for (const [key, val] of Object.entries(locked)) {
        try {
            Object.defineProperty(pc.platform, key, {
                get: function () { return val; },
                set: function () {}, // Ignore DeviceManager.patchPlatform() overrides on iPad/mobile
                configurable: false,
                enumerable: true
            });
        } catch (e) {
            pc.platform[key] = val;
        }
    }
})();
