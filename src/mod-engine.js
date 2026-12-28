// Live Mod Engine Bridge for Original Crazy Cars v1.3.2
// Hooks directly into original PlayCanvas Application, window.Vehicle, CcAccount,
// CcGameMode, and SceneManager so stock cars, coins, garage & original split-screen
// ALL keep working while adding:
//   1. Attach 54 custom parts directly onto any Stock Car
//   2. Build Brand-New Cars/Planes/Boats/Sleds/UFOs from scratch
//   3. Speed-scaled non-realistic arcade turning even at 1,500+ km/h
//   4. All weapons with real Newton's-3rd-law recoil for propulsion
//   5. Natural Car Destruction toggle & PvP Mode toggle (car keeps running with broken parts!)
//   6. 5 new maps with real collectable Crazy Cars coins/stars!

(function () {
    'use strict';

    const ATTACH_SCALE = 0.56;
    const DEFAULT_CAR_LENGTH = 2.8; // Exact length of original Crazy Cars Default Car in world units (5 grid cells * 0.56)
    const KEYBINDS_STORAGE_KEY = 'cc_orig_mod_keybinds_v2';
    const KEYBINDS_LEGACY_KEY = 'cc_orig_mod_keybinds_v1';
    const DEFAULT_KEYBINDS = {
        p1: {
            forward: 'KeyW', backward: 'KeyS', left: 'KeyA', right: 'KeyD',
            respawn: 'KeyR', horn: 'KeyH', garage: 'Escape',
            boost: 'ShiftLeft', fire: 'KeyF', jump: 'Space',
            pitchUp: 'KeyE', pitchDown: 'KeyQ', special: 'KeyG',
            camLeft: 'KeyJ', camRight: 'KeyU', camReset: 'KeyC'
        },
        p2: {
            forward: 'ArrowUp', backward: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
            respawn: 'Enter', horn: 'KeyN',
            boost: 'ShiftRight', fire: 'KeyM', jump: 'Comma',
            pitchUp: 'KeyI', pitchDown: 'KeyK', special: 'KeyL'
        },
        builder: {
            openBuilder: 'KeyB', hidePieces: 'KeyV',
            toolPlace: 'Digit1', toolDelete: 'Digit2', toolPaint: 'Digit3',
            toolOrbit: 'Digit4', toolConfig: 'Digit5',
            rotYaw: 'KeyR', rotPitch: 'KeyT', rotRoll: 'KeyY', mirror: 'KeyM'
        }
    };

    // Original PlayCanvas virtual key codes bridged from user's remapped P1/P2 keys!
    const ORIG_KEY_BRIDGE = [
        ['p1', 'forward', 87, 'KeyW'],       // pc.KEY_W
        ['p1', 'backward', 83, 'KeyS'],      // pc.KEY_S
        ['p1', 'left', 65, 'KeyA'],          // pc.KEY_A
        ['p1', 'right', 68, 'KeyD'],         // pc.KEY_D
        ['p1', 'respawn', 82, 'KeyR'],       // pc.KEY_R
        ['p1', 'horn', 72, 'KeyH'],          // pc.KEY_H
        ['p1', 'garage', 27, 'Escape'],      // pc.KEY_ESCAPE
        ['p1', 'jump', 32, 'Space'],         // pc.KEY_SPACE
        ['p2', 'forward', 38, 'ArrowUp'],    // pc.KEY_UP
        ['p2', 'backward', 40, 'ArrowDown'], // pc.KEY_DOWN
        ['p2', 'left', 37, 'ArrowLeft'],     // pc.KEY_LEFT
        ['p2', 'right', 39, 'ArrowRight'],   // pc.KEY_RIGHT
        ['p2', 'respawn', 13, 'Enter'],      // pc.KEY_ENTER
        ['p2', 'horn', 78, 'KeyN']           // pc.KEY_N
    ];

    function formatKeyCode(code) {
        if (!code) return 'Default';
        const map = {
            ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift',
            ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
            AltLeft: 'L-Alt', AltRight: 'R-Alt',
            MetaLeft: 'L-Cmd', MetaRight: 'R-Cmd',
            Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Bksp', CapsLock: 'Caps',
            Escape: 'Esc', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End',
            PageUp: 'PgUp', PageDown: 'PgDn',
            ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
            Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'",
            BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`',
            Minus: '-', Equal: '='
        };
        if (map[code]) return map[code];
        if (code.startsWith('Key')) return code.slice(3);
        if (code.startsWith('Digit')) return code.slice(5);
        if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
        return code;
    }

    class CCModEngine {
        constructor() {
            this.app = null;
            this.initialized = false;
            this.builderOpen = false;
            this.savedCameras = [];
            this.frozenVehicles = [];

            // Mod gameplay toggles
            this.naturalDestruction = false;
            this.pvpMode = false;
            this.hidePieces = false;
            this.pvpScores = [0, 0];

            // Mappable Keybinds for ALL keys (P1, P2, Original Game & Builder — persisted in localStorage)
            this.keybinds = this._loadKeybinds();
            this._keyboardHooked = false;

            // Sandbox Hacks!
            this.hacks = {
                infStars: false,
                infWrenches: false,
                godMode: false,
                rapidFire: false,
                flyMode: false,
                speedMult: 1,       // 1 | 2 | 5 | 10
                gravityMode: 'normal' // 'normal' | 'moon' | 'zerog'
            };

            // Player build configs (Attach-to-Stock, Brand-New Craft & Imported 3D Model saved per player!)
            this.playerConfigs = [
                {
                    mode: 'attach', // 'attach' | 'custom' | 'imported'
                    attachBlocks: JSON.parse(JSON.stringify(CC_PARTS.STOCK_ATTACH_PRESETS[0].blocks)),
                    customBlocks: JSON.parse(JSON.stringify(CC_PARTS.PRESETS[0].blocks)),
                    importBlocks: [],
                    importedModel: null
                },
                {
                    mode: 'attach',
                    attachBlocks: JSON.parse(JSON.stringify(CC_PARTS.STOCK_ATTACH_PRESETS[5].blocks)),
                    customBlocks: JSON.parse(JSON.stringify(CC_PARTS.PRESETS[6].blocks)),
                    importBlocks: [],
                    importedModel: null
                }
            ];

            // Tracked live original Vehicle script instances -> mod state
            this.vehicleMap = new Map(); // pc.Entity -> ModVehicleState
            this.orderedVehicles = [];   // [p0State, p1State]

            // Combat, Debris & Articulated Ragdoll Crash Dummies
            this.projectiles = [];
            this.debris = [];
            this.pendingDebris = [];
            this.ragdolls = [];
            this.pendingRagdolls = [];
            this.effects = [];
            this.keys = {};
            this._lastErrLog = 0;
            this.DEFAULT_CAR_LENGTH = DEFAULT_CAR_LENGTH;

            // Free 360 Driving Camera Orbit state (per viewport: 0 = 1P/Left, 1 = Right Split)
            this.camOrbit = [
                { active: false, yaw: 0, pitch: 18, dist: 6.2 },
                { active: false, yaw: 0, pitch: 18, dist: 6.2 }
            ];
            this.camDrag = { down: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0, slot: 0 };
            this._followHooked = false;
            this._deathTriggerHooked = false;
            this._popupTimer = 0;
        }

        boot() {
            const poll = setInterval(() => {
                const app = pc.Application.getApplication();
                if (!app || !app.root || !app.systems || !app.systems.rigidbody) return;
                clearInterval(poll);
                this._attachToApp(app);
            }, 150);
        }

        _attachToApp(app) {
            if (this.initialized) return;
            this.initialized = true;
            this.app = app;

            CC_BUILDER.init(app);

            CC_BUILDER.onBlueprintChanged = (blocks, mode) => {
                if (window.CC_MOD_UI) CC_MOD_UI.updateBuilderStats(blocks, mode);
            };
            CC_BUILDER.onSelectedBlockChanged = blk => {
                if (window.CC_MOD_UI) CC_MOD_UI.renderPartEditor(blk);
            };

            if (window.CC_MOD_UI) {
                CC_MOD_UI.init({
                    openBuilder: () => this.openBuilder(),
                    launchFromBuilder: () => this.closeBuilderAndApply(),
                    switchBuilderMode: m => this.switchBuilderMode(m),
                    switchBuilderPlayer: idx => this.switchBuilderPlayer(idx),
                    toggleDestruction: () => this.toggleDestruction(),
                    togglePvp: () => this.togglePvp(),
                    toggleHidePieces: () => this.toggleHidePieces(),
                    toggleSplitScreen: () => this.toggleSplitScreen(),
                    repairAll: () => this.repairAll(),
                    resetCamera: () => this.resetDrivingCamera()
                });
            }

            this._hookFollowCamera();
            this._hookDeathTrigger();
            this._hookOriginalKeyboard();
            this._bindDrivingCameraControls();
            this._bindKeys();
            this._suppressPopups();
            app.on('update', dt => {
                try {
                    this._update(dt);
                } catch (err) {
                    const now = performance.now();
                    if (now - this._lastErrLog > 3000) {
                        this._lastErrLog = now;
                        console.warn('[CCMod] Recovered from update error:', err);
                    }
                }
            });
        }

        // ==================== FULL ORIGINAL KEYBOARD REMAPPING BRIDGE ====================
        _hookOriginalKeyboard() {
            if (this._keyboardHooked) return;
            const kb = this.app && this.app.keyboard;
            if (!kb || !kb._handleKeyDown || !kb._handleKeyUp) return;
            this._keyboardHooked = true;

            const self = this;
            const origDown = kb._handleKeyDown.bind(kb);
            const origUp = kb._handleKeyUp.bind(kb);

            const makeSynthEvent = (origEv, virtKeyCode) => ({
                keyCode: virtKeyCode,
                charCode: 0,
                which: virtKeyCode,
                target: origEv.target,
                code: origEv.code,
                key: origEv.key,
                shiftKey: origEv.shiftKey,
                ctrlKey: origEv.ctrlKey,
                altKey: origEv.altKey,
                metaKey: origEv.metaKey,
                preventDefault: () => origEv.preventDefault(),
                stopPropagation: () => origEv.stopPropagation()
            });

            const translate = (origEv, fn) => {
                if (window.CC_KEY_CAPTURE_ACTIVE || self.builderOpen) return;
                if (origEv && origEv.target && (origEv.target.tagName === 'INPUT' || origEv.target.tagName === 'TEXTAREA')) return;
                const code = origEv && origEv.code;
                if (!code) { fn(origEv); return; }

                // 1. Collect all original PlayCanvas virtual keys whose CURRENT remapped binding matches `code`
                const mappedTargets = [];
                let isMovedDefault = false;
                for (let i = 0; i < ORIG_KEY_BRIDGE.length; i++) {
                    const [group, action, virtCode, defCode] = ORIG_KEY_BRIDGE[i];
                    const curCode = self.keybinds[group] && self.keybinds[group][action];
                    if (curCode === code) {
                        if (!mappedTargets.includes(virtCode)) mappedTargets.push(virtCode);
                    } else if (defCode === code) {
                        isMovedDefault = true;
                    }
                }

                if (mappedTargets.length > 0) {
                    for (const vc of mappedTargets) {
                        fn(makeSynthEvent(origEv, vc));
                    }
                    return;
                }
                // 2. If user remapped away from this default key, swallow the old default so it doesn't ghost-trigger!
                if (isMovedDefault) return;

                // 3. Pass all other keys through untouched
                fn(origEv);
            };

            // Re-attach wrapped handlers onto kb._element so browser listeners invoke our translator!
            const elem = kb._element;
            if (elem) kb.detach();
            kb._handleKeyDown = ev => translate(ev, origDown);
            kb._handleKeyUp = ev => translate(ev, origUp);
            kb._keyDownHandler = kb._handleKeyDown;
            kb._keyUpHandler = kb._handleKeyUp;
            if (elem) kb.attach(elem);
        }

        // ==================== GOD MODE & BOAT WATER IMMUNITY ====================
        _hookDeathTrigger() {
            if (this._deathTriggerHooked) return;
            const DT = (this.app.scripts && this.app.scripts.get('DeathTrigger'))
                || (pc.app && pc.app.scripts && pc.app.scripts.get('DeathTrigger'));
            if (!DT || !DT.prototype || !DT.prototype.onTriggerEnter) return;
            this._deathTriggerHooked = true;

            const self = this;
            const origEnter = DT.prototype.onTriggerEnter;
            DT.prototype.onTriggerEnter = function (otherEntity) {
                // God Mode saves you from water & ALL death triggers!
                if (self.hacks.godMode) return;
                // Also let buoyant boats & ultra-low-density foam craft sail in Fun Park & City water without exploding!
                if (otherEntity && self.vehicleMap.has(otherEntity)) {
                    const st = self.vehicleMap.get(otherEntity);
                    if (st && st.stats && (st.stats.effectiveBuoyancy >= 40 || st.stats.totalBuoyancy >= 40)) {
                        const wy = self._getWaterY();
                        if (otherEntity.getPosition().y > wy - 6.0) return;
                    }
                }
                return origEnter.call(this, otherEntity);
            };
        }

        _syncDeathTriggerEntities() {
            if (!this.app || !this.app.root) return;
            const disableDeath = !!this.hacks.godMode;
            const dts = this.app.root.find(e => e.script && e.script.DeathTrigger);
            for (const dtEnt of dts) {
                if (dtEnt.collision) {
                    dtEnt.collision.enabled = !disableDeath;
                }
            }
        }

        // ==================== FREE 360 ROTATING DRIVING CAMERA ====================
        _hookFollowCamera() {
            if (this._followHooked) return;
            const FC = pc.app && pc.app.scripts ? pc.app.scripts.get('FollowCamera') : null;
            const scriptType = FC || (this.app.scripts && this.app.scripts.get('FollowCamera'));
            if (!scriptType || !scriptType.prototype || !scriptType.prototype.updatePose) return;
            this._followHooked = true;

            const self = this;
            const origUpdatePose = scriptType.prototype.updatePose;
            scriptType.prototype.updatePose = function (dt) {
                const car = this.carEntity;
                if (!car || car._destroyed || self.builderOpen) {
                    return origUpdatePose.call(this, dt);
                }
                // Determine viewport slot (0 = main / left split, 1 = right split)
                const camComp = this.entity && this.entity.camera;
                const slot = (camComp && camComp.rect && camComp.rect.x >= 0.45) ? 1 : 0;
                const orb = self.camOrbit[slot];

                if (!orb || !orb.active) {
                    return origUpdatePose.call(this, dt);
                }

                try {
                    // Compute smooth 360 orbit camera centered on the car!
                    // Base heading follows car's forward (+Z on Default Car), plus player's free yaw & pitch!
                    const carPos = car.getPosition();
                    if (!isFinite(carPos.x) || !isFinite(carPos.y) || !isFinite(carPos.z)) {
                        return origUpdatePose.call(this, dt);
                    }
                    const carFwd = car.forward.clone().mulScalar(-1);
                    const baseYaw = Math.atan2(-carFwd.x, -carFwd.z) * (180 / Math.PI);
                    const totalYawRad = (baseYaw + orb.yaw) * (Math.PI / 180);
                    const pitchRad = pc.math.clamp(orb.pitch, -12, 78) * (Math.PI / 180);
                    const dist = pc.math.clamp(orb.dist, 3.2, 26);

                    // Offset behind & around car
                    const ox = Math.sin(totalYawRad) * Math.cos(pitchRad) * dist;
                    const oy = Math.sin(pitchRad) * dist + 1.5;
                    const oz = Math.cos(totalYawRad) * Math.cos(pitchRad) * dist;

                    const desiredPos = new pc.Vec3(carPos.x + ox, carPos.y + oy, carPos.z + oz);
                    const waterY = self._getWaterY();
                    if (desiredPos.y < waterY + 0.8) desiredPos.y = waterY + 0.8;

                    const curPos = this.entity.getPosition();
                    curPos.lerp(curPos, desiredPos, Math.min(1, Math.max(0.016, dt || 0.016) * 16));
                    this.entity.setPosition(curPos);
                    this.entity.lookAt(carPos.x, carPos.y + 1.25, carPos.z);
                } catch (e) {
                    return origUpdatePose.call(this, dt);
                }
            };
        }

        _bindDrivingCameraControls() {
            const canvas = this.app.graphicsDevice.canvas;
            if (!canvas) return;

            canvas.addEventListener('contextmenu', e => {
                if (!this.builderOpen) e.preventDefault();
            });

            canvas.addEventListener('pointerdown', e => {
                if (this.builderOpen) return;
                const rect = canvas.getBoundingClientRect();
                const is2P = this.orderedVehicles.length >= 2;
                const slot = (is2P && (e.clientX - rect.left) > rect.width * 0.5) ? 1 : 0;
                this.camDrag = {
                    down: true, moved: false,
                    startX: e.clientX, startY: e.clientY,
                    lastX: e.clientX, lastY: e.clientY,
                    slot
                };
            });

            window.addEventListener('pointermove', e => {
                if (this.builderOpen || !this.camDrag.down) return;
                const dx = e.clientX - this.camDrag.lastX;
                const dy = e.clientY - this.camDrag.lastY;
                if (!this.camDrag.moved && Math.hypot(e.clientX - this.camDrag.startX, e.clientY - this.camDrag.startY) > 6) {
                    this.camDrag.moved = true;
                }
                if (this.camDrag.moved) {
                    const orb = this.camOrbit[this.camDrag.slot];
                    orb.active = true;
                    orb.yaw -= dx * 0.42;
                    orb.pitch = pc.math.clamp(orb.pitch + dy * 0.32, -12, 78);
                }
                this.camDrag.lastX = e.clientX;
                this.camDrag.lastY = e.clientY;
            });

            window.addEventListener('pointerup', () => {
                this.camDrag.down = false;
            });

            // Double-click canvas to snap camera smoothly back behind car!
            canvas.addEventListener('dblclick', () => {
                if (!this.builderOpen) this.resetDrivingCamera();
            });

            // Scroll wheel zooms driving camera!
            canvas.addEventListener('wheel', e => {
                if (this.builderOpen) return;
                const rect = canvas.getBoundingClientRect();
                const is2P = this.orderedVehicles.length >= 2;
                const slot = (is2P && (e.clientX - rect.left) > rect.width * 0.5) ? 1 : 0;
                const orb = this.camOrbit[slot];
                orb.active = true;
                orb.dist = pc.math.clamp(orb.dist + e.deltaY * 0.008, 3.2, 26);
            }, { passive: true });
        }

        resetDrivingCamera() {
            for (const o of this.camOrbit) {
                o.active = false;
                o.yaw = 0;
                o.pitch = 18;
                o.dist = 6.2;
            }
        }

        _getWaterY() {
            if (this._cachedWaterEnt && !this._cachedWaterEnt._destroyed && this._cachedWaterEnt.enabled) {
                return this._cachedWaterEnt.getPosition().y;
            }
            try {
                const ws = this.app.root.find(e => e.enabled && e.script && e.script.effectSimpleWater);
                if (ws && ws.length) {
                    // Pick the main ocean/river surface plane (highest valid water plane)
                    let best = ws[0];
                    for (const w of ws) {
                        if (w.getPosition().y > best.getPosition().y && w.getPosition().y < 5) best = w;
                    }
                    this._cachedWaterEnt = best;
                    return best.getPosition().y;
                }
            } catch (e) {}
            return -14.5;
        }

        // ==================== AUTO-HIDE ALL ANNOYING POPUPS ====================
        _suppressPopups() {
            if (!this.app || !this.app.root) return;
            const alwaysHideNames = new Set([
                'Rewarded ad display',
                'FocusOverlay',
                'Simple Tutorial Box',
                'InputTutorialMenu',
                'LootBoxRewardMenu',
                'Mobile HUD'
            ]);

            this.app.root.find(e => {
                if (!e || !e.enabled) return false;
                if (alwaysHideNames.has(e.name)) {
                    e.enabled = false;
                }
                return false;
            });
        }

        // ==================== DISCOVER & INSTRUMENT LIVE ORIGINAL VEHICLES ====================
        _syncLiveVehicles() {
            const found = this.app.root.findByTag('playerCar');
            const aliveFound = new Set();

            // First identify strictly ALIVE player cars (original game keeps dead exploding cars around for 3s!)
            const candidates = [];
            for (let i = 0; i < found.length; i++) {
                const ent = found[i];
                if (!ent || ent._destroyed || !ent.enabled || !ent.rigidbody) continue;
                const vehScript = ent.script && (ent.script.vehicle || ent.script.get('vehicle'));
                if (!vehScript) continue;
                // Original Vehicle sets isAlive = false immediately on kill/respawn!
                if (vehScript.isAlive === false) continue;
                aliveFound.add(ent);
                candidates.push({ ent, vehScript });
            }

            // Immediately detach & release any destroyed OR dead/exploding vehicles so P1/P2 slots stay clean!
            for (const [ent, st] of this.vehicleMap.entries()) {
                if (!ent || ent._destroyed || !aliveFound.has(ent)) {
                    // If the vehicle just died/exploded, scatter its attached mod parts cleanly and free its slot!
                    if (st.attachRoot && !st.attachRoot._destroyed) {
                        st.attachRoot.destroy();
                    }
                    this.vehicleMap.delete(ent);
                }
            }

            // Register newly spawned ALIVE original playerCars (works for 1P, 2P Split-Screen & respawns!)
            candidates.forEach(({ ent, vehScript }, idx) => {
                let st = this.vehicleMap.get(ent);
                if (!st) {
                    const playerIndex = this._assignPlayerIndex(vehScript, idx);
                    st = this._createVehicleState(ent, vehScript, playerIndex);
                    this.vehicleMap.set(ent, st);
                    this._applyConfigToVehicle(st);
                } else {
                    // Keep playerIndex synced with authoritative localId once replicated
                    const authId = this._getAuthoritativePlayerIndex(vehScript);
                    if (authId !== null && st.playerIndex !== authId) {
                        st.playerIndex = authId;
                        this._applyConfigToVehicle(st);
                    }
                    // If player switched stock car body in original Garage, refresh stock visibility & parts!
                    if (st.lastBodyRef !== vehScript._body) {
                        st.lastBodyRef = vehScript._body;
                        this._syncStockVisibilityAndParts(st);
                    }
                }
            });

            this.orderedVehicles = [...this.vehicleMap.values()].sort((a, b) => a.playerIndex - b.playerIndex);
            if (window.CC_MOD_UI) CC_MOD_UI.syncSplitState(this.orderedVehicles.length >= 2);
        }

        _getAuthoritativePlayerIndex(vehScript) {
            try {
                const ps = vehScript && (vehScript.playerState || (vehScript._playerState && vehScript._playerState.value));
                if (ps && typeof ps.localId === 'number' && ps.localId >= 0 && ps.localId <= 1) {
                    return ps.localId;
                }
            } catch (e) {}
            return null;
        }

        _assignPlayerIndex(vehScript, fallbackIdx) {
            const auth = this._getAuthoritativePlayerIndex(vehScript);
            if (auth !== null) return auth;
            const used = new Set([...this.vehicleMap.values()].map(s => s.playerIndex));
            if (!used.has(0)) return 0;
            if (!used.has(1)) return 1;
            return fallbackIdx % 2;
        }

        _createVehicleState(ent, vehScript, playerIndex) {
            // Uncap original Crazy Cars speedLimits so cars can go RIDICULOUSLY fast (1500+ km/h!)
            if (vehScript.speedLimits) {
                vehScript.speedLimits.x = -350;
                vehScript.speedLimits.y = 2600;
            }
            // Enable Ammo CCD so 1500 km/h rides never tunnel through maps!
            try {
                const body = ent.rigidbody.body;
                if (body) {
                    body.setActivationState(pc.RIGIDBODY_DISABLE_DEACTIVATION);
                    body.setCcdMotionThreshold(0.5);
                    body.setCcdSweptSphereRadius(0.65);
                }
            } catch (e) {}

            // Create attachment root rotated 180 deg Y (original Default Car faces +Z, our builder parts face -Z!)
            const attachRoot = new pc.Entity('CCModAttachRoot');
            attachRoot.setLocalEulerAngles(0, 180, 0);
            attachRoot.setLocalScale(ATTACH_SCALE, ATTACH_SCALE, ATTACH_SCALE);
            attachRoot.setLocalPosition(0, 0.42, 0);
            ent.addChild(attachRoot);

            const st = {
                playerIndex,
                entity: ent,
                veh: vehScript,
                attachRoot,
                lastBodyRef: vehScript._body,
                baseRbMass: (ent.rigidbody && ent.rigidbody.mass) || 200,
                appliedRbMass: (ent.rigidbody && ent.rigidbody.mass) || 200,
                baseWheelParams: null,
                baseWheelGeo: null,
                origColliders: null,
                autoColliderEnt: null,
                importVisualEnt: null,
                blocks: [],       // active attached/custom/imported parts
                stockParts: [],   // original stock car detachable cosmetic parts (spoilers, bumpers, etc.)
                stats: {},
                prevVel: new pc.Vec3(),
                damageCooldown: 0.8,
                jumpCooldown: 0,
                steerSmoothed: 0,
                inWater: false,
                boostActive: false,
                fireActive: false,
                koCooldown: 0,
                initialCount: 1
            };

            // Bind contact listener for Natural Destruction & PvP ramming!
            if (ent.collision) {
                ent.collision.on('contact', result => this._onVehicleContact(st, result));
            }
            return st;
        }

        _syncStockVisibilityAndParts(st) {
            const cfg = this.playerConfigs[st.playerIndex];
            const hideStock = cfg.mode === 'custom' || cfg.mode === 'imported';

            // Hide/show original stock car visual body & wheels cleanly by entity name!
            const bodyRoot = st.entity.findByName('Body root') || st.veh._bodyRoot;
            if (bodyRoot) bodyRoot.enabled = !hideStock;
            const wheelsNode = st.entity.findByName('Wheels');
            if (wheelsNode) wheelsNode.enabled = !hideStock;
            // Also toggle any render components under Body root directly in case original script re-enables parent
            if (bodyRoot) {
                const rcs = bodyRoot.findComponents('render');
                for (const rc of rcs) rc.enabled = !hideStock;
            }

            // Collect detachable stock cosmetic parts for Natural Destruction / PvP on stock cars!
            st.stockParts = [];
            if (!hideStock && st.veh._body && Array.isArray(st.veh._body.parts)) {
                for (const p of st.veh._body.parts) {
                    if (p && p.entity && !p.entity._destroyed) {
                        p.entity.enabled = true;
                        st.stockParts.push({
                            entity: p.entity,
                            hp: 85,
                            maxHp: 85,
                            broken: false
                        });
                    }
                }
            }
        }

        _applyConfigToVehicle(st) {
            if (!st || !st.entity || st.entity._destroyed) return;
            const cfg = this.playerConfigs[st.playerIndex];
            const activeList = cfg.mode === 'custom'
                ? cfg.customBlocks
                : (cfg.mode === 'imported' ? cfg.importBlocks : cfg.attachBlocks);

            // Clear old mounted part meshes & imported model
            while (st.attachRoot.children.length) {
                st.attachRoot.children[0].destroy();
            }
            st.importVisualEnt = null;
            st.blocks = [];

            // Mount imported 3D model body if in Imported Model mode!
            if (cfg.mode === 'imported' && cfg.importedModel && cfg.importedModel.data && window.CC_IMPORTER) {
                const modEnt = CC_IMPORTER.buildModelEntity(cfg.importedModel.data, cfg.importedModel);
                if (modEnt) {
                    st.attachRoot.addChild(modEnt);
                    st.importVisualEnt = modEnt;
                }
            }

            // Center offset for Brand-New Custom Craft so it sits nicely over the vehicle root
            let cx = 0, minY = 0, cz = 0;
            if (cfg.mode === 'custom' && activeList.length) {
                minY = 999;
                for (const b of activeList) {
                    cx += b.x; cz += b.z;
                    if (b.y < minY) minY = b.y;
                }
                cx /= activeList.length;
                cz /= activeList.length;
            }

            for (let i = 0; i < activeList.length; i++) {
                const raw = activeList[i];
                const baseDef = CC_PARTS.PARTS[raw.id] || CC_PARTS.PARTS.chassis_block;
                // Merge per-part custom edited properties (power, recoil, fireRate, lift, buoyancy, hp, mass, seatbelt, etc.!)
                const effDef = raw.props ? Object.assign({}, baseDef, raw.props) : baseDef;
                const vis = CC_PARTS.buildPartVisual(raw.id, raw.color || baseDef.defaultColor, false);
                const lx = raw.x - cx;
                const ly = cfg.mode === 'custom' ? (raw.y - minY) : raw.y;
                const lz = raw.z - cz;
                const rot = raw.rot ? raw.rot.slice() : [0, 0, 0];
                vis.setLocalPosition(lx, ly, lz);
                vis.setLocalEulerAngles(rot[0], rot[1], rot[2]);
                st.attachRoot.addChild(vis);

                st.blocks.push({
                    uid: i,
                    id: raw.id,
                    color: raw.color || baseDef.defaultColor,
                    def: effDef,
                    lx, ly, lz,
                    rot,
                    hp: effDef.hp || 90,
                    maxHp: effDef.hp || 90,
                    vis,
                    renders: vis.findComponents('render'),
                    fireTimer: Math.random() * 0.1,
                    toggledOn: false,
                    _prevKeyDown: false,
                    dummyEjected: false,
                    dummyWobble: { p: 0, r: 0, vp: 0, vr: 0 },
                    broken: false
                });
            }

            this._syncStockVisibilityAndParts(st);
            this._applyPieceVisibility(st);
            st.initialCount = Math.max(1, st.blocks.length + (cfg.mode === 'attach' ? Math.max(1, st.stockParts.length) : 0));
            this._recalcStats(st);
            this._syncImportedColliderAndWheels(st);
            st.damageCooldown = 0.6;
        }

        // ==================== IMPORTED CAR AUTO-COLLIDER & WHEEL PLACEMENT SYNC ====================
        _syncImportedColliderAndWheels(st) {
            try {
                if (!st || !st.entity || st.entity._destroyed) return;
                const cfg = this.playerConfigs[st.playerIndex];
                const isImported = cfg.mode === 'imported' && cfg.importedModel && cfg.importedModel.data && window.CC_IMPORTER;

                // Snapshot original compound child colliders once
                if (!st.origColliders) {
                    st.origColliders = st.entity.children.filter(ch => ch && ch.name === 'Collider' && ch.collision);
                }

                // Snapshot original btRaycastVehicle wheel geometry once ammoVehicle is ready
                const av = st.veh && st.veh.ammoVehicle;
                if (av && av.getNumWheels && !st.baseWheelGeo) {
                    const nw = av.getNumWheels();
                    if (nw > 0) {
                        st.baseWheelGeo = [];
                        for (let i = 0; i < nw; i++) {
                            const wi = av.getWheelInfo(i);
                            const cp = wi.get_m_chassisConnectionPointCS();
                            st.baseWheelGeo.push({
                                x: cp.x(), y: cp.y(), z: cp.z(),
                                radius: wi.get_m_wheelsRadius(),
                                restLen: wi.get_m_suspensionRestLength1()
                            });
                        }
                    }
                }

                if (isImported) {
                    // 1. Compute wheel-safe auto-generated collider from imported mesh + placed wheel blocks!
                    const col = CC_IMPORTER.computeWheelSafeCollider(cfg.importedModel.data, cfg.importedModel, cfg.importBlocks);
                    // Convert Builder coords -> Default Car local space (attachRoot is pos(0,0.42,0), rot(0,180,0), scale 0.56)
                    const cx = -col.center[0] * ATTACH_SCALE;
                    const cy = 0.42 + col.center[1] * ATTACH_SCALE;
                    const cz = -col.center[2] * ATTACH_SCALE;
                    const hx = pc.math.clamp(col.halfExtents[0] * ATTACH_SCALE, 0.35, 4.2);
                    const hy = pc.math.clamp(col.halfExtents[1] * ATTACH_SCALE, 0.25, 2.8);
                    const hz = pc.math.clamp(col.halfExtents[2] * ATTACH_SCALE, 0.55, 5.8);

                    // Create new CCModAutoCollider FIRST (so compound parent never hits 0 child shapes!)
                    const oldAuto = st.autoColliderEnt;
                    const newAuto = new pc.Entity('CCModAutoCollider');
                    newAuto.setLocalPosition(cx, cy, cz);
                    newAuto.addComponent('collision', { type: 'box', halfExtents: new pc.Vec3(hx, hy, hz) });
                    st.entity.addChild(newAuto);
                    st.autoColliderEnt = newAuto;

                    // Now safely disable original stock capsules & destroy previous auto-collider
                    for (const oc of st.origColliders) {
                        if (oc && !oc._destroyed && oc.collision) oc.collision.enabled = false;
                    }
                    if (oldAuto && !oldAuto._destroyed) oldAuto.destroy();

                    // 2. Map player-placed Wheel blocks to btRaycastVehicle physics wheels!
                    if (av && av.getNumWheels && st.baseWheelGeo) {
                        const wheelBlocks = st.blocks.filter(b => !b.broken && b.def && b.def.wheel);
                        if (wheelBlocks.length >= 2) {
                            const wPts = wheelBlocks.map(b => ({
                                x: -b.lx * ATTACH_SCALE,
                                y: 0.42 + b.ly * ATTACH_SCALE,
                                z: -b.lz * ATTACH_SCALE,
                                r: pc.math.clamp((b.def.wheelRadius || 0.56) * ATTACH_SCALE * 0.92, 0.22, 0.72)
                            }));
                            // Compute target corners: 0=FL (+x,+z), 1=FR (-x,+z), 2=RL (+x,-z), 3=RR (-x,-z)
                            const corners = [
                                [1, 1], [-1, 1], [1, -1], [-1, -1]
                            ];
                            const nw = Math.min(4, av.getNumWheels());
                            for (let i = 0; i < nw; i++) {
                                const [sx, sz] = corners[i];
                                let best = wPts[0], bestScore = -1e9;
                                for (const wp of wPts) {
                                    const sc = wp.x * sx * 1.15 + wp.z * sz;
                                    if (sc > bestScore) { bestScore = sc; best = wp; }
                                }
                                // Ensure left/right separation if user placed 2 inline center wheels
                                let wx = best.x;
                                if (Math.abs(wx) < 0.18) wx = sx * 0.42;
                                const wi = av.getWheelInfo(i);
                                wi.get_m_chassisConnectionPointCS().setValue(wx, best.y + 0.12, best.z);
                                wi.set_m_wheelsRadius(best.r);
                                wi.set_m_suspensionRestLength1(0.24);
                            }
                            if (av.resetSuspension) av.resetSuspension();
                        } else {
                            // Restore default wheel points until user places wheel blocks
                            this._restoreBaseWheels(st);
                        }
                    }
                } else {
                    // Restore original stock colliders FIRST, then remove auto-collider!
                    for (const oc of st.origColliders) {
                        if (oc && !oc._destroyed && oc.collision) oc.collision.enabled = true;
                    }
                    if (st.autoColliderEnt && !st.autoColliderEnt._destroyed) {
                        st.autoColliderEnt.destroy();
                    }
                    st.autoColliderEnt = null;
                    this._restoreBaseWheels(st);
                }
            } catch (e) {}
        }

        _restoreBaseWheels(st) {
            try {
                const av = st.veh && st.veh.ammoVehicle;
                if (!av || !st.baseWheelGeo) return;
                const nw = Math.min(av.getNumWheels(), st.baseWheelGeo.length);
                for (let i = 0; i < nw; i++) {
                    const g = st.baseWheelGeo[i];
                    const wi = av.getWheelInfo(i);
                    wi.get_m_chassisConnectionPointCS().setValue(g.x, g.y, g.z);
                    wi.set_m_wheelsRadius(g.radius);
                    wi.set_m_suspensionRestLength1(g.restLen);
                }
                if (av.resetSuspension) av.resetSuspension();
            } catch (e) {}
        }

        _applyPieceVisibility(st) {
            if (!st || !st.blocks) return;
            for (const b of st.blocks) {
                if (!b.vis || b.vis._destroyed) continue;
                const hide = b.broken || this.hidePieces || !!(b.def && b.def.hidden);
                const rcs = b.renders || b.vis.findComponents('render');
                for (const rc of rcs) rc.enabled = !hide;
                if (hide && b.vis._animParts && b.vis._animParts.flames) {
                    for (const f of b.vis._animParts.flames) f.enabled = false;
                }
            }
        }

        toggleHidePieces() {
            this.hidePieces = !this.hidePieces;
            for (const st of this.orderedVehicles) this._applyPieceVisibility(st);
            if (window.CC_MOD_UI) CC_MOD_UI.syncToggles();
            CC_AUDIO.playClick(this.hidePieces ? 480 : 720);
        }

        _recalcStats(st) {
            const cfg = this.playerConfigs[st.playerIndex];
            const isAttach = cfg.mode === 'attach';
            const stockMass = isAttach ? 12 : 0;
            let mass = stockMass;
            let blocksMass = 0;
            let sx = 0, sy = isAttach ? 0.4 * stockMass : 0, sz = 0;
            let wheels = isAttach ? 4 : 0, extraWheelPower = 0, extraWheelGrip = 0;
            let sleds = 0, sledDrive = 0, sledGlide = 0;
            let wingLift = 0, tailStab = 0, controlAuth = 0;
            let gyro = 0, downforce = 0, gripBonus = 0;
            let antiGrav = 0, balloonLift = 0, sailPower = 0, totalBuoyancy = 0, effectiveBuoyancy = 0;
            let ramPower = 0, activeParts = 0, activeStock = 0;

            for (const b of st.blocks) {
                if (b.broken) continue;
                activeParts++;
                const d = b.def;
                const bm = Math.max(0.05, d.mass || 1);
                mass += bm;
                blocksMass += bm;
                sx += b.lx * bm;
                sy += b.ly * bm;
                sz += b.lz * bm;
                if (d.wheel) { wheels++; extraWheelPower += (d.wheelPower || 40); extraWheelGrip += (d.wheelGrip || 1.0); }
                if (d.sled) { sleds++; sledDrive += d.sledDrive || 22; sledGlide += d.sledGlide || 1.2; }
                if (d.wing) { wingLift += d.wingLift || 2.0; controlAuth += d.controlAuthority || 0.6; }
                if (d.tailFin) tailStab += d.yawStability || 1.4;
                if (d.gyroPower) gyro += d.gyroPower;
                if (d.downforce) downforce += d.downforce;
                if (d.gripBonus) gripBonus += d.gripBonus;
                if (d.antiGrav) antiGrav += d.antiGrav;
                if (d.balloonLift) balloonLift += d.balloonLift;
                if (d.sailPower) sailPower += d.sailPower;
                if (d.buoyancy) totalBuoyancy += d.buoyancy;
                const natFloat = bm < 1.0 ? (1.0 - bm) * 34 : (bm > 1.5 ? -(bm - 1.5) * 14 : 0);
                effectiveBuoyancy += (d.buoyancy || 0) + natFloat;
                if (d.ramDamage) ramPower += d.ramDamage;
            }
            for (const sp of st.stockParts) {
                if (!sp.broken) activeStock++;
            }

            const totalMass = Math.max(1.0, mass);
            const refMass = isAttach ? 18 : 12;
            const massRatio = pc.math.clamp(totalMass / refMass, 0.22, 10.0);
            const avgDensity = activeParts > 0 ? blocksMass / activeParts : 1.0;
            const comX = sx / totalMass;
            const comY = sy / totalMass;
            const comZ = sz / totalMass;
            // Normalized mass divisor: matches default feel at mass=18, makes low-density super snappy & high-density genuinely heavy!
            const massDiv = Math.max(1.15, 4.49 * Math.pow(totalMass / 18, 0.75));

            st.stats = {
                mass: totalMass,
                blocksMass,
                massRatio,
                massDiv,
                avgDensity,
                comX, comY, comZ,
                wheels, extraWheelPower, extraWheelGrip,
                sleds, sledDrive, sledGlide: sleds > 0 ? sledGlide / sleds : 0,
                wingLift, tailStab, controlAuth, gyro, downforce, gripBonus,
                antiGrav: Math.min(1.35, antiGrav),
                balloonLift, sailPower, totalBuoyancy, effectiveBuoyancy, ramPower,
                activeParts, activeStock,
                totalIntact: activeParts + (isAttach ? activeStock : 0)
            };

            this._syncPhysicsMass(st);
        }

        _syncPhysicsMass(st, force = false) {
            let inertia = null;
            try {
                if (!st || !st.entity || st.entity._destroyed || !st.entity.enabled) return;
                if (!st.veh || st.veh.isAlive === false) return;
                const rb = st.entity.rigidbody;
                const body = rb && rb.enabled && rb.body;
                if (!rb || !body || typeof Ammo === 'undefined') return;
                const ratio = pc.math.clamp(st.stats.massRatio || 1, 0.22, 10.0);
                const targetMass = Math.max(40, (st.baseRbMass || 200) * ratio);
                if (!isFinite(targetMass) || targetMass <= 0) return;
                if (!force && Math.abs((st.appliedRbMass || 0) - targetMass) < 1 && st.baseWheelParams) return;
                st.appliedRbMass = targetMass;

                // Update Ammo.js body mass & inertia IN-PLACE (keeps btRaycastVehicle attached cleanly!)
                inertia = new Ammo.btVector3(0, 0, 0);
                body.getCollisionShape().calculateLocalInertia(targetMass, inertia);
                body.setMassProps(targetMass, inertia);
                body.updateInertiaTensor();
                rb._mass = targetMass;

                // Scale wheel suspension proportionally so dense heavy builds squat visibly without bottoming out,
                // and ultra-light builds stay nimble without spring-exploding!
                const av = st.veh && st.veh.ammoVehicle;
                if (av && av.getNumWheels) {
                    const nw = av.getNumWheels();
                    if (!st.baseWheelParams && nw > 0) {
                        st.baseWheelParams = [];
                        for (let i = 0; i < nw; i++) {
                            const wi = av.getWheelInfo(i);
                            st.baseWheelParams.push({
                                stiff: wi.get_m_suspensionStiffness(),
                                comp: wi.get_m_wheelsDampingCompression(),
                                relax: wi.get_m_wheelsDampingRelaxation(),
                                maxF: wi.get_m_maxSuspensionForce ? wi.get_m_maxSuspensionForce() : 6000
                            });
                        }
                    }
                    if (st.baseWheelParams) {
                        const stiffScale = Math.pow(ratio, 0.78);
                        const dampScale = Math.pow(ratio, 0.62);
                        for (let i = 0; i < Math.min(nw, st.baseWheelParams.length); i++) {
                            const wi = av.getWheelInfo(i);
                            const bp = st.baseWheelParams[i];
                            wi.set_m_suspensionStiffness(bp.stiff * stiffScale);
                            wi.set_m_wheelsDampingCompression(bp.comp * dampScale);
                            wi.set_m_wheelsDampingRelaxation(bp.relax * dampScale);
                            if (wi.set_m_maxSuspensionForce) wi.set_m_maxSuspensionForce(bp.maxF * Math.max(1, ratio * 1.15));
                        }
                    }
                }
            } catch (e) {} finally {
                if (inertia) { try { Ammo.destroy(inertia); } catch (e) {} }
            }
        }

        // ==================== NATURAL DESTRUCTION & PVP DAMAGE ====================
        _onVehicleContact(st, result) {
            try {
                if (this.builderOpen || !st || st.damageCooldown > 0) return;
                if (!st.entity || st.entity._destroyed || !st.entity.rigidbody || !st.entity.rigidbody.body) return;
                if (!st.veh || st.veh.isAlive === false) return;
                const other = result && result.other;
                if (!other || other._destroyed) return;

                const otherSt = this.vehicleMap.get(other);
                const myVel = st.entity.rigidbody.linearVelocity;
                const otherVel = (other.rigidbody && other.rigidbody.body) ? other.rigidbody.linearVelocity : pc.Vec3.ZERO;
                if (!myVel || !isFinite(myVel.x) || !isFinite(myVel.y) || !isFinite(myVel.z)) return;
                const relSpeed = myVel.clone().sub(otherVel).length();
                if (!isFinite(relSpeed)) return;
                const pt = (result.contacts && result.contacts[0]) ? result.contacts[0].point : st.entity.getPosition();
                const myMassFactor = Math.pow(st.stats.massRatio || 1, 0.75);

                // High-density kinetic smash on dynamic map props (bowling pins, cones, soccer ball, crates!)
                if (!otherSt && other.rigidbody && other.rigidbody.body && other.rigidbody.type === 'dynamic' && relSpeed > 6 && myMassFactor > 1.15) {
                    const pushDir = other.getPosition().clone().sub(st.entity.getPosition());
                    if (pushDir.lengthSq() > 1e-4) {
                        pushDir.normalize();
                        pushDir.y += 0.25;
                        const ov = other.rigidbody.linearVelocity.clone();
                        ov.add(pushDir.mulScalar(Math.min(65, relSpeed * 0.45 * (myMassFactor - 1))));
                        if (isFinite(ov.x) && isFinite(ov.y) && isFinite(ov.z)) {
                            other.rigidbody.linearVelocity = ov;
                        }
                    }
                }

                // PvP Ramming Damage & Momentum Knockback (denser/heavier builds crush lighter ones!)
                if (otherSt && this.pvpMode && relSpeed > 12) {
                    const dmg = (relSpeed * 1.6 + (st.stats.ramPower || 0)) * myMassFactor;
                    this._applyDamage(otherSt, pt, dmg, st, true);
                }

                // Natural Destruction on Hard Crash!
                if (this.naturalDestruction && relSpeed > 23) {
                    const normal = (result.contacts && result.contacts[0]) ? result.contacts[0].normal : pc.Vec3.UP;
                    const slam = Math.abs(myVel.clone().sub(otherVel).dot(normal));
                    if (slam > 20) {
                        this._applyDamage(st, pt, (slam - 18) * 3.6, otherSt || null, false);
                    }
                }
            } catch (e) {}
        }

        _applyDamage(st, worldPt, damage, attackerSt, isPvp) {
            if (this.hacks.godMode) return;
            if (!st || !st.entity || st.entity._destroyed || !st.veh || st.veh.isAlive === false || damage < 8) return;
            let brokeAny = false;

            // 1. Damage closest attached/custom blocks (denser blocks resist impact damage better, ultra-light blocks are more brittle!)
            const liveBlocks = st.blocks.filter(b => !b.broken && (!b.def.isCore || isPvp));
            if (liveBlocks.length) {
                liveBlocks.sort((a, b) => a.vis.getPosition().distance(worldPt) - b.vis.getPosition().distance(worldPt));
                const maxHits = damage > 70 ? 3 : (damage > 35 ? 2 : 1);
                for (let i = 0; i < Math.min(maxHits, liveBlocks.length); i++) {
                    const blk = liveBlocks[i];
                    const dist = blk.vis.getPosition().distance(worldPt);
                    if (dist > 4.5 && i > 0) break;
                    const densityResist = 1 / Math.pow(pc.math.clamp(blk.def.mass || 1, 0.25, 25), 0.28);
                    const resist = ((!isPvp && blk.def.ramDamage) ? 0.25 : 1.0) * densityResist;
                    blk.hp -= (damage / (1 + dist * 0.4)) * resist;
                    if (blk.hp <= 0) {
                        this._breakAttachedBlock(st, blk, worldPt, attackerSt);
                        brokeAny = true;
                    }
                }
            }

            // 2. Also break original stock car cosmetic parts (spoilers, bumpers, exhausts, engines!) so even stock cars break apart while running!
            const liveStock = st.stockParts.filter(p => !p.broken);
            if (liveStock.length && (!liveBlocks.length || damage > 45)) {
                liveStock.sort((a, b) => a.entity.getPosition().distance(worldPt) - b.entity.getPosition().distance(worldPt));
                const sp = liveStock[0];
                sp.hp -= damage;
                if (sp.hp <= 0) {
                    sp.broken = true;
                    const wp = sp.entity.getPosition().clone();
                    const wr = sp.entity.getRotation().clone();
                    sp.entity.enabled = false;
                    this._spawnStockDebris(wp, wr, st.entity.rigidbody.linearVelocity, worldPt);
                    brokeAny = true;
                }
            }

            if (brokeAny) {
                st.damageCooldown = 0.22;
                this._recalcStats(st);
                // Check PvP KO!
                if (isPvp && attackerSt && attackerSt !== st && st.koCooldown <= 0) {
                    const cfg = this.playerConfigs[st.playerIndex];
                    const coreBroken = cfg.mode === 'custom' && st.blocks.some(b => b.def.isCore && b.broken);
                    const ratio = st.stats.totalIntact / Math.max(1, st.initialCount);
                    if (coreBroken || (st.initialCount >= 3 && ratio <= 0.2)) {
                        st.koCooldown = 3.0;
                        this.pvpScores[attackerSt.playerIndex]++;
                        this.spawnEffect(st.entity.getPosition(), '#ff5252', 1.2, 8.5, 0.5);
                        CC_AUDIO.playExplosion(1.5);
                        if (window.CC_MOD_UI) {
                            CC_MOD_UI.showBanner(`💥 P${attackerSt.playerIndex + 1} KO'D P${st.playerIndex + 1}!`, 2.5);
                            CC_MOD_UI.syncToggles();
                        }
                        setTimeout(() => this._repairVehicle(st), 2200);
                    }
                }
            }
        }

        _breakAttachedBlock(st, blk, blastOrigin, attackerSt) {
            if (blk.broken) return;
            blk.broken = true;
            const wp = blk.vis.getPosition().clone();
            const wr = blk.vis.getRotation().clone();
            const vel = st.entity.rigidbody ? st.entity.rigidbody.linearVelocity.clone() : new pc.Vec3();
            blk.vis.enabled = false;

            // Defer physical rigidbody debris spawn until AFTER Ammo's physics step!
            // (Adding rigidbodies directly inside an Ammo contact callback can corrupt Bullet's manifold loop & crash WASM!)
            if (this.pendingDebris.length < 24) {
                this.pendingDebris.push({ partId: blk.id, color: blk.color, pos: wp, rot: wr, initVel: vel, blastOrigin: blastOrigin ? blastOrigin.clone() : null, partMass: blk.def.mass });
            }
            this.spawnEffect(wp, '#ff9f43', 0.35, 1.6, 0.24);
            CC_AUDIO.playBreakPart();

            // Volatile TNT chain blast!
            if (blk.def.explosive) {
                this.explodeAt(wp, 8.0, 95, attackerSt || st, '#ff3838');
            }
        }

        _spawnBlockDebris(partId, color, pos, rot, initVel, blastOrigin, partMass = 1.0) {
            if (!pos || !isFinite(pos.x) || !isFinite(pos.y) || !isFinite(pos.z)) return;
            while (this.debris.length > 32) {
                const old = this.debris.shift();
                if (old.entity && !old.entity._destroyed) old.entity.destroy();
            }
            const e = new pc.Entity('ModDebris_' + partId);
            e.setPosition(pos);
            e.setRotation(rot);
            const vis = CC_PARTS.buildPartVisual(partId, color, false);
            vis.setLocalScale(ATTACH_SCALE, ATTACH_SCALE, ATTACH_SCALE);
            e.addChild(vis);
            e.addComponent('collision', { type: 'box', halfExtents: new pc.Vec3(0.28, 0.28, 0.28) });
            const debMass = pc.math.clamp((partMass || 1) * 2.0, 0.25, 60);
            e.addComponent('rigidbody', { type: 'dynamic', mass: debMass, friction: 0.45, restitution: debMass > 8 ? 0.25 : 0.55 });
            this.app.root.addChild(e);
            const kickScale = 12 / Math.pow(Math.max(0.3, partMass || 1), 0.4);
            let kick = new pc.Vec3(0, 6, 0);
            if (blastOrigin) {
                const diff = pos.clone().sub(blastOrigin);
                if (diff.lengthSq() > 1e-4) kick = diff.normalize().mulScalar(kickScale);
            }
            const v = (initVel && isFinite(initVel.x)) ? initVel.clone().add(kick) : kick;
            v.x += (Math.random() - 0.5) * 10; v.y += 4 + Math.random() * 7; v.z += (Math.random() - 0.5) * 10;
            if (e.rigidbody && e.rigidbody.body && isFinite(v.x) && isFinite(v.y) && isFinite(v.z)) {
                e.rigidbody.linearVelocity = v;
                e.rigidbody.angularVelocity = new pc.Vec3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
            }
            this.debris.push({ entity: e, life: 8.5 });
        }

        _spawnStockDebris(pos, rot, initVel, blastOrigin) {
            if (this.pendingDebris.length < 24) {
                this.pendingDebris.push({ partId: 'chassis_block', color: '#ff7b29', pos, rot, initVel: initVel ? initVel.clone() : new pc.Vec3(), blastOrigin: blastOrigin ? blastOrigin.clone() : null, partMass: 1.5 });
            }
            this.spawnEffect(pos, '#ff9f43', 0.35, 1.5, 0.22);
            CC_AUDIO.playBreakPart();
        }

        _repairVehicle(st) {
            if (!st || !st.entity || st.entity._destroyed || st.veh.isAlive === false) return;
            this._applyConfigToVehicle(st);
            const p = st.entity.getPosition().clone();
            const yaw = st.entity.getEulerAngles().y;
            p.y += 1.5;
            const euler = new pc.Vec3(0, yaw, 0);
            st.entity.setPosition(p);
            st.entity.setEulerAngles(euler);
            st.entity.rigidbody.teleport(p, euler);
            st.entity.rigidbody.linearVelocity = new pc.Vec3(0, 0, 0);
            st.entity.rigidbody.angularVelocity = new pc.Vec3(0, 0, 0);
            try {
                if (st.veh && st.veh.ammoVehicle && st.veh.ammoVehicle.resetSuspension) {
                    st.veh.ammoVehicle.resetSuspension();
                }
            } catch (e) {}
            st.prevVel.set(0, 0, 0);
            st.damageCooldown = 1.2;
            CC_AUDIO.playClick(740);
            const c = document.getElementById('application-canvas');
            if (c) c.focus();
        }

        repairAll() {
            for (const st of this.orderedVehicles) this._repairVehicle(st);
        }

        // ==================== WEAPONS, RECOIL & EXPLOSIONS ====================
        spawnEffect(pos, color, startScale, endScale, duration = 0.32) {
            if (!pos || !isFinite(pos.x) || !isFinite(pos.y) || !isFinite(pos.z)) return;
            while (this.effects.length >= 80) {
                const old = this.effects.shift();
                if (old && old.entity && !old.entity._destroyed) old.entity.destroy();
            }
            const e = new pc.Entity('ModFX');
            e.setPosition(pos);
            e.addComponent('render', { type: 'sphere', castShadows: false, receiveShadows: false });
            const mat = CC_PARTS.getMat(color, { emissive: color, emissiveIntensity: 2.6, opacity: 0.85 });
            e.render.meshInstances.forEach(mi => { mi.material = mat; });
            e.setLocalScale(startScale, startScale, startScale);
            this.app.root.addChild(e);
            this.effects.push({ entity: e, t: 0, duration, startScale, endScale });
        }

        _spawnProjectile(ownerSt, def, origin, dir) {
            if (!origin || !isFinite(origin.x) || !dir || dir.lengthSq() < 1e-6) return;
            while (this.projectiles.length >= 70) {
                const old = this.projectiles.shift();
                if (old && old.entity && !old.entity._destroyed) old.entity.destroy();
            }
            const e = new pc.Entity('ModProj_' + def.id);
            e.setPosition(origin);
            const s = (def.projScale || 0.35) * 0.85;
            e.addComponent('render', { type: def.isBeam ? 'box' : 'sphere', castShadows: false, receiveShadows: false });
            const col = def.isConfetti
                ? CC_PARTS.PAINT_PALETTE[Math.floor(Math.random() * CC_PARTS.PAINT_PALETTE.length)]
                : (def.projColor || '#ff9f43');
            const mat = CC_PARTS.getMat(col, { emissive: col, emissiveIntensity: 2.8 });
            e.render.meshInstances.forEach(mi => { mi.material = mat; });
            if (def.isBeam) {
                e.setLocalScale(s * 0.7, s * 0.7, s * 9);
                e.lookAt(origin.clone().add(dir));
            } else {
                e.setLocalScale(s, s, s);
            }
            this.app.root.addChild(e);

            if (def.isConfetti) {
                for (let i = 0; i < 4; i++) {
                    const c = CC_PARTS.PAINT_PALETTE[Math.floor(Math.random() * CC_PARTS.PAINT_PALETTE.length)];
                    this.spawnEffect(origin.clone().add(new pc.Vec3((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2)), c, 0.3, 1.1, 0.35);
                }
            }

            const vel = dir.clone().mulScalar(def.projSpeed || 145);
            if (ownerSt && ownerSt.entity && ownerSt.entity.rigidbody) {
                vel.add(ownerSt.entity.rigidbody.linearVelocity.clone().mulScalar(0.55));
            }
            this.projectiles.push({ entity: e, owner: ownerSt, def, pos: origin.clone(), vel, life: 3.0, color: col });
        }

        explodeAt(pos, radius, damage, ownerSt, color = '#ff6b35') {
            this.spawnEffect(pos, color, Math.max(0.6, radius * 0.25), Math.max(1.8, radius * 1.15), 0.34);
            if (radius >= 2.2) CC_AUDIO.playExplosion(Math.min(1.5, radius / 4));

            // Damage rival player vehicles if PvP Mode is ON (+ fun knockback!)
            for (const st of this.orderedVehicles) {
                if (!st || st === ownerSt || !st.entity || st.entity._destroyed) continue;
                const center = st.entity.getPosition();
                const dist = center.distance(pos);
                const effR = radius + 3.0;
                if (dist > effR + 6) continue;
                const pushDir = center.clone().sub(pos);
                if (pushDir.lengthSq() < 0.01) pushDir.set(0, 1, 0); else pushDir.normalize();
                pushDir.y += 0.35;
                const v = st.entity.rigidbody.linearVelocity.clone();
                const kbResist = Math.pow(st.stats.massRatio || 1, 0.7);
                v.add(pushDir.mulScalar(Math.max(2, (1 - dist / (effR + 6)) * (damage * 0.25 + 10) / kbResist)));
                st.entity.rigidbody.linearVelocity = v;

                if (this.pvpMode && dist <= effR) {
                    this._applyDamage(st, pos, damage, ownerSt, true);
                }
            }
        }

        // ==================== MAIN PHYSICS & PROPULSION UPDATE PER LIVE VEHICLE ====================
        _updateVehicleMod(st, dt) {
            if (!st || !st.entity || st.entity._destroyed || !st.entity.rigidbody || !st.entity.rigidbody.body || st.veh.isAlive === false) return;
            if (st.damageCooldown > 0) st.damageCooldown -= dt;
            if (st.jumpCooldown > 0) st.jumpCooldown -= dt;
            if (st.koCooldown > 0) st.koCooldown -= dt;

            const rb = st.entity.rigidbody;
            const pos = st.entity.getPosition();
            if (!isFinite(pos.x) || !isFinite(pos.y) || !isFinite(pos.z)) return;
            const rot = st.entity.getRotation();
            // Original Default Car forward is +Z (`entity.forward.clone().mulScalar(-1)`!)
            const forward = st.entity.forward.clone().mulScalar(-1);
            const right = st.entity.right.clone().mulScalar(-1);
            const up = st.entity.up.clone();
            const vel = rb.linearVelocity.clone();
            const angVel = rb.angularVelocity.clone();
            if (!isFinite(vel.x) || !isFinite(vel.y) || !isFinite(vel.z)) vel.set(0, 0, 0);
            if (!isFinite(angVel.x) || !isFinite(angVel.y) || !isFinite(angVel.z)) angVel.set(0, 0, 0);

            // Velocity-drop natural crash backup
            const dv = vel.clone().sub(st.prevVel).length();
            if (this.naturalDestruction && st.damageCooldown <= 0 && dv > 35 && st.prevVel.lengthSq() > 1e-4) {
                this._applyDamage(st, pos.clone().add(st.prevVel.clone().normalize().mulScalar(1.6)), (dv - 28) * 3.0, null, false);
            }
            st.prevVel.copy(vel);

            // Keep stock car hidden continuously in Custom Craft & Imported Model modes
            const cfg = this.playerConfigs[st.playerIndex];
            if (cfg.mode === 'custom' || cfg.mode === 'imported') {
                const br = st.entity.findByName('Body root');
                if (br && br.enabled) br.enabled = false;
                const wh = st.entity.findByName('Wheels');
                if (wh && wh.enabled) wh.enabled = false;
            }

            // Ensure speedLimits remain uncapped & suspension/wheel sync applies once ammoVehicle is ready!
            if (st.veh.speedLimits && st.veh.speedLimits.y < 2000) {
                st.veh.speedLimits.x = -350;
                st.veh.speedLimits.y = 2600;
            }
            if (st.veh.ammoVehicle && !st.baseWheelParams) {
                this._syncPhysicsMass(st, true);
            }
            if (st.veh.ammoVehicle && !st.baseWheelGeo) {
                this._syncImportedColliderAndWheels(st);
            }

            // Read player inputs using mappable P1/P2 keybinds (ALL keys remappable!)
            const k = this.keys;
            const is2P = this.orderedVehicles.length >= 2;
            const pKey = st.playerIndex === 0 ? 'p1' : 'p2';
            const kb = this.keybinds[pKey] || DEFAULT_KEYBINDS[pKey];
            const defKb = DEFAULT_KEYBINDS[pKey];
            const p2Kb = this.keybinds.p2 || DEFAULT_KEYBINDS.p2;
            let throttle = 0, steer = 0, boost = false, fire = false, pitch = 0, jump = false, special = false;
            if (st.playerIndex === 0) {
                throttle = (k[kb.forward] || (!is2P && k[p2Kb.forward]) ? 1 : 0) - (k[kb.backward] || (!is2P && k[p2Kb.backward]) ? 1 : 0);
                steer = (k[kb.right] || (!is2P && k[p2Kb.right]) ? 1 : 0) - (k[kb.left] || (!is2P && k[p2Kb.left]) ? 1 : 0);
                boost = !!(k[kb.boost] || (!is2P && kb.boost === defKb.boost && k[p2Kb.boost]));
                fire = !!(k[kb.fire] || (!is2P && kb.fire === defKb.fire && k[p2Kb.fire]));
                pitch = (k[kb.pitchUp] ? 1 : 0) - (k[kb.pitchDown] ? 1 : 0);
                jump = !!k[kb.jump];
                special = !!k[kb.special];
            } else {
                throttle = (k[kb.forward] ? 1 : 0) - (k[kb.backward] ? 1 : 0);
                steer = (k[kb.right] ? 1 : 0) - (k[kb.left] ? 1 : 0);
                boost = !!(k[kb.boost] || (kb.boost === defKb.boost && k['Slash']));
                fire = !!(k[kb.fire] || (kb.fire === defKb.fire && (k['Period'] || k['ControlRight'])));
                pitch = ((k[kb.pitchUp] || (kb.pitchUp === defKb.pitchUp && k['BracketRight'])) ? 1 : 0)
                      - ((k[kb.pitchDown] || (kb.pitchDown === defKb.pitchDown && k['BracketLeft'])) ? 1 : 0);
                jump = !!k[kb.jump];
                special = !!k[kb.special];
            }
            st.steerSmoothed = pc.math.lerp(st.steerSmoothed, steer, Math.min(1, dt * 14));

            const forwardSpeed = vel.dot(forward);
            const horizSpeed = Math.hypot(vel.x, vel.z);
            const isGrounded = !!st.veh.isGrounded;
            const waterY = this._getWaterY();
            const surface = false;

            // 1. WATER BUOYANCY vs DENSITY SINKING, HYDROFOILS & GOD-MODE WATER DRIVING!
            let submerged = 0, buoyTotal = 0, hydroTotal = 0, wDragFactor = 1.0;
            for (const b of st.blocks) {
                if (b.broken || !b.vis) continue;
                const bp = b.vis.getPosition();
                if (bp.y < waterY + 0.5) {
                    submerged++;
                    const depth = pc.math.clamp(waterY + 0.5 - bp.y, 0, 3.0);
                    const bm = Math.max(0.05, b.def.mass || 1);
                    // Low-density blocks (<1.0) naturally float like foam; high-density blocks (>1.5) sink like lead!
                    const natBuoy = bm < 1.0 ? (1.0 - bm) * 34 : (bm > 1.5 ? -(bm - 1.5) * 14 : 6);
                    buoyTotal += ((b.def.buoyancy || 0) + natBuoy) * depth;
                    if (b.def.hydrofoilLift) hydroTotal += b.def.hydrofoilLift * Math.max(0, forwardSpeed);
                    if (b.def.waterDragReduction) wDragFactor *= (1 - b.def.waterDragReduction * 0.45);
                }
            }
            // In God Mode, ANY car floats and can drive right on top of the water instead of drowning!
            if (this.hacks.godMode && pos.y < waterY + 0.9) {
                submerged = Math.max(submerged, 1);
                const gDepth = pc.math.clamp(waterY + 0.9 - pos.y, 0, 4.0);
                buoyTotal = Math.max(buoyTotal, st.stats.mass * 24 * gDepth);
                wDragFactor = Math.min(wDragFactor, 0.35);
            }
            // Void rescue in God Mode if somehow below the entire map
            if (this.hacks.godMode && pos.y < waterY - 25) {
                const rescuePos = new pc.Vec3(pos.x, waterY + 3.5, pos.z);
                const eu = new pc.Vec3(0, st.entity.getEulerAngles().y, 0);
                st.entity.setPosition(rescuePos);
                rb.teleport(rescuePos, eu);
                vel.y = Math.max(vel.y, 12);
            }
            st.inWater = submerged > 0 || (pos.y < waterY + 0.35 && buoyTotal > 0);
            if (st.inWater) {
                if (buoyTotal > 0 || hydroTotal > 0) {
                    const upAcc = (buoyTotal * 0.45 + hydroTotal * 0.6) / st.stats.mass;
                    vel.y += Math.min(52, upAcc) * dt;
                    vel.y *= Math.max(0.76, 1 - 3.6 * dt);
                } else if (buoyTotal < 0 && !this.hacks.godMode) {
                    // Dense ballast literally sinks fast!
                    const sinkAcc = Math.min(28, (-buoyTotal * 0.25) / Math.max(1, st.stats.mass * 0.35));
                    vel.y -= sinkAcc * dt;
                }
                const wd = pc.math.clamp(0.7 * wDragFactor, 0.1, 1.2);
                vel.x *= Math.max(0.82, 1 - wd * dt);
                vel.z *= Math.max(0.82, 1 - wd * dt);
                // Allow driving & steering smoothly on water in God Mode!
                if (this.hacks.godMode && Math.abs(throttle) > 0.05) {
                    vel.add(forward.clone().mulScalar(throttle * 34 * (this.hacks.speedMult || 1) * dt));
                }
                if (buoyTotal > 0) this._uprightAssist(rot, pc.Vec3.UP, angVel, 5.5, dt);
            }

            // 1.5 REAL DENSITY & CENTER-OF-MASS WEIGHT PHYSICS!
            const massRatio = st.stats.massRatio || 1;
            const massDiv = st.stats.massDiv || 4.49;
            const gravFactor = this.hacks.gravityMode === 'zerog' ? 0.05 : (this.hacks.gravityMode === 'moon' ? 0.35 : 1.0);
            const effGrav = Math.max(0, gravFactor * (1 - st.stats.antiGrav));
            if (effGrav > 0.05) {
                // Ultra-light feather builds stay floatier in air; ultra-dense heavy builds drop & plant hard!
                if (!isGrounded && !st.inWater) {
                    if (massRatio < 0.85) vel.y += (0.85 - massRatio) * 4.5 * effGrav * dt;
                    else if (massRatio > 1.35) vel.y -= Math.min(18, (massRatio - 1.35) * 2.4) * effGrav * dt;
                } else if (isGrounded && massRatio > 1.35) {
                    // Extra heavy traction / downforce planting dense vehicles firmly onto roads & ramps
                    vel.add(up.clone().mulScalar(-Math.min(22, (massRatio - 1.35) * 3.0) * effGrav * dt));
                }

                // Real Center-of-Mass Pitch & Roll Torque (put dense blocks on nose to dive / prevent wheelies,
                // on tail to pop massive wheelies, or on one side to bank/lean!)
                const comWeight = pc.math.clamp(massRatio, 0.4, 3.0) * effGrav;
                const airMult = (!isGrounded || st.inWater) ? 1.0 : 0.38;
                if (Math.abs(st.stats.comZ) > 0.15) {
                    // Builder -Z is nose (pitches down with -right), +Z is tail (pitches up / wheelie with +right)
                    angVel.add(right.clone().mulScalar(pc.math.clamp(st.stats.comZ, -4, 4) * 1.15 * comWeight * airMult * dt));
                }
                if (Math.abs(st.stats.comX) > 0.15) {
                    // Builder +X is right side (rolls right with -forward)
                    angVel.add(forward.clone().mulScalar(-pc.math.clamp(st.stats.comX, -4, 4) * 1.15 * comWeight * airMult * dt));
                }
                // Tail-heavy acceleration wheelie boost!
                if (isGrounded && st.stats.comZ > 0.45 && throttle > 0.2) {
                    angVel.add(right.clone().mulScalar(Math.min(3.5, st.stats.comZ * 0.9 * comWeight) * dt));
                }
                // Low-CoG keel stabilizes roll; super high-CoG feels top-heavy!
                if (st.stats.comY < 0.65 && massRatio > 1.1) {
                    this._uprightAssist(rot, pc.Vec3.UP, angVel, Math.min(4.0, (0.65 - st.stats.comY) * 2.5 * massRatio), dt);
                }
            }
            // Low-density builds feel snappier on normal wheel throttle; very dense builds feel heavier!
            if (isGrounded && Math.abs(throttle) > 0.05 && massRatio < 0.85) {
                vel.add(forward.clone().mulScalar(throttle * (0.85 - massRatio) * 26 * dt));
            }

            // 2. ANTI-GRAVITY CORES & BALLOONS!
            if (st.stats.antiGrav > 0 || st.stats.balloonLift > 0) {
                vel.y += (st.stats.antiGrav * 9.81 + (st.stats.balloonLift * 0.55) / st.stats.mass) * dt;
                if (st.stats.antiGrav >= 0.4) {
                    vel.y *= Math.max(0.84, 1 - 1.3 * dt);
                    vel.y += pitch * 24 * dt;
                }
            }

            // 3. NON-REALISTIC SPEED-SCALED ARCADE TURNING & HIGH-SPEED DOWNFORCE!
            // Uses clean angular velocity + velocity-heading alignment (NEVER calls rb.teleport per-frame,
            // so original btRaycastVehicle wheels & suspension stay 100% buttery smooth even at 1500+ km/h!)
            if ((isGrounded || st.inWater) && Math.abs(st.steerSmoothed) > 0.02 && horizSpeed > 18) {
                const highSpeedFactor = Math.pow(Math.min(horizSpeed, 450) / 30, 0.62);
                const rev = forwardSpeed < -1.5 ? -1 : 1;
                const targetYawRate = -st.steerSmoothed * 2.1 * highSpeedFactor * rev;
                angVel.y = pc.math.lerp(angVel.y, targetYawRate, Math.min(1, 14 * dt));

                // Arcade velocity-heading alignment (zero realistic high-speed understeer or spinout!)
                const curFwd = forward.clone();
                curFwd.y = 0;
                if (curFwd.lengthSq() > 0.001) curFwd.normalize();
                const grip = st.stats.sleds > 0 && surface === 'ice' ? 2.4 : (7.0 + st.stats.gripBonus * 5.0);
                const blend = Math.min(1, grip * dt);
                vel.x = pc.math.lerp(vel.x, curFwd.x * horizSpeed * rev, blend);
                vel.z = pc.math.lerp(vel.z, curFwd.z * horizSpeed * rev, blend);
            }
            if (isGrounded && horizSpeed > 25) {
                // Extra arcade downforce at rocket speeds so cars hug ramps & loops!
                const df = (0.12 + st.stats.downforce * 0.14) * horizSpeed;
                vel.add(up.clone().mulScalar(-Math.min(50, df) * dt));
            }

            // Extra custom Wheel Power bonus when player added/edited wheels!
            if (isGrounded && st.stats.extraWheelPower > 0 && Math.abs(throttle) > 0.05) {
                vel.add(forward.clone().mulScalar(throttle * (st.stats.extraWheelPower * 0.45) / massDiv * dt));
            }

            // Sleds & Snow/Ice Glide Bonus!
            if (st.stats.sleds > 0 && isGrounded) {
                const snowMult = surface === 'ice' ? 1.9 : (surface === 'snow' ? 1.5 : 1.0);
                if (Math.abs(throttle) > 0.05) {
                    vel.add(forward.clone().mulScalar(throttle * (st.stats.sledDrive * 0.9 * snowMult) / massDiv * dt));
                }
            }

            // 4. AERODYNAMICS: WINGS, PITCH/BANK & SAILS!
            if (st.stats.wingLift > 0) {
                const fwdSpd = Math.max(0, forwardSpeed);
                const liftAcc = (st.stats.wingLift * fwdSpd * 0.36) / massDiv;
                vel.add(up.clone().mulScalar(Math.min(48, liftAcc) * dt));
                if (!isGrounded && fwdSpd > 14) {
                    const aligned = forward.clone().mulScalar(vel.length());
                    vel.lerp(vel, aligned, Math.min(1, (1.1 + st.stats.tailStab * 0.45) * dt));
                }
            }
            if (!isGrounded && !st.inWater && (st.stats.wingLift > 0 || st.stats.antiGrav > 0.25 || st.stats.gyro > 0)) {
                const pitchIn = pitch + (st.stats.wingLift >= 2 && jump ? 0.6 : 0);
                if (Math.abs(pitchIn) > 0.02) angVel.add(right.clone().mulScalar(pitchIn * (2.6 + st.stats.controlAuth * 0.5) * 4.0 * dt));
                if (Math.abs(st.steerSmoothed) > 0.02) {
                    angVel.add(up.clone().mulScalar(-st.steerSmoothed * 2.2 * 3.8 * dt));
                    angVel.add(forward.clone().mulScalar(-st.steerSmoothed * 1.8 * dt));
                }
                if (Math.abs(pitchIn) < 0.05 && Math.abs(st.steerSmoothed) < 0.05) {
                    this._uprightAssist(st.entity.getRotation(), pc.Vec3.UP, angVel, 1.8 + st.stats.gyro * 2.4, dt);
                }
            }
            if (st.stats.sailPower > 0) {
                vel.add(forward.clone().mulScalar((st.stats.sailPower * (st.inWater ? 1.6 : 0.8)) / st.stats.mass * dt));
            }

            // 5. ALL DIRECTIONAL THRUSTERS, ROTORS, HOVER JETS, JUMP PISTONS & RECOIL WEAPONS!
            st.boostActive = false;
            st.fireActive = fire;
            const rbSys = this.app.systems.rigidbody;
            const spdMult = this.hacks.speedMult || 1;

            // Fly Anywhere Hack (Space = soar up, Shift = turbo forward in ANY car!)
            if (this.hacks.flyMode) {
                if (jump) vel.y += 38 * dt;
                if (boost) vel.add(forward.clone().mulScalar(55 * spdMult * dt));
                if (Math.abs(pitch) > 0.02) vel.y += pitch * 26 * dt;
                if (!isGrounded) this._uprightAssist(st.entity.getRotation(), pc.Vec3.UP, angVel, 3.5, dt);
            }

            // Super Speed Hack bonus on normal Throttle!
            if (spdMult > 1 && Math.abs(throttle) > 0.05 && (isGrounded || this.hacks.flyMode)) {
                vel.add(forward.clone().mulScalar(throttle * 26 * (spdMult - 1) * dt));
            }

            for (const b of st.blocks) {
                if (b.broken || !b.vis) continue;
                const d = b.def;
                const bWorldRot = b.vis.getRotation();
                let partFiring = false;
                let partRotorOn = true;

                // Thrusters (supports per-part customKey + Hold/Toggle, plus 'boost', 'throttle', 'always', 'water'!)
                if (d.thruster) {
                    let on = false, mult = 1;
                    if (d.customKey) {
                        const raw = !!k[d.customKey];
                        on = this._evalToggle(b, raw, !!d.keyToggle);
                    } else if (d.thrustMode === 'always') {
                        on = true;
                    } else if (d.thrustMode === 'boost') {
                        on = this._evalToggle(b, boost, !!d.keyToggle);
                    } else if (d.thrustMode === 'throttle') {
                        on = Math.abs(throttle) > 0.05; mult = throttle;
                    } else if (d.thrustMode === 'water') {
                        on = (st.inWater || pos.y < waterY + 2.2) && Math.abs(throttle) > 0.05; mult = throttle;
                    }

                    const pieceHidden = this.hidePieces || !!d.hidden;
                    if (b.vis._animParts && b.vis._animParts.flames.length) {
                        for (const f of b.vis._animParts.flames) {
                            f.enabled = on && !pieceHidden;
                            if (on && !pieceHidden) f.setLocalScale(f.getLocalScale().x, (0.85 + Math.random() * 0.45) * 1.4, f.getLocalScale().z);
                        }
                    }

                    if (on) {
                        st.boostActive = true;
                        const wDir = bWorldRot.transformVector(new pc.Vec3(d.thrustDir[0], d.thrustDir[1], d.thrustDir[2])).normalize();
                        const acc = ((d.thrustPower || 80) * mult * 1.15 * spdMult) / massDiv;
                        vel.add(wDir.mulScalar(acc * dt));
                        if (d.liftBonus) vel.y += (d.liftBonus * 0.65) / massDiv * dt;
                        if (d.chaoticWobble) {
                            angVel.x += (Math.random() - 0.5) * d.chaoticWobble * 5 * dt;
                            angVel.y += (Math.random() - 0.5) * d.chaoticWobble * 5 * dt;
                        }
                        CC_AUDIO.playBoostTick();
                    }
                }

                // Helicopter Rotors (optional customKey + Hold/Toggle!)
                if (d.rotor) {
                    let rTh = 0;
                    if (d.customKey) {
                        partRotorOn = this._evalToggle(b, !!k[d.customKey], !!d.keyToggle);
                        rTh = partRotorOn ? 1.45 : 0;
                    } else {
                        rTh = boost ? 1.45 : (pitch > 0 ? 1.25 : (pitch < 0 ? 0.35 : 0.78));
                    }
                    if (rTh > 0) {
                        const wUp = bWorldRot.transformVector(new pc.Vec3(0, 1, 0)).normalize();
                        vel.add(wUp.mulScalar(((d.rotorLift || 60) * rTh * 0.68) / massDiv * dt));
                        if (Math.abs(throttle) > 0.05 && !isGrounded) vel.add(forward.clone().mulScalar(throttle * 26 * dt));
                    }
                }

                // VTOL Hover Jets (optional customKey + Toggle/Hold!)
                if (d.hoverJet) {
                    const hoverOn = d.customKey
                        ? this._evalToggle(b, !!k[d.customKey], d.keyToggle !== undefined ? !!d.keyToggle : true)
                        : true;
                    if (hoverOn) {
                        const bp = b.vis.getPosition();
                        let gY = -999;
                        if (rbSys && isFinite(bp.x) && isFinite(bp.y) && isFinite(bp.z) && d.hoverHeight > 0.1) {
                            try {
                                const hits = rbSys.raycastAll(bp, bp.clone().add(new pc.Vec3(0, -(d.hoverHeight + 2.5), 0)));
                                for (const h of hits) if (h && h.entity && h.entity !== st.entity && h.point.y > gY) gY = h.point.y;
                            } catch (e) {}
                        }
                        const sY = Math.max(gY, waterY);
                        const clear = bp.y - sY;
                        if (clear < d.hoverHeight) {
                            const push = (1 - clear / d.hoverHeight) * (d.hoverPower || 58) * 1.1;
                            vel.y += (push / massDiv) * dt;
                            vel.y *= Math.max(0.84, 1 - 2.4 * dt);
                        }
                    }
                }

                // Spring Jump Pistons (optional customKey!)
                if (d.jumper) {
                    const jumpTrig = d.customKey ? !!k[d.customKey] : jump;
                    if (jumpTrig && st.jumpCooldown <= 0) {
                        const wDir = bWorldRot.transformVector(new pc.Vec3(d.thrustDir[0], d.thrustDir[1], d.thrustDir[2])).normalize();
                        vel.add(wDir.mulScalar((d.jumpImpulse || 40) / Math.max(1.0, massDiv * 0.68)));
                        st.jumpCooldown = this.hacks.rapidFire ? 0.12 : (d.cooldown || 1.1);
                        CC_AUDIO.playJump();
                        this.spawnEffect(b.vis.getPosition(), '#fbc531', 0.35, 2.0, 0.24);
                    }
                }

                // Alien Tractor Beam (optional customKey!)
                if (d.tractorBeam) {
                    const beamTrig = d.customKey ? !!k[d.customKey] : special;
                    if (beamTrig) this._pulseTractorBeam(st, b.vis.getPosition(), d.beamForce || 60, dt);
                }

                // ALL WEAPONS WITH REAL RECOIL FOR PROPULSION (optional customKey + Hold/Toggle!)
                if (d.weapon) {
                    if (b.fireTimer > 0) b.fireTimer -= dt;
                    const rawFire = d.customKey ? !!k[d.customKey] : fire;
                    partFiring = this._evalToggle(b, rawFire, !!d.keyToggle);
                    if (partFiring && b.fireTimer <= 0) {
                        const rateMult = this.hacks.rapidFire ? 4.0 : 1.0;
                        b.fireTimer = 1.0 / ((d.fireRate || 2.0) * rateMult);
                        const wFire = bWorldRot.transformVector(new pc.Vec3(d.fireDir[0], d.fireDir[1], d.fireDir[2])).normalize();
                        const muzzle = b.vis.getPosition().clone().add(wFire.clone().mulScalar(1.0));
                        this._spawnProjectile(st, d, muzzle, wFire);
                        CC_AUDIO.playWeapon(d.id);

                        // REAL RECOIL IMPULSE (inversely proportional to craft mass/density!)
                        const rec = (d.recoil || 30) * 0.44 * Math.min(3, spdMult) / Math.max(1.0, massDiv * 0.85);
                        vel.add(wFire.clone().mulScalar(-rec));
                        this.spawnEffect(muzzle, d.projColor || '#ffd32a', 0.25, 0.85, 0.08);
                    }
                }

                // CRASH DUMMY CHAIR (Ragdoll ejection when unbuckled; G-force wobble when attached!)
                if (d.isDummySeat && !b.dummyEjected && b.vis._animParts && b.vis._animParts.dummy) {
                    const dm = b.vis._animParts.dummy;
                    const wb = b.dummyWobble || (b.dummyWobble = { p: 0, r: 0, vp: 0, vr: 0 });
                    const gKick = Math.min(40, dv * 2.2);
                    const tgtP = pc.math.clamp(-throttle * 14 - (boost ? 18 : 0) + (dv > 3 ? (Math.random() - 0.5) * gKick * 2 : 0), -42, 42);
                    const tgtR = pc.math.clamp(-st.steerSmoothed * 26 + (dv > 3 ? (Math.random() - 0.5) * gKick * 2 : 0), -45, 45);
                    wb.vp += ((tgtP - wb.p) * 32 - wb.vp * 6.5) * dt;
                    wb.vr += ((tgtR - wb.r) * 32 - wb.vr * 6.5) * dt;
                    wb.p = pc.math.clamp(wb.p + wb.vp * dt, -50, 50);
                    wb.r = pc.math.clamp(wb.r + wb.vr * dt, -50, 50);
                    dm.torso.setLocalEulerAngles(wb.p * 0.65, 0, wb.r * 0.65);
                    dm.head.setLocalEulerAngles(wb.p * 0.9, 0, wb.r * 0.9);
                    const armFlail = Math.min(65, Math.abs(wb.vp) * 0.35 + (isGrounded ? 0 : 32));
                    dm.leftArm.setLocalEulerAngles(-armFlail, 0, 12 + armFlail * 0.4);
                    dm.rightArm.setLocalEulerAngles(-armFlail, 0, -12 - armFlail * 0.4);

                    // If NOT attached to chair (seatbelt = false), eject as a real multi-limb Ammo ragdoll on crash/flip!
                    if (!d.seatbelt && st.damageCooldown <= 0) {
                        const thresh = (d.ejectForce || 26) * 0.52;
                        const flipped = up.y < 0.22 && horizSpeed > 3.5;
                        if (dv > thresh || flipped) {
                            b.dummyEjected = true;
                            dm.root.enabled = false;
                            const spawnPos = b.vis.getPosition().clone().add(up.clone().mulScalar(0.55));
                            const launchVel = vel.clone().add(up.clone().mulScalar(7.5)).add(forward.clone().mulScalar(Math.max(4, dv * 0.35)));
                            this.queueCrashDummyRagdoll(spawnPos, launchVel, b.color || '#fbc531');
                            CC_AUDIO.playJump();
                        }
                    }
                }

                // Animations (spinning wheels, props, rotors, minigun barrels, disco balls!)
                if (b.vis._animParts) {
                    for (const wh of b.vis._animParts.wheels) wh.rotateLocal(-forwardSpeed * 55 * dt, 0, 0);
                    for (const sp of b.vis._animParts.spinners) {
                        let spd = sp.speed;
                        if (sp.weaponSpin) spd = partFiring ? 1100 : 0;
                        else if (d.rotor && !partRotorOn) spd = 0;
                        if (spd !== 0) {
                            if (sp.axis === 'x') sp.entity.rotateLocal(spd * dt, 0, 0);
                            else if (sp.axis === 'y') sp.entity.rotateLocal(0, spd * dt, 0);
                            else sp.entity.rotateLocal(0, 0, spd * dt);
                        }
                    }
                }
            }

            // Guard against NaN / Infinity / extreme angular speeds that crash Ammo.js WASM!
            if (!isFinite(vel.x) || !isFinite(vel.y) || !isFinite(vel.z)) vel.set(0, 0, 0);
            if (!isFinite(angVel.x) || !isFinite(angVel.y) || !isFinite(angVel.z)) angVel.set(0, 0, 0);
            if (vel.length() > 750) vel.normalize().mulScalar(750);
            if (angVel.length() > 28) angVel.normalize().mulScalar(28);
            rb.linearVelocity = vel;
            rb.angularVelocity = angVel;
        }

        _evalToggle(blk, rawDown, isToggle) {
            if (!isToggle) {
                blk._prevKeyDown = rawDown;
                return rawDown;
            }
            if (rawDown && !blk._prevKeyDown) {
                blk.toggledOn = !blk.toggledOn;
                CC_AUDIO.playClick(blk.toggledOn ? 780 : 440);
            }
            blk._prevKeyDown = rawDown;
            return !!blk.toggledOn;
        }

        _loadKeybinds() {
            const base = JSON.parse(JSON.stringify(DEFAULT_KEYBINDS));
            try {
                const raw = JSON.parse(localStorage.getItem(KEYBINDS_STORAGE_KEY) || 'null');
                if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
                    for (const grp of ['p1', 'p2', 'builder']) {
                        if (raw[grp] && typeof raw[grp] === 'object') Object.assign(base[grp], raw[grp]);
                    }
                    return base;
                }
                // Migrate legacy v1 P1/P2 array binds cleanly
                const leg = JSON.parse(localStorage.getItem(KEYBINDS_LEGACY_KEY) || 'null');
                if (Array.isArray(leg)) {
                    if (leg[0]) Object.assign(base.p1, leg[0]);
                    if (leg[1]) Object.assign(base.p2, leg[1]);
                }
            } catch (e) {}
            return base;
        }

        _saveKeybinds() {
            try { localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(this.keybinds)); } catch (e) {}
        }

        setKeybind(group, action, code) {
            if (!this.keybinds[group] || !code) return;
            this.keybinds[group][action] = code;
            this._saveKeybinds();
            this.keys = {};
            try { if (this.app && this.app.keyboard && this.app.keyboard._handleWindowBlur) this.app.keyboard._handleWindowBlur(); } catch (e) {}
            if (window.CC_MOD_UI && CC_MOD_UI.syncKeyHints) CC_MOD_UI.syncKeyHints();
        }

        resetKeybinds() {
            this.keybinds = JSON.parse(JSON.stringify(DEFAULT_KEYBINDS));
            this._saveKeybinds();
            this.keys = {};
            try { if (this.app && this.app.keyboard && this.app.keyboard._handleWindowBlur) this.app.keyboard._handleWindowBlur(); } catch (e) {}
            if (window.CC_MOD_UI && CC_MOD_UI.syncKeyHints) CC_MOD_UI.syncKeyHints();
        }

        formatKeyCode(code) {
            return formatKeyCode(code);
        }

        _uprightAssist(curRot, targetUp, angVel, strength, dt) {
            const curUp = curRot.transformVector(pc.Vec3.UP);
            const axis = new pc.Vec3().cross(curUp, targetUp);
            const s = axis.length();
            if (s > 0.005) {
                axis.mulScalar(1 / s);
                angVel.add(axis.mulScalar(Math.asin(Math.min(1, s)) * strength * 4.5 * dt));
                angVel.x *= Math.max(0.65, 1 - strength * 0.45 * dt);
                angVel.z *= Math.max(0.65, 1 - strength * 0.45 * dt);
            }
        }

        _pulseTractorBeam(ownerSt, origin, force, dt) {
            this.spawnEffect(origin.clone().add(new pc.Vec3(0, -2.5, 0)), '#00ff88', 0.6, 3.2, 0.14);
            for (const v of this.orderedVehicles) {
                if (v === ownerSt || !v.entity || !v.entity.rigidbody) continue;
                if (v.entity.getPosition().distance(origin) < 26) {
                    const vel = v.entity.rigidbody.linearVelocity.clone();
                    vel.y += 28 * dt * 3;
                    v.entity.rigidbody.linearVelocity = vel;
                }
            }
        }

        // ==================== ARTICULATED AMMO.JS RAGDOLL CRASH DUMMIES ====================
        queueCrashDummyRagdoll(pos, initVel, color = '#fbc531') {
            if (!pos || !isFinite(pos.x) || !isFinite(pos.y) || !isFinite(pos.z)) return;
            if (this.pendingRagdolls.length < 16) {
                this.pendingRagdolls.push({
                    pos: pos.clone(),
                    initVel: initVel ? initVel.clone() : new pc.Vec3(0, 1, 0),
                    color
                });
            }
        }

        // Hack Spawner: spawn crash dummy ragdolls at relative position in FULL DEFAULT CAR LENGTHS!
        spawnDummyRelative(fwdCars = 2, rightCars = 0, upCars = 0.5, count = 1) {
            const p1 = this.orderedVehicles[0];
            if (!p1 || !p1.entity || p1.entity._destroyed) return 0;
            const pos = p1.entity.getPosition();
            const fwd = p1.entity.forward.clone().mulScalar(-1);
            fwd.y = 0;
            if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1); else fwd.normalize();
            const rgt = new pc.Vec3(-fwd.z, 0, fwd.x).normalize(); // right vector in XZ plane!
            const base = pos.clone()
                .add(fwd.clone().mulScalar((Number(fwdCars) || 0) * DEFAULT_CAR_LENGTH))
                .add(rgt.clone().mulScalar((Number(rightCars) || 0) * DEFAULT_CAR_LENGTH))
                .add(new pc.Vec3(0, (Number(upCars) || 0) * DEFAULT_CAR_LENGTH + 0.9, 0));

            const n = pc.math.clamp(parseInt(count, 10) || 1, 1, 10);
            const palette = ['#fbc531', '#ff9f43', '#f5f6fa', '#00d2d3', '#ff6bcb'];
            for (let i = 0; i < n; i++) {
                const colIdx = (i % 5) - Math.min(n - 1, 4) * 0.5;
                const rowIdx = Math.floor(i / 5);
                const sp = base.clone()
                    .add(rgt.clone().mulScalar(colIdx * 0.95))
                    .add(fwd.clone().mulScalar(rowIdx * 0.95));
                this.queueCrashDummyRagdoll(sp, new pc.Vec3(0, 0.5, 0), palette[i % palette.length]);
            }
            CC_AUDIO.playClick(760);
            return n;
        }

        clearRagdolls() {
            this.pendingRagdolls = [];
            while (this.ragdolls.length) {
                this._destroyRagdoll(this.ragdolls.shift());
            }
            CC_AUDIO.playDelete();
        }

        _destroyRagdoll(rg) {
            if (!rg) return;
            try {
                const world = this.app && this.app.systems && this.app.systems.rigidbody && this.app.systems.rigidbody.dynamicsWorld;
                if (rg.constraints) {
                    for (const c of rg.constraints) {
                        if (!c) continue;
                        if (world) { try { world.removeConstraint(c); } catch (e) {} }
                        try { Ammo.destroy(c); } catch (e) {}
                    }
                }
                if (rg.entities) {
                    for (const e of rg.entities) {
                        if (e && !e._destroyed) e.destroy();
                    }
                }
            } catch (e) {}
        }

        _spawnRagdollNow(pos, initVel, color = '#fbc531') {
            try {
                if (!this.app || !this.app.root || typeof Ammo === 'undefined') return;
                const rbSys = this.app.systems && this.app.systems.rigidbody;
                const world = rbSys && rbSys.dynamicsWorld;
                if (!world) return;

                while (this.ragdolls.length >= 12) {
                    this._destroyRagdoll(this.ragdolls.shift());
                }

                const dark = '#1e272e';
                const entities = [];
                const constraints = [];

                const makeLimb = (name, shape, size, offset, mass, col, isHead) => {
                    const e = new pc.Entity('Ragdoll_' + name);
                    e.setPosition(pos.x + offset[0], pos.y + offset[1], pos.z + offset[2]);
                    if (shape === 'sphere') {
                        const vis = new pc.Entity('V');
                        vis.addComponent('render', { type: 'sphere', castShadows: true });
                        const m = CC_PARTS.getMat(col, { gloss: 0.6 });
                        vis.render.meshInstances.forEach(mi => { mi.material = m; });
                        vis.setLocalScale(size[0] * 2, size[0] * 2, size[0] * 2);
                        e.addChild(vis);
                        if (isHead) {
                            const band = new pc.Entity('Visor');
                            band.addComponent('render', { type: 'box' });
                            const dm = CC_PARTS.getMat(dark);
                            band.render.meshInstances.forEach(mi => { mi.material = dm; });
                            band.setLocalPosition(0, 0.01, size[0] * 0.85);
                            band.setLocalScale(size[0] * 1.1, size[0] * 0.35, 0.04);
                            e.addChild(band);
                        }
                        e.addComponent('collision', { type: 'sphere', radius: size[0] });
                    } else {
                        const vis = new pc.Entity('V');
                        vis.addComponent('render', { type: 'box', castShadows: true });
                        const m = CC_PARTS.getMat(col, { gloss: 0.5 });
                        vis.render.meshInstances.forEach(mi => { mi.material = m; });
                        vis.setLocalScale(size[0], size[1], size[2]);
                        e.addChild(vis);
                        e.addComponent('collision', { type: 'box', halfExtents: new pc.Vec3(size[0] * 0.5, size[1] * 0.5, size[2] * 0.5) });
                    }
                    e.addComponent('rigidbody', {
                        type: 'dynamic', mass,
                        friction: 0.55, restitution: 0.35,
                        linearDamping: 0.08, angularDamping: 0.18
                    });
                    this.app.root.addChild(e);
                    if (e.rigidbody && e.rigidbody.body) {
                        if (initVel && isFinite(initVel.x)) e.rigidbody.linearVelocity = initVel.clone();
                        e.rigidbody.angularVelocity = new pc.Vec3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
                    }
                    entities.push(e);
                    return e;
                };

                const link = (a, b, pA, pB) => {
                    if (!a.rigidbody || !a.rigidbody.body || !b.rigidbody || !b.rigidbody.body) return;
                    const vA = new Ammo.btVector3(pA[0], pA[1], pA[2]);
                    const vB = new Ammo.btVector3(pB[0], pB[1], pB[2]);
                    try {
                        const c = new Ammo.btPoint2PointConstraint(a.rigidbody.body, b.rigidbody.body, vA, vB);
                        world.addConstraint(c, true);
                        constraints.push(c);
                    } finally {
                        Ammo.destroy(vA);
                        Ammo.destroy(vB);
                    }
                };

                const torso = makeLimb('Torso', 'box', [0.36, 0.52, 0.22], [0, 0, 0], 16, color, false);
                const head  = makeLimb('Head', 'sphere', [0.18], [0, 0.46, 0], 6, color, true);
                const armL  = makeLimb('ArmL', 'box', [0.12, 0.46, 0.12], [-0.28, 0.04, 0], 4, dark, false);
                const armR  = makeLimb('ArmR', 'box', [0.12, 0.46, 0.12], [0.28, 0.04, 0], 4, dark, false);
                const legL  = makeLimb('LegL', 'box', [0.14, 0.54, 0.14], [-0.11, -0.55, 0], 6, dark, false);
                const legR  = makeLimb('LegR', 'box', [0.14, 0.54, 0.14], [0.11, -0.55, 0], 6, dark, false);

                link(torso, head, [0, 0.27, 0], [0, -0.19, 0]);
                link(torso, armL, [-0.20, 0.20, 0], [0, 0.22, 0]);
                link(torso, armR, [0.20, 0.20, 0], [0, 0.22, 0]);
                link(torso, legL, [-0.11, -0.27, 0], [0, 0.26, 0]);
                link(torso, legR, [0.11, -0.27, 0], [0, 0.26, 0]);

                this.ragdolls.push({ entities, constraints, life: 45 });
            } catch (e) {}
        }

        // ==================== FULL-SCREEN BUILDER INTEGRATION ====================
        openBuilder(playerIdx) {
            if (this.builderOpen) return;
            this.builderOpen = true;
            const pIdx = (playerIdx !== undefined && playerIdx < Math.max(1, this.orderedVehicles.length)) ? playerIdx : 0;

            // Snapshot & disable all currently active original PlayCanvas cameras so BuilderCamera takes 100% full screen!
            this.savedCameras = [];
            const cams = this.app.root.findComponents('camera');
            for (const cc of cams) {
                if (cc.entity === CC_BUILDER.cameraEntity) continue;
                if (cc.entity.enabled && cc.enabled) {
                    this.savedCameras.push(cc.entity);
                    cc.entity.enabled = false;
                }
            }

            // Freeze live vehicles while building so they don't roll away!
            this.frozenVehicles = [];
            for (const st of this.orderedVehicles) {
                if (st.entity && st.entity.rigidbody) {
                    this.frozenVehicles.push({
                        rb: st.entity.rigidbody,
                        pos: st.entity.getPosition().clone(),
                        rot: st.entity.getRotation().clone()
                    });
                    st.entity.rigidbody.linearVelocity = new pc.Vec3(0, 0, 0);
                    st.entity.rigidbody.angularVelocity = new pc.Vec3(0, 0, 0);
                }
            }

            const cfg = this.playerConfigs[pIdx];
            const blocks = cfg.mode === 'custom'
                ? cfg.customBlocks
                : (cfg.mode === 'imported' ? cfg.importBlocks : cfg.attachBlocks);
            const liveSt = this.orderedVehicles[pIdx];
            CC_BUILDER.open(pIdx, { mode: cfg.mode, blocks, importedModel: cfg.importedModel }, liveSt ? liveSt.veh : null);

            if (window.CC_MOD_UI) {
                CC_MOD_UI.showBuilder(this.orderedVehicles.length >= 2, pIdx, cfg.mode);
            }
            CC_AUDIO.playClick(620);
        }

        switchBuilderMode(newMode) {
            if (!this.builderOpen) return;
            const pIdx = CC_BUILDER.editingPlayer;
            const cfg = this.playerConfigs[pIdx];
            // Save current mode's blocks before switching!
            if (cfg.mode === 'custom') cfg.customBlocks = CC_BUILDER.getBlueprint();
            else if (cfg.mode === 'imported') {
                cfg.importBlocks = CC_BUILDER.getBlueprint();
                cfg.importedModel = CC_BUILDER.importedModel;
            } else cfg.attachBlocks = CC_BUILDER.getBlueprint();

            cfg.mode = newMode;
            const nextBlocks = newMode === 'custom'
                ? cfg.customBlocks
                : (newMode === 'imported' ? cfg.importBlocks : cfg.attachBlocks);
            CC_BUILDER.setBuildMode(newMode, nextBlocks, cfg.importedModel);
            if (window.CC_MOD_UI) CC_MOD_UI.showBuilder(this.orderedVehicles.length >= 2, pIdx, newMode);
            CC_AUDIO.playClick(680);
        }

        switchBuilderPlayer(newIdx) {
            if (!this.builderOpen) return;
            // Save current player's build
            const curIdx = CC_BUILDER.editingPlayer;
            const curCfg = this.playerConfigs[curIdx];
            if (curCfg.mode === 'custom') curCfg.customBlocks = CC_BUILDER.getBlueprint();
            else if (curCfg.mode === 'imported') {
                curCfg.importBlocks = CC_BUILDER.getBlueprint();
                curCfg.importedModel = CC_BUILDER.importedModel;
            } else curCfg.attachBlocks = CC_BUILDER.getBlueprint();

            const nextCfg = this.playerConfigs[newIdx];
            const liveSt = this.orderedVehicles[newIdx];
            const blocks = nextCfg.mode === 'custom'
                ? nextCfg.customBlocks
                : (nextCfg.mode === 'imported' ? nextCfg.importBlocks : nextCfg.attachBlocks);
            CC_BUILDER.open(newIdx, { mode: nextCfg.mode, blocks, importedModel: nextCfg.importedModel }, liveSt ? liveSt.veh : null);
            if (window.CC_MOD_UI) CC_MOD_UI.showBuilder(this.orderedVehicles.length >= 2, newIdx, nextCfg.mode);
            CC_AUDIO.playClick(680);
        }

        closeBuilderAndApply() {
            if (!this.builderOpen) return;
            const pIdx = CC_BUILDER.editingPlayer;
            const res = CC_BUILDER.close();
            const cfg = this.playerConfigs[pIdx];
            cfg.mode = res.mode;
            if (res.mode === 'custom') cfg.customBlocks = res.blocks;
            else if (res.mode === 'imported') {
                cfg.importBlocks = res.blocks;
                cfg.importedModel = res.importedModel;
            } else cfg.attachBlocks = res.blocks;

            this.builderOpen = false;

            // Restore original game cameras (exact 1P or 2P Split-Screen state!)
            for (const camEnt of this.savedCameras) {
                if (camEnt && !camEnt._destroyed) camEnt.enabled = true;
            }
            this.savedCameras = [];

            // Restore frozen positions & apply new attachments/custom builds!
            for (const f of this.frozenVehicles) {
                if (f.rb && f.rb.enabled && f.rb.body && f.rb.entity && !f.rb.entity._destroyed && f.rb.entity.enabled) {
                    const eu = f.rb.entity.getEulerAngles().clone();
                    f.rb.teleport(f.pos, eu);
                    f.rb.linearVelocity = new pc.Vec3(0, 0, 0);
                    f.rb.angularVelocity = new pc.Vec3(0, 0, 0);
                }
            }
            this.frozenVehicles = [];

            for (const st of this.orderedVehicles) {
                this._applyConfigToVehicle(st);
            }

            if (window.CC_MOD_UI) CC_MOD_UI.hideBuilder();
            const canvas = document.getElementById('application-canvas');
            if (canvas) canvas.focus();
            CC_AUDIO.playJump();
        }

        // ==================== SPLIT SCREEN & TOGGLES ====================
        toggleDestruction() {
            this.naturalDestruction = !this.naturalDestruction;
            if (window.CC_MOD_UI) {
                CC_MOD_UI.syncToggles();
                CC_MOD_UI.showBanner(`💥 NATURAL DESTRUCTION: ${this.naturalDestruction ? 'ON' : 'OFF'}`, 1.6);
            }
            CC_AUDIO.playClick(580);
        }

        togglePvp() {
            this.pvpMode = !this.pvpMode;
            if (window.CC_MOD_UI) {
                CC_MOD_UI.syncToggles();
                CC_MOD_UI.showBanner(`⚔️ PVP WEAPON DESTRUCTION: ${this.pvpMode ? 'ON' : 'OFF'}`, 1.8);
            }
            CC_AUDIO.playClick(520);
        }

        toggleSplitScreen() {
            try {
                const gm = (window.CcGameMode && window.CcGameMode.instance) || (window.GameMode && window.GameMode.instance);
                if (gm && typeof gm.isMultiplayerEnabled === 'boolean') {
                    gm.isMultiplayerEnabled = !gm.isMultiplayerEnabled;
                    if (gm.onLocalMultiplayerToggled) gm.onLocalMultiplayerToggled();
                    CC_AUDIO.playClick(660);
                    return;
                }
            } catch (e) {}
            // Fallback hint if on splash/menu
            if (window.CC_MOD_UI) CC_MOD_UI.showBanner('Click Play! first, then toggle 2P Split-Screen!', 2.0);
        }

        // ==================== SANDBOX HACKS ====================
        _applyCurrencyHacks() {
            try {
                const cur = window.CcAccount && window.CcAccount.main && window.CcAccount.main.currency;
                if (!cur) return;
                if (this.hacks.infStars && cur.getAmount(0) < 9999999) {
                    cur.setAmount(0, 9999999);
                }
                if (this.hacks.infWrenches && cur.getAmount(1) < 999999) {
                    cur.setAmount(1, 999999);
                }
            } catch (e) {}
        }

        toggleHack(key) {
            this.hacks[key] = !this.hacks[key];
            if (key === 'infStars' || key === 'infWrenches') this._applyCurrencyHacks();
            if (key === 'godMode') {
                this._hookDeathTrigger();
                this._syncDeathTriggerEntities();
            }
            CC_AUDIO.playClick(this.hacks[key] ? 780 : 480);
            if (window.CC_MOD_UI) CC_MOD_UI.syncHacksButton();
            return this.hacks[key];
        }

        setSpeedMult(mult) {
            this.hacks.speedMult = mult;
            CC_AUDIO.playClick(700);
            if (window.CC_MOD_UI) CC_MOD_UI.syncHacksButton();
        }

        setGravityMode(mode) {
            this.hacks.gravityMode = mode;
            const g = mode === 'zerog' ? -0.4 : (mode === 'moon' ? -3.4 : -9.81);
            try {
                if (this.app && this.app.systems && this.app.systems.rigidbody) {
                    this.app.systems.rigidbody.gravity.set(0, g, 0);
                }
            } catch (e) {}
            CC_AUDIO.playClick(660);
            if (window.CC_MOD_UI) CC_MOD_UI.syncHacksButton();
        }

        grantCurrencyBundle(stars = 10000, wrenches = 1000) {
            try {
                const cur = window.CcAccount && window.CcAccount.main && window.CcAccount.main.currency;
                if (cur) {
                    cur.addAmount(0, stars);
                    cur.addAmount(1, wrenches);
                    CC_AUDIO.playClick(880);
                }
            } catch (e) {}
        }

        unlockAllStockCars() {
            let unlocked = 0;
            try {
                const gm = window.GarageManager && window.GarageManager.instance;
                const garage = window.CcAccount && window.CcAccount.main && window.CcAccount.main.garage;
                if (gm && garage && Array.isArray(gm.vehicleBodies)) {
                    for (const body of gm.vehicleBodies) {
                        if (!garage.hasVehicle(body)) {
                            garage.addVehicle(body);
                            unlocked++;
                        }
                    }
                }
                if (window.AccountManager && window.AccountManager.instance && window.AccountManager.instance.saveAccounts) {
                    window.AccountManager.instance.saveAccounts();
                }
                CC_AUDIO.playClick(920);
            } catch (e) {}
            return unlocked;
        }

        hasActiveHacks() {
            const h = this.hacks;
            return h.infStars || h.infWrenches || h.godMode || h.rapidFire || h.flyMode || h.speedMult > 1 || h.gravityMode !== 'normal';
        }

        // ==================== INPUT & MAIN LOOP ====================
        _bindKeys() {
            window.addEventListener('keydown', e => {
                if (window.CC_KEY_CAPTURE_ACTIVE) return;
                if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
                if (e.code === 'Tab' && !this.builderOpen) e.preventDefault();
                this.keys[e.code] = true;
                if (e.repeat) return;

                if (e.code === (this.keybinds.builder.openBuilder || 'KeyB')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    if (this.builderOpen) this.closeBuilderAndApply();
                    else this.openBuilder(0);
                    return;
                }
                if (e.code === 'Escape' && this.builderOpen) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    this.closeBuilderAndApply();
                    return;
                }
                if (!this.builderOpen && e.code === (this.keybinds.builder.hidePieces || 'KeyV')) {
                    this.toggleHidePieces();
                    return;
                }
                if (!this.builderOpen && e.code === (this.keybinds.p1.camReset || 'KeyC')) {
                    this.resetDrivingCamera();
                    return;
                }
            }, true);

            window.addEventListener('keyup', e => {
                this.keys[e.code] = false;
            }, true);

            window.addEventListener('blur', () => { this.keys = {}; });
        }

        _update(dt) {
            dt = Math.min(dt, 0.05);

            if (this.builderOpen) {
                CC_BUILDER.update(dt);
                // Keep live vehicles pinned while building
                for (const f of this.frozenVehicles) {
                    if (f.rb && f.rb.enabled && f.rb.body && f.rb.entity && !f.rb.entity._destroyed && f.rb.entity.enabled) {
                        f.rb.linearVelocity = new pc.Vec3(0, 0, 0);
                        f.rb.angularVelocity = new pc.Vec3(0, 0, 0);
                    }
                }
                return;
            }

            if (!this._followHooked) this._hookFollowCamera();
            if (!this._deathTriggerHooked) this._hookDeathTrigger();
            if (!this._keyboardHooked) this._hookOriginalKeyboard();

            // Periodically suppress original ad promos, focus-pause overlays & tutorial popups!
            this._popupTimer -= dt;
            if (this._popupTimer <= 0) {
                this._popupTimer = 0.25;
                this._suppressPopups();
                this._applyCurrencyHacks();
                if (this.hacks.godMode) this._syncDeathTriggerEntities();
            }

            // Keyboard driving camera rotation (remappable camLeft/camRight + Numpad4/6/8/2!)
            const k = this.keys;
            const p1kb = this.keybinds.p1;
            if (k[p1kb.camLeft] || k['Numpad4']) { this.camOrbit[0].active = true; this.camOrbit[0].yaw += 110 * dt; }
            if (k[p1kb.camRight] || k['Numpad6']) { this.camOrbit[0].active = true; this.camOrbit[0].yaw -= 110 * dt; }
            if (k['Numpad8']) { this.camOrbit[0].active = true; this.camOrbit[0].pitch = pc.math.clamp(this.camOrbit[0].pitch + 70 * dt, -12, 78); }
            if (k['Numpad2']) { this.camOrbit[0].active = true; this.camOrbit[0].pitch = pc.math.clamp(this.camOrbit[0].pitch - 70 * dt, -12, 78); }

            this._syncLiveVehicles();

            for (const st of this.orderedVehicles) {
                this._updateVehicleMod(st, dt);
            }

            // Spawn any deferred rigidbody debris & ragdoll dummies safely OUTSIDE Ammo's physics step!
            if (this.pendingDebris.length) {
                const batch = this.pendingDebris.splice(0, this.pendingDebris.length);
                for (const d of batch) {
                    this._spawnBlockDebris(d.partId, d.color, d.pos, d.rot, d.initVel, d.blastOrigin, d.partMass);
                }
            }
            if (this.pendingRagdolls.length) {
                const rBatch = this.pendingRagdolls.splice(0, this.pendingRagdolls.length);
                for (const r of rBatch) {
                    this._spawnRagdollNow(r.pos, r.initVel, r.color);
                }
            }

            this._updateProjectilesAndDebris(dt);
            if (window.CC_MOD_UI) CC_MOD_UI.updateTelemetry(dt, this.orderedVehicles);
        }

        _updateProjectilesAndDebris(dt) {
            const rbSys = this.app.systems.rigidbody;
            for (let i = this.projectiles.length - 1; i >= 0; i--) {
                const p = this.projectiles[i];
                p.life -= dt;
                if (p.life <= 0 || !p.entity || p.entity._destroyed || !isFinite(p.pos.x) || !isFinite(p.vel.x)) {
                    if (p.entity && !p.entity._destroyed) p.entity.destroy();
                    this.projectiles.splice(i, 1);
                    continue;
                }
                if (!p.def.isBeam && p.def.projSpeed < 160) p.vel.y -= 14 * dt;
                const nextPos = p.pos.clone().add(p.vel.clone().mulScalar(dt));

                let hit = false;
                // Check rival player vehicles first!
                for (const st of this.orderedVehicles) {
                    if (!st || st === p.owner || !st.entity || st.entity._destroyed) continue;
                    if (st.entity.getPosition().distance(nextPos) < 2.2) {
                        hit = true;
                        this.explodeAt(nextPos, p.def.blastRadius || 2.5, p.def.damage || 35, p.owner, p.color);
                        break;
                    }
                }
                // World raycast ignoring shooter (guard against zero-length ray which can crash Ammo.js!)
                if (!hit && rbSys && p.pos.distanceSq(nextPos) > 1e-6 && isFinite(nextPos.x) && isFinite(nextPos.y) && isFinite(nextPos.z)) {
                    try {
                        const hits = rbSys.raycastAll(p.pos, nextPos);
                        let best = null, bd = 1e9;
                        for (const h of hits) {
                            if (!h || !h.entity) continue;
                            if (p.owner && h.entity === p.owner.entity) continue;
                            const d = h.point.distance(p.pos);
                            if (d < bd) { bd = d; best = h; }
                        }
                        if (best) {
                            hit = true;
                            this.explodeAt(best.point, p.def.blastRadius || 2.0, p.def.damage || 25, p.owner, p.color);
                        }
                    } catch (e) {}
                }
                if (hit) {
                    p.entity.destroy();
                    this.projectiles.splice(i, 1);
                } else {
                    p.pos.copy(nextPos);
                    p.entity.setPosition(p.pos);
                }
            }

            for (let i = this.effects.length - 1; i >= 0; i--) {
                const fx = this.effects[i];
                fx.t += dt;
                if (fx.t >= fx.duration || !fx.entity || fx.entity._destroyed) {
                    if (fx.entity && !fx.entity._destroyed) fx.entity.destroy();
                    this.effects.splice(i, 1);
                    continue;
                }
                const sc = pc.math.lerp(fx.startScale, fx.endScale, fx.t / fx.duration);
                fx.entity.setLocalScale(sc, sc, sc);
            }

            for (let i = this.debris.length - 1; i >= 0; i--) {
                const d = this.debris[i];
                d.life -= dt;
                if (d.life <= 0) {
                    if (d.entity && !d.entity._destroyed) d.entity.destroy();
                    this.debris.splice(i, 1);
                }
            }

            for (let i = this.ragdolls.length - 1; i >= 0; i--) {
                const rg = this.ragdolls[i];
                rg.life -= dt;
                if (rg.life <= 0) {
                    this._destroyRagdoll(rg);
                    this.ragdolls.splice(i, 1);
                }
            }
        }
    }

    window.CC_MOD = new CCModEngine();
    window.addEventListener('load', () => CC_MOD.boot());
})();
