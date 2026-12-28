// Hybrid Audio Engine: Crazy Cars original MP3/WAV + crisp procedural WebAudio SFX
(function () {
    'use strict';

    class CCAudio {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.musicOn = true;
            this.musicEl = null;
            this.hornClips = [
                'files/assets/152823317/1/Car%20Horn%20-%20Loop%20-%20Default%2001.mp3',
                'files/assets/152823318/1/Car%20Horn%20-%20Clown%2001.wav',
                'files/assets/152823316/1/Car%20Horn%20-%20Cucaracha%2001.mp3',
                'files/assets/152828208/1/Car%20Horn%20-%20Sleigh%20Bells%2001.mp3',
                'files/assets/152823315/1/Car%20Horn%20-%20Vintage%2001.mp3'
            ];
            this.lastSfxTime = {};
        }

        ensure() {
            try {
                if (!this.ctx) {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (AC) this.ctx = new AC();
                }
                if (this.ctx && this.ctx.state === 'suspended') {
                    this.ctx.resume().catch(() => {});
                }
                return this.ctx;
            } catch (e) {
                return null;
            }
        }

        startMusic(track = 0) {
            if (!this.musicOn || this.muted) return;
            const urls = [
                'files/assets/157150730/1/Electrodoodle.mp3',
                'files/assets/87527733/1/Ambler.mp3'
            ];
            if (!this.musicEl) {
                this.musicEl = new Audio(urls[track % urls.length]);
                this.musicEl.loop = true;
                this.musicEl.volume = 0.22;
            }
            this.musicEl.play().catch(() => {});
        }

        toggleMute() {
            this.muted = !this.muted;
            if (this.musicEl) this.musicEl.muted = this.muted;
            return this.muted;
        }

        throttle(key, minMs) {
            const now = performance.now();
            if (this.lastSfxTime[key] && now - this.lastSfxTime[key] < minMs) return false;
            this.lastSfxTime[key] = now;
            return true;
        }

        playClick(pitch = 520) {
            try {
                if (this.muted) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(pitch, ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, ctx.currentTime + 0.055);
                g.gain.setValueAtTime(0.14, ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065);
                osc.connect(g); g.connect(ctx.destination);
                osc.start(); osc.stop(ctx.currentTime + 0.07);
            } catch (e) {}
        }

        playDelete() {
            try {
                if (this.muted) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(340, ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.09);
                g.gain.setValueAtTime(0.12, ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.095);
                osc.connect(g); g.connect(ctx.destination);
                osc.start(); osc.stop(ctx.currentTime + 0.1);
            } catch (e) {}
        }

        playWeapon(partId) {
            try {
                if (this.muted || !this.throttle('wpn_' + partId, 55)) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const t = ctx.currentTime;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                if (partId === 'railgun') {
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(1400, t);
                    osc.frequency.exponentialRampToValueAtTime(85, t + 0.24);
                    g.gain.setValueAtTime(0.24, t);
                    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
                    osc.connect(g); g.connect(ctx.destination);
                    osc.start(); osc.stop(t + 0.26);
                } else if (partId === 'alien_plasma_cannon') {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(980, t);
                    osc.frequency.exponentialRampToValueAtTime(220, t + 0.14);
                    g.gain.setValueAtTime(0.18, t);
                    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
                    osc.connect(g); g.connect(ctx.destination);
                    osc.start(); osc.stop(t + 0.16);
                } else if (partId === 'minigun') {
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(210 + Math.random() * 60, t);
                    osc.frequency.exponentialRampToValueAtTime(65, t + 0.045);
                    g.gain.setValueAtTime(0.10, t);
                    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
                    osc.connect(g); g.connect(ctx.destination);
                    osc.start(); osc.stop(t + 0.055);
                } else if (partId === 'confetti_cannon' || partId === 'potato_cannon') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(420, t);
                    osc.frequency.exponentialRampToValueAtTime(95, t + 0.13);
                    g.gain.setValueAtTime(0.2, t);
                    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
                    osc.connect(g); g.connect(ctx.destination);
                    osc.start(); osc.stop(t + 0.15);
                } else {
                    // Tank cannon / missile / TNT / boxing glove
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(160, t);
                    osc.frequency.exponentialRampToValueAtTime(34, t + 0.22);
                    g.gain.setValueAtTime(0.25, t);
                    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
                    osc.connect(g); g.connect(ctx.destination);
                    osc.start(); osc.stop(t + 0.25);
                }
            } catch (e) {}
        }

        playExplosion(scale = 1) {
            try {
                if (this.muted || !this.throttle('exp', 90)) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const t = ctx.currentTime;
                const dur = 0.28 * Math.min(1.6, scale);
                const bufSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
                const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < bufSize; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.8);
                }
                const src = ctx.createBufferSource();
                src.buffer = buf;
                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(520, t);
                filter.frequency.exponentialRampToValueAtTime(70, t + dur);
                const g = ctx.createGain();
                g.gain.setValueAtTime(Math.min(0.32, 0.2 * scale), t);
                g.gain.exponentialRampToValueAtTime(0.001, t + dur);
                src.connect(filter); filter.connect(g); g.connect(ctx.destination);
                src.start();
            } catch (e) {}
        }

        playBreakPart() {
            try {
                if (this.muted || !this.throttle('brk', 60)) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const t = ctx.currentTime;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(280 + Math.random() * 180, t);
                osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
                g.gain.setValueAtTime(0.18, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
                osc.connect(g); g.connect(ctx.destination);
                osc.start(); osc.stop(t + 0.16);
            } catch (e) {}
        }

        playBoostTick() {
            try {
                if (this.muted || !this.throttle('boost', 110)) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const t = ctx.currentTime;
                const dur = 0.14;
                const bufSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
                const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
                const d = buf.getChannelData(0);
                for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
                const src = ctx.createBufferSource();
                src.buffer = buf;
                const flt = ctx.createBiquadFilter();
                flt.type = 'bandpass';
                flt.frequency.setValueAtTime(420, t);
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.08, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + dur);
                src.connect(flt); flt.connect(g); g.connect(ctx.destination);
                src.start();
            } catch (e) {}
        }

        playJump() {
            try {
                if (this.muted || !this.throttle('jmp', 150)) return;
                const ctx = this.ensure();
                if (!ctx) return;
                const t = ctx.currentTime;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(160, t);
                osc.frequency.exponentialRampToValueAtTime(640, t + 0.18);
                g.gain.setValueAtTime(0.2, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
                osc.connect(g); g.connect(ctx.destination);
                osc.start(); osc.stop(t + 0.21);
            } catch (e) {}
        }

        playHorn(idx = 0) {
            if (this.muted || !this.throttle('horn', 400)) return;
            const url = this.hornClips[idx % this.hornClips.length];
            const a = new Audio(url);
            a.volume = 0.35;
            a.play().catch(() => {});
        }
    }

    window.CC_AUDIO = new CCAudio();
})();
