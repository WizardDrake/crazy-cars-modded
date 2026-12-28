// Unobtrusive Mod HUD Bar + Full-Screen Plane-Crazy 3D Builder UI
// Sits cleanly on top of original Crazy Cars v1.3.2 without blocking Garage, Coins, or Split-Screen!

(function () {
    'use strict';

    const SAVE_KEY = 'cc_orig_mod_blueprints_v1';

    class CCModUI {
        constructor() {
            this.cb = {};
            this.activeCat = 'shapes';
            this.bannerTimer = 0;
            this.barCollapsed = false;
            this.dummySpawnOpts = { fwd: 2.0, right: 0.0, up: 0.5, count: 1 };
        }

        init(callbacks) {
            this.cb = callbacks;
            this._activeKeyCaptureCleanup = null;
            this._injectDOM();
            this._wireEvents();
            this.renderBuilderCatalog();
            this.renderSwatches();
            this.syncToggles();
            this.syncKeyHints();
        }

        _cancelKeyCapture() {
            if (this._activeKeyCaptureCleanup) {
                this._activeKeyCaptureCleanup();
                this._activeKeyCaptureCleanup = null;
            }
            window.CC_KEY_CAPTURE_ACTIVE = false;
        }

        _startKeyCapture(btnEl, onCaptured, onCancel) {
            this._cancelKeyCapture();
            window.CC_KEY_CAPTURE_ACTIVE = true;
            const prevText = btnEl.textContent;
            btnEl.textContent = 'Press any key... (Esc)';
            btnEl.classList.add('cc-key-listening');

            const cleanup = () => {
                window.removeEventListener('keydown', onKey, true);
                window.CC_KEY_CAPTURE_ACTIVE = false;
                btnEl.classList.remove('cc-key-listening');
                this._activeKeyCaptureCleanup = null;
            };
            const onKey = e => {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (e.repeat) return;
                cleanup();
                if (e.code === 'Escape') {
                    btnEl.textContent = prevText;
                    if (onCancel) onCancel();
                    return;
                }
                CC_AUDIO.playClick(820);
                onCaptured(e.code);
            };
            this._activeKeyCaptureCleanup = () => {
                cleanup();
                btnEl.textContent = prevText;
            };
            window.addEventListener('keydown', onKey, true);
        }

        syncKeyHints() {
            if (!window.CC_MOD) return;
            const p1 = CC_MOD.keybinds.p1;
            const b = CC_MOD.keybinds.builder;
            const f = c => CC_MOD.formatKeyCode(c);
            const hint = document.getElementById('mp-hint');
            if (hint) {
                hint.textContent = `${f(p1.boost)}: Engines • ${f(p1.fire)}: Fire • ${f(b.hidePieces)}: Hide Pieces • ${f(b.openBuilder)}: Builder • ⌨️ Remap All`;
            }
            const bBtn = document.getElementById('m-btn-builder');
            if (bBtn) bBtn.textContent = `🔧 Builder [${f(b.openBuilder)}]`;
            const lBtn = document.getElementById('b-btn-launch');
            if (lBtn) lBtn.textContent = `🚀 LAUNCH! [${f(b.openBuilder)}]`;
            const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
            setTxt('b-tool-place', `➕ Place [${f(b.toolPlace)}]`);
            setTxt('b-tool-delete', `🗑️ Del [${f(b.toolDelete)}]`);
            setTxt('b-tool-paint', `🎨 Paint [${f(b.toolPaint)}]`);
            setTxt('b-tool-orbit', `🔄 Orbit [${f(b.toolOrbit)}]`);
            setTxt('b-tool-config', `⚙️ Edit Part [${f(b.toolConfig)}]`);
            setTxt('b-rot-y', `↻ Yaw [${f(b.rotYaw)}]`);
            setTxt('b-rot-x', `⤾ Pitch [${f(b.rotPitch)}]`);
            const mBtn = document.getElementById('b-mirror');
            if (mBtn && window.CC_BUILDER) mBtn.textContent = `🪞 Mirror: ${CC_BUILDER.mirrorMode ? 'ON' : 'OFF'} [${f(b.mirror)}]`;
            this.syncToggles();
        }

        _blur(el) { if (el && el.blur) el.blur(); }

        _injectDOM() {
            const root = document.createElement('div');
            root.id = 'cc-mod-root';
            root.innerHTML = `
                <!-- COMPACT TOP-CENTER MOD BAR (Never blocks original top-left menu or top-right coins!) -->
                <div id="cc-mod-bar">
                    <button class="cc-btn cc-btn-builder" id="m-btn-builder">🔧 Builder [B]</button>
                    <button class="cc-btn cc-btn-hacks" id="m-btn-hacks">⚡ Hacks</button>
                    <button class="cc-btn" id="m-btn-destruct">💥 Destruct: OFF</button>
                    <button class="cc-btn" id="m-btn-pvp">⚔️ PvP: OFF</button>
                    <button class="cc-btn" id="m-btn-hide-parts" title="Hide or Show attached pieces while driving">👁️ Pieces</button>
                    <button class="cc-btn" id="m-btn-repair" title="Repair broken parts">🔄</button>
                    <button class="cc-btn" id="m-btn-keys" title="Remap All Keys">⌨️</button>
                    <button class="cc-btn" id="m-btn-collapse" title="Hide/Show Mod Bar">▴</button>
                </div>
                <button class="cc-btn cc-btn-builder hidden" id="m-btn-expand">🔧 Mod Bar ▾</button>

                <!-- PVP SCOREBOARD (Visible when 2P + PvP ON) -->
                <div id="cc-pvp-scoreboard" class="hidden">
                    <span class="score-p1">P1 KOs: <span id="score-p1-val">0</span></span>
                    <span style="color:var(--text-dim)">⚔️</span>
                    <span class="score-p2">P2 KOs: <span id="score-p2-val">0</span></span>
                </div>

                <!-- BANNER -->
                <div id="cc-banner" class="hidden"></div>

                <!-- COMPACT BOTTOM-CENTER MOD STATUS PILL -->
                <div id="cc-mod-pill">
                    <span id="mp-mode" class="mp-badge">🚗 STOCK + PARTS</span>
                    <span id="mp-parts">Parts: 7/7</span>
                    <span id="mp-speed" class="mp-speed">0 KM/H</span>
                    <span id="mp-hint" class="mp-hint">Drag/J-U: Rotate Cam (C Reset) • Shift: Boost • F: Fire • B: Builder</span>
                </div>

                <!-- FULL-SCREEN PLANE-CRAZY 3D BUILDER OVERLAY -->
                <div id="cc-builder-ui" class="hidden">
                    <div class="b-topbar">
                        <div class="b-bar-group">
                            <span style="font-weight:900;color:var(--accent-gold);font-size:13.5px;">🔧 CRAFT BUILDER</span>
                            <!-- MODE 1 vs MODE 2 vs MODE 3 SWITCHER -->
                            <div class="b-bar-group b-mode-tabs">
                                <button class="cc-btn cc-btn-on" id="b-mode-attach">🚗 Attach to Stock Car</button>
                                <button class="cc-btn" id="b-mode-custom">🧱 Brand-New Craft</button>
                                <button class="cc-btn" id="b-mode-imported">📦 Import 3D Model</button>
                            </div>
                            <!-- 2P PLAYER SWITCHER (Shown when original Split-Screen is active!) -->
                            <div id="b-player-switch" class="b-bar-group hidden">
                                <button class="cc-btn cc-btn-on" id="b-edit-p1">P1</button>
                                <button class="cc-btn" id="b-edit-p2">P2</button>
                            </div>
                        </div>

                        <div class="b-bar-group">
                            <button class="cc-btn cc-btn-on" id="b-tool-place">➕ Place [1]</button>
                            <button class="cc-btn" id="b-tool-delete">🗑️ Del [2]</button>
                            <button class="cc-btn" id="b-tool-paint">🎨 Paint [3]</button>
                            <button class="cc-btn" id="b-tool-orbit">🔄 Orbit [4]</button>
                            <button class="cc-btn cc-btn-gold" id="b-tool-config">⚙️ Edit Part [5]</button>
                            <button class="cc-btn" id="b-rot-y">↻ Yaw [R]</button>
                            <button class="cc-btn" id="b-rot-x">⤾ Pitch [T]</button>
                            <button class="cc-btn cc-btn-on" id="b-mirror">🪞 Mirror: ON [M]</button>
                            <button class="cc-btn" id="b-undo" title="Ctrl+Z">↩️</button>
                            <button class="cc-btn" id="b-redo" title="Ctrl+Y">↪️</button>
                            <button class="cc-btn" id="b-raise" title="Raise parts">⬆️</button>
                            <button class="cc-btn cc-btn-danger" id="b-clear">🧹 Clear</button>
                        </div>

                        <div class="b-bar-group">
                            <button class="cc-btn cc-btn-gold" id="b-btn-presets">📦 Presets</button>
                            <button class="cc-btn" id="b-btn-saves">💾 Saves</button>
                            <button class="cc-btn cc-btn-primary" id="b-btn-launch">🚀 LAUNCH! [B]</button>
                        </div>
                    </div>

                    <div class="b-middle">
                        <!-- Left Craft Stats, Import Controls & Paint -->
                        <div class="b-panel">
                            <h4 id="b-mode-heading">Stock Car + Attachments</h4>
                            <!-- IMPORTED 3D MODEL PANEL (Visible in Import 3D Model mode!) -->
                            <div id="b-import-panel" class="b-import-panel hidden">
                                <input type="file" id="b-import-file" accept=".glb,.gltf,.obj,.stl,.ply,.dae,.off,.3ds" class="hidden" />
                                <button class="cc-btn cc-btn-builder" id="b-btn-pick-model" style="width:100%;min-height:34px;font-size:11.5px;">📂 Import 3D Model</button>
                                <div class="bi-formats">Supports: .glb .gltf .obj .stl .ply .dae .off .3ds</div>
                                <div id="b-import-status" class="bi-status">No model loaded yet</div>
                                <div id="b-import-wheel-alert" class="bi-wheel-alert hidden">
                                    <span id="b-import-wheel-txt">🛞 Place at least 2 Wheel blocks to define wheel locations!</span>
                                    <button class="cc-btn cc-btn-gold" id="b-btn-select-wheel" style="width:100%;min-height:28px;font-size:11px;margin-top:4px;">🛞 Pick Wheel Block</button>
                                </div>
                                <div id="b-import-controls" class="bi-controls hidden">
                                    <div class="be-row">
                                        <label><span>📏 Model Scale</span><strong id="bi-scale-val">1.0x</strong></label>
                                        <input type="range" class="be-range" id="bi-scale" min="0.2" max="3.5" step="0.05" value="1.0" />
                                    </div>
                                    <div class="be-row">
                                        <label><span>↕️ Body Height</span><strong id="bi-offy-val">0.35</strong></label>
                                        <input type="range" class="be-range" id="bi-offy" min="-1.5" max="3.5" step="0.05" value="0.35" />
                                    </div>
                                    <div class="bi-rot-row">
                                        <button class="cc-btn" id="bi-roty" title="Rotate model Yaw 90°">↻ Y</button>
                                        <button class="cc-btn" id="bi-rotx" title="Rotate model Pitch 90°">⤾ X</button>
                                        <button class="cc-btn" id="bi-rotz" title="Rotate model Roll 90°">⟳ Z</button>
                                        <button class="cc-btn cc-btn-on" id="bi-colbox" title="Toggle Auto-Collider Box Preview">📦</button>
                                        <button class="cc-btn" id="bi-tint" title="Apply Paint Color Tint">🎨</button>
                                    </div>
                                </div>
                            </div>
                            <div class="b-badges" id="b-badges"></div>
                            <div class="b-stat-grid">
                                <div class="b-stat"><span>Parts</span><strong id="bs-count">0</strong></div>
                                <div class="b-stat"><span>Density</span><strong id="bs-density">0t (1x)</strong></div>
                                <div class="b-stat"><span>Thrust</span><strong id="bs-thrust">0</strong></div>
                                <div class="b-stat"><span>Recoil</span><strong id="bs-recoil">0</strong></div>
                                <div class="b-stat"><span>Float</span><strong id="bs-float">0</strong></div>
                                <div class="b-stat"><span>Est. Top</span><strong id="bs-speed">0 km/h</strong></div>
                            </div>
                            <h4>Paint Color</h4>
                            <div class="b-swatches" id="b-swatches"></div>
                            <button class="cc-btn" id="b-paint-all" style="width:100%;margin-bottom:8px;min-height:30px;font-size:11px;">🖌️ Paint All Parts</button>
                            <h4>Camera</h4>
                            <div class="b-cam-row">
                                <button class="cc-btn" id="b-cam-iso">Iso</button>
                                <button class="cc-btn" id="b-cam-top">Top</button>
                                <button class="cc-btn" id="b-cam-front">Front</button>
                                <button class="cc-btn" id="b-cam-side">Side</button>
                            </div>
                        </div>

                        <!-- Right Selected Part Info & Individual Part Property Editor -->
                        <div class="b-panel b-part-info" id="b-right-panel">
                            <div id="b-info-view">
                                <h4>Selected Part</h4>
                                <div class="pi-name" id="b-pi-name">Afterburner Jet</div>
                                <div class="pi-desc" id="b-pi-desc"></div>
                                <div class="pi-tags" id="b-pi-tags"></div>
                                <div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border-glass);font-size:10.5px;color:var(--text-dim);line-height:1.4;">
                                    <b>Drag anywhere</b> to rotate camera! Click <b>⚙️ Edit Part [5]</b> then tap any placed part to customize its <b>Power, Recoil, Fire Rate, Lift, Buoyancy, HP</b> &amp; more!
                                </div>
                            </div>
                            <div id="b-editor-view" class="hidden">
                                <h4>⚙️ Edit Individual Part</h4>
                                <div class="pi-name" id="be-part-name">Click any placed part...</div>
                                <div id="be-fields" class="be-fields"></div>
                                <div id="be-actions" class="be-actions hidden">
                                    <button class="cc-btn cc-btn-on" id="be-apply-all" style="width:100%;min-height:30px;font-size:11px;">📋 Apply to All Same Parts</button>
                                    <button class="cc-btn" id="be-reset-one" style="width:100%;min-height:28px;font-size:11px;">↺ Reset Part Defaults</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="b-dock">
                        <div class="b-cats" id="b-cats"></div>
                        <div class="b-parts-strip" id="b-parts-strip"></div>
                    </div>
                </div>

                <!-- MODAL -->
                <div id="cc-modal-backdrop" class="cc-modal-backdrop hidden">
                    <div class="cc-modal">
                        <div class="cc-modal-head">
                            <h3 id="cc-modal-title">Modal</h3>
                            <button class="cc-btn" id="cc-modal-close">✕ Close</button>
                        </div>
                        <div id="cc-modal-body"></div>
                    </div>
                </div>
            `;
            document.body.appendChild(root);
        }

        _wireEvents() {
            // Prevent clicking any mod HUD / builder / modal button from blurring #application-canvas
            // OR clicking through onto the PlayCanvas canvas UI underneath!
            const modRoot = document.getElementById('cc-mod-root');
            if (modRoot) {
                for (const evName of ['mousedown', 'pointerdown', 'mouseup', 'pointerup', 'touchstart', 'touchend']) {
                    modRoot.addEventListener(evName, e => {
                        if (e.target && e.target !== modRoot) {
                            e.stopPropagation();
                            const tag = e.target.tagName;
                            if ((evName === 'mousedown' || evName === 'pointerdown') && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && tag !== 'OPTION') {
                                e.preventDefault();
                            }
                        }
                    });
                }
            }

            const on = (id, fn) => {
                const el = document.getElementById(id);
                if (el) el.addEventListener('click', e => {
                    e.stopPropagation();
                    this._blur(el);
                    fn(e);
                    const c = document.getElementById('application-canvas');
                    if (c && (!document.activeElement || document.activeElement.tagName !== 'INPUT')) c.focus();
                });
            };

            // Top Mod Bar
            on('m-btn-builder', () => this.cb.openBuilder());
            on('m-btn-hacks', () => this.openHacksModal());
            on('m-btn-destruct', () => this.cb.toggleDestruction());
            on('m-btn-pvp', () => this.cb.togglePvp());
            on('m-btn-hide-parts', () => this.cb.toggleHidePieces());
            on('m-btn-repair', () => this.cb.repairAll());
            on('m-btn-keys', () => this.openKeysModal());
            on('m-btn-collapse', () => {
                this.barCollapsed = true;
                document.getElementById('cc-mod-bar').classList.add('hidden');
                document.getElementById('m-btn-expand').classList.remove('hidden');
            });
            on('m-btn-expand', () => {
                this.barCollapsed = false;
                document.getElementById('cc-mod-bar').classList.remove('hidden');
                document.getElementById('m-btn-expand').classList.add('hidden');
            });

            // Builder Controls
            on('b-mode-attach', () => this.cb.switchBuilderMode('attach'));
            on('b-mode-custom', () => this.cb.switchBuilderMode('custom'));
            on('b-mode-imported', () => this.cb.switchBuilderMode('imported'));
            on('b-btn-pick-model', () => {
                const inp = document.getElementById('b-import-file');
                if (inp) { inp.value = ''; inp.click(); }
            });
            const fileInp = document.getElementById('b-import-file');
            if (fileInp) {
                fileInp.addEventListener('change', e => {
                    const f = e.target.files && e.target.files[0];
                    if (f) this._handleImportFile(f);
                });
            }
            // Drag-and-drop 3D model files directly onto Builder!
            const bOverlay = document.getElementById('cc-builder-ui');
            if (bOverlay) {
                bOverlay.addEventListener('dragover', e => { e.preventDefault(); });
                bOverlay.addEventListener('drop', e => {
                    e.preventDefault();
                    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
                    if (f) {
                        if (CC_BUILDER.buildMode !== 'imported') this.cb.switchBuilderMode('imported');
                        this._handleImportFile(f);
                    }
                });
            }
            on('b-btn-select-wheel', () => {
                this.activeCat = 'wheels';
                CC_BUILDER.setSelectedPart('arcade_wheel');
                this.renderBuilderCatalog();
                this.renderSwatches();
                this.refreshBuilderToolbar();
                this.updatePartInfo('arcade_wheel');
                CC_AUDIO.playClick(680);
            });
            const biScale = document.getElementById('bi-scale');
            if (biScale) biScale.addEventListener('input', () => {
                const v = parseFloat(biScale.value);
                document.getElementById('bi-scale-val').textContent = v.toFixed(2) + 'x';
                CC_BUILDER.updateImportedTransform({ scale: v });
            });
            const biOffY = document.getElementById('bi-offy');
            if (biOffY) biOffY.addEventListener('input', () => {
                const v = parseFloat(biOffY.value);
                document.getElementById('bi-offy-val').textContent = v.toFixed(2);
                CC_BUILDER.updateImportedTransform({ offsetY: v });
            });
            const rotModel = axisIdx => {
                if (!CC_BUILDER.importedModel) return;
                const r = (CC_BUILDER.importedModel.rot || [0, 0, 0]).slice();
                r[axisIdx] = (r[axisIdx] + 90) % 360;
                CC_BUILDER.updateImportedTransform({ rot: r });
                CC_AUDIO.playClick(640);
            };
            on('bi-roty', () => rotModel(1));
            on('bi-rotx', () => rotModel(0));
            on('bi-rotz', () => rotModel(2));
            on('bi-colbox', () => {
                const onState = CC_BUILDER.toggleColliderPreview();
                document.getElementById('bi-colbox').classList.toggle('cc-btn-on', onState);
                CC_AUDIO.playClick(620);
            });
            on('bi-tint', () => {
                if (!CC_BUILDER.importedModel) return;
                const next = !CC_BUILDER.importedModel.useTint;
                CC_BUILDER.updateImportedTransform({ useTint: next, color: CC_BUILDER.selectedColor });
                document.getElementById('bi-tint').classList.toggle('cc-btn-on', next);
                CC_AUDIO.playClick(700);
            });
            on('b-edit-p1', () => this.cb.switchBuilderPlayer(0));
            on('b-edit-p2', () => this.cb.switchBuilderPlayer(1));
            on('b-tool-place', () => { CC_BUILDER.setTool('place'); this.refreshBuilderToolbar(); });
            on('b-tool-delete', () => { CC_BUILDER.setTool('delete'); this.refreshBuilderToolbar(); });
            on('b-tool-paint', () => { CC_BUILDER.setTool('paint'); this.refreshBuilderToolbar(); });
            on('b-tool-orbit', () => { CC_BUILDER.setTool('orbit'); this.refreshBuilderToolbar(); });
            on('b-tool-config', () => { CC_BUILDER.setTool('config'); this.refreshBuilderToolbar(); });
            on('be-apply-all', () => CC_BUILDER.applySelectedPropsToAllSame());
            on('be-reset-one', () => CC_BUILDER.resetSelectedBlockProps());
            on('b-rot-y', () => { CC_BUILDER.rotatePart('y'); this.refreshBuilderToolbar(); });
            on('b-rot-x', () => { CC_BUILDER.rotatePart('x'); this.refreshBuilderToolbar(); });
            on('b-mirror', () => { CC_BUILDER.toggleMirror(); this.refreshBuilderToolbar(); });
            on('b-undo', () => CC_BUILDER.undo());
            on('b-redo', () => CC_BUILDER.redo());
            on('b-raise', () => CC_BUILDER.nudgeY(1));
            on('b-clear', () => CC_BUILDER.clearBuild());
            on('b-paint-all', () => CC_BUILDER.paintAll());
            on('b-cam-iso', () => CC_BUILDER.setCameraPreset('iso'));
            on('b-cam-top', () => CC_BUILDER.setCameraPreset('top'));
            on('b-cam-front', () => CC_BUILDER.setCameraPreset('front'));
            on('b-cam-side', () => CC_BUILDER.setCameraPreset('side'));
            on('b-btn-presets', () => this.openPresetsModal());
            on('b-btn-saves', () => this.openSavesModal());
            on('b-btn-launch', () => {
                // In Imported Model mode with a model loaded, require player to place at least 2 Wheel blocks to define wheel locations!
                if (CC_BUILDER.buildMode === 'imported' && CC_BUILDER.importedModel && CC_BUILDER.importedModel.data) {
                    const wheelCount = CC_BUILDER.blocks.filter(b => CC_PARTS.PARTS[b.id] && CC_PARTS.PARTS[b.id].wheel).length;
                    if (wheelCount < 2) {
                        const al = document.getElementById('b-import-wheel-alert');
                        if (al) { al.classList.remove('hidden'); al.classList.add('bi-wheel-shake'); setTimeout(() => al.classList.remove('bi-wheel-shake'), 450); }
                        this.activeCat = 'wheels';
                        CC_BUILDER.setSelectedPart('arcade_wheel');
                        this.renderBuilderCatalog();
                        this.refreshBuilderToolbar();
                        CC_AUDIO.playDelete();
                        return;
                    }
                }
                this.cb.launchFromBuilder();
            });

            on('cc-modal-close', () => this.closeModal());
            document.getElementById('cc-modal-backdrop').addEventListener('click', e => {
                if (e.target.id === 'cc-modal-backdrop') this.closeModal();
            });
        }

        syncSplitState(is2P) {
            const sb = document.getElementById('cc-pvp-scoreboard');
            if (sb) sb.classList.toggle('hidden', !(is2P && CC_MOD.pvpMode));
        }

        syncToggles() {
            const dBtn = document.getElementById('m-btn-destruct');
            if (dBtn) {
                dBtn.textContent = `💥 Destruct: ${CC_MOD.naturalDestruction ? 'ON' : 'OFF'}`;
                dBtn.classList.toggle('cc-btn-on', CC_MOD.naturalDestruction);
            }
            const pBtn = document.getElementById('m-btn-pvp');
            if (pBtn) {
                pBtn.textContent = `⚔️ PvP: ${CC_MOD.pvpMode ? 'ON' : 'OFF'}`;
                pBtn.classList.toggle('cc-btn-warn-on', CC_MOD.pvpMode);
            }
            const hBtn = document.getElementById('m-btn-hide-parts');
            if (hBtn) {
                const hk = CC_MOD.formatKeyCode(CC_MOD.keybinds.builder.hidePieces);
                hBtn.textContent = CC_MOD.hidePieces ? `🙈 Hidden [${hk}]` : `👁️ Pieces [${hk}]`;
                hBtn.classList.toggle('cc-btn-gold', CC_MOD.hidePieces);
            }
            const sb = document.getElementById('cc-pvp-scoreboard');
            if (sb) {
                sb.classList.toggle('hidden', !(CC_MOD.orderedVehicles.length >= 2 && CC_MOD.pvpMode));
                document.getElementById('score-p1-val').textContent = CC_MOD.pvpScores[0];
                document.getElementById('score-p2-val').textContent = CC_MOD.pvpScores[1];
            }
            this.syncHacksButton();
        }

        syncHacksButton() {
            const hb = document.getElementById('m-btn-hacks');
            if (hb) {
                const any = CC_MOD.hasActiveHacks();
                hb.classList.toggle('cc-btn-hacks-active', any);
                hb.textContent = any ? '⚡ Hacks: ON' : '⚡ Hacks';
            }
        }

        openHacksModal() {
            const wrap = document.createElement('div');
            const render = () => {
                const h = CC_MOD.hacks;
                wrap.innerHTML = `
                    <div class="hk-grid">
                        <button class="hk-card ${h.infStars ? 'on' : ''}" data-hk="infStars">
                            <div><strong>⭐ Infinite Stars</strong><small>Locks Stars at 9,999,999</small></div>
                            <span class="hk-pill">${h.infStars ? 'ON' : 'OFF'}</span>
                        </button>
                        <button class="hk-card ${h.infWrenches ? 'on' : ''}" data-hk="infWrenches">
                            <div><strong>🔧 Infinite Wrenches</strong><small>Locks Wrenches at 999,999</small></div>
                            <span class="hk-pill">${h.infWrenches ? 'ON' : 'OFF'}</span>
                        </button>
                        <button class="hk-card ${h.godMode ? 'on' : ''}" data-hk="godMode">
                            <div><strong>🛡️ God Mode</strong><small>Invincible in crashes, PvP &amp; water!</small></div>
                            <span class="hk-pill">${h.godMode ? 'ON' : 'OFF'}</span>
                        </button>
                        <button class="hk-card ${h.rapidFire ? 'on' : ''}" data-hk="rapidFire">
                            <div><strong>🔥 Rapid Fire / No CD</strong><small>4× weapon rate &amp; instant jump</small></div>
                            <span class="hk-pill">${h.rapidFire ? 'ON' : 'OFF'}</span>
                        </button>
                        <button class="hk-card ${h.flyMode ? 'on' : ''}" data-hk="flyMode">
                            <div><strong>✈️ Fly Anywhere</strong><small>Hold Space to fly in ANY car</small></div>
                            <span class="hk-pill">${h.flyMode ? 'ON' : 'OFF'}</span>
                        </button>
                        <button class="hk-card hk-action" id="hk-unlock-all">
                            <div><strong>🔓 Unlock All Stock Cars</strong><small>Adds every stock car to Garage</small></div>
                            <span class="hk-pill" id="hk-unlock-pill">GO</span>
                        </button>
                    </div>

                    <div class="hk-section">
                        <span class="hk-label">🚀 Super Speed Multiplier</span>
                        <div class="hk-btn-row">
                            ${[1, 2, 5, 10].map(m => `<button class="cc-btn ${h.speedMult === m ? 'cc-btn-on' : ''}" data-spd="${m}">${m}x</button>`).join('')}
                        </div>
                    </div>

                    <div class="hk-section">
                        <span class="hk-label">🌙 Gravity Mode</span>
                        <div class="hk-btn-row">
                            <button class="cc-btn ${h.gravityMode === 'normal' ? 'cc-btn-on' : ''}" data-grav="normal">🌍 Normal</button>
                            <button class="cc-btn ${h.gravityMode === 'moon' ? 'cc-btn-on' : ''}" data-grav="moon">🌙 Moon</button>
                            <button class="cc-btn ${h.gravityMode === 'zerog' ? 'cc-btn-on' : ''}" data-grav="zerog">🌌 Zero-G</button>
                        </div>
                    </div>

                    <div class="hk-section">
                        <span class="hk-label">🪆 Spawn Crash Dummy Ragdolls (Units: Full Default Car Lengths)</span>
                        <div class="hk-dummy-grid">
                            <label><span>Forward / Back</span><input type="number" step="0.5" class="cc-input hk-num" id="hk-dm-fwd" value="${this.dummySpawnOpts.fwd}" /></label>
                            <label><span>Left (-) / Right (+)</span><input type="number" step="0.5" class="cc-input hk-num" id="hk-dm-rgt" value="${this.dummySpawnOpts.right}" /></label>
                            <label><span>Up / Down</span><input type="number" step="0.5" class="cc-input hk-num" id="hk-dm-up" value="${this.dummySpawnOpts.up}" /></label>
                            <label><span>Count (1–10)</span><input type="number" min="1" max="10" step="1" class="cc-input hk-num" id="hk-dm-cnt" value="${this.dummySpawnOpts.count}" /></label>
                        </div>
                        <div class="hk-btn-row" style="margin-top:7px;">
                            <button class="cc-btn cc-btn-primary" id="hk-dm-spawn" style="padding:7px 12px;font-size:12.5px;">🪆 Spawn Dummies!</button>
                            <button class="cc-btn" id="hk-dm-preset1" style="font-size:11.5px;">2 Ahead</button>
                            <button class="cc-btn" id="hk-dm-preset2" style="font-size:11.5px;">5 Bowling Line</button>
                            <button class="cc-btn cc-btn-danger" id="hk-dm-clear" style="font-size:11.5px;">🧹 Clear</button>
                        </div>
                    </div>

                    <div class="hk-section" style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button class="cc-btn cc-btn-gold" id="hk-give-bundle" style="flex:1;">🎁 +10,000 Stars &amp; +1,000 Wrenches</button>
                    </div>
                `;

                const readDummyInputs = () => {
                    this.dummySpawnOpts.fwd = parseFloat(wrap.querySelector('#hk-dm-fwd').value) || 0;
                    this.dummySpawnOpts.right = parseFloat(wrap.querySelector('#hk-dm-rgt').value) || 0;
                    this.dummySpawnOpts.up = parseFloat(wrap.querySelector('#hk-dm-up').value) || 0;
                    this.dummySpawnOpts.count = pc.math.clamp(parseInt(wrap.querySelector('#hk-dm-cnt').value, 10) || 1, 1, 10);
                };
                wrap.querySelector('#hk-dm-spawn').onclick = () => {
                    readDummyInputs();
                    const o = this.dummySpawnOpts;
                    CC_MOD.spawnDummyRelative(o.fwd, o.right, o.up, o.count);
                };
                wrap.querySelector('#hk-dm-preset1').onclick = () => {
                    this.dummySpawnOpts = { fwd: 2.0, right: 0.0, up: 0.5, count: 1 };
                    CC_MOD.spawnDummyRelative(2.0, 0.0, 0.5, 1);
                    render();
                };
                wrap.querySelector('#hk-dm-preset2').onclick = () => {
                    this.dummySpawnOpts = { fwd: 4.0, right: 0.0, up: 0.5, count: 5 };
                    CC_MOD.spawnDummyRelative(4.0, 0.0, 0.5, 5);
                    render();
                };
                wrap.querySelector('#hk-dm-clear').onclick = () => {
                    CC_MOD.clearRagdolls();
                };

                wrap.querySelectorAll('[data-hk]').forEach(btn => {
                    btn.onclick = () => { CC_MOD.toggleHack(btn.dataset.hk); render(); };
                });
                wrap.querySelectorAll('[data-spd]').forEach(btn => {
                    btn.onclick = () => { CC_MOD.setSpeedMult(parseInt(btn.dataset.spd, 10)); render(); };
                });
                wrap.querySelectorAll('[data-grav]').forEach(btn => {
                    btn.onclick = () => { CC_MOD.setGravityMode(btn.dataset.grav); render(); };
                });
                wrap.querySelector('#hk-give-bundle').onclick = () => {
                    CC_MOD.grantCurrencyBundle(10000, 1000);
                };
                wrap.querySelector('#hk-unlock-all').onclick = () => {
                    const count = CC_MOD.unlockAllStockCars();
                    const pill = wrap.querySelector('#hk-unlock-pill');
                    if (pill) pill.textContent = count > 0 ? `+${count}!` : 'ALL OWNED';
                };
            };
            render();
            this._openModal('⚡ Mod Hacks & Sandbox Cheats', wrap);
        }

        showBanner() {
            // Keep screen popup-free! (PvP KO score updates directly on the compact scoreboard.)
        }

        updateTelemetry(dt, liveVehicles) {
            if (this.bannerTimer > 0) {
                this.bannerTimer -= dt;
                if (this.bannerTimer <= 0) document.getElementById('cc-banner').classList.add('hidden');
            }
            const pill = document.getElementById('cc-mod-pill');
            if (!pill) return;
            const p1 = liveVehicles[0];
            if (!p1 || !p1.entity || p1.entity._destroyed || !p1.entity.rigidbody || !p1.entity.rigidbody.body) {
                pill.classList.add('hidden');
                return;
            }
            pill.classList.remove('hidden');
            const cfg = CC_MOD.playerConfigs[0];
            const lv = p1.entity.rigidbody.linearVelocity;
            const spd = (lv && isFinite(lv.x) && isFinite(lv.y) && isFinite(lv.z)) ? Math.round(lv.length() * 3.6) : 0;
            document.getElementById('mp-mode').textContent = cfg.mode === 'custom'
                ? '🧱 CUSTOM CRAFT'
                : (cfg.mode === 'imported' ? '📦 IMPORTED CAR' : '🚗 STOCK + PARTS');
            document.getElementById('mp-parts').textContent = `Parts: ${p1.stats.activeParts}/${p1.blocks.length}`;
            const spdEl = document.getElementById('mp-speed');
            spdEl.textContent = spd >= 700 ? `⚡ ${spd} KM/H MACH!` : `${spd} KM/H`;
            spdEl.classList.toggle('mach', spd >= 700);
        }

        async _handleImportFile(file) {
            const stEl = document.getElementById('b-import-status');
            if (stEl) stEl.textContent = `⏳ Parsing ${file.name}...`;
            try {
                const app = pc.Application.getApplication();
                const data = await CC_IMPORTER.importFile(app, file);
                CC_BUILDER.setImportedModel(data);
                this.activeCat = 'wheels';
                this.renderBuilderCatalog();
                this.refreshBuilderToolbar();
                this.updatePartInfo('arcade_wheel');
                this.refreshImportPanel();
                CC_AUDIO.playJump();
            } catch (err) {
                if (stEl) stEl.textContent = '❌ ' + (err && err.message ? err.message : 'Failed to import model');
                CC_AUDIO.playDelete();
            }
        }

        refreshImportPanel() {
            const panel = document.getElementById('b-import-panel');
            if (!panel) return;
            const isImp = CC_BUILDER.buildMode === 'imported';
            panel.classList.toggle('hidden', !isImp);
            if (!isImp) return;

            const im = CC_BUILDER.importedModel;
            const stEl = document.getElementById('b-import-status');
            const ctrls = document.getElementById('b-import-controls');
            const al = document.getElementById('b-import-wheel-alert');
            const alTxt = document.getElementById('b-import-wheel-txt');

            if (im && im.data) {
                const tris = im.data.triangles ? ` (${im.data.triangles.toLocaleString()} tris)` : '';
                if (stEl) stEl.textContent = `✅ ${im.data.name}${tris}`;
                if (ctrls) ctrls.classList.remove('hidden');
                const sc = document.getElementById('bi-scale');
                const oy = document.getElementById('bi-offy');
                if (sc) { sc.value = im.scale; document.getElementById('bi-scale-val').textContent = Number(im.scale).toFixed(2) + 'x'; }
                if (oy) { oy.value = im.offsetY; document.getElementById('bi-offy-val').textContent = Number(im.offsetY).toFixed(2); }
                const cb = document.getElementById('bi-colbox');
                if (cb) cb.classList.toggle('cc-btn-on', CC_BUILDER.showColliderPreview);
                const tb = document.getElementById('bi-tint');
                if (tb) tb.classList.toggle('cc-btn-on', !!im.useTint);

                const wheelCount = CC_BUILDER.blocks.filter(b => CC_PARTS.PARTS[b.id] && CC_PARTS.PARTS[b.id].wheel).length;
                if (al && alTxt) {
                    al.classList.remove('hidden');
                    al.classList.toggle('ok', wheelCount >= 2);
                    alTxt.textContent = wheelCount >= 2
                        ? `✅ ${wheelCount} Wheel blocks placed! Auto-collider clears wheels.`
                        : `🛞 Place ${2 - wheelCount} more Wheel block(s) to define wheel locations!`;
                }
            } else {
                if (stEl) stEl.textContent = 'Drop or click to import a 3D car model!';
                if (ctrls) ctrls.classList.add('hidden');
                if (al) al.classList.add('hidden');
            }
        }

        showBuilder(is2P, editingPlayer, mode) {
            document.getElementById('cc-mod-bar').classList.add('hidden');
            document.getElementById('m-btn-expand').classList.add('hidden');
            document.getElementById('cc-mod-pill').classList.add('hidden');
            document.getElementById('cc-builder-ui').classList.remove('hidden');

            document.getElementById('b-mode-attach').classList.toggle('cc-btn-on', mode === 'attach');
            document.getElementById('b-mode-custom').classList.toggle('cc-btn-on', mode === 'custom');
            document.getElementById('b-mode-imported').classList.toggle('cc-btn-on', mode === 'imported');
            document.getElementById('b-mode-heading').textContent = mode === 'attach'
                ? 'Stock Car + Attachments'
                : (mode === 'imported' ? 'Imported 3D Model Car' : 'Brand-New Custom Craft');

            const sw = document.getElementById('b-player-switch');
            sw.classList.toggle('hidden', !is2P);
            document.getElementById('b-edit-p1').classList.toggle('cc-btn-on', editingPlayer === 0);
            document.getElementById('b-edit-p2').classList.toggle('cc-btn-on', editingPlayer === 1);

            this.refreshImportPanel();
            this.refreshBuilderToolbar();
            this.updateBuilderStats(CC_BUILDER.blocks, mode);
            this.updatePartInfo(CC_BUILDER.selectedPart);
        }

        hideBuilder() {
            this._cancelKeyCapture();
            document.getElementById('cc-builder-ui').classList.add('hidden');
            if (this.barCollapsed) document.getElementById('m-btn-expand').classList.remove('hidden');
            else document.getElementById('cc-mod-bar').classList.remove('hidden');
            this.syncToggles();
            this.syncKeyHints();
        }

        renderBuilderCatalog() {
            const catsEl = document.getElementById('b-cats');
            catsEl.innerHTML = '';
            for (const cat of CC_PARTS.CATEGORIES) {
                const btn = document.createElement('button');
                btn.className = 'b-cat-btn' + (cat.id === this.activeCat ? ' active' : '');
                btn.textContent = `${cat.icon} ${cat.name}`;
                btn.onclick = () => {
                    this._blur(btn);
                    this.activeCat = cat.id;
                    this.renderBuilderCatalog();
                    CC_AUDIO.playClick(600);
                };
                catsEl.appendChild(btn);
            }
            const strip = document.getElementById('b-parts-strip');
            strip.innerHTML = '';
            const parts = Object.values(CC_PARTS.PARTS).filter(p => p.cat === this.activeCat);
            for (const p of parts) {
                const card = document.createElement('button');
                card.className = 'b-part-card' + (CC_BUILDER.selectedPart === p.id ? ' active' : '');
                card.innerHTML = `<div class="p-ico">${p.icon}</div><div class="p-name">${p.name}</div>`;
                card.onclick = () => {
                    this._blur(card);
                    CC_BUILDER.setSelectedPart(p.id);
                    this.renderBuilderCatalog();
                    this.renderSwatches();
                    this.refreshBuilderToolbar();
                    this.updatePartInfo(p.id);
                    CC_AUDIO.playClick(650);
                };
                strip.appendChild(card);
            }
        }

        renderSwatches() {
            const el = document.getElementById('b-swatches');
            el.innerHTML = '';
            for (const hex of CC_PARTS.PAINT_PALETTE) {
                const s = document.createElement('div');
                s.className = 'b-swatch' + (CC_BUILDER.selectedColor === hex ? ' active' : '');
                s.style.background = hex;
                s.onclick = () => {
                    CC_BUILDER.setColor(hex);
                    if (CC_BUILDER.buildMode === 'imported' && CC_BUILDER.importedModel && CC_BUILDER.importedModel.useTint) {
                        CC_BUILDER.updateImportedTransform({ color: hex });
                    }
                    this.renderSwatches();
                    CC_AUDIO.playClick(720);
                };
                el.appendChild(s);
            }
        }

        refreshBuilderToolbar() {
            const t = CC_BUILDER.tool;
            document.getElementById('b-tool-place').classList.toggle('cc-btn-on', t === 'place');
            document.getElementById('b-tool-delete').classList.toggle('cc-btn-on', t === 'delete');
            document.getElementById('b-tool-paint').classList.toggle('cc-btn-on', t === 'paint');
            document.getElementById('b-tool-orbit').classList.toggle('cc-btn-on', t === 'orbit');
            document.getElementById('b-tool-config').classList.toggle('cc-btn-on', t === 'config');
            const mBtn = document.getElementById('b-mirror');
            const mKey = (window.CC_MOD && CC_MOD.formatKeyCode(CC_MOD.keybinds.builder.mirror)) || 'M';
            mBtn.textContent = `🪞 Mirror: ${CC_BUILDER.mirrorMode ? 'ON' : 'OFF'} [${mKey}]`;
            mBtn.classList.toggle('cc-btn-on', CC_BUILDER.mirrorMode);

            const isConfig = t === 'config';
            document.getElementById('b-info-view').classList.toggle('hidden', isConfig);
            document.getElementById('b-editor-view').classList.toggle('hidden', !isConfig);
            document.getElementById('b-right-panel').classList.toggle('force-show-mobile', isConfig);
            if (isConfig) this.renderPartEditor(CC_BUILDER.getSelectedBlock());
        }

        renderPartEditor(blk) {
            const nameEl = document.getElementById('be-part-name');
            const fieldsEl = document.getElementById('be-fields');
            const actEl = document.getElementById('be-actions');
            if (!nameEl || !fieldsEl) return;

            if (!blk) {
                nameEl.textContent = 'Tap any placed part to edit!';
                fieldsEl.innerHTML = '<div style="font-size:11px;color:var(--text-dim);padding:6px 0;">Select any rocket, weapon, wing, boat hull, sled, or alien part on your craft to tune its power, recoil, fire rate, lift, buoyancy &amp; HP!</div>';
                actEl.classList.add('hidden');
                return;
            }

            const def = CC_PARTS.PARTS[blk.id];
            nameEl.textContent = `${def ? def.icon : '🔧'} ${def ? def.name : blk.id} (${blk.x},${blk.y},${blk.z})`;
            actEl.classList.remove('hidden');
            fieldsEl.innerHTML = '';

            const schema = CC_PARTS.getEditableFields(blk.id);
            for (const f of schema) {
                const curVal = (blk.props && blk.props[f.key] !== undefined) ? blk.props[f.key] : f.def;
                const row = document.createElement('div');
                row.className = 'be-row';
                if (f.type === 'keybind') {
                    row.innerHTML = `<label><span>${f.label}</span></label>`;
                    const wrap = document.createElement('div');
                    wrap.className = 'be-key-row';
                    const btn = document.createElement('button');
                    btn.className = 'cc-btn be-key-btn' + (curVal ? ' cc-btn-on' : '');
                    btn.textContent = curVal ? `⌨️ ${CC_MOD.formatKeyCode(curVal)}` : 'Default (Click to Map)';
                    btn.onclick = e => {
                        e.stopPropagation();
                        this._startKeyCapture(btn, code => {
                            CC_BUILDER.setBlockProp(f.key, code);
                            this.renderPartEditor(CC_BUILDER.getSelectedBlock());
                        });
                    };
                    wrap.appendChild(btn);
                    if (curVal) {
                        const clr = document.createElement('button');
                        clr.className = 'cc-btn cc-btn-danger be-key-clr';
                        clr.title = 'Clear custom keybind (revert to Default)';
                        clr.textContent = '✕';
                        clr.onclick = e => {
                            e.stopPropagation();
                            this._cancelKeyCapture();
                            CC_BUILDER.setBlockProp(f.key, '');
                            CC_AUDIO.playClick(460);
                            this.renderPartEditor(CC_BUILDER.getSelectedBlock());
                        };
                        wrap.appendChild(clr);
                    }
                    row.appendChild(wrap);
                } else if (f.type === 'select') {
                    row.innerHTML = `<label><span>${f.label}</span></label>`;
                    const sel = document.createElement('select');
                    sel.className = 'be-select';
                    for (const opt of f.options) {
                        const o = document.createElement('option');
                        o.value = String(opt.value); o.textContent = opt.label;
                        if (opt.value === curVal) o.selected = true;
                        sel.appendChild(o);
                    }
                    sel.onchange = () => {
                        let v = sel.value;
                        if (v === 'true') v = true;
                        else if (v === 'false') v = false;
                        CC_BUILDER.setBlockProp(f.key, v);
                        CC_AUDIO.playClick(680);
                    };
                    row.appendChild(sel);
                } else {
                    const fmt = v => Number.isInteger(f.step) ? Math.round(v) : Number(v).toFixed(f.step < 0.1 ? 2 : 1);
                    row.innerHTML = `<label><span>${f.label}</span><strong class="be-val">${fmt(curVal)}</strong></label>`;
                    const inp = document.createElement('input');
                    inp.type = 'range';
                    inp.className = 'be-range';
                    inp.min = f.min; inp.max = f.max; inp.step = f.step; inp.value = curVal;
                    const valEl = row.querySelector('.be-val');
                    inp.oninput = () => {
                        const nv = parseFloat(inp.value);
                        valEl.textContent = fmt(nv);
                        CC_BUILDER.setBlockProp(f.key, nv);
                    };
                    row.appendChild(inp);
                }
                fieldsEl.appendChild(row);
            }
        }

        updateBuilderStats(blocks, mode) {
            const st = CC_PARTS.analyzeBlueprint(blocks);
            document.getElementById('bs-count').textContent = `${st.count}/160`;
            const densEl = document.getElementById('bs-density');
            if (densEl) densEl.textContent = `${st.mass}t (${st.avgDensity}x)`;
            document.getElementById('bs-thrust').textContent = st.thrust;
            document.getElementById('bs-recoil').textContent = st.recoil;
            document.getElementById('bs-float').textContent = st.buoyancy;
            document.getElementById('bs-speed').textContent = `${st.estSpeed} km/h`;
            const badges = mode === 'attach'
                ? ['🚗 STOCK CAR', ...st.badges.filter(b => b !== '🔧 CONTRAPTION')]
                : (mode === 'imported' ? ['📦 3D IMPORT', ...st.badges.filter(b => b !== '🔧 CONTRAPTION')] : st.badges);
            document.getElementById('b-badges').innerHTML = [...new Set(badges)].map(x => `<span class="b-badge">${x}</span>`).join('');
            if (mode === 'imported') this.refreshImportPanel();
        }

        updatePartInfo(partId) {
            const p = CC_PARTS.PARTS[partId];
            if (!p) return;
            document.getElementById('b-pi-name').textContent = `${p.icon} ${p.name}`;
            document.getElementById('b-pi-desc').textContent = p.desc || '';
            const tags = [`Density/Mass: ${p.mass}`, `HP: ${p.hp}`];
            if (p.thrustPower) tags.push(`🚀 Thrust: ${p.thrustPower}`);
            if (p.recoil) tags.push(`💨 Recoil: ${p.recoil}`);
            if (p.damage) tags.push(`💥 Dmg: ${p.damage}`);
            if (p.wingLift) tags.push(`🪽 Lift: ${p.wingLift}`);
            if (p.buoyancy) tags.push(`🌊 Float: ${p.buoyancy}`);
            if (p.sledGlide) tags.push(`🛷 Glide: ${p.sledGlide}x`);
            if (p.antiGrav) tags.push(`🛸 Anti-G: ${Math.round(p.antiGrav * 100)}%`);
            document.getElementById('b-pi-tags').innerHTML = tags.map(t => `<span class="pi-tag">${t}</span>`).join('');
        }

        openPresetsModal() {
            const isAttach = CC_BUILDER.buildMode === 'attach';
            const list = isAttach ? CC_PARTS.STOCK_ATTACH_PRESETS : CC_PARTS.PRESETS;
            const grid = document.createElement('div');
            grid.className = 'cc-preset-grid';
            for (const pr of list) {
                const c = document.createElement('button');
                c.className = 'cc-preset-card';
                c.innerHTML = `<span class="pr-tag">${pr.tag} • ${pr.blocks.length} parts</span><strong>${pr.name}</strong><p>${pr.desc}</p>`;
                c.onclick = () => { CC_BUILDER.loadBlocks(pr.blocks, true); CC_AUDIO.playClick(760); this.closeModal(); };
                grid.appendChild(c);
            }
            this._openModal(isAttach ? '🚗 Stock Car Attachment Kits' : '🧱 Brand-New Craft Presets (Cars/Planes/Boats/Sleds/UFOs)', grid);
        }

        _loadSlots() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); } catch (e) { return []; } }
        _saveSlots(list) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(list)); } catch (e) {} }

        openSavesModal() {
            const wrap = document.createElement('div');
            wrap.innerHTML = `
                <div class="cc-save-row">
                    <input class="cc-input" id="save-name-inp" placeholder="Name your build or stock kit..." maxlength="32" />
                    <button class="cc-btn cc-btn-primary" id="btn-do-save">💾 Save Current</button>
                </div>
                <div class="cc-slot-list" id="save-slot-list"></div>
            `;
            this._openModal('💾 Saved Builds & Stock Attachment Kits', wrap);
            const refresh = () => {
                const slots = this._loadSlots();
                const el = document.getElementById('save-slot-list');
                if (!slots.length) { el.innerHTML = '<div style="color:var(--text-dim);font-size:13px;padding:10px;">No saved builds yet!</div>'; return; }
                el.innerHTML = '';
                slots.forEach((s, idx) => {
                    const row = document.createElement('div');
                    row.className = 'cc-slot-item';
                    row.innerHTML = `
                        <div><strong>${s.name}</strong> <small style="color:var(--text-dim)">[${s.mode === 'custom' ? 'Brand-New' : 'Stock Kit'} • ${s.blocks.length} parts]</small></div>
                        <div style="display:flex;gap:6px;">
                            <button class="cc-btn cc-btn-on" data-load="${idx}">Load</button>
                            <button class="cc-btn cc-btn-danger" data-del="${idx}">🗑️</button>
                        </div>`;
                    row.querySelector('[data-load]').onclick = () => {
                        this.cb.switchBuilderMode(s.mode || 'attach');
                        CC_BUILDER.loadBlocks(s.blocks, true);
                        this.closeModal();
                    };
                    row.querySelector('[data-del]').onclick = () => { slots.splice(idx, 1); this._saveSlots(slots); refresh(); };
                    el.appendChild(row);
                });
            };
            refresh();
            document.getElementById('btn-do-save').onclick = () => {
                const inp = document.getElementById('save-name-inp');
                const name = (inp.value || '').trim() || ('Build #' + (this._loadSlots().length + 1));
                const slots = this._loadSlots();
                slots.unshift({ name, mode: CC_BUILDER.buildMode, blocks: CC_BUILDER.getBlueprint() });
                this._saveSlots(slots.slice(0, 24));
                inp.value = '';
                CC_AUDIO.playClick(820);
                refresh();
            };
        }

        openKeysModal() {
            const wrap = document.createElement('div');
            const p1Rows = [
                { action: 'forward', label: '⬆️ Drive Forward' },
                { action: 'backward', label: '⬇️ Reverse / Brake' },
                { action: 'left', label: '⬅️ Steer Left' },
                { action: 'right', label: '➡️ Steer Right' },
                { action: 'boost', label: '🚀 Engines / Rockets / Jets' },
                { action: 'fire', label: '💥 Fire Weapons (Recoil!)' },
                { action: 'jump', label: '🦘 Jump Pistons / Handbrake' },
                { action: 'pitchUp', label: '✈️ Plane Pitch Up / Heli Up' },
                { action: 'pitchDown', label: '✈️ Plane Pitch Down / Heli Down' },
                { action: 'special', label: '👽 Alien Tractor Beam' },
                { action: 'respawn', label: '🔄 Respawn Car' },
                { action: 'horn', label: '📯 Car Horn' },
                { action: 'garage', label: '🏠 Original Garage / Menu' },
                { action: 'camLeft', label: '🎥 Rotate Camera Left' },
                { action: 'camRight', label: '🎥 Rotate Camera Right' },
                { action: 'camReset', label: '🎯 Reset Camera' }
            ];
            const p2Rows = [
                { action: 'forward', label: '⬆️ Drive Forward' },
                { action: 'backward', label: '⬇️ Reverse / Brake' },
                { action: 'left', label: '⬅️ Steer Left' },
                { action: 'right', label: '➡️ Steer Right' },
                { action: 'boost', label: '🚀 Engines / Rockets / Jets' },
                { action: 'fire', label: '💥 Fire Weapons (Recoil!)' },
                { action: 'jump', label: '🦘 Jump Pistons' },
                { action: 'pitchUp', label: '✈️ Plane Pitch Up / Heli Up' },
                { action: 'pitchDown', label: '✈️ Plane Pitch Down / Heli Down' },
                { action: 'special', label: '👽 Alien Tractor Beam' },
                { action: 'respawn', label: '🔄 Respawn Car' },
                { action: 'horn', label: '📯 Car Horn' }
            ];
            const builderRows = [
                { action: 'openBuilder', label: '🔧 Open / Launch Builder' },
                { action: 'hidePieces', label: '🙈 Hide / Show Pieces' },
                { action: 'toolPlace', label: '➕ Tool: Place' },
                { action: 'toolDelete', label: '🗑️ Tool: Delete' },
                { action: 'toolPaint', label: '🎨 Tool: Paint' },
                { action: 'toolOrbit', label: '🔄 Tool: Orbit' },
                { action: 'toolConfig', label: '⚙️ Tool: Edit Part' },
                { action: 'rotYaw', label: '↻ Rotate Part Yaw' },
                { action: 'rotPitch', label: '⤾ Rotate Part Pitch' },
                { action: 'rotRoll', label: '⟳ Rotate Part Roll' },
                { action: 'mirror', label: '🪞 Toggle Mirror Symmetry' }
            ];

            const render = () => {
                const kb = CC_MOD.keybinds;
                const makeBindLines = (grp, rows) => rows.map(r => `
                    <div class="cc-key-line">
                        <span>${r.label}</span>
                        <button class="cc-kbd cc-kbd-remap" data-g="${grp}" data-act="${r.action}" title="Click to remap key">${CC_MOD.formatKeyCode(kb[grp][r.action])}</button>
                    </div>
                `).join('');

                wrap.innerHTML = `
                    <div class="cc-key-tip">
                        💡 <b>Every key below is remappable!</b> Click any yellow key button and press your new key. You can also bind <b>individual engines/weapons</b> to separate keys (or hide individual pieces!) inside <b>Builder → ⚙️ Edit Part</b>.
                    </div>
                    <div class="cc-keys-grid">
                        <div class="cc-key-col">
                            <h4>🚗 Player 1 (All Keys)</h4>
                            ${makeBindLines('p1', p1Rows)}
                        </div>
                        <div class="cc-key-col">
                            <h4 style="color:var(--accent-orange)">🏎️ Player 2 (Split-Screen)</h4>
                            ${makeBindLines('p2', p2Rows)}
                        </div>
                        <div class="cc-key-col" style="grid-column: 1 / -1;">
                            <h4 style="color:var(--accent-gold)">🔧 Builder &amp; Mod Shortcuts</h4>
                            <div class="cc-keys-subgrid">${makeBindLines('builder', builderRows)}</div>
                        </div>
                    </div>
                    <div style="margin-top:12px;display:flex;justify-content:flex-end;">
                        <button class="cc-btn" id="btn-reset-keys">↺ Reset All Default Keys</button>
                    </div>
                `;
                wrap.querySelectorAll('.cc-kbd-remap').forEach(btn => {
                    btn.onclick = e => {
                        e.stopPropagation();
                        const grp = btn.dataset.g;
                        const act = btn.dataset.act;
                        this._startKeyCapture(btn, code => {
                            CC_MOD.setKeybind(grp, act, code);
                            render();
                        });
                    };
                });
                const rst = wrap.querySelector('#btn-reset-keys');
                if (rst) rst.onclick = () => {
                    this._cancelKeyCapture();
                    CC_MOD.resetKeybinds();
                    CC_AUDIO.playClick(520);
                    render();
                };
            };
            render();
            this._openModal('⌨️ Remap All Keys (P1, P2 & Builder)', wrap);
        }

        _openModal(title, node) {
            this._cancelKeyCapture();
            document.getElementById('cc-modal-title').textContent = title;
            const b = document.getElementById('cc-modal-body');
            b.innerHTML = '';
            b.appendChild(node);
            document.getElementById('cc-modal-backdrop').classList.remove('hidden');
        }

        closeModal() {
            this._cancelKeyCapture();
            document.getElementById('cc-modal-backdrop').classList.add('hidden');
        }
    }

    window.CC_MOD_UI = new CCModUI();
})();
