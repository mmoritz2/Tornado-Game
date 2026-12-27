/**
 * Star Ranch - 3D Buildings
 * Kit joins many simple pieces into a few meshes. Buildings3D uses it to build everything in the shop
 */

const KIT_MATERIALS = {
    // map: picture, size: metres it covers, grain: direction the planks run (u = across, v = up)
    white: { map: 'boards', size: 2, grain: 'v', color: [1.35, 1.38, 1.38], roughness: 0.55 },
    red: { map: 'boards', size: 2, grain: 'v', color: [0.40, 0.055, 0.035], roughness: 0.7 },
    navy: { map: 'boards', size: 2, grain: 'v', color: [0.1, 0.16, 0.24], roughness: 0.6 },
    sage: { map: 'boards', size: 2, grain: 'v', color: [0.42, 0.5, 0.36], roughness: 0.65 },
    planks: { map: 'planks', size: 2, grain: 'v', color: [1.5, 1.4, 1.3], roughness: 0.9 },
    timber: { map: 'timber', size: 2, grain: 'u', color: [1.35, 1.25, 1.15], roughness: 0.9 },
    stone: { map: 'stone', size: 2.6, color: [1, 1, 1], roughness: 0.95 },
    blocks: { map: 'blocks', size: 3, color: [1.05, 1.03, 1], roughness: 0.95 },
    brick: { map: 'brick', size: 2.2, color: [0.85, 0.8, 0.78], roughness: 0.95 },
    cobbles: { map: 'cobbles', size: 2.4, color: [1, 0.98, 0.95], roughness: 0.9 },
    shingles: { map: 'shingles', size: 2.4, color: [1.1, 1.08, 1.06], roughness: 0.9 },
    slates: { map: 'slates', size: 2.2, color: [0.42, 0.46, 0.52], roughness: 0.7 },
    clay: { map: 'clay', size: 2.2, color: [1, 1, 1], roughness: 0.85 },
    iron: { map: 'iron', size: 2, color: [1.25, 1.3, 1.35], roughness: 0.45, metalness: 0.55 },
    straw: { map: 'meadow', size: 1.1, color: [1.75, 1.45, 0.72], roughness: 1 },
    gravel: { map: 'gravel', size: 1.6, color: [0.9, 0.87, 0.82], roughness: 1 },
    bark: { map: 'bark', size: 1, color: [1, 1, 1], roughness: 1 },
    dark: { color: [0.02, 0.017, 0.014], roughness: 1 },
    metal: { color: [0.09, 0.095, 0.1], roughness: 0.4, metalness: 0.8 },
    steel: { color: [0.5, 0.52, 0.54], roughness: 0.35, metalness: 0.9 },
    brass: { color: [0.75, 0.5, 0.16], roughness: 0.3, metalness: 0.95 },
    glass: { color: [0.05, 0.07, 0.08], roughness: 0.06, metalness: 0.4 },
    lamp: { color: [1, 0.85, 0.6], emissive: '#ffc877', roughness: 0.5 },
    crimson: { color: [0.5, 0.03, 0.04], roughness: 0.8 }
};

class Kit {
    constructor() {
        this.pieces = {};
    }

    static material(name) {
        Kit.materials = Kit.materials || {};
        if (!Kit.materials[name]) {
            const d = KIT_MATERIALS[name];
            const material = new THREE.MeshStandardMaterial({ roughness: d.roughness, metalness: d.metalness || 0 });
            material.color.setRGB(...d.color);
            if (d.map) {
                material.map = Assets.texture(d.map);
                if (Assets.pictures[`${d.map}_n`]) material.normalMap = Assets.texture(`${d.map}_n`);
            }
            if (d.emissive) material.emissive.set(d.emissive);
            material.name = name;
            Kit.materials[name] = material;
        }
        return Kit.materials[name];
    }

