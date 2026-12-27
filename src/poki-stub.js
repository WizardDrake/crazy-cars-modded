// Clean offline PokiSDK stub so original Crazy Cars v1.3.2 boots locally
// with zero cross-origin ad iframes, zero ad stalls, and full offline compatibility.
(function () {
    'use strict';
    const noop = function () {};
    const ok = function () { return Promise.resolve(); };
    const okTrue = function () { return Promise.resolve(true); };
    window.PokiSDK = {
        init: ok,
        initWithVideoHB: ok,
        commercialBreak: ok,
        rewardedBreak: okTrue,
        displayAd: function (el, sz, cb1, cb2) { if (cb2) cb2(true); if (cb1) cb1(); },
        destroyAd: noop,
        getLeaderboard: ok,
        shareableURL: function () { return Promise.resolve(window.location.href); },
        getURLParam: function () { return ''; },
        getLanguage: function () { return 'en'; },
        isAdBlocked: function () { return false; },
        captureError: noop,
        customEvent: noop,
        gameInteractive: noop,
        gameLoadingFinished: noop,
        gameLoadingProgress: noop,
        gameLoadingStart: noop,
        gameplayStart: noop,
        gameplayStop: noop,
        happyTime: noop,
        logError: noop,
        muteAd: noop,
        roundEnd: noop,
        roundStart: noop,
        sendHighscore: noop,
        setDebug: noop,
        setLogging: noop,
        setPlayerAge: noop,
        measure: noop
    };
})();
