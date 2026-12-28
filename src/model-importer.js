// Fast Client-Side Multi-Format 3D Model Importer for Crazy Cars Builder
// Supports: .glb, .gltf, .obj, .stl (binary + ASCII), .ply (binary LE + ASCII), .dae (COLLADA), .off, .3ds
// Zero external CDN dependencies — all formats parse locally in milliseconds and auto-normalize
// to the Builder grid with accurate bounding boxes for automatic wheel-safe collision!

(function () {
    'use strict';

    const SUPPORTED_EXTS = ['glb', 'gltf', 'obj', 'stl', 'ply', 'dae', 'off', '3ds'];
    const ACCEPT_ATTR = SUPPORTED_EXTS.map(e => '.' + e).join(',');
    const MAX_TRIANGLES = 120000; // Fast safety guard so massive multi-million-poly CAD files don't stall mobile/iPad

    // Compute flat face normals for non-indexed triangle position array
    function computeFlatNormals(positions) {
        const normals = new Float32Array(positions.length);
        for (let i = 0; i < positions.length; i += 9) {
            const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
            const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
            const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
            const abx = bx - ax, aby = by - ay, abz = bz - az;
            const acx = cx - ax, acy = cy - ay, acz = cz - az;
            let nx = aby * acz - abz * acy;
            let ny = abz * acx - abx * acz;
            let nz = abx * acy - aby * acx;
            const len = Math.hypot(nx, ny, nz) || 1;
            nx /= len; ny /= len; nz /= len;
            normals[i] = normals[i + 3] = normals[i + 6] = nx;
            normals[i + 1] = normals[i + 4] = normals[i + 7] = ny;
            normals[i + 2] = normals[i + 5] = normals[i + 8] = nz;
        }
        return normals;
    }

    function computeBoundsFromPositions(positions) {
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (let i = 0; i < positions.length; i += 3) {
            const x = positions[i], y = positions[i + 1], z = positions[i + 2];
            if (!isFinite(x) || !isFinite(y) || !isFinite(z)) continue;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        if (!isFinite(minX)) return { min: [-1, 0, -1], max: [1, 1, 1] };
        return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
    }

    // Center X/Z at 0, sit bottom at Y = 0, and normalize longest axis to targetSize (default 5.5 builder grid units)
    function normalizePositions(positions, targetSize = 5.5) {
        const b = computeBoundsFromPositions(positions);
        const cx = (b.min[0] + b.max[0]) * 0.5;
        const minY = b.min[1];
        const cz = (b.min[2] + b.max[2]) * 0.5;
        const sx = b.max[0] - b.min[0];
        const sy = b.max[1] - b.min[1];
        const sz = b.max[2] - b.min[2];
        const maxDim = Math.max(sx, sy, sz, 1e-4);
        const scale = targetSize / maxDim;

        const out = new Float32Array(positions.length);
        for (let i = 0; i < positions.length; i += 3) {
            out[i] = (positions[i] - cx) * scale;
            out[i + 1] = (positions[i + 1] - minY) * scale;
            out[i + 2] = (positions[i + 2] - cz) * scale;
        }
        return {
            positions: out,
            bounds: {
                min: [(b.min[0] - cx) * scale, 0, (b.min[2] - cz) * scale],
                max: [(b.max[0] - cx) * scale, sy * scale, (b.max[2] - cz) * scale]
            }
        };
    }

    // ==================== 1. WAVEFRONT .OBJ PARSER ====================
    function parseOBJ(text) {
        const verts = [];
        const norms = [];
        const outPos = [];
        const outNorm = [];
        let hasAllNormals = true;
        const lines = text.split(/\r?\n/);

        for (let li = 0; li < lines.length; li++) {
            const line = lines[li].trim();
            if (!line || line[0] === '#') continue;
            const parts = line.split(/\s+/);
            const tag = parts[0];
            if (tag === 'v' && parts.length >= 4) {
                verts.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
            } else if (tag === 'vn' && parts.length >= 4) {
                norms.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
            } else if (tag === 'f' && parts.length >= 4) {
                if (outPos.length >= MAX_TRIANGLES * 9) break;
                const faceV = [];
                const faceN = [];
                for (let k = 1; k < parts.length; k++) {
                    const seg = parts[k].split('/');
                    let vi = parseInt(seg[0], 10);
                    if (isNaN(vi)) continue;
                    if (vi < 0) vi = (verts.length / 3) + vi;
                    else vi -= 1;
                    faceV.push(vi);
                    if (seg.length >= 3 && seg[2] !== '') {
                        let ni = parseInt(seg[2], 10);
                        if (ni < 0) ni = (norms.length / 3) + ni;
                        else ni -= 1;
                        faceN.push(ni);
                    } else {
                        hasAllNormals = false;
                    }
                }
                for (let k = 1; k + 1 < faceV.length; k++) {
                    const tri = [faceV[0], faceV[k], faceV[k + 1]];
                    for (let t = 0; t < 3; t++) {
                        const idx = tri[t] * 3;
                        outPos.push(verts[idx] || 0, verts[idx + 1] || 0, verts[idx + 2] || 0);
                    }
                    if (hasAllNormals && faceN.length === faceV.length) {
                        const ntri = [faceN[0], faceN[k], faceN[k + 1]];
                        for (let t = 0; t < 3; t++) {
                            const nidx = ntri[t] * 3;
                            outNorm.push(norms[nidx] || 0, norms[nidx + 1] || 1, norms[nidx + 2] || 0);
                        }
                    }
                }
            }
        }
        if (outPos.length < 9) throw new Error('OBJ file contains no triangles.');
        return {
            positions: new Float32Array(outPos),
            normals: (hasAllNormals && outNorm.length === outPos.length) ? new Float32Array(outNorm) : null
        };
    }

    // ==================== 2. .STL PARSER (BINARY + ASCII) ====================
    function parseSTL(buffer) {
        const bytes = new Uint8Array(buffer);
        // Check binary STL: 80-byte header + 4-byte uint32 count + count * 50 bytes
        if (bytes.length >= 84) {
            const dv = new DataView(buffer);
            const triCount = dv.getUint32(80, true);
            const expectedLen = 84 + triCount * 50;
            if (triCount > 0 && (expectedLen === bytes.length || Math.abs(expectedLen - bytes.length) <= 4)) {
                const count = Math.min(triCount, MAX_TRIANGLES);
                const pos = new Float32Array(count * 9);
                const norm = new Float32Array(count * 9);
                let off = 84;
                for (let i = 0; i < count; i++) {
                    const nx = dv.getFloat32(off, true);
                    const ny = dv.getFloat32(off + 4, true);
                    const nz = dv.getFloat32(off + 8, true);
                    off += 12;
                    for (let v = 0; v < 3; v++) {
                        const base = i * 9 + v * 3;
                        // STL is commonly Z-up (CAD), convert to Y-up gently? Keep original axes & let 1-click rotate adjust!
                        pos[base] = dv.getFloat32(off, true);
                        pos[base + 1] = dv.getFloat32(off + 4, true);
                        pos[base + 2] = dv.getFloat32(off + 8, true);
                        norm[base] = nx; norm[base + 1] = ny; norm[base + 2] = nz;
                        off += 12;
                    }
                    off += 2; // attribute byte count
                }
                return { positions: pos, normals: null };
            }
        }
        // ASCII STL fallback
        const text = new TextDecoder().decode(bytes);
        const outPos = [];
        const re = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
        let m;
        while ((m = re.exec(text)) !== null) {
            outPos.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
            if (outPos.length >= MAX_TRIANGLES * 9) break;
        }
        if (outPos.length < 9) throw new Error('STL file contains no triangles.');
        const triLen = Math.floor(outPos.length / 9) * 9;
        return { positions: new Float32Array(outPos.slice(0, triLen)), normals: null };
    }

    // ==================== 3. .PLY PARSER (ASCII + BINARY LITTLE-ENDIAN) ====================
    function parsePLY(buffer) {
        const bytes = new Uint8Array(buffer);
        const headerScanLen = Math.min(bytes.length, 8192);
        const headerStr = new TextDecoder().decode(bytes.subarray(0, headerScanLen));
        const endIdx = headerStr.indexOf('end_header');
        if (endIdx === -1) throw new Error('Invalid PLY header.');
        let bodyOffset = endIdx + 'end_header'.length;
        if (bytes[bodyOffset] === 13) bodyOffset++;
        if (bytes[bodyOffset] === 10) bodyOffset++;

        const lines = headerStr.slice(0, endIdx).split(/\r?\n/);
        let format = 'ascii';
        let vertCount = 0, faceCount = 0;
        let curElem = '';
        const vertProps = [];
        let faceListCountType = 'uchar', faceListIdxType = 'int';

        const typeSize = t => ({ char: 1, int8: 1, uchar: 1, uint8: 1, short: 2, int16: 2, ushort: 2, uint16: 2, int: 4, int32: 4, uint: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 }[t] || 4);
        const readVal = (dv, off, t, le) => {
            switch (t) {
                case 'char': case 'int8': return dv.getInt8(off);
                case 'uchar': case 'uint8': return dv.getUint8(off);
                case 'short': case 'int16': return dv.getInt16(off, le);
                case 'ushort': case 'uint16': return dv.getUint16(off, le);
                case 'int': case 'int32': return dv.getInt32(off, le);
                case 'uint': case 'uint32': return dv.getUint32(off, le);
                case 'double': case 'float64': return dv.getFloat64(off, le);
                default: return dv.getFloat32(off, le);
            }
        };

        for (const raw of lines) {
            const p = raw.trim().split(/\s+/);
            if (p[0] === 'format') format = p[1];
            else if (p[0] === 'element') {
                curElem = p[1];
                if (curElem === 'vertex') vertCount = parseInt(p[2], 10) || 0;
                else if (curElem === 'face') faceCount = parseInt(p[2], 10) || 0;
            } else if (p[0] === 'property') {
                if (curElem === 'vertex' && p[1] !== 'list') {
                    vertProps.push({ type: p[1], name: p[2], size: typeSize(p[1]) });
                } else if (curElem === 'face' && p[1] === 'list') {
                    faceListCountType = p[2];
                    faceListIdxType = p[3];
                }
            }
        }

        const verts = new Float32Array(vertCount * 3);
        const hasColor = vertProps.some(vp => vp.name === 'red' || vp.name === 'r');
        const vColors = hasColor ? new Uint8Array(vertCount * 4) : null;
        const outPos = [];
        const outCols = hasColor ? [] : null;

        if (format === 'ascii') {
            const body = new TextDecoder().decode(bytes.subarray(bodyOffset));
            const bLines = body.split(/\r?\n/);
            let idx = 0;
            const xI = vertProps.findIndex(v => v.name === 'x');
            const yI = vertProps.findIndex(v => v.name === 'y');
            const zI = vertProps.findIndex(v => v.name === 'z');
            const rI = vertProps.findIndex(v => v.name === 'red' || v.name === 'r');
            const gI = vertProps.findIndex(v => v.name === 'green' || v.name === 'g');
            const bI = vertProps.findIndex(v => v.name === 'blue' || v.name === 'b');
            for (let v = 0; v < vertCount && idx < bLines.length; idx++) {
                const l = bLines[idx].trim();
                if (!l) continue;
                const p = l.split(/\s+/);
                verts[v * 3] = parseFloat(p[xI >= 0 ? xI : 0]) || 0;
                verts[v * 3 + 1] = parseFloat(p[yI >= 0 ? yI : 1]) || 0;
                verts[v * 3 + 2] = parseFloat(p[zI >= 0 ? zI : 2]) || 0;
                if (vColors) {
                    vColors[v * 4] = rI >= 0 ? parseInt(p[rI], 10) : 200;
                    vColors[v * 4 + 1] = gI >= 0 ? parseInt(p[gI], 10) : 200;
                    vColors[v * 4 + 2] = bI >= 0 ? parseInt(p[bI], 10) : 200;
                    vColors[v * 4 + 3] = 255;
                }
                v++;
            }
            for (let f = 0; f < faceCount && idx < bLines.length; idx++) {
                const l = bLines[idx].trim();
                if (!l) continue;
                if (outPos.length >= MAX_TRIANGLES * 9) break;
                const p = l.split(/\s+/);
                const n = parseInt(p[0], 10) || 0;
                for (let k = 1; k + 1 < n; k++) {
                    const tri = [parseInt(p[1], 10), parseInt(p[1 + k], 10), parseInt(p[2 + k], 10)];
                    for (const vi of tri) {
                        outPos.push(verts[vi * 3] || 0, verts[vi * 3 + 1] || 0, verts[vi * 3 + 2] || 0);
                        if (outCols) outCols.push(vColors[vi * 4], vColors[vi * 4 + 1], vColors[vi * 4 + 2], 255);
                    }
                }
                f++;
            }
        } else {
            const le = format !== 'binary_big_endian';
            const dv = new DataView(buffer);
            let off = bodyOffset;
            for (let v = 0; v < vertCount; v++) {
                let x = 0, y = 0, z = 0, r = 200, g = 200, b = 200;
                for (const vp of vertProps) {
                    const val = readVal(dv, off, vp.type, le);
                    off += vp.size;
                    if (vp.name === 'x') x = val;
                    else if (vp.name === 'y') y = val;
                    else if (vp.name === 'z') z = val;
                    else if (vp.name === 'red' || vp.name === 'r') r = val;
                    else if (vp.name === 'green' || vp.name === 'g') g = val;
                    else if (vp.name === 'blue' || vp.name === 'b') b = val;
                }
                verts[v * 3] = x; verts[v * 3 + 1] = y; verts[v * 3 + 2] = z;
                if (vColors) { vColors[v * 4] = r; vColors[v * 4 + 1] = g; vColors[v * 4 + 2] = b; vColors[v * 4 + 3] = 255; }
            }
            const cSize = typeSize(faceListCountType);
            const iSize = typeSize(faceListIdxType);
            for (let f = 0; f < faceCount && off < buffer.byteLength; f++) {
                const n = readVal(dv, off, faceListCountType, le);
                off += cSize;
                const indices = [];
                for (let k = 0; k < n; k++) {
                    indices.push(readVal(dv, off, faceListIdxType, le));
                    off += iSize;
                }
                if (outPos.length >= MAX_TRIANGLES * 9) continue;
                for (let k = 1; k + 1 < n; k++) {
                    const tri = [indices[0], indices[k], indices[k + 1]];
                    for (const vi of tri) {
                        outPos.push(verts[vi * 3] || 0, verts[vi * 3 + 1] || 0, verts[vi * 3 + 2] || 0);
                        if (outCols) outCols.push(vColors[vi * 4], vColors[vi * 4 + 1], vColors[vi * 4 + 2], 255);
                    }
                }
            }
        }
        if (outPos.length < 9) throw new Error('PLY file contains no triangles.');
        return { positions: new Float32Array(outPos), normals: null, colors: outCols ? new Uint8Array(outCols) : null };
    }

    // ==================== 4. .OFF (OBJECT FILE FORMAT) PARSER ====================
    function parseOFF(text) {
        const lines = text.split(/\r?\n/).map(l => l.replace(/#.*$/, '').trim()).filter(Boolean);
        let li = 0;
        if (lines[0].toUpperCase().startsWith('OFF') || lines[0].toUpperCase().startsWith('COFF')) {
            const rest = lines[0].replace(/^C?OFF/i, '').trim();
            if (rest) lines[0] = rest; else li = 1;
        }
        const counts = lines[li++].split(/\s+/).map(Number);
        const vCount = counts[0] || 0, fCount = counts[1] || 0;
        const verts = new Float32Array(vCount * 3);
        for (let i = 0; i < vCount && li < lines.length; i++, li++) {
            const p = lines[li].split(/\s+/);
            verts[i * 3] = parseFloat(p[0]) || 0;
            verts[i * 3 + 1] = parseFloat(p[1]) || 0;
            verts[i * 3 + 2] = parseFloat(p[2]) || 0;
        }
        const outPos = [];
        for (let f = 0; f < fCount && li < lines.length; f++, li++) {
            if (outPos.length >= MAX_TRIANGLES * 9) break;
            const p = lines[li].split(/\s+/).map(Number);
            const n = p[0] || 0;
            for (let k = 1; k + 1 < n; k++) {
                const tri = [p[1], p[1 + k], p[2 + k]];
                for (const vi of tri) outPos.push(verts[vi * 3] || 0, verts[vi * 3 + 1] || 0, verts[vi * 3 + 2] || 0);
            }
        }
        if (outPos.length < 9) throw new Error('OFF file contains no triangles.');
        return { positions: new Float32Array(outPos), normals: null };
    }

    // ==================== 5. .DAE (COLLADA XML) PARSER ====================
    function parseDAE(text) {
        const doc = new DOMParser().parseFromString(text, 'application/xml');
        const meshes = doc.getElementsByTagName('mesh');
        const outPos = [];
        for (let mi = 0; mi < meshes.length; mi++) {
            const meshEl = meshes[mi];
            const sources = {};
            const srcEls = meshEl.getElementsByTagName('source');
            for (let s = 0; s < srcEls.length; s++) {
                const id = srcEls[s].getAttribute('id');
                const fa = srcEls[s].getElementsByTagName('float_array')[0];
                if (id && fa && fa.textContent) {
                    sources[id] = fa.textContent.trim().split(/\s+/).map(Number);
                }
            }
            const vertMap = {};
            const vertEls = meshEl.getElementsByTagName('vertices');
            for (let v = 0; v < vertEls.length; v++) {
                const vid = vertEls[v].getAttribute('id');
                const inp = vertEls[v].getElementsByTagName('input')[0];
                if (vid && inp) vertMap[vid] = (inp.getAttribute('source') || '').replace(/^#/, '');
            }

            const primGroups = [
                ...Array.from(meshEl.getElementsByTagName('triangles')),
                ...Array.from(meshEl.getElementsByTagName('polylist'))
            ];
            for (const pg of primGroups) {
                const inputs = Array.from(pg.getElementsByTagName('input'));
                let vOffset = 0, stride = 1, posSourceId = null;
                for (const inp of inputs) {
                    const off = parseInt(inp.getAttribute('offset') || '0', 10);
                    if (off + 1 > stride) stride = off + 1;
                    if (inp.getAttribute('semantic') === 'VERTEX') {
                        vOffset = off;
                        const ref = (inp.getAttribute('source') || '').replace(/^#/, '');
                        posSourceId = vertMap[ref] || ref;
                    }
                }
                const verts = posSourceId ? sources[posSourceId] : null;
                const pEl = pg.getElementsByTagName('p')[0];
                if (!verts || !pEl || !pEl.textContent) continue;
                const indices = pEl.textContent.trim().split(/\s+/).map(Number);
                const vcountEl = pg.getElementsByTagName('vcount')[0];

                if (vcountEl && vcountEl.textContent) {
                    const vcounts = vcountEl.textContent.trim().split(/\s+/).map(Number);
                    let cursor = 0;
                    for (const vc of vcounts) {
                        if (outPos.length >= MAX_TRIANGLES * 9) break;
                        const poly = [];
                        for (let k = 0; k < vc; k++) {
                            poly.push(indices[(cursor + k) * stride + vOffset]);
                        }
                        cursor += vc;
                        for (let k = 1; k + 1 < poly.length; k++) {
                            for (const vi of [poly[0], poly[k], poly[k + 1]]) {
                                outPos.push(verts[vi * 3] || 0, verts[vi * 3 + 1] || 0, verts[vi * 3 + 2] || 0);
                            }
                        }
                    }
                } else {
                    const vertCount = Math.floor(indices.length / stride);
                    for (let i = 0; i + 2 < vertCount; i += 3) {
                        if (outPos.length >= MAX_TRIANGLES * 9) break;
                        for (let k = 0; k < 3; k++) {
                            const vi = indices[(i + k) * stride + vOffset];
                            outPos.push(verts[vi * 3] || 0, verts[vi * 3 + 1] || 0, verts[vi * 3 + 2] || 0);
                        }
                    }
                }
            }
        }
        if (outPos.length < 9) throw new Error('COLLADA (.dae) file contains no triangles.');
        return { positions: new Float32Array(outPos), normals: null };
    }

    // ==================== 6. .3DS (AUTODESK 3DS BINARY) PARSER ====================
    function parse3DS(buffer) {
        const dv = new DataView(buffer);
        const len = buffer.byteLength;
        const outPos = [];
        let curVerts = null;

        function readChunks(start, end) {
            let off = start;
            while (off + 6 <= end) {
                const id = dv.getUint16(off, true);
                const chunkLen = dv.getUint32(off + 2, true);
                if (chunkLen < 6 || off + chunkLen > end) break;
                const dataStart = off + 6;
                const chunkEnd = off + chunkLen;

                if (id === 0x4D4D || id === 0x3D3D || id === 0x4100) {
                    readChunks(dataStart, chunkEnd);
                } else if (id === 0x4000) {
                    // Object block: null-terminated name followed by subchunks
                    let p = dataStart;
                    while (p < chunkEnd && dv.getUint8(p) !== 0) p++;
                    curVerts = null;
                    readChunks(p + 1, chunkEnd);
                } else if (id === 0x4110 && dataStart + 2 <= chunkEnd) {
                    const count = dv.getUint16(dataStart, true);
                    curVerts = new Float32Array(count * 3);
                    let p = dataStart + 2;
                    for (let i = 0; i < count && p + 12 <= chunkEnd; i++, p += 12) {
                        curVerts[i * 3] = dv.getFloat32(p, true);
                        curVerts[i * 3 + 1] = dv.getFloat32(p + 8, true); // 3DS is Z-up -> Y-up
                        curVerts[i * 3 + 2] = -dv.getFloat32(p + 4, true);
                    }
                } else if (id === 0x4120 && curVerts && dataStart + 2 <= chunkEnd) {
                    const fCount = dv.getUint16(dataStart, true);
                    let p = dataStart + 2;
                    for (let i = 0; i < fCount && p + 8 <= chunkEnd; i++, p += 8) {
                        if (outPos.length >= MAX_TRIANGLES * 9) break;
                        const a = dv.getUint16(p, true);
                        const b = dv.getUint16(p + 2, true);
                        const c = dv.getUint16(p + 4, true);
                        for (const vi of [a, b, c]) {
                            outPos.push(curVerts[vi * 3] || 0, curVerts[vi * 3 + 1] || 0, curVerts[vi * 3 + 2] || 0);
                        }
                    }
                }
                off = chunkEnd;
            }
        }
        readChunks(0, len);
        if (outPos.length < 9) throw new Error('3DS file contains no triangles.');
        return { positions: new Float32Array(outPos), normals: null };
    }

    // ==================== 7. .GLB / .GLTF VIA PLAYCANVAS NATIVE LOADER ====================
    function loadGLBOrGLTF(app, file) {
        return new Promise((resolve, reject) => {
            const blobUrl = URL.createObjectURL(file);
            app.assets.loadFromUrlAndFilename(blobUrl, file.name, 'container', (err, asset) => {
                if (err || !asset || !asset.resource) {
                    URL.revokeObjectURL(blobUrl);
                    reject(new Error('Failed to load glTF/GLB: ' + (err || 'Invalid model')));
                    return;
                }
                try {
                    const tempInst = asset.resource.instantiateRenderEntity();
                    // Measure accurate world AABB of all meshInstances
                    const rcs = tempInst.findComponents('render');
                    let minX = Infinity, minY = Infinity, minZ = Infinity;
                    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
                    let triEst = 0;
                    for (const rc of rcs) {
                        if (!rc.meshInstances) continue;
                        for (const mi of rc.meshInstances) {
                            const aabb = mi.aabb;
                            if (!aabb) continue;
                            const mn = aabb.getMin();
                            const mx = aabb.getMax();
                            if (mn.x < minX) minX = mn.x; if (mx.x > maxX) maxX = mx.x;
                            if (mn.y < minY) minY = mn.y; if (mx.y > maxY) maxY = mx.y;
                            if (mn.z < minZ) minZ = mn.z; if (mx.z > maxZ) maxZ = mx.z;
                            if (mi.mesh && mi.mesh.primitive && mi.mesh.primitive[0]) {
                                triEst += Math.floor((mi.mesh.primitive[0].count || 0) / 3);
                            }
                        }
                    }
                    tempInst.destroy();
                    if (!isFinite(minX)) { minX = -1; minY = 0; minZ = -1; maxX = 1; maxY = 1; maxZ = 1; }
                    const cx = (minX + maxX) * 0.5;
                    const cz = (minZ + maxZ) * 0.5;
                    const sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ;
                    const normScale = 5.5 / Math.max(sx, sy, sz, 1e-4);

                    resolve({
                        kind: 'container',
                        name: file.name,
                        ext: file.name.split('.').pop().toLowerCase(),
                        asset,
                        blobUrl,
                        normCenter: [cx, minY, cz],
                        normScale,
                        bounds: {
                            min: [(minX - cx) * normScale, 0, (minZ - cz) * normScale],
                            max: [(maxX - cx) * normScale, sy * normScale, (maxZ - cz) * normScale]
                        },
                        triangles: triEst
                    });
                } catch (e) {
                    URL.revokeObjectURL(blobUrl);
                    reject(e);
                }
            });
        });
    }

    // ==================== UNIFIED IMPORTER & ENTITY BUILDER ====================
    class CCModelImporter {
        constructor() {
            this.SUPPORTED_EXTS = SUPPORTED_EXTS;
            this.ACCEPT_ATTR = ACCEPT_ATTR;
        }

        async importFile(app, file) {
            if (!file) throw new Error('No file selected.');
            const ext = (file.name.split('.').pop() || '').toLowerCase();
            if (!SUPPORTED_EXTS.includes(ext)) {
                throw new Error(`Unsupported filetype ".${ext}". Supported: ${SUPPORTED_EXTS.map(e => '.' + e).join(', ')}`);
            }
            if (ext === 'glb' || ext === 'gltf') {
                return await loadGLBOrGLTF(app, file);
            }

            let parsed;
            if (ext === 'obj') parsed = parseOBJ(await file.text());
            else if (ext === 'stl') parsed = parseSTL(await file.arrayBuffer());
            else if (ext === 'ply') parsed = parsePLY(await file.arrayBuffer());
            else if (ext === 'off') parsed = parseOFF(await file.text());
            else if (ext === 'dae') parsed = parseDAE(await file.text());
            else if (ext === '3ds') parsed = parse3DS(await file.arrayBuffer());

            const norm = normalizePositions(parsed.positions, 5.5);
            const normals = parsed.normals || computeFlatNormals(norm.positions);
            const mesh = pc.createMesh(app.graphicsDevice, norm.positions, {
                normals,
                colors: parsed.colors || undefined
            });

            return {
                kind: 'mesh',
                name: file.name,
                ext,
                mesh,
                hasVertexColors: !!parsed.colors,
                bounds: norm.bounds,
                triangles: Math.floor(norm.positions.length / 9)
            };
        }

        // Instantiate a ready-to-mount PlayCanvas entity for an imported model with user transform!
        buildModelEntity(modelData, opts = {}) {
            if (!modelData) return null;
            const scale = opts.scale ?? 1.0;
            const rot = opts.rot || [0, 0, 0];
            const offsetY = opts.offsetY ?? 0.35;
            const tint = opts.color || '#00a8ff';
            const useTint = !!opts.useTint;

            const holder = new pc.Entity('ImportedCarModel');
            holder.setLocalPosition(0, offsetY, 0);
            holder.setLocalEulerAngles(rot[0], rot[1], rot[2]);
            holder.setLocalScale(scale, scale, scale);

            if (modelData.kind === 'container' && modelData.asset && modelData.asset.resource) {
                const inner = modelData.asset.resource.instantiateRenderEntity();
                const s = modelData.normScale;
                const [cx, minY, cz] = modelData.normCenter;
                const normWrap = new pc.Entity('NormWrap');
                normWrap.setLocalScale(s, s, s);
                normWrap.setLocalPosition(-cx * s, -minY * s, -cz * s);
                normWrap.addChild(inner);
                holder.addChild(normWrap);
                if (useTint) {
                    const mat = CC_PARTS.getMat(tint, { metal: 0.25, gloss: 0.6 });
                    const rcs = inner.findComponents('render');
                    for (const rc of rcs) {
                        if (rc.meshInstances) rc.meshInstances.forEach(mi => { mi.material = mat; });
                    }
                }
            } else if (modelData.kind === 'mesh' && modelData.mesh) {
                const mat = new pc.StandardMaterial();
                mat.diffuse = modelData.hasVertexColors && !useTint
                    ? new pc.Color(1, 1, 1)
                    : new pc.Color().fromString(tint);
                mat.useMetalness = true;
                mat.metalness = 0.22;
                mat.gloss = 0.55;
                mat.cull = pc.CULLFACE_NONE; // Prevents inside-out faces on arbitrary user STLs/OBJs!
                mat.update();
                const mi = new pc.MeshInstance(modelData.mesh, mat);
                const meshEnt = new pc.Entity('ImportedMesh');
                meshEnt.addComponent('render', { meshInstances: [mi], castShadows: true, receiveShadows: true });
                holder.addChild(meshEnt);
            }
            return holder;
        }

        // Compute tight transformed bounding box in BUILDER space (after user's scale, rot, offsetY)
        getTransformedBounds(modelData, opts = {}) {
            if (!modelData || !modelData.bounds) return { min: [-1.5, 0.35, -2.5], max: [1.5, 2.2, 2.5] };
            const scale = opts.scale ?? 1.0;
            const rot = opts.rot || [0, 0, 0];
            const offsetY = opts.offsetY ?? 0.35;
            const q = new pc.Quat().setFromEulerAngles(rot[0], rot[1], rot[2]);
            const mn = modelData.bounds.min;
            const mx = modelData.bounds.max;
            let minX = Infinity, minY = Infinity, minZ = Infinity;
            let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

            for (const x of [mn[0], mx[0]]) {
                for (const y of [mn[1], mx[1]]) {
                    for (const z of [mn[2], mx[2]]) {
                        const v = new pc.Vec3(x * scale, y * scale, z * scale);
                        q.transformVector(v, v);
                        v.y += offsetY;
                        if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
                        if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
                        if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
                    }
                }
            }
            return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
        }

        // Compute wheel-safe auto-generated collider box in BUILDER coordinates!
        // Raises bottom cleanly above wheel hubs/ground so collision NEVER interferes with placed wheels!
        computeWheelSafeCollider(modelData, opts, blocks) {
            const b = this.getTransformedBounds(modelData, opts);
            let minX = b.min[0], minY = b.min[1], minZ = b.min[2];
            let maxX = b.max[0], maxY = b.max[1], maxZ = b.max[2];

            // Find all placed wheel blocks
            const wheelBlocks = (blocks || []).filter(blk => {
                const d = CC_PARTS.PARTS[blk.id];
                return d && d.wheel;
            });

            if (wheelBlocks.length > 0) {
                let minWheelY = Infinity;
                let maxWheelAbsX = 0;
                for (const wb of wheelBlocks) {
                    if (wb.y < minWheelY) minWheelY = wb.y;
                    if (Math.abs(wb.x) > maxWheelAbsX) maxWheelAbsX = Math.abs(wb.x);
                }
                // Lift collider bottom safely above wheel hubs (+0.35 builder units ~ 0.20 world units clearance)
                // so the chassis box NEVER drags on the road or blocks wheel suspension travel!
                const safeBottomY = minWheelY + 0.35;
                if (minY < safeBottomY) minY = safeBottomY;
                if (maxY < minY + 0.9) maxY = minY + 0.9;

                // Keep collider slightly narrower than outermost wheel centers so wheels never snag walls/chassis!
                if (maxWheelAbsX >= 1) {
                    const maxHalfW = Math.max(0.75, maxWheelAbsX - 0.15);
                    if (-minX > maxHalfW) minX = -maxHalfW;
                    if (maxX > maxHalfW) maxX = maxHalfW;
                }
            } else {
                // Even before wheels are placed, keep minimum ground clearance
                if (minY < 0.35) minY = 0.35;
                if (maxY < minY + 0.9) maxY = minY + 0.9;
            }

            return {
                min: [minX, minY, minZ],
                max: [maxX, maxY, maxZ],
                center: [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
                halfExtents: [
                    pc.math.clamp((maxX - minX) * 0.5, 0.5, 7.5),
                    pc.math.clamp((maxY - minY) * 0.5, 0.4, 5.0),
                    pc.math.clamp((maxZ - minZ) * 0.5, 0.8, 10.5)
                ]
            };
        }
    }

    window.CC_IMPORTER = new CCModelImporter();
})();