    // Moving water with rippling reflections
    static water() {
        if (!Kit.waterMaterial) {
            const material = new THREE.MeshStandardMaterial({ color: '#16302c', roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.88, envMapIntensity: 1.3 });
            material.onBeforeCompile = shader => {
                shader.uniforms.uTime = RideWorld.time;
                shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
                    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.)).xyz;');
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', `#include <common>
                        varying vec3 vSpot; uniform float uTime;
                        vec2 wave(vec2 p, float t) { return vec2(cos(p.x * 3.1 + t) + cos(p.x * 7.3 - p.y * 4. + t * 1.7) * .6, cos(p.y * 3.7 - t * 1.2) + cos(p.y * 8.1 + p.x * 5. + t * 2.1) * .6); }`)
                    .replace('#include <normal_fragment_maps>', `
                        vec2 w = (wave(vSpot.xz, uTime) + wave(vSpot.zx * 2.3 + 4., uTime * 1.3) * .6) * .022;
                        normal = normalize(normal + (viewMatrix * vec4(w.x, 0., w.y, 0.)).xyz);`);
            };
            Kit.waterMaterial = material;
        }
        return Kit.waterMaterial;
    }

    add(material, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
        geometry.applyMatrix4(matrix);
        (this.pieces[material] = this.pieces[material] || []).push(geometry);
        return this;
    }

    // Box with its picture kept at real size, and planks running along slim pieces
    box(material, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
        const geometry = new THREE.BoxGeometry(w, h, d);
        const info = KIT_MATERIALS[material];
        if (info.map) {
            const uv = geometry.attributes.uv, size = info.size;
            const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
            const ou = Math.abs(Math.sin(x * 12.9 + z * 78.2 + y * 3.7)), ov = Math.abs(Math.sin(x * 39.3 + z * 11.1 + y));
            faces.forEach(([a, b], f) => {
                const slim = Math.min(a, b) < 0.4 && info.grain;
                const swap = slim && (a > b) !== (info.grain === 'u');
                for (let i = f * 4; i < f * 4 + 4; i++) {
                    const u = uv.getX(i) * a / size, v = uv.getY(i) * b / size;
                    uv.setXY(i, (swap ? v : u) + (slim ? ou : 0), (swap ? u : v) + (slim ? ov : 0));
                }
            });
        }
        return this.add(material, geometry, x, y, z, rx, ry, rz);
    }

    cylinder(material, top, bottom, h, x, y, z, rx = 0, ry = 0, rz = 0, sides = 14) {
        const geometry = new THREE.CylinderGeometry(top, bottom, h, sides);
        const info = KIT_MATERIALS[material];
        if (info.map) {
            const uv = geometry.attributes.uv, around = Math.max(1, Math.round(Math.PI * (top + bottom) / info.size));
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * Math.max(h, 0.3) / info.size);
        }
        return this.add(material, geometry, x, y, z, rx, ry, rz);
    }

    // Flat shape with thickness, drawn as [x, y] points in metres
    plate(material, points, thick, x, y, z, ry = 0) {
        const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
        const uv = geometry.attributes.uv, size = KIT_MATERIALS[material].size || 1;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / size, uv.getY(i) / size);
        return this.add(material, geometry, x, y, z, 0, ry, 0);
    }

    lathe(material, points, x, y, z, sides = 40) {
        const geometry = new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), sides);
        const uv = geometry.attributes.uv, size = KIT_MATERIALS[material].size || 1;
        const widest = Math.max(...points.map(p => p[0]));
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(widest * 6.28 / size)), uv.getY(i) * 1.2);
        return this.add(material, geometry, x, y, z);
    }

    // Post and rail fence between two points
    fence(x1, z1, x2, z2, { material = 'timber', rails = [0.45, 0.85, 1.25], height = 1.4, gap = 2.4 } = {}) {
        const length = Math.hypot(x2 - x1, z2 - z1), angle = Math.atan2(-(z2 - z1), x2 - x1), posts = Math.max(1, Math.round(length / gap));
        for (let i = 0; i < posts; i++) {
            const t = (i + 0.5) / posts, px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
            rails.forEach((y, r) => this.box(material, length / posts + 0.04, 0.13, 0.045, px + Math.sin(angle) * 0.07, y, pz + Math.cos(angle) * 0.07, 0, angle, material === 'timber' ? Math.sin(i * 7.3 + r * 3.1 + x1) * 0.008 : 0));
        }
        for (let i = 0; i <= posts; i++) {
            const t = i / posts, h = height + (material === 'timber' ? Math.sin(i * 5.7 + z1) * 0.03 : 0);
            this.box(material, 0.12, h, 0.12, x1 + (x2 - x1) * t, h / 2, z1 + (z2 - z1) * t, 0, angle);
        }
        return this;
    }

    finish(shadows = true) {
        const group = new THREE.Group();
        Object.entries(this.pieces).forEach(([name, list]) => {
            const mesh = new THREE.Mesh(Kit.merge(list), Kit.material(name));
            mesh.castShadow = shadows && name !== 'lamp';
            mesh.receiveShadow = true;
            group.add(mesh);
        });
        return group;
    }

    static merge(list) {
        const flat = list.map(g => g.index ? g.toNonIndexed() : g);
        const merged = new THREE.BufferGeometry();
        [['position', 3], ['normal', 3], ['uv', 2]].forEach(([name, size]) => {
            const total = flat.reduce((sum, g) => sum + g.attributes[name].array.length, 0), array = new Float32Array(total);
            let at = 0;
            flat.forEach(g => { array.set(g.attributes[name].array, at); at += g.attributes[name].array.length; });
            merged.setAttribute(name, new THREE.BufferAttribute(array, size));
        });
        return merged;
    }
}

const Buildings3D = {
    // ---------------------------------------------------------------- pieces

    // One of the scanned props
    prop(site, name, x, y, z, size = 1, turn = 0, change = null) {
        const model = RideWorld.models[name].clone();
        model.traverse(node => {
            if (!node.isMesh) return;
            node.castShadow = node.receiveShadow = true;
            if (change) {
                node.material = node.material.clone();
                change(node.material);
            }
        });
        const holder = new THREE.Group();
        holder.add(model);
        holder.position.set(x, y, z);
        holder.rotation.y = turn;
        holder.scale.setScalar(size);
        site.group.add(holder);
        return holder;
    },

    // A handful of plants from one of the scans
    plant(site, name, spots, size) {
        RideWorld.parts(name).forEach((part, k, all) => {
            const mine = spots.filter((_, i) => i % all.length === k);
            if (!mine.length) return;
            const mesh = new THREE.InstancedMesh(part.geometry, part.material, mine.length);
            const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
            mine.forEach(([x, y, z], i) => {
                const s = size * (0.8 + Math.abs(Math.sin(i * 9.1 + x)) * 0.5);
                mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, i * 2.4 + x), new THREE.Vector3(s, s, s)));
            });
            mesh.receiveShadow = mesh.castShadow = true;
            mesh.frustumCulled = false;
            site.group.add(mesh);
        });
    },

    window(kit, x, y, z, w = 0.9, h = 1.1, turn = 0) {
        const c = Math.cos(turn), s = Math.sin(turn);
        const put = (m, ww, hh, dd, dx, dy, dz) => kit.box(m, ww, hh, dd, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, 0, turn);
        put('glass', w, h, 0.05, 0, 0, 0.03);
        [-1, 1].forEach(k => {
            put('white', 0.1, h + 0.2, 0.1, k * (w / 2 + 0.05), 0, 0.06);
            put('white', w + 0.24, 0.1, 0.12, 0, k * (h / 2 + 0.05), 0.07);
        });
        put('white', 0.04, h, 0.04, 0, 0, 0.07);
        put('white', w, 0.04, 0.04, 0, 0, 0.07);
    },

    lantern(kit, x, y, z) {
        kit.cylinder('metal', 0.018, 0.018, 0.4, x, y + 0.12, z + 0.18, Math.PI / 2);
        kit.cylinder('metal', 0.05, 0.19, 0.16, x, y, z + 0.38);
        kit.add('lamp', new THREE.SphereGeometry(0.06, 10, 8), x, y - 0.08, z + 0.38);
    },

    /**
     * A gabled barn, open front facing +z.
     * openings: [{ x, w, h, kind: 'stall' | 'big' | 'door' }]
     */
    barn(kit, w, d, options) {
        const o = { wall: 'red', base: 'stone', roof: 'shingles', trim: 'white', wallH: 3, rise: 2.1, openings: [], windows: [], cupolas: 0, porch: 0, over: 0.5, ...options };
        const hw = w / 2, hd = d / 2, t = 0.18, baseH = o.base ? 0.55 : 0;
        // Side and back walls
        const wall = (width, x, z, turn) => {
            if (baseH) kit.box(o.base, width + 0.1, baseH, t + 0.12, x, baseH / 2, z, 0, turn);
            kit.box(o.wall, width, o.wallH - baseH, t, x, baseH + (o.wallH - baseH) / 2, z, 0, turn);
        };
        wall(w, 0, -hd, 0);
        wall(d, -hw, 0, Math.PI / 2);
        wall(d, hw, 0, Math.PI / 2);
        // Front wall, built around its openings
        let from = -hw;
        const front = (a, b) => {
            if (b - a < 0.05) return;
            if (baseH) kit.box(o.base, b - a, baseH, t + 0.12, (a + b) / 2, baseH / 2, hd);
            kit.box(o.wall, b - a, o.wallH - baseH, t, (a + b) / 2, baseH + (o.wallH - baseH) / 2, hd);
        };
        [...o.openings].sort((a, b) => a.x - b.x).forEach(gap => {
            const l = gap.x - gap.w / 2, r = gap.x + gap.w / 2;
            front(from, l);
            from = r;
            if (gap.h < o.wallH) kit.box(o.wall, gap.w, o.wallH - gap.h, t, gap.x, gap.h + (o.wallH - gap.h) / 2, hd);
            [l, r].forEach(x => kit.box(o.trim, 0.14, gap.h + 0.1, 0.08, x, (gap.h + 0.1) / 2, hd + 0.12));
            kit.box(o.trim, gap.w + 0.3, 0.16, 0.1, gap.x, gap.h + 0.06, hd + 0.13);
            if (gap.kind === 'stall') {
                // Bottom half of the door is shut and the top half is folded back
                const dw = gap.w - 0.06, y0 = 0.12, h = 1.12;
                kit.box(o.door || 'timber', dw, h, 0.07, gap.x, y0 + h / 2, hd + 0.02);
                [y0 + 0.08, y0 + h - 0.08].forEach(y => kit.box(o.trim, dw, 0.12, 0.05, gap.x, y, hd + 0.08));
                [-1, 1].forEach(k => kit.box(o.trim, 0.12, h, 0.05, gap.x + k * (dw / 2 - 0.06), y0 + h / 2, hd + 0.08));
                kit.box(o.trim, Math.hypot(dw, h) - 0.2, 0.1, 0.04, gap.x, y0 + h / 2, hd + 0.075, 0, 0, Math.atan2(h, dw));
                kit.box('metal', 0.14, 0.04, 0.05, gap.x + dw / 2 - 0.1, y0 + h - 0.28, hd + 0.12);
                kit.box(o.door || 'timber', dw, gap.h - h - 0.24, 0.05, l - dw / 2 - 0.06, y0 + h + (gap.h - h) / 2, hd + 0.14);
                // Straw bed, partition and hay net inside
                const left = Math.max(-hw + 0.1, gap.x - gap.w / 2 - 0.8), right = Math.min(hw - 0.1, gap.x + gap.w / 2 + 0.8);
                kit.box('straw', right - left, 0.12, d - 0.4, (left + right) / 2, 0.06, 0);
                const wallAt = gap.x + gap.w / 2 + (o.stallGap || 0.9);
                if (wallAt < hw - 0.3) kit.box('timber', 0.1, 1.9, d - 0.3, wallAt, 0.95, 0);
            }
            if (gap.kind === 'big') {
                kit.box('cobbles', gap.w, 0.06, d - 0.3, gap.x, 0.05, 0);
                // Sliding doors stand open on a rail
                const dw = gap.w / 2 + 0.05;
                kit.box('metal', gap.w * 2 + 0.6, 0.07, 0.06, gap.x, gap.h + 0.2, hd + 0.2);
                [-1, 1].forEach(k => {
                    const x = gap.x + k * (gap.w / 2 + dw / 2 + 0.05), h = gap.h + 0.05;
                    kit.box(o.wall, dw, h, 0.07, x, h / 2 + 0.05, hd + 0.2);
                    [0.12, h / 2 + 0.05, h].forEach(y => kit.box(o.trim, dw, 0.13, 0.04, x, y, hd + 0.25));
                    [-1, 1].forEach(j => {
                        kit.box(o.trim, 0.13, h, 0.04, x + j * (dw / 2 - 0.065), h / 2 + 0.05, hd + 0.25);
                        const run = Math.hypot(dw, h / 2) - 0.2;
                        kit.box(o.trim, run, 0.11, 0.035, x, h / 2 + 0.05 + j * h / 4, hd + 0.245, 0, 0, j * k * Math.atan2(h / 2, dw));
                    });
                });
            }
            if (gap.kind === 'door') {
                kit.box(o.door || 'navy', gap.w - 0.1, gap.h - 0.05, 0.07, gap.x, gap.h / 2, hd + 0.03);
                kit.add('brass', new THREE.SphereGeometry(0.045, 10, 8), gap.x + gap.w / 2 - 0.2, 1.05, hd + 0.11);
                kit.box('stone', gap.w + 0.6, 0.16, 0.7, gap.x, 0.08, hd + 0.4);
            }
        });
        front(from, hw);
        // Corners and gables
        [[-hw, hd], [hw, hd], [-hw, -hd], [hw, -hd]].forEach(([x, z]) => kit.box(o.trim, 0.2, o.wallH, 0.2, x, o.wallH / 2, z));
        const angle = Math.atan2(o.rise, hd), eave = o.over, run = (hd + eave) / Math.cos(angle);
        [-hw - t / 2, hw - t / 2].forEach(x => kit.plate(o.wall, [[-hd, 0], [hd, 0], [0, o.rise]], t, x + (x > 0 ? 0 : 0), o.wallH, 0, Math.PI / 2));
        [-1, 1].forEach(k => {
            const y = o.wallH + o.rise - Math.sin(angle) * run / 2 + 0.07, z = k * Math.cos(angle) * run / 2;
            kit.box(o.roof, w + eave * 2, 0.12, run, 0, y, z, k * angle);
            [-1, 1].forEach(j => kit.box(o.trim, 0.06, 0.24, run, j * (hw + eave), y - 0.03, z, k * angle));
            // Rafter tails under the eaves
            for (let x = -hw; x <= hw + 0.01; x += w / Math.round(w / 0.9)) kit.box('timber', 0.08, 0.12, 0.7, x, o.wallH - 0.1 - Math.sin(angle) * eave / 2, k * (hd + eave / 2 - 0.05), k * angle);
            kit.box('metal', w + eave * 2, 0.1, 0.12, 0, o.wallH + 0.02 - Math.sin(angle) * eave / Math.cos(angle), k * (hd + eave + 0.05));
        });
        kit.box(o.roof === 'clay' ? 'clay' : 'metal', w + eave * 2, 0.08, 0.3, 0, o.wallH + o.rise + 0.13, 0);
        // Hay loft in each gable
        [-1, 1].forEach(k => {
            if (o.rise < 1.9) return;
            const x = k * (hw + 0.12);
            kit.box(o.door || 'timber', 0.06, 1, 0.9, x, o.wallH + 0.72, 0);
            [-1, 1].forEach(j => {
                kit.box(o.trim, 0.05, 1.1, 0.1, x + k * 0.03, o.wallH + 0.72, j * 0.5);
                kit.box(o.trim, 0.05, 0.1, 1.1, x + k * 0.03, o.wallH + 0.72 + j * 0.52, 0);
            });
        });
        o.windows.forEach(([x, y]) => this.window(kit, x, y, hd + 0.08));
        for (let z = -hd + 1.5; z <= hd - 1.4; z += 2.4) [-1, 1].forEach(k => this.window(kit, k * (hw + 0.08), 1.75, z, 0.8, 0.8, k * Math.PI / 2));
        for (let i = 0; i < o.cupolas; i++) {
            const x = o.cupolas === 1 ? 0 : -hw * 0.55 + i * hw * 1.1 / (o.cupolas - 1), y = o.wallH + o.rise;
            kit.box(o.wall, 1.1, 0.9, 1.1, x, y + 0.35, 0);
            [-1, 1].forEach(k => {
                kit.box('dark', 0.7, 0.5, 0.04, x, y + 0.5, k * 0.56);
                kit.box('dark', 0.04, 0.5, 0.7, x + k * 0.56, y + 0.5, 0);
                for (let s = 0; s < 4; s++) kit.box(o.trim, 0.72, 0.05, 0.06, x, y + 0.32 + s * 0.13, k * 0.58, k * 0.5);
            });
            kit.box(o.trim, 1.25, 0.1, 1.25, x, y + 0.84, 0);
            kit.cylinder(o.roof === 'clay' ? 'clay' : 'slates', 0.04, 0.98, 0.75, x, y + 1.26, 0, 0, Math.PI / 4, 0, 4);
            kit.cylinder('brass', 0.015, 0.02, 0.7, x, y + 1.9, 0);
            kit.box('brass', 0.6, 0.02, 0.02, x, y + 1.95, 0, 0, 0.5);
        }
        if (o.porch) {
            const y = o.wallH - 0.25, pd = o.porch, tilt = 0.2;
            kit.box(o.roof, w + 0.5, 0.09, pd + 0.3, 0, y - 0.1, hd + pd / 2 + 0.05, tilt);
            const posts = Math.max(2, Math.round(w / 3.4));
            for (let i = 0; i <= posts; i++) {
                const x = -hw + 0.1 + i * (w - 0.2) / posts;
                kit.box(o.trim, 0.17, y - 0.35, 0.17, x, (y - 0.35) / 2, hd + pd - 0.1);
                kit.box('stone', 0.34, 0.4, 0.34, x, 0.2, hd + pd - 0.1);
                [-1, 1].forEach(k => kit.box(o.trim, 0.6, 0.09, 0.09, x + k * 0.22, y - 0.6, hd + pd - 0.1, 0, 0, k * 0.8));
            }
            kit.box(o.trim, w, 0.2, 0.12, 0, y - 0.42, hd + pd - 0.1);
            kit.box('cobbles', w + 0.4, 0.08, pd, 0, 0.04, hd + pd / 2);
        }
        o.openings.forEach(gap => gap.kind !== 'door' && !o.porch && this.lantern(kit, gap.x, gap.h + 0.45, hd + 0.1));
        return o;
    },

    stalls(w, count) {
        return Array.from({ length: count }, (_, i) => ({ x: -w / 2 + (i + 0.62) * w / count, w: 1.3, h: 2.25, kind: 'stall' }));
    },

    // Fence round a rectangle, with a gap at the front
    paddock(site, w, d, options = {}, gate = 3.6) {
        const { kit } = site, hw = w / 2, hd = d / 2;
        const side = (x1, z1, x2, z2) => {
            kit.fence(x1, z1, x2, z2, options);
            site.solids.push({ x1: Math.min(x1, x2) - 0.08, x2: Math.max(x1, x2) + 0.08, z1: Math.min(z1, z2) - 0.08, z2: Math.max(z1, z2) + 0.08, low: true });
        };
        side(-hw, -hd, hw, -hd);
        side(-hw, -hd, -hw, hd);
        side(hw, -hd, hw, hd);
        side(-hw, hd, -gate / 2, hd);
        side(gate / 2, hd, hw, hd);
        // Gate standing open
        const material = options.material || 'timber', gx = -gate / 2, a = -1.25;
        [0.3, 0.6, 0.9, 1.2].forEach(y => kit.box(material, gate - 0.2, 0.1, 0.05, gx + Math.cos(a) * (gate - 0.2) / 2, y, hd - Math.sin(a) * (gate - 0.2) / 2, 0, a));
    },

    ring(site, rx, rz, { material = 'white', rails = [0.5, 0.95, 1.35], steps = 36, open = -1 } = {}) {
        for (let i = 0; i < steps; i++) {
            if (i === open || i === open + 1) continue;
            const a = i / steps * 6.2832, b = (i + 1) / steps * 6.2832;
            const x1 = Math.cos(a) * rx, z1 = Math.sin(a) * rz, x2 = Math.cos(b) * rx, z2 = Math.sin(b) * rz;
            site.kit.fence(x1, z1, x2, z2, { material, rails, height: rails[rails.length - 1] + 0.12, gap: 3 });
            for (let k = 0; k <= 3; k++) site.solids.push({ x: x1 + (x2 - x1) * k / 3, z: z1 + (z2 - z1) * k / 3, r: 0.22, low: true });
        }
    },

    trough(site, x, z, turn = 0) {
        const { kit } = site, c = Math.cos(turn), s = Math.sin(turn);
        const put = (m, w, h, d, dx, y, dz) => kit.box(m, w, h, d, x + dx * c + dz * s, y, z - dx * s + dz * c, 0, turn);
        put('stone', 2.2, 0.16, 0.86, 0, 0.08, 0);
        [-1, 1].forEach(k => { put('stone', 2.2, 0.62, 0.13, 0, 0.36, k * 0.37); put('stone', 0.13, 0.62, 0.86, k * 1.04, 0.36, 0); });
        const water = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.62).rotateX(-Math.PI / 2), Kit.water());
        water.position.set(x, 0.57, z);
        water.rotation.y = turn;
        site.group.add(water);
        kit.cylinder('steel', 0.03, 0.03, 1.1, x + 0.95 * c - 0.5 * s, 0.55, z - 0.95 * s - 0.5 * c);
        kit.cylinder('steel', 0.025, 0.025, 0.45, x + 0.95 * c - 0.3 * s, 1.08, z - 0.95 * s - 0.3 * c, Math.PI / 2, turn);
        site.solids.push({ x, z, r: 0.95 });
    },

    bale(kit, x, y, z, turn = 0, r = 0.62) {
        kit.cylinder('straw', r, r, 1.2, x, y + r, z, 0, turn, Math.PI / 2, 26);
        [-0.35, 0, 0.35].forEach(k => kit.cylinder('steel', r + 0.004, r + 0.004, 0.012, x + Math.cos(turn) * k, y + r, z - Math.sin(turn) * k, 0, turn, Math.PI / 2, 26));
    },

    bed(site, x, z, w, d, name, count, size = 1.6) {
        const { kit } = site;
        [-1, 1].forEach(k => { kit.box('stone', w, 0.26, 0.2, x, 0.12, z + k * (d / 2)); kit.box('stone', 0.2, 0.26, d, x + k * (w / 2), 0.12, z); });
        kit.box('bark', w - 0.1, 0.2, d - 0.1, x, 0.1, z);
        const rnd = RideWorld.random(Math.round(x * 31 + z * 17 + count)), spots = [];
        for (let i = 0; i < count; i++) spots.push([x + (rnd() - 0.5) * (w - 0.5), 0.2, z + (rnd() - 0.5) * (d - 0.5)]);
        this.plant(site, name, spots, size);
    },

    pondAt(site, x, z, rx, rz) {
        const shape = new THREE.Shape();
        const wobble = a => 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5);
        for (let i = 0; i <= 48; i++) {
            const a = i / 48 * 6.2832, px = Math.cos(a) * rx * wobble(a), pz = Math.sin(a) * rz * wobble(a);
            i ? shape.lineTo(px, pz) : shape.moveTo(px, pz);
        }
        const water = new THREE.Mesh(new THREE.ShapeGeometry(shape, 1).rotateX(Math.PI / 2), Kit.water().clone());
        water.material.onBeforeCompile = Kit.water().onBeforeCompile;
        water.material.side = THREE.DoubleSide;
        water.geometry.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; });
        water.material.side = THREE.BackSide;
        water.geometry.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? -1 : 0; });
        water.position.set(x, 0.05, z);
        site.group.add(water);
        site.marks.push({ kind: 'path', ellipse: [x, z, rx * 1.12, rz * 1.12] });
        const stones = RideWorld.parts('rock_moss_set_01'), spots = stones.map(() => []);
        for (let i = 0; i < 26; i++) {
            const a = i / 26 * 6.2832 + Math.sin(i * 4) * 0.08;
            spots[i % stones.length].push([x + Math.cos(a) * rx * wobble(a) * 1.05, z + Math.sin(a) * rz * wobble(a) * 1.05, i * 1.7, 0.13 + Math.abs(Math.sin(i * 5.3)) * 0.14]);
        }
        const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        stones.forEach((part, k) => {
            const mesh = new THREE.InstancedMesh(part.geometry, part.material, spots[k].length);
            spots[k].forEach(([sx, sz, turn, s], i) => mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(sx, -0.02, sz), q.setFromAxisAngle(up, turn), new THREE.Vector3(s, s, s))));
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            site.group.add(mesh);
        });
        const reeds = [];
        for (let i = 0; i < 34; i++) { const a = 0.6 + i * 0.11; reeds.push([x + Math.cos(a) * rx * 0.97, 0, z + Math.sin(a) * rz * 0.97]); }
        this.plant(site, 'grass_medium_01', reeds, 3.4);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; site.solids.push({ x: x + Math.cos(a) * rx * 0.62, z: z + Math.sin(a) * rz * 0.62, r: Math.min(rx, rz) * 0.42 }); }
    },

    treeAt(site, x, z, kind, size) {
        const { woodGeometry, leafGeometry, bark, leaf, depth } = RideWorld.species[kind];
        const tree = new THREE.Group(), crown = new THREE.Mesh(leafGeometry, leaf);
        crown.customDepthMaterial = depth;
        tree.add(new THREE.Mesh(woodGeometry, bark), crown);
        tree.children.forEach(mesh => { mesh.castShadow = mesh.receiveShadow = true; });
        tree.position.set(x, -0.08, z);
        tree.rotation.y = x * 3 + z;
        tree.scale.setScalar(size);
        site.group.add(tree);
        site.marks.push({ kind: 'shade', blob: [x, z, 3.8 * size], strength: 0.75 });
        site.solids.push({ x, z, r: 0.45 * size });
    },

    jumpAt(site, x, z, angle, style, height, number) {
        site.group.add(RideWorld.jump({ x, z, angle, style, height, number }).group);
        site.solids.push({ x1: x - (Math.abs(Math.cos(angle)) * 2 + 0.3), x2: x + (Math.abs(Math.cos(angle)) * 2 + 0.3), z1: z - (Math.abs(Math.sin(angle)) * 2 + 0.3), z2: z + (Math.abs(Math.sin(angle)) * 2 + 0.3) });
    },

    sign(site, text, x, y, z, w = 2.4, back = '#22324a') {
        const texture = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 512, height: 128 }));
        const ctx = texture.image.getContext('2d');
        ctx.fillStyle = back;
        ctx.fillRect(0, 0, 512, 128);
        ctx.strokeStyle = '#d9c38a';
        ctx.lineWidth = 6;
        ctx.strokeRect(12, 12, 488, 104);
        ctx.fillStyle = '#f0e6cd';
        ctx.font = '600 56px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 67, 460);
        texture.encoding = THREE.sRGBEncoding;
        texture.anisotropy = 8;
        const face = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 }));
        face.position.set(x, y, z + 0.035);
        site.group.add(face);
        site.kit.box('timber', w + 0.1, w / 4 + 0.1, 0.06, x, y, z);
    },

    yard(site, w, d, reach = 3.2) {
        site.marks.push({ kind: 'path', rect: [-w / 2 - 0.4, -d / 2 - 0.4, w + 0.8, d + 0.8] }, { kind: 'path', ellipse: [0, d / 2 + reach * 0.35, w * 0.52, reach] });
        site.marks.push({ kind: 'shade', rect: [-w / 2 - 0.5, -d / 2 - 0.9, w + 1, d + 1.4], strength: 0.45 });
        site.solids.push({ x1: -w / 2 - 0.15, x2: w / 2 + 0.15, z1: -d / 2 - 0.15, z2: d / 2 + 0.2 });
    },

    // Buckets, brooms and barrels left around a stable
    clutter(site, w, d) {
        const front = d / 2 + 0.45;
        this.prop(site, 'wooden_bucket_01', w / 2 - 0.4, 0, front + 0.15, 1, 1.2);
        this.prop(site, 'wine_barrel_01', -w / 2 - 0.65, 0, d / 2 - 0.5, 1, 0.4);
        this.prop(site, 'wooden_broom', w / 2 + 0.24, 0.02, d / 2 - 0.9, 1, Math.PI / 2).rotation.z = 0.14;
        this.prop(site, 'rusted_spade_01', w / 2 + 0.2, 0.02, d / 2 - 1.5, 1, Math.PI / 2).rotation.z = 0.16;
        this.prop(site, 'watering_can_metal_01', -w / 2 - 0.5, 0, d / 2 + 0.5, 1.2, 2.2);
        site.solids.push({ x: -w / 2 - 0.65, z: d / 2 - 0.5, r: 0.45 });
    },

    planters(site, places) {
        places.forEach(([x, z], k) => {
            this.prop(site, 'planter_box_01', x, 0, z, 1.05);
            this.plant(site, k % 2 ? 'dandelion_01' : 'periwinkle_plant', [[-0.28, 0], [0, 0.05], [0.28, -0.03], [-0.14, 0.06], [0.15, 0.07]].map(([a, b]) => [x + a, 0.36, z + b]), 1.1);
            site.solids.push({ x, z, r: 0.5 });
        });
    },

    // ---------------------------------------------------------------- the shop catalogue

    make: {
        basicStable(s) {
            const w = 10.4, d = 5.6;
            this.barn(s.kit, w, d, { wall: 'red', openings: this.stalls(w, 3), stallGap: 1.7, cupolas: 1 });
            this.yard(s, w, d);
            this.clutter(s, w, d);
            this.bale(s.kit, w / 2 + 1.1, 0, -1.2, 0.4);
            s.solids.push({ x: w / 2 + 1.1, z: -1.2, r: 0.7 });
        },
        mediumStable(s) {
            const w = 14.4, d = 7.4;
            this.barn(s.kit, w, d, { wall: 'stone', base: null, roof: 'slates', wallH: 3.2, rise: 2.5, openings: this.stalls(w, 4), stallGap: 1.6, porch: 2.1, cupolas: 1 });
            this.yard(s, w, d + 2);
            s.solids.pop();
            s.solids.push({ x1: -w / 2 - 0.15, x2: w / 2 + 0.15, z1: -d / 2 - 0.15, z2: d / 2 + 0.2 });
            this.clutter(s, w, d);
            this.planters(s, [[-w / 2 + 0.9, d / 2 + 2.6], [w / 2 - 0.9, d / 2 + 2.6]]);
        },
        luxuryStable(s) {
            const w = 18.2, d = 10;
            this.barn(s.kit, w, d, { wall: 'navy', roof: 'shingles', wallH: 3.5, rise: 3.1, stallGap: 1.3, openings: [{ x: 0, w: 3, h: 3, kind: 'big' }, ...[-7.4, -4.9, 5.7, 8.1].map(x => ({ x, w: 1.25, h: 2.25, kind: 'stall' }))], cupolas: 2 });
            this.yard(s, w, d, 4);
            this.clutter(s, w, d);
            this.planters(s, [[-3.4, d / 2 + 0.8], [3.6, d / 2 + 0.8]]);
            this.sign(s, 'The Luxury Barn', 0, 3.95, d / 2 + 0.75, 3.2);
            [-1, 1].forEach(k => s.kit.box('timber', 0.08, 0.08, 0.8, k * 1.3, 3.95, d / 2 + 0.35));
        },
        royalStable(s) {
            const w = 22, d = 11.5;
            const xs = [-9.4, -6.6, -3.9, 4.9, 7.6, 10.2];
            this.barn(s.kit, w, d, { wall: 'blocks', base: null, roof: 'clay', wallH: 4, rise: 3.2, stallGap: 1.3, openings: [{ x: 0, w: 3.4, h: 3.2, kind: 'big' }, ...xs.map(x => ({ x, w: 1.25, h: 2.3, kind: 'stall' }))], windows: xs.map(x => [x, 3.25]).filter((_, i) => i % 5 === 9), cupolas: 0 });
            // Clock tower over the archway
            const { kit } = s;
            kit.box('blocks', 4.6, 9, 4.6, 0, 6.8, 0);
            [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]].forEach(([x, z]) => kit.box('white', 0.34, 9, 0.34, x, 6.8, z));
            kit.box('white', 5.1, 0.3, 5.1, 0, 11.3, 0);
            kit.cylinder('clay', 0.1, 3.9, 3.2, 0, 13.05, 0, 0, Math.PI / 4, 0, 4);
            kit.cylinder('brass', 0.02, 0.04, 1.4, 0, 15.2, 0);
            [0, 1, 2, 3].forEach(i => {
                const a = i * Math.PI / 2, x = Math.sin(a) * 2.34, z = Math.cos(a) * 2.34;
                kit.cylinder('white', 0.92, 0.92, 0.1, x, 9.6, z, Math.PI / 2, a, 0, 32);
                kit.cylinder('brass', 1, 1, 0.06, x, 9.6, z, Math.PI / 2, a, 0, 32);
                kit.box('dark', 0.07, 0.62, 0.03, x * 1.04 + Math.cos(a) * 0.1, 9.86, z * 1.04 - Math.sin(a) * 0.1, 0, a, -0.35);
                kit.box('dark', 0.07, 0.45, 0.03, x * 1.04 - Math.cos(a) * 0.18, 9.52, z * 1.04 + Math.sin(a) * 0.18, 0, a, 1.2);
            });
            this.yard(s, w, d, 4.5);
            this.clutter(s, w, d);
            this.planters(s, [[-3.2, d / 2 + 1.1], [3.2, d / 2 + 1.1]]);
        },
        smallPasture(s) {
            this.paddock(s, 15.2, 15.2);
            this.trough(s, -5, -6.4);
            this.bale(s.kit, 5.6, 0, -5.4, 0.7);
            s.solids.push({ x: 5.6, z: -5.4, r: 0.75 });
            this.treeAt(s, 5, 3.4, 'ash', 0.62);
        },
        largePasture(s) {
            this.paddock(s, 23.2, 23.2);
            this.trough(s, -8, -10.3);
            [[8.6, -8.6, 0.4], [9.6, -6.6, 1.3]].forEach(([x, z, a]) => { this.bale(s.kit, x, 0, z, a); s.solids.push({ x, z, r: 0.75 }); });
            this.treeAt(s, 6.5, 5, 'oak', 0.8);
            this.treeAt(s, -8, 6, 'ash', 0.66);
        },
        paradise(s) {
            this.paddock(s, 31, 31, { material: 'white' });
            this.pondAt(s, 6.5, -7, 5.6, 4.2);
            this.treeAt(s, -10, -10, 'oak', 1);
            this.treeAt(s, 11.5, 6, 'oak', 0.85);
            this.treeAt(s, -11, 7, 'ash', 0.75);
            const rnd = RideWorld.random(5), spots = [];
            for (let i = 0; i < 90; i++) spots.push([(rnd() - 0.5) * 28, 0, (rnd() - 0.5) * 28]);
            this.plant(s, 'periwinkle_plant', spots.filter(([x, , z]) => Math.hypot((x - 6.5) / 7, (z + 7) / 5.6) > 1), 1.5);
            this.trough(s, -4, -14.4);
        },
        trainingRing(s) {
            s.marks.push({ kind: 'sand', ellipse: [0, 0, 7.4, 7.4] });
            this.ring(s, 7.3, 7.3, { material: 'timber', steps: 24, open: 5 });
            this.prop(s, 'wine_barrel_01', 2, 0, -1);
            s.solids.push({ x: 2, z: -1, r: 0.45 });
        },
        jumpingArena(s) {
            s.marks.push({ kind: 'sand', rect: [-9.4, -7.4, 18.8, 14.8] });
            this.paddock(s, 18.8, 14.8, { material: 'white', rails: [0.5, 0.95] , height: 1.1 });
            this.jumpAt(s, -4.5, -1.5, 0.3, 'vertical', 0.9);
            this.jumpAt(s, 4.6, 1.5, -0.4, 'oxer', 0.8);
            this.jumpAt(s, 1, -4.8, Math.PI / 2, 'cross', 0.7);
        },
        dressageArena(s) {
            s.marks.push({ kind: 'sand', rect: [-9, -9, 18, 18] });
            const side = (x1, z1, x2, z2) => { s.kit.fence(x1, z1, x2, z2, { material: 'white', rails: [0.32], height: 0.42, gap: 2 }); };
            side(-8.8, -8.8, 8.8, -8.8); side(-8.8, -8.8, -8.8, 8.8); side(8.8, -8.8, 8.8, 8.8); side(-8.8, 8.8, -1.6, 8.8); side(1.6, 8.8, 8.8, 8.8);
            [['K', -9.4, -6], ['E', -9.4, 0], ['H', -9.4, 6], ['F', 9.4, -6], ['B', 9.4, 0], ['M', 9.4, 6], ['C', 0, -9.4]].forEach(([letter, x, z]) => {
                s.kit.box('white', 0.42, 0.62, 0.42, x, 0.31, z);
                this.letter(s, letter, x, 0.36, z);
            });
            this.planters(s, [[-2.6, 9.5], [2.6, 9.5]]);
        },
        raceTrack(s) {
            s.marks.push({ kind: 'sand', ellipse: [0, 0, 12.8, 8.8], wide: 4.6 });
            this.ring(s, 15.4, 11.3, { steps: 44, open: 10 });
            this.ring(s, 10.2, 6.2, { steps: 30 });
            [-1, 1].forEach(k => { s.kit.box('white', 0.24, 4.2, 0.24, k * 2.6 - 0.2, 2.1, -11.7 + (k > 0 ? 0 : 0)); });
            this.sign(s, 'START', -0.2, 4, -11.6, 4.8, '#8d2620');
            this.treeAt(s, 0, 0, 'oak', 0.75);
        },
        olympicCenter(s) {
            const { kit } = s;
            s.marks.push({ kind: 'sand', rect: [-17, -5, 34, 19] });
            this.paddockAt(s, 0, 4.5, 34, 19);
            this.jumpAt(s, -10, 3, 0.2, 'oxer', 1.1); this.jumpAt(s, 0, 8, 1.3, 'wall', 1.1); this.jumpAt(s, 9, 2, -0.3, 'vertical', 1.1);
            // Grandstand
            for (let i = 0; i < 6; i++) {
                kit.box('blocks', 32, 0.45, 1.1, 0, 0.22 + i * 0.45, -7 - i * 1.1);
                kit.box('blocks', 32, i * 0.45 + 0.01, 1.1, 0, i * 0.225, -7 - i * 1.1);
                if (i) kit.box('navy', 31.4, 0.07, 0.42, 0, 0.7 + i * 0.45, -7.1 - i * 1.1);
            }
            kit.box('white', 32.4, 7.4, 0.3, 0, 3.7, -13.6);
            [-16.1, 16.1].forEach(x => kit.box('white', 0.3, 7, 7.2, x, 3.5, -10.2));
            [-15, -5, 5, 15].forEach(x => kit.cylinder('steel', 0.09, 0.09, 6.6, x, 3.3, -6.8));
            kit.box('iron', 34, 0.14, 9, 0, 7.2, -9.8, 0.1);
            for (let i = 0; i < 9; i++) {
                kit.cylinder('steel', 0.035, 0.04, 3, -16 + i * 4, 8.9, -13.4);
                const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9, 6, 1).translate(0.75, 0, 0), new THREE.MeshStandardMaterial({ color: ['#a92f28', '#e0b030', '#2c5796', '#ece9e0', '#377a4c'][i % 5], side: THREE.DoubleSide, roughness: 0.9 }));
                flag.position.set(-16 + i * 4, 9.9, -13.4);
                flag.castShadow = true;
                s.group.add(flag);
                s.ticks.push(t => { flag.rotation.y = 0.5 + Math.sin(t * 1.4 + i) * 0.25; });
            }
            this.sign(s, 'OLYMPIC CENTER', 0, 6.2, -5.4, 9);
            s.solids.push({ x1: -16.4, x2: 16.4, z1: -13.9, z2: -6.4 });
        },
        waterTrough(s) {
            this.trough(s, 0, 0);
            this.prop(s, 'wooden_bucket_02', 1.35, 0, 0.75, 0.9, 1);
        },
        feedingStation(s) {
            const { kit } = s;
            [[-2.6, -1], [2.6, -1], [-2.6, 1], [2.6, 1]].forEach(([x, z]) => kit.box('timber', 0.18, z < 0 ? 2.5 : 2.9, 0.18, x, z < 0 ? 1.25 : 1.45, z));
            kit.box('iron', 6.2, 0.1, 3.2, 0, 2.86, 0, -0.2);
            kit.box('timber', 5, 0.08, 0.9, 0, 0.55, -0.1);
            kit.box('straw', 4.7, 0.7, 0.62, 0, 0.95, -0.1);
            for (let i = 0; i <= 14; i++) [-1, 1].forEach(k => kit.box('timber', 0.05, 1.1, 0.05, -2.45 + i * 0.35, 1, -0.1 + k * 0.45, k * 0.22));
            [-1, 1].forEach(k => kit.box('timber', 5.1, 0.1, 0.08, 0, 1.5, -0.1 + k * 0.56));
            this.prop(s, 'wooden_bucket_01', -1.7, 0, 1.15); this.prop(s, 'wooden_bucket_01', 1.6, 0, 1.2, 1, 2);
            s.marks.push({ kind: 'path', ellipse: [0, 0.4, 4, 2.2] });
            s.solids.push({ x1: -2.7, x2: 2.7, z1: -1.1, z2: 0.8 });
        },
        groomingStation(s) {
            const { kit } = s;
            kit.box('cobbles', 7, 0.1, 6, 0, 0.05, 0);
            kit.box('timber', 6.8, 2.6, 0.12, 0, 1.3, -2.9);
            [-3.3, 3.3].forEach(x => { kit.box('timber', 0.12, 1.5, 5.6, x, 0.75, 0); [-2.8, 2.8].forEach(z => kit.box('timber', 0.2, 3, 0.2, x, 1.5, z)); });
            kit.box('shingles', 7.6, 0.12, 6.9, 0, 3.15, 0, -0.08);
            kit.box('timber', 2.2, 0.07, 0.5, -1.8, 1, -2.55);
            this.prop(s, 'wooden_bucket_02', -2.3, 0.1, -1.8); this.prop(s, 'wooden_bucket_01', -1.4, 1.04, -2.55, 0.7); this.prop(s, 'watering_can_metal_01', -2.3, 1.04, -2.55, 1);
            this.prop(s, 'wooden_broom', 2.4, 0.1, -2.68).rotation.x = -0.12;
            kit.cylinder('steel', 0.03, 0.03, 2, 0.9, 1.1, -2.78);
            for (let i = 0; i < 4; i++) kit.add('dark', new THREE.TorusGeometry(0.24 + i * 0.012, 0.016, 6, 24), 0.9, 1.25, -2.74 + i * 0.03);
            this.sign(s, 'Grooming Spa', 0, 2.65, 3.15, 2.4, '#3f5a4a');
            s.solids.push({ x1: -3.4, x2: 3.4, z1: -3, z2: -2.3 }, { x1: -3.4, x2: -3.2, z1: -3, z2: 2.9 }, { x1: 3.2, x2: 3.4, z1: -3, z2: 2.9 });
        },
        vetClinic(s) {
            const w = 10.2, d = 5.6;
            this.barn(s.kit, w, d, { wall: 'white', roof: 'slates', trim: 'sage', door: 'sage', openings: [{ x: 0, w: 1.2, h: 2.2, kind: 'door' }], windows: [[-3.6, 1.75], [-1.9, 1.75], [1.9, 1.75], [3.6, 1.75]] });
            this.yard(s, w, d);
            this.sign(s, 'Veterinary Clinic', 0, 2.72, d / 2 + 0.16, 2.8, '#2d5a45');
            this.planters(s, [[-1.7, d / 2 + 0.75], [1.7, d / 2 + 0.75]]);
            this.prop(s, 'painted_wooden_bench', 3.6, 0, d / 2 + 0.8);
        },
        breedingBarn(s) {
            const w = 14, d = 8;
            this.barn(s.kit, w, d, { wall: 'brick', base: null, roof: 'clay', wallH: 3.2, rise: 2.6, stallGap: 1.5, openings: [{ x: 0, w: 2.6, h: 2.7, kind: 'big' }, ...[-5.6, 5.9].map(x => ({ x, w: 1.25, h: 2.2, kind: 'stall' }))], windows: [[-3.3, 1.75], [3.4, 1.75]].slice(0, 0), cupolas: 1 });
            this.yard(s, w, d);
            this.clutter(s, w, d);
            this.sign(s, 'Foaling Barn', 0, 3.55, d / 2 + 0.75, 2.6, '#6b2f2a');
            [-1, 1].forEach(k => s.kit.box('timber', 0.08, 0.08, 0.7, k * 1.1, 3.75, d / 2 + 0.4));
        },
        fence(s) {
            // Join up with neighbouring fences
            const near = (dx, dz) => Game.ranch.decorations.some(o => o.id === 'fence' && o.x === s.placed.x + dx && o.y === s.placed.y + dz);
            const arms = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => near(dx, dz));
            const add = (dx, dz) => {
                s.kit.fence(0, 0, dx * 2, dz * 2, { gap: 2 });
                s.solids.push({ x1: Math.min(0, dx * 2) - 0.1, x2: Math.max(0, dx * 2) + 0.1, z1: Math.min(0, dz * 2) - 0.1, z2: Math.max(0, dz * 2) + 0.1, low: true });
            };
            (arms.length ? arms : [[1, 0], [-1, 0]]).forEach(([dx, dz]) => add(dx, dz));
            if (arms.length === 1) add(-arms[0][0], -arms[0][1]);
        },
        flowers(s) {
            this.bed(s, 0, 0, 3, 2.6, 'periwinkle_plant', 42, 1.35);
            this.plant(s, 'dandelion_01', [[-1, 0.2, 0.9], [0.9, 0.2, 0.8], [0.2, 0.2, 1], [-0.4, 0.2, 0.95]], 1.4);
            s.solids.push({ x: 0, z: 0, r: 1.4 });
        },
        fountain(s) {
            const { kit } = s;
            kit.cylinder('cobbles', 3.6, 3.7, 0.12, 0, 0.06, 0, 0, 0, 0, 40);
            kit.lathe('blocks', [[2.2, 0], [2.65, 0], [2.65, 0.12], [2.5, 0.18], [2.5, 0.6], [2.7, 0.68], [2.7, 0.8], [2.3, 0.8], [2.25, 0.3], [0, 0.3]], 0, 0.1, 0);
            kit.lathe('blocks', [[0.5, 0.3], [0.5, 0.5], [0.26, 0.65], [0.2, 1.2], [0.3, 1.45], [0.9, 1.62], [1.3, 1.85], [1.3, 1.95], [1.1, 1.92], [0.2, 1.75]], 0, 0.1, 0);
            kit.lathe('blocks', [[0.17, 1.75], [0.13, 2.3], [0.2, 2.5], [0.55, 2.66], [0.72, 2.82], [0.66, 2.86], [0.1, 2.74], [0.08, 3.1], [0.13, 3.2], [0, 3.32]], 0, 0.1, 0);
            [[2.3, 0.72], [1.18, 1.98], [0.62, 2.9]].forEach(([r, y]) => {
                const water = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), Kit.water());
                water.position.y = y;
                s.group.add(water);
            });
            // Falling water: streaks of droplets
            const drops = new THREE.BufferGeometry(), count = 420, seeds = new Float32Array(count * 3);
            for (let i = 0; i < count; i++) seeds.set([Math.random(), Math.random(), i % 3], i * 3);
            drops.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
            const points = new THREE.Points(drops, new THREE.ShaderMaterial({
                transparent: true, depthWrite: false, uniforms: { uTime: RideWorld.time },
                vertexShader: `uniform float uTime; varying float vA;
                    void main() { float a = floor(position.x * 28.) / 28. * 6.283, t = fract(position.y + uTime * .9); float r0, y0, v, up;
                        if (position.z < .5) { r0 = .02; y0 = 3.4; v = .75; up = 2.2; } else if (position.z < 1.5) { r0 = .7; y0 = 2.92; v = .55; up = .3; } else { r0 = 1.28; y0 = 2.02; v = .7; up = .4; }
                        float T = t * (position.z < .5 ? .62 : .55);
                        vec3 p = vec3(cos(a) * (r0 + v * T), y0 + up * T - 4.9 * T * T, sin(a) * (r0 + v * T));
                        vA = 1. - t * .5; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = 26. / -mv.z; gl_Position = projectionMatrix * mv; }`,
                fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(.88, .94, 1., (1. - d) * .55 * vA); }'
            }));
            points.frustumCulled = false;
            s.group.add(points);
            s.solids.push({ x: 0, z: 0, r: 2.75 });
            s.marks.push({ kind: 'path', ellipse: [0, 0, 3.9, 3.9] });
        },
        statue(s) {
            const { kit } = s;
            kit.box('blocks', 2.2, 0.3, 2.2, 0, 0.15, 0);
            kit.box('blocks', 1.6, 1.1, 1.6, 0, 0.8, 0);
            kit.box('blocks', 1.85, 0.16, 1.85, 0, 1.42, 0);
            this.prop(s, 'horse_statue_01', 0, 1.5, 0, 10, 0.5, m => { m.map = null; m.color.setRGB(0.32, 0.2, 0.09); m.metalness = 0.85; m.roughness = 0.42; });
            s.solids.push({ x: 0, z: 0, r: 1.2 });
        },
        windmill(s) {
            const { kit } = s, top = 9.5, leg = (y) => 1.55 - y / top * 1.3;
            [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => {
                const tilt = Math.atan2(1.3, top);
                kit.box('timber', 0.15, top + 0.1, 0.15, a * leg(top / 2), top / 2, b * leg(top / 2), -b * tilt, 0, a * tilt);
            });
            for (let i = 0; i < 5; i++) {
                const y = 0.9 + i * 1.8, r = leg(y);
                [-1, 1].forEach(k => {
                    kit.box('timber', r * 2, 0.09, 0.06, 0, y, k * r); kit.box('timber', 0.06, 0.09, r * 2, k * r, y, 0);
                    const long = Math.hypot(r * 2, 1.8);
                    kit.box('timber', long - 0.2, 0.07, 0.05, 0, y + 0.9, k * (r - 0.1), 0, 0, Math.atan2(1.8, r * 2)); kit.box('timber', 0.05, 0.07, long - 0.2, k * (r - 0.1), y + 0.9, 0, Math.atan2(1.8, r * 2));
                });
            }
            kit.cylinder('steel', 0.03, 0.03, top, 0, top / 2, 0);
            const head = new THREE.Group(), body = new Kit(), wheel = new Kit();
            body.box('steel', 0.3, 0.35, 0.8, 0, 0, 0.1); body.box('steel', 0.04, 0.05, 2, 0, 0.05, -1.2);
            body.plate('steel', [[0, -0.5], [1.2, -0.75], [1.2, 0.75], [0, 0.5]], 0.02, 0.01, 0.05, -1.7, Math.PI / 2);
            for (let i = 0; i < 18; i++) {
                const blade = new THREE.BoxGeometry(0.34, 1.15, 0.015);
                blade.rotateY(0.55).translate(0, 1.12, 0).rotateZ(i / 18 * 6.2832);
                wheel.add('steel', blade);
            }
            [0.62, 1.6].forEach(r => wheel.add('metal', new THREE.TorusGeometry(r, 0.018, 6, 48)));
            wheel.cylinder('metal', 0.12, 0.12, 0.24, 0, 0, 0, Math.PI / 2);
            const spinner = wheel.finish();
            spinner.position.z = 0.62;
            head.add(body.finish(), spinner);
            head.position.y = top + 0.25;
            head.rotation.y = 0.5;
            s.group.add(head);
            s.ticks.push(t => { spinner.rotation.z = -t * 1.3; head.rotation.y = 0.5 + Math.sin(t * 0.13) * 0.3; });
            s.solids.push({ x: 0, z: 0, r: 1.75 });
        },
        pond(s) {
            this.pondAt(s, 0, 0, 5, 4.4);
        },
        tree(s) {
            this.treeAt(s, 0, 0, 'oak', 0.72);
        },
        haybale(s) {
            this.bale(s.kit, -0.72, 0, 0, Math.PI / 2 + 0.05); this.bale(s.kit, 0.62, 0, 0.06, Math.PI / 2 - 0.05); this.bale(s.kit, -0.04, 1.06, 0.02, Math.PI / 2);
            s.solids.push({ x: 0, z: 0, r: 1.25 });
        },
        rainbow(s) {
            const arch = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.8, 80, 1, 0, Math.PI), new THREE.ShaderMaterial({
                transparent: true, depthWrite: false, side: THREE.DoubleSide,
                vertexShader: 'varying float r; void main() { r = (length(position.xy) - 4.2) / 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
                fragmentShader: 'varying float r; void main() { vec3 c = clamp(abs(mod((1. - r) * 4.8 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); gl_FragColor = vec4(mix(c, vec3(1.), .25), .32 * smoothstep(0., .18, r) * smoothstep(1., .82, r)); }'
            }));
            s.group.add(arch);
            this.bed(s, -5, 0, 1.5, 1.5, 'periwinkle_plant', 12); this.bed(s, 5, 0, 1.5, 1.5, 'periwinkle_plant', 12);
            s.solids.push({ x: -5, z: 0, r: 0.95 }, { x: 5, z: 0, r: 0.95 });
        }
    },

    paddockAt(site, x, z, w, d) {
        const hw = w / 2, hd = d / 2, options = { material: 'white', rails: [0.5, 0.95], height: 1.1, gap: 3 };
        [[-hw, -hd, hw, -hd], [-hw, -hd, -hw, hd], [hw, -hd, hw, hd], [-hw, hd, -2.2, hd], [2.2, hd, hw, hd]].forEach(([x1, z1, x2, z2]) => {
            site.kit.fence(x + x1, z + z1, x + x2, z + z2, options);
            site.solids.push({ x1: x + Math.min(x1, x2) - 0.08, x2: x + Math.max(x1, x2) + 0.08, z1: z + Math.min(z1, z2) - 0.08, z2: z + Math.max(z1, z2) + 0.08, low: true });
        });
    },

    letter(site, text, x, y, z) {
        const texture = RideWorld.texture(64, (ctx, size) => {
            ctx.fillStyle = '#f4f1e8';
            ctx.fillRect(0, 0, size, size);
            ctx.fillStyle = '#1a1c22';
            ctx.font = 'bold 50px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, size / 2, size / 2 + 3);
        });
        const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 });
        for (let i = 0; i < 4; i++) {
            const face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), material);
            face.position.set(x + Math.sin(i * Math.PI / 2) * 0.216, y, z + Math.cos(i * Math.PI / 2) * 0.216);
            face.rotation.y = i * Math.PI / 2;
            site.group.add(face);
        }
    },

    // ---------------------------------------------------------------- building the ranch

    built: {},

    // Middle of a building in the world
    centre(id, x, y) {
        const { width, height } = BUILDINGS[id].size, T = RideWorld.TILE;
        return { x: RideWorld.RANCH.x + (x + width / 2) * T, z: RideWorld.RANCH.z + (y + height / 2) * T, w: width * T, d: height * T };
    },

    create(placed) {
        const at = this.centre(placed.id, placed.x, placed.y);
        const site = { placed, at, kit: new Kit(), group: new THREE.Group(), solids: [], marks: [], ticks: [] };
        const make = this.make[placed.id];
        if (make) make.call(this, site);
        else site.kit.box('timber', at.w * 0.7, 2.5, at.d * 0.7, 0, 1.25, 0);
        site.group.add(site.kit.finish());
        site.group.position.set(at.x, 0, at.z);
        // From building coordinates to world coordinates
        site.solids = site.solids.map(s => s.r !== undefined
            ? { ...s, x: s.x + at.x, z: s.z + at.z }
            : { ...s, x1: s.x1 + at.x, x2: s.x2 + at.x, z1: s.z1 + at.z, z2: s.z2 + at.z });
        site.marks = site.marks.map(m => {
            const n = { ...m };
            if (m.rect) n.rect = [m.rect[0] + at.x, m.rect[1] + at.z, m.rect[2], m.rect[3]];
            if (m.blob) n.blob = [m.blob[0] + at.x, m.blob[1] + at.z, m.blob[2]];
            if (m.ellipse) n.ellipse = [m.ellipse[0] + at.x, m.ellipse[1] + at.z, m.ellipse[2], m.ellipse[3]];
            return n;
        });
        return site;
    },

    // Make the 3D ranch match the saved ranch
    sync() {
        const world = RideWorld, wanted = [...Game.ranch.buildings, ...Game.ranch.decorations];
        const key = p => `${p.id}|${p.x}|${p.y}|${p.id === 'fence' ? Game.ranch.decorations.filter(o => o.id === 'fence' && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) === 1).length : ''}`;
        const signature = wanted.map(key).join();
        if (signature === this.signature) return false;
        this.signature = signature;
        const next = {};
        wanted.forEach(placed => {
            const k = key(placed);
            next[k] = this.built[k] || this.create(placed);
            next[k].placed = placed;
            if (!this.built[k]) world.scene.add(next[k].group);
        });
        Object.entries(this.built).forEach(([k, site]) => {
            if (!next[k]) world.scene.remove(site.group);
        });
        this.built = next;
        this.sites = Object.values(next);
        world.landSolids = world.landSolids || [...world.solids];
        const { x: ax, z: az } = world.ARENA;
        world.solids = [...world.landSolids, ...this.sites.flatMap(s => s.solids)];
        world.arenaSolids = [
            { x1: -ax - 0.1, x2: ax + 0.1, z1: -az - 0.45, z2: -az + 0.1 }, { x1: -ax - 0.1, x2: -ax + 0.1, z1: -az, z2: az }, { x1: ax - 0.1, x2: ax + 0.1, z1: -az, z2: az },
            { x1: -ax, x2: -world.GATE.half + 0.1, z1: az - 0.1, z2: az + 0.1 }, { x1: world.GATE.half - 0.1, x2: ax, z1: az - 0.1, z2: az + 0.1 }
        ];
        world.paintMap(this.sites.flatMap(s => s.marks));
        world.refreshPlants();
        return true;
    },

    tick(time) {
        (this.sites || []).forEach(site => site.ticks.forEach(run => run(time)));
    }
};
