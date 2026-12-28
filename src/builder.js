// Full-Screen Plane-Crazy-Style 3D Builder for Original Crazy Cars v1.3.2
// Supports BOTH:
//   Mode 1 ('attach'): Attach any of 54 custom parts directly onto your equipped original Stock Car!
//   Mode 2 ('custom'): Build brand-new Cars, Planes, Boats, Sleds, Alien UFOs & Contraptions from scratch!

(function () {
    'use strict';

    const BUILD_ORIGIN = new pc.Vec3(0, 500, 0);
    const GRID_HALF_X = 8;
    const GRID_MAX_Y = 12;
    const GRID_HALF_Z = 10;
    const ATTACH_SCALE = 0.56; // 1 builder grid unit = 0.56 world units on original Crazy Cars vehicles

    // Invisible snap anchor cells matching the original Crazy Cars stock car hull
    // so players can click directly on the stock car roof, hood, trunk, doors, or underside to bolt parts on!
    const STOCK_CAR_CELLS = [];
    for (let x = -1; x <= 1; x++) {
        for (let y = 0; y <= 1; y++) {
            for (let z = -2; z <= 2; z++) {
                // Keep outer corners on y=1 open so sleek hood/trunk attachments sit flush
                if (y === 1 && Math.abs(x) === 1 && Math.abs(z) === 2) continue;
                STOCK_CAR_CELLS.push({ x, y, z, isStockAnchor: true });
            }
        }
    }

    class CCBuilder {
        constructor() {
            this.app = null;
            this.active = false;
            this.editingPlayer = 0; // 0 = P1, 1 = P2
            this.buildMode = 'attach'; // 'attach' | 'custom' | 'imported'
            this.root = null;
            this.blocksRoot = null;
            this.stockPreviewRoot = null;
            this.importPreviewRoot = null;
            this.autoColliderPreview = null;
            this.importedModel = null;
            this._importAnchorCells = [];
            this.showColliderPreview = true;
            this.ghostRoot = null;
            this.mirrorGhostRoot = null;
            this.mirrorPlaneEntity = null;
            this.comMarker = null;
            this.cameraEntity = null;

            this.blocks = [];
            this.blockMeshes = new Map();
            this.undoStack = [];
            this.redoStack = [];

            this.selectedPart = 'jet_turbine';
            this.selectedColor = '#718093';
            this.partRot = [0, 0, 0];
            this.tool = 'place'; // 'place' | 'delete' | 'paint' | 'orbit' | 'config'
            this.mirrorMode = true;
            this.selectedBlockKey = null; // "x,y,z" of block currently being configured
            this.selectionBox = null;
            this.onSelectedBlockChanged = null;

            this.camYaw = 38;
            this.camPitch = 28;
            this.camDist = 14.5;
            this.camTarget = new pc.Vec3(0, 1.4, 0);

            this.isDragging = false;
            this.dragMoved = false;
            this.dragButton = 0;
            this.lastX = 0;
            this.lastY = 0;
            this.pinchDist = 0;
            this.keysDown = {};

            this.onBlueprintChanged = null;
            this.ATTACH_SCALE = ATTACH_SCALE;
        }

        init(app) {
            this.app = app;
            this._createArena();
            this._bindInput();
        }

        _createArena() {
            const root = new pc.Entity('CCBuilderArena');
            root.setPosition(BUILD_ORIGIN);
            root.enabled = false;
            this.app.root.addChild(root);
            this.root = root;

            const cam = new pc.Entity('CCBuilderCamera');
            cam.addComponent('camera', {
                clearColor: new pc.Color(0.08, 0.12, 0.20, 1),
                fov: 52,
                nearClip: 0.2,
                farClip: 400,
                priority: 100,
                rect: new pc.Vec4(0, 0, 1, 1)
            });
            root.addChild(cam);
            this.cameraEntity = cam;

            const keyLight = new pc.Entity('BuilderKeyLight');
            keyLight.addComponent('light', { type: 'directional', color: new pc.Color(1, 0.98, 0.94), intensity: 1.35, castShadows: false });
            keyLight.setLocalEulerAngles(52, 35, 0);
            root.addChild(keyLight);

            const rimLight = new pc.Entity('BuilderRimLight');
            rimLight.addComponent('light', { type: 'directional', color: new pc.Color(0.55, 0.78, 1.0), intensity: 0.65 });
            rimLight.setLocalEulerAngles(25, -140, 0);
            root.addChild(rimLight);

            // Glowing Build Plate
            const plate = new pc.Entity('BuildPlate');
            plate.addComponent('render', { type: 'box' });
            plate.render.meshInstances.forEach(mi => { mi.material = CC_PARTS.getMat('#1b2638', { metal: 0.35, gloss: 0.65 }); });
            plate.setLocalPosition(0, -0.62, 0);
            plate.setLocalScale(GRID_HALF_X * 2 + 1, 0.24, GRID_HALF_Z * 2 + 1);
            root.addChild(plate);

            const lineMat = CC_PARTS.getMat('#335c81', { emissive: '#1e6091', emissiveIntensity: 0.7 });
            for (let x = -GRID_HALF_X; x <= GRID_HALF_X; x++) {
                const l = new pc.Entity('GX');
                l.addComponent('render', { type: 'box' });
                l.render.meshInstances.forEach(mi => { mi.material = (x === 0) ? CC_PARTS.getMat('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 1.8 }) : lineMat; });
                l.setLocalPosition(x, -0.495, 0);
                l.setLocalScale(x === 0 ? 0.06 : 0.03, 0.015, GRID_HALF_Z * 2 + 1);
                root.addChild(l);
            }
            for (let z = -GRID_HALF_Z; z <= GRID_HALF_Z; z++) {
                const l = new pc.Entity('GZ');
                l.addComponent('render', { type: 'box' });
                l.render.meshInstances.forEach(mi => { mi.material = (z === 0) ? CC_PARTS.getMat('#ff9f43', { emissive: '#ff9f43', emissiveIntensity: 1.4 }) : lineMat; });
                l.setLocalPosition(0, -0.495, z);
                l.setLocalScale(GRID_HALF_X * 2 + 1, 0.015, z === 0 ? 0.06 : 0.03);
                root.addChild(l);
            }

            // Glowing FORWARD Arrow (-Z direction!)
            const fwdMat = CC_PARTS.getMat('#4cd137', { emissive: '#4cd137', emissiveIntensity: 2.0 });
            const shaft = new pc.Entity('FwdShaft');
            shaft.addComponent('render', { type: 'box' });
            shaft.render.meshInstances.forEach(mi => { mi.material = fwdMat; });
            shaft.setLocalPosition(0, -0.46, -(GRID_HALF_Z + 1.8));
            shaft.setLocalScale(0.7, 0.08, 1.8);
            root.addChild(shaft);

            const tip = new pc.Entity('FwdTip');
            tip.addComponent('render', { type: 'cone' });
            tip.render.meshInstances.forEach(mi => { mi.material = fwdMat; });
            tip.setLocalPosition(0, -0.46, -(GRID_HALF_Z + 3.4));
            tip.setLocalEulerAngles(-90, 0, 0);
            tip.setLocalScale(1.8, 1.6, 0.25);
            root.addChild(tip);

            // Mirror Symmetry Plane
            const mp = new pc.Entity('MirrorPlane');
            mp.addComponent('render', { type: 'box' });
            mp.render.meshInstances.forEach(mi => {
                mi.material = CC_PARTS.getMat('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 1.2, opacity: 0.10 });
            });
            mp.setLocalPosition(0, 4.5, 0);
            mp.setLocalScale(0.04, 10, GRID_HALF_Z * 2 + 1);
            root.addChild(mp);
            this.mirrorPlaneEntity = mp;

            // Center of Mass orb
            const com = new pc.Entity('CoMMarker');
            com.addComponent('render', { type: 'sphere' });
            com.render.meshInstances.forEach(mi => {
                mi.material = CC_PARTS.getMat('#fbc531', { emissive: '#fbc531', emissiveIntensity: 2.0, opacity: 0.72 });
            });
            com.setLocalScale(0.4, 0.4, 0.4);
            root.addChild(com);
            this.comMarker = com;

            // Stock Car 3D Preview Root (visible when buildMode === 'attach')
            this.stockPreviewRoot = new pc.Entity('StockCarPreview');
            root.addChild(this.stockPreviewRoot);

            // Imported 3D Model Preview Root (visible when buildMode === 'imported')
            this.importPreviewRoot = new pc.Entity('ImportedModelPreview');
            root.addChild(this.importPreviewRoot);

            // Translucent green Wheel-Safe Auto-Collider Preview Box (for Imported Model mode!)
            const colPrev = new pc.Entity('AutoColliderPreview');
            colPrev.addComponent('render', { type: 'box' });
            colPrev.render.meshInstances.forEach(mi => {
                mi.material = CC_PARTS.getMat('#2ee56e', { emissive: '#2ee56e', emissiveIntensity: 1.0, opacity: 0.16 });
            });
            colPrev.enabled = false;
            root.addChild(colPrev);
            this.autoColliderPreview = colPrev;

            this.blocksRoot = new pc.Entity('PlacedBlocks');
            root.addChild(this.blocksRoot);

            this.ghostRoot = new pc.Entity('GhostPreview');
            root.addChild(this.ghostRoot);

            this.mirrorGhostRoot = new pc.Entity('MirrorGhostPreview');
            root.addChild(this.mirrorGhostRoot);

            // Glowing Selection Highlight Cube for the Individual Part Editor (Config tool!)
            const sel = new pc.Entity('SelectionHighlight');
            sel.addComponent('render', { type: 'box' });
            sel.render.meshInstances.forEach(mi => {
                mi.material = CC_PARTS.getMat('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 2.2, opacity: 0.28 });
            });
            sel.setLocalScale(1.14, 1.14, 1.14);
            sel.enabled = false;
            root.addChild(sel);
            this.selectionBox = sel;
        }

        // Build a 3D preview of the player's currently-equipped original Crazy Cars stock car!
        _refreshStockCarPreview(liveVehicle) {
            while (this.stockPreviewRoot.children.length) {
                this.stockPreviewRoot.children[0].destroy();
            }
            if (this.buildMode !== 'attach') {
                this.stockPreviewRoot.enabled = false;
                return;
            }
            this.stockPreviewRoot.enabled = true;

            // Clone actual live visual render meshes from liveVehicle's "Body root"!
            let clonedAny = false;
            try {
                const bodyRoot = liveVehicle && liveVehicle.entity && (liveVehicle.entity.findByName('Body root') || liveVehicle._bodyRoot);
                if (bodyRoot && !bodyRoot._destroyed) {
                    const wasEnabled = bodyRoot.enabled;
                    bodyRoot.enabled = true;
                    const holder = new pc.Entity('ClonedStockCar');
                    const invScale = 1.0 / ATTACH_SCALE;
                    holder.setLocalScale(invScale, invScale, invScale);
                    holder.setLocalEulerAngles(0, 180, 0);
                    holder.setLocalPosition(0, -0.45, 0);

                    const bodyRenders = bodyRoot.findComponents('render');
                    const vehInvMat = liveVehicle.entity.getWorldTransform().clone().invert();

                    for (const rc of bodyRenders) {
                        if (!rc.entity || !rc.entity.enabled || !rc.asset) continue;
                        const clone = new pc.Entity('StockMesh');
                        const relMat = new pc.Mat4().mul2(vehInvMat, rc.entity.getWorldTransform());
                        const pos = relMat.getTranslation();
                        const rot = new pc.Quat().setFromMat4(relMat);
                        const scl = relMat.getScale();
                        clone.setLocalPosition(pos);
                        clone.setLocalRotation(rot);
                        clone.setLocalScale(scl);
                        clone.addComponent('render', {
                            type: rc.type,
                            asset: rc.asset,
                            materialAssets: rc.materialAssets ? rc.materialAssets.slice() : []
                        });
                        if (rc.meshInstances && clone.render.meshInstances) {
                            for (let i = 0; i < Math.min(rc.meshInstances.length, clone.render.meshInstances.length); i++) {
                                clone.render.meshInstances[i].material = rc.meshInstances[i].material;
                            }
                        }
                        holder.addChild(clone);
                        clonedAny = true;
                    }
                    bodyRoot.enabled = wasEnabled;
                    if (clonedAny) this.stockPreviewRoot.addChild(holder);
                }
            } catch (e) {
                clonedAny = false;
            }

            // Fallback sleek stylized stock-car body silhouette if live meshes weren't ready
            if (!clonedAny) {
                const body = new pc.Entity('StockFallback');
                const addB = (p, s, col, op) => {
                    const e = new pc.Entity('B');
                    e.addComponent('render', { type: 'box' });
                    e.render.meshInstances.forEach(mi => { mi.material = CC_PARTS.getMat(col, { gloss: 0.6, opacity: op ?? 1 }); });
                    e.setLocalPosition(p[0], p[1], p[2]);
                    e.setLocalScale(s[0], s[1], s[2]);
                    body.addChild(e);
                };
                addB([0, 0.15, 0], [2.4, 0.85, 4.6], '#ff7b29');
                addB([0, 0.85, 0.2], [1.9, 0.72, 2.3], '#00d2d3', 0.65);
                addB([-1.25, -0.1, -1.4], [0.45, 0.85, 0.85], '#1e272e');
                addB([1.25, -0.1, -1.4], [0.45, 0.85, 0.85], '#1e272e');
                addB([-1.25, -0.1, 1.4], [0.45, 0.85, 0.85], '#1e272e');
                addB([1.25, -0.1, 1.4], [0.45, 0.85, 0.85], '#1e272e');
                this.stockPreviewRoot.addChild(body);
            }
        }

        _ensureArena() {
            if (!this.root || this.root._destroyed || !this.cameraEntity || this.cameraEntity._destroyed || !this.cameraEntity.camera) {
                this._createArena();
            }
        }

        _refreshImportedPreview() {
            if (!this.importPreviewRoot) return;
            while (this.importPreviewRoot.children.length) {
                this.importPreviewRoot.children[0].destroy();
            }
            this._importAnchorCells = [];
            const active = this.buildMode === 'imported' && this.importedModel && this.importedModel.data && window.CC_IMPORTER;
            this.importPreviewRoot.enabled = !!active;
            if (!active) {
                if (this.autoColliderPreview) this.autoColliderPreview.enabled = false;
                return;
            }
            const ent = CC_IMPORTER.buildModelEntity(this.importedModel.data, this.importedModel);
            if (ent) this.importPreviewRoot.addChild(ent);

            // Generate grid snap anchor cells inside the imported model bounds so players can snap wheels & parts cleanly onto it!
            const b = CC_IMPORTER.getTransformedBounds(this.importedModel.data, this.importedModel);
            const x0 = Math.max(-GRID_HALF_X, Math.floor(b.min[0]));
            const x1 = Math.min(GRID_HALF_X, Math.ceil(b.max[0]));
            const y0 = Math.max(0, Math.floor(b.min[1]));
            const y1 = Math.min(GRID_MAX_Y, Math.ceil(b.max[1]));
            const z0 = Math.max(-GRID_HALF_Z, Math.floor(b.min[2]));
            const z1 = Math.min(GRID_HALF_Z, Math.ceil(b.max[2]));
            for (let x = x0; x <= x1; x++) {
                for (let y = y0; y <= y1; y++) {
                    for (let z = z0; z <= z1; z++) {
                        // Only keep shell cells to keep raycasting instant
                        if (x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) {
                            this._importAnchorCells.push({ x, y, z, isStockAnchor: true });
                        }
                    }
                }
            }
            this._refreshAutoColliderPreview();
        }

        _refreshAutoColliderPreview() {
            if (!this.autoColliderPreview || this.autoColliderPreview._destroyed) return;
            const show = this.buildMode === 'imported' && this.showColliderPreview && this.importedModel && this.importedModel.data && window.CC_IMPORTER;
            if (!show) {
                this.autoColliderPreview.enabled = false;
                return;
            }
            const col = CC_IMPORTER.computeWheelSafeCollider(this.importedModel.data, this.importedModel, this.blocks);
            this.autoColliderPreview.setLocalPosition(col.center[0], col.center[1], col.center[2]);
            this.autoColliderPreview.setLocalScale(col.halfExtents[0] * 2, col.halfExtents[1] * 2, col.halfExtents[2] * 2);
            this.autoColliderPreview.enabled = true;
        }

        setImportedModel(modelData) {
            this.importedModel = {
                data: modelData,
                scale: 1.0,
                rot: [0, 0, 0],
                offsetY: 0.35,
                color: this.selectedColor || '#00a8ff',
                useTint: false
            };
            this._refreshImportedPreview();
            // Switch straight to Wheels so player can immediately define wheel locations!
            this.setSelectedPart('arcade_wheel');
            if (this.onBlueprintChanged) this.onBlueprintChanged(this.blocks, this.buildMode);
        }

        updateImportedTransform(patch) {
            if (!this.importedModel) return;
            Object.assign(this.importedModel, patch);
            this._refreshImportedPreview();
            if (this.onBlueprintChanged) this.onBlueprintChanged(this.blocks, this.buildMode);
        }

        toggleColliderPreview() {
            this.showColliderPreview = !this.showColliderPreview;
            this._refreshAutoColliderPreview();
            return this.showColliderPreview;
        }

        open(playerIndex, configObj, liveVehicle) {
            this._ensureArena();
            this.editingPlayer = playerIndex;
            this.buildMode = (configObj && configObj.mode) || 'attach';
            this.importedModel = (configObj && configObj.importedModel) || null;
            this._liveVehicleRef = liveVehicle || null;
            this.active = true;
            this.root.enabled = true;
            this.undoStack = [];
            this.redoStack = [];
            this.camYaw = 38;
            this.camPitch = 28;
            this.camDist = 14.5;
            this.camTarget.set(0, 1.4, 0);
            this._refreshStockCarPreview(liveVehicle);
            this._refreshImportedPreview();
            this.loadBlocks((configObj && configObj.blocks) || [], false);
            this.rebuildGhosts();
            this._updateCamera();
        }

        setBuildMode(newMode, blocksForMode, importedModel) {
            this._ensureArena();
            this.buildMode = newMode;
            if (importedModel !== undefined) this.importedModel = importedModel;
            this.undoStack = [];
            this.redoStack = [];
            this._refreshStockCarPreview(this._liveVehicleRef);
            this._refreshImportedPreview();
            this.loadBlocks(blocksForMode || [], false);
            this.rebuildGhosts();
        }

        close() {
            this.active = false;
            this.root.enabled = false;
            return {
                mode: this.buildMode,
                blocks: this.getBlueprint(),
                importedModel: this.importedModel
            };
        }

        getBlueprint() {
            return JSON.parse(JSON.stringify(this.blocks));
        }

        _key(x, y, z) { return `${x},${y},${z}`; }

        _pushUndo() {
            this.undoStack.push(JSON.stringify(this.blocks));
            if (this.undoStack.length > 40) this.undoStack.shift();
            this.redoStack = [];
        }

        undo() {
            if (!this.undoStack.length) return;
            this.redoStack.push(JSON.stringify(this.blocks));
            this.loadBlocks(JSON.parse(this.undoStack.pop()), false);
            CC_AUDIO.playClick(380);
        }

        redo() {
            if (!this.redoStack.length) return;
            this.undoStack.push(JSON.stringify(this.blocks));
            this.loadBlocks(JSON.parse(this.redoStack.pop()), false);
            CC_AUDIO.playClick(620);
        }

        loadBlocks(list, saveUndo = true) {
            if (saveUndo) this._pushUndo();
            for (const ent of this.blockMeshes.values()) {
                if (ent && !ent._destroyed) ent.destroy();
            }
            this.blockMeshes.clear();
            this.blocks = JSON.parse(JSON.stringify(list || []));

            // In Brand-New Craft mode, ensure a Pilot Cockpit exists!
            if (this.buildMode === 'custom' && !this.blocks.some(b => b.id === 'pilot_seat')) {
                this.blocks.push({ x: 0, y: 1, z: 0, id: 'pilot_seat', color: '#e84118', rot: [0, 0, 0] });
            }

            for (const b of this.blocks) {
                this._spawnBlockVisual(b);
            }
            this._updateCoM();
            this._syncSelectionVisual();
            this._refreshAutoColliderPreview();
            if (this.onBlueprintChanged) this.onBlueprintChanged(this.blocks, this.buildMode);
        }

        getSelectedBlock() {
            if (!this.selectedBlockKey) return null;
            return this.blocks.find(b => this._key(b.x, b.y, b.z) === this.selectedBlockKey) || null;
        }

        selectBlockForEdit(block) {
            this.selectedBlockKey = block ? this._key(block.x, block.y, block.z) : null;
            this._syncSelectionVisual();
            if (this.onSelectedBlockChanged) this.onSelectedBlockChanged(this.getSelectedBlock());
        }

        _syncSelectionVisual() {
            if (!this.selectionBox || this.selectionBox._destroyed) return;
            const blk = this.getSelectedBlock();
            if (blk && this.tool === 'config') {
                this.selectionBox.setLocalPosition(blk.x, blk.y, blk.z);
                this.selectionBox.enabled = true;
            } else {
                this.selectionBox.enabled = false;
            }
        }

        setBlockProp(key, value) {
            const blk = this.getSelectedBlock();
            if (!blk) return;
            if (!blk.props) blk.props = {};
            if (value === '' || value === null || value === undefined) delete blk.props[key];
            else blk.props[key] = value;
            if (key === 'hidden') this._spawnBlockVisual(blk);
            // Mirror property edit to symmetric twin if Mirror Mode is ON!
            if (this.mirrorMode && blk.x !== 0) {
                const twin = this.blocks.find(b => b.x === -blk.x && b.y === blk.y && b.z === blk.z && b.id === blk.id);
                if (twin) {
                    if (!twin.props) twin.props = {};
                    if (value === '' || value === null || value === undefined) delete twin.props[key];
                    else twin.props[key] = value;
                    if (key === 'hidden') this._spawnBlockVisual(twin);
                }
            }
            if (key === 'mass') this._updateCoM();
            if (this.onBlueprintChanged) this.onBlueprintChanged(this.blocks, this.buildMode);
        }

        applySelectedPropsToAllSame() {
            const blk = this.getSelectedBlock();
            if (!blk) return;
            this._pushUndo();
            const srcProps = blk.props ? JSON.parse(JSON.stringify(blk.props)) : {};
            for (const b of this.blocks) {
                if (b.id === blk.id) {
                    b.props = JSON.parse(JSON.stringify(srcProps));
                    this._spawnBlockVisual(b);
                }
            }
            this._updateCoM();
            if (this.onBlueprintChanged) this.onBlueprintChanged(this.blocks, this.buildMode);
            CC_AUDIO.playClick(820);
        }

        resetSelectedBlockProps() {
            const blk = this.getSelectedBlock();
            if (!blk) return;
            this._pushUndo();
            delete blk.props;
            this._spawnBlockVisual(blk);
            this._updateCoM();
            if (this.onBlueprintChanged) this.onBlueprintChanged(this.blocks, this.buildMode);
            if (this.onSelectedBlockChanged) this.onSelectedBlockChanged(blk);
            CC_AUDIO.playClick(460);
        }

        _spawnBlockVisual(b) {
            const k = this._key(b.x, b.y, b.z);
            if (this.blockMeshes.has(k)) {
                const old = this.blockMeshes.get(k);
                if (old && !old._destroyed) old.destroy();
            }
            const isHiddenPreview = !!(b.props && b.props.hidden);
            const vis = CC_PARTS.buildPartVisual(b.id, b.color, isHiddenPreview);
            vis.setLocalPosition(b.x, b.y, b.z);
            const r = b.rot || [0, 0, 0];
            vis.setLocalEulerAngles(r[0], r[1], r[2]);
            this.blocksRoot.addChild(vis);
            this.blockMeshes.set(k, vis);
        }

        _updateCoM() {
            let sx = 0, sy = 0, sz = 0, mSum = this.buildMode === 'attach' ? 12 : 0;
            if (this.buildMode === 'attach') sy += 0.4 * 12;
            for (const b of this.blocks) {
                const d = CC_PARTS.PARTS[b.id];
                const m = (b.props && b.props.mass !== undefined) ? b.props.mass : ((d && d.mass) || 1);
                sx += b.x * m; sy += b.y * m; sz += b.z * m; mSum += m;
            }
            if (this.comMarker) {
                if (mSum > 0) this.comMarker.setLocalPosition(sx / mSum, sy / mSum + 0.8, sz / mSum);
                else this.comMarker.setLocalPosition(0, 1.2, 0);
            }
        }

        setSelectedPart(partId) {
            this.selectedPart = partId;
            const d = CC_PARTS.PARTS[partId];
            if (d && d.defaultColor) this.selectedColor = d.defaultColor;
            this.tool = 'place';
            this.rebuildGhosts();
        }

        setColor(colorHex) {
            this.selectedColor = colorHex;
            this.rebuildGhosts();
        }

        setTool(t) {
            this.tool = t;
            this.rebuildGhosts();
            this._syncSelectionVisual();
            if (t === 'config' && !this.getSelectedBlock() && this.blocks.length) {
                // Auto-select the first thruster/weapon/interesting part so sliders show up immediately!
                const preferred = this.blocks.find(b => {
                    const d = CC_PARTS.PARTS[b.id];
                    return d && (d.weapon || d.thruster || d.wing || d.rotor || d.sled || d.buoyancy);
                }) || this.blocks[0];
                this.selectBlockForEdit(preferred);
            } else if (this.onSelectedBlockChanged) {
                this.onSelectedBlockChanged(t === 'config' ? this.getSelectedBlock() : null);
            }
        }

        toggleMirror() {
            this.mirrorMode = !this.mirrorMode;
            if (this.mirrorPlaneEntity) this.mirrorPlaneEntity.enabled = this.mirrorMode;
            this.rebuildGhosts();
            return this.mirrorMode;
        }

        rotatePart(axis) {
            const idx = axis === 'x' ? 0 : (axis === 'y' ? 1 : 2);
            this.partRot[idx] = (this.partRot[idx] + 90) % 360;
            CC_AUDIO.playClick(640);
            this.rebuildGhosts();
        }

        clearBuild() {
            this._pushUndo();
            if (this.buildMode === 'attach' || this.buildMode === 'imported') {
                // Clear all placed blocks (keeps stock car or imported model intact!)
                this.loadBlocks([], false);
            } else {
                this.loadBlocks([{ x: 0, y: 1, z: 0, id: 'pilot_seat', color: this.selectedColor, rot: [0, 0, 0] }], false);
            }
            CC_AUDIO.playDelete();
        }

        nudgeY(dy) {
            if (!this.blocks.length) return;
            const minY = Math.min(...this.blocks.map(b => b.y));
            const maxY = Math.max(...this.blocks.map(b => b.y));
            if (minY + dy < 0 || maxY + dy > GRID_MAX_Y) return;
            this._pushUndo();
            this.blocks.forEach(b => { b.y += dy; });
            this.loadBlocks(this.blocks, false);
            CC_AUDIO.playClick(500);
        }

        paintAll() {
            if (!this.blocks.length) return;
            this._pushUndo();
            this.blocks.forEach(b => { b.color = this.selectedColor; });
            this.loadBlocks(this.blocks, false);
            CC_AUDIO.playClick(720);
        }

        setCameraPreset(preset) {
            if (preset === 'iso') { this.camYaw = 38; this.camPitch = 28; this.camDist = 14.5; }
            else if (preset === 'top') { this.camYaw = 0; this.camPitch = 82; this.camDist = 17; }
            else if (preset === 'front') { this.camYaw = 180; this.camPitch = 14; this.camDist = 14; }
            else if (preset === 'side') { this.camYaw = 90; this.camPitch = 16; this.camDist = 14; }
            this._updateCamera();
        }

        _buildGhostInto(container, partId, color, rot) {
            while (container.children.length) container.children[0].destroy();
            const vis = CC_PARTS.buildPartVisual(partId, color, true);
            vis.setLocalEulerAngles(rot[0], rot[1], rot[2]);
            container.addChild(vis);

            const def = CC_PARTS.PARTS[partId];
            if (def && (def.thruster || def.weapon || def.rotor || def.hoverJet || def.jumper)) {
                const arrowHolder = new pc.Entity('DirArrow');
                arrowHolder.setLocalEulerAngles(rot[0], rot[1], rot[2]);
                const dir = def.weapon ? def.fireDir : (def.thrustDir || [0, 0, -1]);
                const vDir = new pc.Vec3(dir[0], dir[1], dir[2]).normalize();
                const col = def.weapon ? '#ff5252' : '#00f2ff';
                const mat = CC_PARTS.getMat(col, { emissive: col, emissiveIntensity: 2.5 });
                const p = vDir.clone().mulScalar(1.2);
                const tip = new pc.Entity('ArrowTip');
                tip.addComponent('render', { type: 'cone' });
                tip.render.meshInstances.forEach(mi => { mi.material = mat; });
                tip.setLocalPosition(p.x, p.y, p.z);
                tip.setLocalScale(0.38, 0.72, 0.38);
                if (vDir.z < -0.5) tip.setLocalEulerAngles(-90, 0, 0);
                else if (vDir.z > 0.5) tip.setLocalEulerAngles(90, 0, 0);
                else if (vDir.y < -0.5) tip.setLocalEulerAngles(180, 0, 0);
                arrowHolder.addChild(tip);

                if (def.weapon) {
                    const rMat = CC_PARTS.getMat('#00f2ff', { emissive: '#00f2ff', emissiveIntensity: 2.4 });
                    const rTip = new pc.Entity('RecoilTip');
                    rTip.addComponent('render', { type: 'cone' });
                    rTip.render.meshInstances.forEach(mi => { mi.material = rMat; });
                    rTip.setLocalPosition(-p.x * 0.9, -p.y * 0.9, -p.z * 0.9);
                    rTip.setLocalScale(0.28, 0.55, 0.28);
                    if (vDir.z < -0.5) rTip.setLocalEulerAngles(90, 0, 0);
                    else if (vDir.z > 0.5) rTip.setLocalEulerAngles(-90, 0, 0);
                    arrowHolder.addChild(rTip);
                }
                container.addChild(arrowHolder);
            }
        }

        _mirrorRot(rot) {
            return [rot[0], (360 - rot[1]) % 360, (360 - rot[2]) % 360];
        }

        rebuildGhosts() {
            if (!this.ghostRoot) return;
            this._buildGhostInto(this.ghostRoot, this.selectedPart, this.selectedColor, this.partRot);
            this._buildGhostInto(this.mirrorGhostRoot, this.selectedPart, this.selectedColor, this._mirrorRot(this.partRot));
            this.ghostRoot.enabled = false;
            this.mirrorGhostRoot.enabled = false;
            if (this.mirrorPlaneEntity) this.mirrorPlaneEntity.enabled = this.mirrorMode;
        }

        _updateCamera() {
            if (!this.cameraEntity) return;
            const yawRad = this.camYaw * Math.PI / 180;
            const pitchRad = this.camPitch * Math.PI / 180;
            const cx = this.camTarget.x + Math.sin(yawRad) * Math.cos(pitchRad) * this.camDist;
            const cy = this.camTarget.y + Math.sin(pitchRad) * this.camDist;
            const cz = this.camTarget.z + Math.cos(yawRad) * Math.cos(pitchRad) * this.camDist;
            this.cameraEntity.setLocalPosition(cx, cy, cz);
            this.cameraEntity.lookAt(BUILD_ORIGIN.clone().add(this.camTarget));
        }

        _raycastGrid(clientX, clientY) {
            if (!this.cameraEntity || this.cameraEntity._destroyed || !this.cameraEntity.camera) return null;
            const canvas = this.app.graphicsDevice.canvas;
            const rect = canvas.getBoundingClientRect();
            const sx = clientX - rect.left;
            const sy = clientY - rect.top;
            const cam = this.cameraEntity.camera;
            const near = cam.screenToWorld(sx, sy, cam.nearClip);
            const far = cam.screenToWorld(sx, sy, cam.farClip);
            const ro = near.sub(BUILD_ORIGIN);
            const rd = far.sub(BUILD_ORIGIN).sub(ro).normalize();

            let bestT = 1e9;
            let hitBlock = null;
            let hitNormal = null;

            // Test placed user blocks
            for (const b of this.blocks) {
                const res = this._rayAABB(ro, rd, b.x - 0.5, b.y - 0.5, b.z - 0.5, b.x + 0.5, b.y + 0.5, b.z + 0.5);
                if (res && res.t > 0.05 && res.t < bestT) {
                    bestT = res.t; hitBlock = b; hitNormal = res.normal;
                }
            }

            // In Attach to Stock Car OR Imported Model mode, ALSO raycast against hull anchor cells so parts/wheels snap cleanly!
            const anchors = this.buildMode === 'attach'
                ? STOCK_CAR_CELLS
                : (this.buildMode === 'imported' ? this._importAnchorCells : null);
            if (anchors && anchors.length) {
                for (const sc of anchors) {
                    const res = this._rayAABB(ro, rd, sc.x - 0.5, sc.y - 0.5, sc.z - 0.5, sc.x + 0.5, sc.y + 0.5, sc.z + 0.5);
                    if (res && res.t > 0.05 && res.t < bestT) {
                        bestT = res.t; hitBlock = sc; hitNormal = res.normal;
                    }
                }
            }

            if (Math.abs(rd.y) > 1e-5) {
                const tFloor = (-0.5 - ro.y) / rd.y;
                if (tFloor > 0.05 && tFloor < bestT) {
                    const gx = Math.round(ro.x + rd.x * tFloor);
                    const gz = Math.round(ro.z + rd.z * tFloor);
                    if (Math.abs(gx) <= GRID_HALF_X && Math.abs(gz) <= GRID_HALF_Z) {
                        return { type: 'floor', placePos: [gx, 0, gz], hitBlock: null };
                    }
                }
            }

            if (hitBlock && hitNormal) {
                const px = hitBlock.x + hitNormal[0];
                const py = hitBlock.y + hitNormal[1];
                const pz = hitBlock.z + hitNormal[2];
                const validPlace = Math.abs(px) <= GRID_HALF_X && py >= 0 && py <= GRID_MAX_Y && Math.abs(pz) <= GRID_HALF_Z;
                return {
                    type: hitBlock.isStockAnchor ? 'stock' : 'block',
                    hitBlock: hitBlock.isStockAnchor ? null : hitBlock,
                    placePos: validPlace ? [px, py, pz] : null
                };
            }
            return null;
        }

        _rayAABB(ro, rd, minX, minY, minZ, maxX, maxY, maxZ) {
            let tmin = -1e9, tmax = 1e9, nx = 0, ny = 0, nz = 0;
            const axes = [
                [ro.x, rd.x, minX, maxX, 1, 0, 0],
                [ro.y, rd.y, minY, maxY, 0, 1, 0],
                [ro.z, rd.z, minZ, maxZ, 0, 0, 1]
            ];
            for (const [o, d, mn, mx, ax, ay, az] of axes) {
                if (Math.abs(d) < 1e-7) {
                    if (o < mn || o > mx) return null;
                } else {
                    let t1 = (mn - o) / d, t2 = (mx - o) / d, sgn = -1;
                    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sgn = 1; }
                    if (t1 > tmin) { tmin = t1; nx = ax * sgn; ny = ay * sgn; nz = az * sgn; }
                    if (t2 < tmax) tmax = t2;
                    if (tmin > tmax) return null;
                }
            }
            return tmin > 0 ? { t: tmin, normal: [nx, ny, nz] } : null;
        }

        _updateHover(clientX, clientY) {
            if (!this.active) return;
            const res = this._raycastGrid(clientX, clientY);
            if (this.tool === 'place' && res && res.placePos) {
                const [px, py, pz] = res.placePos;
                this.ghostRoot.setLocalPosition(px, py, pz);
                this.ghostRoot.enabled = true;
                if (this.mirrorMode && px !== 0) {
                    this.mirrorGhostRoot.setLocalPosition(-px, py, pz);
                    this.mirrorGhostRoot.enabled = true;
                } else {
                    this.mirrorGhostRoot.enabled = false;
                }
            } else {
                this.ghostRoot.enabled = false;
                this.mirrorGhostRoot.enabled = false;
            }
        }

        _handleAction(clientX, clientY, isRightClick) {
            const res = this._raycastGrid(clientX, clientY);
            if (!res) return;
            const mode = isRightClick ? 'delete' : this.tool;
            if (mode === 'config') {
                if (res.hitBlock) {
                    this.selectBlockForEdit(res.hitBlock);
                    CC_AUDIO.playClick(740);
                }
            } else if (mode === 'delete') {
                if (res.hitBlock) this._deleteAt(res.hitBlock.x, res.hitBlock.y, res.hitBlock.z);
            } else if (mode === 'paint') {
                if (res.hitBlock) this._paintAt(res.hitBlock.x, res.hitBlock.y, res.hitBlock.z);
            } else if (mode === 'place') {
                if (res.placePos) this._placeAt(res.placePos[0], res.placePos[1], res.placePos[2]);
            }
        }

        _placeAt(x, y, z) {
            if (this.blocks.length >= 160) return;
            if (this.blocks.some(b => b.x === x && b.y === y && b.z === z)) return;
            this._pushUndo();
            if (this.selectedPart === 'pilot_seat' && this.buildMode === 'custom') {
                this.blocks = this.blocks.filter(b => b.id !== 'pilot_seat');
            }
            this.blocks.push({ x, y, z, id: this.selectedPart, color: this.selectedColor, rot: this.partRot.slice() });
            if (this.mirrorMode && x !== 0 && this.selectedPart !== 'pilot_seat') {
                const mx = -x;
                if (!this.blocks.some(b => b.x === mx && b.y === y && b.z === z)) {
                    this.blocks.push({ x: mx, y, z, id: this.selectedPart, color: this.selectedColor, rot: this._mirrorRot(this.partRot) });
                }
            }
            this.loadBlocks(this.blocks, false);
            CC_AUDIO.playClick(540);
        }

        _deleteAt(x, y, z) {
            const target = this.blocks.find(b => b.x === x && b.y === y && b.z === z);
            if (!target) return;
            if (this.buildMode === 'custom' && target.id === 'pilot_seat') return;
            this._pushUndo();
            this.blocks = this.blocks.filter(b => !(b.x === x && b.y === y && b.z === z));
            if (this.mirrorMode && x !== 0) {
                this.blocks = this.blocks.filter(b => !(b.x === -x && b.y === y && b.z === z && !(this.buildMode === 'custom' && b.id === 'pilot_seat')));
            }
            this.loadBlocks(this.blocks, false);
            CC_AUDIO.playDelete();
        }

        _paintAt(x, y, z) {
            const target = this.blocks.find(b => b.x === x && b.y === y && b.z === z);
            if (!target) return;
            this._pushUndo();
            target.color = this.selectedColor;
            if (this.mirrorMode && x !== 0) {
                const mt = this.blocks.find(b => b.x === -x && b.y === y && b.z === z);
                if (mt) mt.color = this.selectedColor;
            }
            this.loadBlocks(this.blocks, false);
            CC_AUDIO.playClick(700);
        }

        _bindInput() {
            const canvas = this.app.graphicsDevice.canvas;
            canvas.addEventListener('contextmenu', e => { if (this.active) e.preventDefault(); });
            canvas.addEventListener('pointerdown', e => {
                if (!this.active) return;
                this.isDragging = true; this.dragMoved = false;
                this.dragButton = e.button; this.lastX = e.clientX; this.lastY = e.clientY;
            }, true);

            window.addEventListener('pointermove', e => {
                if (!this.active) return;
                if (this.isDragging) {
                    const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
                    if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
                    // Dragging (>4px) with ANY mouse button or touch smoothly rotates the builder camera!
                    if (this.dragMoved) {
                        this.camYaw -= dx * 0.44;
                        this.camPitch = pc.math.clamp(this.camPitch + dy * 0.36, -15, 86);
                        this._updateCamera();
                    }
                    this.lastX = e.clientX; this.lastY = e.clientY;
                } else {
                    this._updateHover(e.clientX, e.clientY);
                }
            }, true);

            window.addEventListener('pointerup', e => {
                if (!this.active || !this.isDragging) return;
                const moved = this.dragMoved, btn = this.dragButton;
                this.isDragging = false;
                if (!moved && e.target === canvas) {
                    if (btn === 0 && this.tool !== 'orbit') this._handleAction(e.clientX, e.clientY, false);
                    else if (btn === 2) this._handleAction(e.clientX, e.clientY, true);
                }
            }, true);

            canvas.addEventListener('wheel', e => {
                if (!this.active) return;
                e.preventDefault();
                this.camDist = pc.math.clamp(this.camDist + e.deltaY * 0.014, 5, 36);
                this._updateCamera();
            }, { passive: false });

            canvas.addEventListener('touchstart', e => {
                if (this.active && e.touches.length === 2) {
                    this.pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                }
            }, { passive: true });
            canvas.addEventListener('touchmove', e => {
                if (this.active && e.touches.length === 2) {
                    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                    if (this.pinchDist > 0) {
                        this.camDist = pc.math.clamp(this.camDist - (d - this.pinchDist) * 0.04, 5, 36);
                        this._updateCamera();
                    }
                    this.pinchDist = d;
                }
            }, { passive: true });

            // Capture phase keydown so WASD/Arrows pan builder without leaking to original game!
            window.addEventListener('keydown', e => {
                if (!this.active) return;
                if (window.CC_KEY_CAPTURE_ACTIVE) return;
                if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
                const bKeys = (window.CC_MOD && CC_MOD.keybinds && CC_MOD.keybinds.builder) || {};
                const openCode = bKeys.openBuilder || 'KeyB';
                if (e.code === openCode || e.code === 'Escape') return; // handled by mod-engine toggle
                const k = e.key.toLowerCase();
                e.stopImmediatePropagation();
                if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
                this.keysDown[k] = true;
                if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); this.undo(); return; }
                if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); this.redo(); return; }
                const c = e.code;
                if (c === (bKeys.rotYaw || 'KeyR')) { this.rotatePart('y'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.rotPitch || 'KeyT')) { this.rotatePart('x'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.rotRoll || 'KeyY')) { this.rotatePart('z'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.mirror || 'KeyM')) { this.toggleMirror(); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.toolPlace || 'Digit1')) { this.setTool('place'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.toolDelete || 'Digit2') || (!bKeys.toolDelete && k === 'x')) { this.setTool('delete'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.toolPaint || 'Digit3')) { this.setTool('paint'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.toolOrbit || 'Digit4')) { this.setTool('orbit'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
                else if (c === (bKeys.toolConfig || 'Digit5')) { this.setTool('config'); if (window.CC_MOD_UI) CC_MOD_UI.refreshBuilderToolbar(); }
            }, true);

            window.addEventListener('keyup', e => {
                if (!this.active) return;
                this.keysDown[e.key.toLowerCase()] = false;
                e.stopImmediatePropagation();
            }, true);
        }

        update(dt) {
            if (!this.active) return;
            const panSpd = 10 * dt;
            const yawRad = this.camYaw * Math.PI / 180;
            const fwdX = -Math.sin(yawRad), fwdZ = -Math.cos(yawRad);
            const rgtX = Math.cos(yawRad), rgtZ = -Math.sin(yawRad);
            let moved = false;
            if (this.keysDown['w']) { this.camTarget.x += fwdX * panSpd; this.camTarget.z += fwdZ * panSpd; moved = true; }
            if (this.keysDown['s']) { this.camTarget.x -= fwdX * panSpd; this.camTarget.z -= fwdZ * panSpd; moved = true; }
            if (this.keysDown['d']) { this.camTarget.x += rgtX * panSpd; this.camTarget.z += rgtZ * panSpd; moved = true; }
            if (this.keysDown['a']) { this.camTarget.x -= rgtX * panSpd; this.camTarget.z -= rgtZ * panSpd; moved = true; }
            if (this.keysDown['e']) { this.camTarget.y += panSpd; moved = true; }
            if (this.keysDown['q']) { this.camTarget.y -= panSpd; moved = true; }
            if (this.keysDown['arrowleft']) { this.camYaw -= 85 * dt; moved = true; }
            if (this.keysDown['arrowright']) { this.camYaw += 85 * dt; moved = true; }
            if (this.keysDown['arrowup']) { this.camPitch = pc.math.clamp(this.camPitch + 65 * dt, -15, 86); moved = true; }
            if (this.keysDown['arrowdown']) { this.camPitch = pc.math.clamp(this.camPitch - 65 * dt, -15, 86); moved = true; }
            if (moved) {
                this.camTarget.x = pc.math.clamp(this.camTarget.x, -GRID_HALF_X, GRID_HALF_X);
                this.camTarget.y = pc.math.clamp(this.camTarget.y, 0, GRID_MAX_Y);
                this.camTarget.z = pc.math.clamp(this.camTarget.z, -GRID_HALF_Z, GRID_HALF_Z);
                this._updateCamera();
            }
        }
    }

    window.CC_BUILDER = new CCBuilder();
})();
