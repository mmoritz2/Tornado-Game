/**
 * Star Ranch - Riding World
 * Builds the landscape, arena and jumps. Units are metres
 */

const RideWorld = {
    ARENA: { x: 48, z: 31 },
    GATE: { x: 0, half: 4 }, // opening in the arena rail on the +z side
    EDGE: 158,

    ss(a, b, v) {
        const t = clamp((v - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    },

    // Ground height. The grass shader repeats this formula, so change both together
    height(x, z) {
        const r = Math.hypot(x, z);
        return this.ss(62, 112, r) * (2.2 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 1.1 * Math.sin(x * 0.07 + z * 0.05))
            + this.ss(165, 330, r) * 34 * (0.6 + 0.4 * Math.sin(x * 0.02) * Math.cos(z * 0.017));
    },

    // Repeatable random numbers, so the world is the same every visit
    random(seed) {
        return () => {
            seed = (seed + 0x6D2B79F5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    },

    texture(size, draw, repeat) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        draw(canvas.getContext('2d'), size);
        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        texture.anisotropy = 8;
        if (repeat) {
            texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(repeat, repeat);
        }
        return texture;
    },

    // Speckled surface that tiles without seams
    speckle(size, base, colours, count, maxRadius, repeat, rnd) {
        return this.texture(size, ctx => {
            ctx.fillStyle = base;
            ctx.fillRect(0, 0, size, size);
            for (let i = 0; i < count; i++) {
                ctx.fillStyle = colours[Math.floor(rnd() * colours.length)];
                ctx.globalAlpha = 0.08 + rnd() * 0.3;
                const x = rnd() * size, y = rnd() * size, r = 0.6 + rnd() * rnd() * maxRadius;
                for (const dx of [-size, 0, size]) {
                    for (const dy of [-size, 0, size]) {
                        if (x + dx < -r || x + dx > size + r || y + dy < -r || y + dy > size + r) continue;
                        ctx.beginPath();
                        ctx.ellipse(x + dx, y + dy, r, r * 0.6, i, 0, 7);
                        ctx.fill();
                    }
                }
            }
        }, repeat);
    },

    build(lowPower) {
        const scene = new THREE.Scene();
        const rnd = this.random(7);
        this.scene = scene;
        this.trees = [];
        this.time = { value: 0 };
        this.centre = { value: new THREE.Vector3() };

        const haze = new THREE.Color().setRGB(0.78, 0.86, 0.91); // drawn as is, matches the sky's horizon
        scene.fog = new THREE.Fog(haze, 100, 820);
        scene.add(new THREE.HemisphereLight('#cfe5ff', '#7d7a4e', 1.0));
        const sun = new THREE.DirectionalLight('#fff0d4', 2.9);
        this.sunOffset = new THREE.Vector3(38, 46, 26);
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
        Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 130 });
        sun.shadow.normalBias = 0.04;
        scene.add(sun, sun.target);
        this.sun = sun;

        this.addSky(scene, haze);
        this.addGround(scene, rnd);
        this.addGrass(scene, lowPower ? 12000 : 34000);
        this.addArena(scene, rnd);
        this.addBarn(scene);
        this.addTrees(scene, rnd);
        return scene;
    },

    addSky(scene, haze) {
        this.sky = new THREE.Mesh(
            new THREE.SphereGeometry(900, 32, 20),
            new THREE.ShaderMaterial({
                side: THREE.BackSide, depthWrite: false, fog: false,
                uniforms: { uTime: this.time, uHaze: { value: haze }, uSun: { value: this.sunOffset.clone().normalize() } },
                vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
                fragmentShader: `
                    varying vec3 vDir; uniform float uTime; uniform vec3 uHaze, uSun;
                    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
                        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
                    float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.; a *= .5; } return s; }
                    void main() {
                        vec3 d = normalize(vDir);
                        float up = max(d.y, 0.);
                        vec3 col = mix(uHaze, vec3(.27, .52, .82), pow(up, .55));
                        float s = max(dot(d, uSun), 0.);
                        col += vec3(1., .85, .6) * (pow(s, 900.) * 1.5 + pow(s, 14.) * .16);
                        vec2 p = d.xz / (d.y + .16) * 1.15 + uTime * .004;
                        float c = smoothstep(.47, .78, fbm(p));
                        float lit = smoothstep(.0, .35, fbm(p) - fbm(p + uSun.xz * .22) + .16);
                        vec3 cloud = mix(vec3(.72, .77, .83), vec3(1., .99, .96), lit);
                        gl_FragColor = vec4(mix(col, cloud, c * smoothstep(.02, .22, d.y) * .92), 1.);
                    }`
            })
        );
        this.sky.renderOrder = -1;
        scene.add(this.sky);

        // Two ranges of distant hills
        [[430, 62, '#5f7f6c', 3], [600, 120, '#7e96a8', 9]].forEach(([radius, tall, colour, seed]) => {
            const steps = 160, positions = [], index = [];
            for (let i = 0; i <= steps; i++) {
                const a = (i / steps) * Math.PI * 2;
                const h = tall * (0.45 + 0.25 * Math.sin(a * 5 + seed) + 0.18 * Math.sin(a * 11 + seed * 2) + 0.08 * Math.sin(a * 27 + seed) + 0.04 * Math.sin(a * 61));
                positions.push(Math.cos(a) * radius, -8, Math.sin(a) * radius, Math.cos(a) * (radius + 60), Math.max(4, h), Math.sin(a) * (radius + 60));
                if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
            }
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            geometry.setIndex(index);
            geometry.computeVertexNormals();
            scene.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide })));
        });
    },

    addGround(scene, rnd) {
        const geometry = new THREE.PlaneGeometry(720, 720, 220, 220).rotateX(-Math.PI / 2);
        const position = geometry.attributes.position;
        const colours = [];
        const lush = new THREE.Color('#6f8f42'), dry = new THREE.Color('#98994f'), mixed = new THREE.Color();
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i), z = position.getZ(i);
            position.setY(i, this.height(x, z) - 0.03);
            const n = 0.5 + 0.25 * Math.sin(x * 0.045 + 2 * Math.sin(z * 0.03)) + 0.25 * Math.sin(z * 0.06 + x * 0.02);
            mixed.copy(lush).lerp(dry, n * 0.75);
            colours.push(mixed.r, mixed.g, mixed.b);
        }
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
        geometry.computeVertexNormals();
        const map = this.speckle(512, '#c4c7b0', ['#8f9a72', '#eef0d4', '#a0a47c', '#6f7f50', '#d8d6b0'], 6000, 7, 110, rnd);
        const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map, vertexColors: true }));
        ground.receiveShadow = true;
        scene.add(ground);
    },

    // Grass follows the camera: blades wrap around it, so a small patch covers the whole field
    addGrass(scene, count) {
        const blade = new THREE.BufferGeometry();
        const vertices = [];
        for (let b = 0; b < 4; b++) {
            const a = b * 1.9, ox = Math.cos(a * 2) * 0.1, oz = Math.sin(a * 2) * 0.1;
            const dx = Math.cos(a) * 0.017, dz = Math.sin(a) * 0.017, tall = 0.7 + b * 0.12;
            const lx = -Math.sin(a) * 0.12, lz = Math.cos(a) * 0.12;
            const p = [[-dx, 0, -dz], [dx, 0, dz], [-dx * 0.7 + lx * 0.3, 0.55 * tall, -dz * 0.7 + lz * 0.3], [dx * 0.7 + lx * 0.3, 0.55 * tall, dz * 0.7 + lz * 0.3], [lx, tall, lz]];
            [0, 1, 2, 1, 3, 2, 2, 3, 4].forEach(i => vertices.push(p[i][0] + ox, p[i][1], p[i][2] + oz));
        }
        blade.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', blade.attributes.position);
        const seeds = new Float32Array(count * 4);
        for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
        geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
        const material = new THREE.ShaderMaterial({
            side: THREE.DoubleSide,
            uniforms: {
                uTime: this.time, uCentre: this.centre,
                uArena: { value: new THREE.Vector2(this.ARENA.x + 0.4, this.ARENA.z + 0.4) },
                fogColor: { value: scene.fog.color }, fogNear: { value: 100 }, fogFar: { value: 820 }
            },
            vertexShader: `
                attribute vec4 seed; uniform float uTime; uniform vec3 uCentre; uniform vec2 uArena;
                varying vec3 vCol;
                float ground(vec2 p) {
                    float r = length(p);
                    return smoothstep(62., 112., r) * (2.2 * sin(p.x * .031 + 1.) * cos(p.y * .027) + 1.1 * sin(p.x * .07 + p.y * .05))
                        + smoothstep(165., 330., r) * 34. * (.6 + .4 * sin(p.x * .02) * cos(p.y * .017));
                }
                void main() {
                    const float SIZE = 64.;
                    vec2 at = mod(seed.xy * SIZE - uCentre.xz, SIZE) - SIZE * .5 + uCentre.xz;
                    float away = distance(at, uCentre.xz);
                    float grow = (1. - smoothstep(22., 32., away)) * (.17 + .2 * seed.z);
                    vec2 q = abs(at) - uArena;
                    grow *= step(0., max(q.x, q.y));
                    float a = seed.w * 6.283;
                    vec3 p = position;
                    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
                    float bend = position.y * position.y;
                    p.x += bend * (.16 * sin(uTime * 1.7 + at.x * .35 + at.y * .2) + .1);
                    p *= vec3(1.4, grow, 1.4);
                    vec3 world = vec3(at.x, ground(at) - .04, at.y) + p;
                    float dryness = .5 + .25 * sin(at.x * .045 + 2. * sin(at.y * .03)) + .25 * sin(at.y * .06 + at.x * .02);
                    vec3 tip = mix(vec3(.58, .70, .32), vec3(.80, .78, .47), clamp(dryness * .8 + seed.z * .3 - .1, 0., 1.));
                    vCol = mix(vec3(.44, .55, .25), tip, position.y);
                    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
                }`,
            fragmentShader: 'varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.); }'
        });
        const grass = new THREE.Mesh(geometry, material);
        geometry.instanceCount = count;
        grass.frustumCulled = false;
        scene.add(grass);
    },

    addArena(scene, rnd) {
        const { x: ax, z: az } = this.ARENA;
        const sandMap = this.speckle(512, '#d9c7a2', ['#b89d72', '#f0e3c4', '#c9b088', '#a88d63', '#e6d5b0'], 7000, 5, 1, rnd);
        sandMap.repeat.set(ax / 3, az / 3);
        const sand = new THREE.Mesh(
            new THREE.PlaneGeometry(ax * 2, az * 2).rotateX(-Math.PI / 2),
            new THREE.MeshLambertMaterial({ map: sandMap, color: '#f3ead8' })
        );
        sand.receiveShadow = true;
        scene.add(sand);

        const white = new THREE.MeshStandardMaterial({ color: '#f5f3ee', roughness: 0.6 });
        const box = new THREE.BoxGeometry(1, 1, 1);
        const parts = [];
        const run = (x1, z1, x2, z2) => {
            const length = Math.hypot(x2 - x1, z2 - z1), angle = Math.atan2(-(z2 - z1), x2 - x1);
            [0.55, 1.05].forEach(y => parts.push([(x1 + x2) / 2, y, (z1 + z2) / 2, length, 0.13, 0.06, angle]));
            const posts = Math.max(1, Math.round(length / 3));
            for (let i = 0; i <= posts; i++) {
                const t = i / posts;
                parts.push([x1 + (x2 - x1) * t, 0.6, z1 + (z2 - z1) * t, 0.12, 1.2, 0.12, 0]);
            }
        };
        run(-ax, -az, ax, -az);
        run(-ax, -az, -ax, az);
        run(ax, -az, ax, az);
        run(-ax, az, -this.GATE.half, az);
        run(this.GATE.half, az, ax, az);
        const rails = new THREE.InstancedMesh(box, white, parts.length);
        const matrix = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
        parts.forEach(([x, y, z, sx, sy, sz, angle], i) => {
            matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, angle), new THREE.Vector3(sx, sy, sz));
            rails.setMatrixAt(i, matrix);
        });
        rails.castShadow = rails.receiveShadow = true;
        rails.frustumCulled = false;
        scene.add(rails);

        // Gate, closed for competitions
        this.gate = new THREE.Group();
        [0.4, 0.75, 1.1].forEach(y => {
            const bar = new THREE.Mesh(box, white);
            bar.scale.set(this.GATE.half * 2, 0.1, 0.05);
            bar.position.set(0, y, az);
            this.gate.add(bar);
        });
        scene.add(this.gate);

        // Bunting along the far rail
        const flags = new THREE.BufferGeometry(), points = [], colours = [];
        const palette = ['#c8372d', '#f3c22f', '#2c62a8', '#f4f2ec', '#3c8a55'].map(c => new THREE.Color(c));
        for (let i = 0; i < 128; i++) {
            const x = -ax + i * 0.75, y = 2.45 - 0.3 * Math.sin(((i % 8) / 8) * Math.PI);
            points.push(x, y, -az - 0.2, x + 0.5, y, -az - 0.2, x + 0.25, y - 0.45, -az - 0.2);
            const c = palette[i % 5];
            for (let k = 0; k < 3; k++) colours.push(c.r, c.g, c.b);
        }
        flags.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        flags.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
        flags.computeVertexNormals();
        scene.add(new THREE.Mesh(flags, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
        for (let i = 0; i <= 16; i++) {
            const pole = new THREE.Mesh(box, white);
            pole.scale.set(0.07, 2.5, 0.07);
            pole.position.set(-ax + i * 6, 1.25, -az - 0.2);
            scene.add(pole);
        }
    },

    addBarn(scene) {
        const barn = new THREE.Group();
        const boards = (base, dark) => this.texture(256, (ctx, s) => {
            ctx.fillStyle = base;
            ctx.fillRect(0, 0, s, s);
            for (let i = 0; i < 16; i++) {
                ctx.fillStyle = `rgba(0,0,0,${0.03 + (i * 37 % 10) / 90})`;
                ctx.fillRect(i * 16, 0, 16, s);
                ctx.fillStyle = dark;
                ctx.fillRect(i * 16, 0, 1.5, s);
            }
        }, 1);
        const wall = new THREE.MeshStandardMaterial({ map: boards('#8d3b2c', '#4e1d14'), roughness: 0.9 });
        wall.map.repeat.set(4, 1);
        const roof = new THREE.MeshStandardMaterial({ map: boards('#5a5f63', '#3a3e42'), roughness: 0.7 });
        roof.map.repeat.set(5, 1);
        const trim = new THREE.MeshStandardMaterial({ color: '#f3f0e8', roughness: 0.7 });
        const dark = new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 1 });
        const add = (w, h, d, x, y, z, material, rx = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
            mesh.position.set(x, y, z);
            mesh.rotation.x = rx;
            mesh.castShadow = mesh.receiveShadow = true;
            barn.add(mesh);
        };
        add(26, 4.2, 10, 0, 2.1, 0, wall);
        const slope = Math.atan2(2.8, 5.6), run = Math.hypot(2.8, 5.6) + 0.3;
        add(27.4, 0.18, run, 0, 5.55, -2.8, roof, -slope);
        add(27.4, 0.18, run, 0, 5.55, 2.8, roof, slope);
        const gable = new THREE.Shape();
        gable.moveTo(-5, 0);
        gable.lineTo(5, 0);
        gable.lineTo(0, 2.6);
        [-13, 12.98].forEach(x => {
            const mesh = new THREE.Mesh(new THREE.ShapeGeometry(gable), wall);
            mesh.material.side = THREE.DoubleSide;
            mesh.rotation.y = Math.PI / 2;
            mesh.position.set(x, 4.2, 0);
            barn.add(mesh);
        });
        for (let i = -2; i <= 2; i++) {
            // Stable doors along the front: open top half, white cross on the bottom half
            const x = i * 4.8;
            add(2.4, 1.3, 0.1, x, 1.95, 5.0, dark);
            add(2.6, 0.14, 0.16, x, 2.67, 5.05, trim);
            add(0.14, 2.7, 0.16, x - 1.25, 1.35, 5.05, trim);
            add(0.14, 2.7, 0.16, x + 1.25, 1.35, 5.05, trim);
            add(2.4, 0.12, 0.16, x, 1.28, 5.05, trim);
        }
        barn.position.set(-30, 0, 50);
        barn.rotation.y = Math.PI - 0.12;
        scene.add(barn);
        this.barn = { x: -30, z: 50, r: 15 };
    },

    addTrees(scene, rnd) {
        const leaves = this.texture(256, (ctx, s) => {
            const shades = ['#4c6b2b', '#5f8136', '#3d5a26', '#769544', '#8aa652'];
            for (let i = 0; i < 260; i++) {
                const a = rnd() * 6.283, r = Math.sqrt(rnd()) * s * 0.42;
                ctx.save();
                ctx.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
                ctx.rotate(rnd() * 6.283);
                ctx.fillStyle = shades[Math.floor(rnd() * shades.length)];
                ctx.beginPath();
                ctx.ellipse(0, 0, 11 + rnd() * 6, 4 + rnd() * 3, 0, 0, 7);
                ctx.fill();
                ctx.restore();
            }
        });
        const foliage = new THREE.MeshLambertMaterial({ map: leaves, alphaTest: 0.5, side: THREE.DoubleSide });
        const bark = new THREE.MeshLambertMaterial({ color: '#6b5642' });
        const spots = [];
        while (spots.length < 230) {
            const a = rnd() * 6.283, r = 72 + rnd() * 190;
            const x = Math.cos(a) * r, z = Math.sin(a) * r;
            if (Math.hypot(x + 30, z - 50) < 26 || (r < 150 && rnd() < 0.55)) continue;
            if (Math.sin(x * 0.05) + Math.cos(z * 0.043) < (r < 150 ? 0.1 : -0.6)) continue; // natural clumps
            spots.push({ x, z, size: 0.75 + rnd() * 0.65, spin: rnd() * 6.283, kind: Math.floor(rnd() * 2) });
        }
        this.trees = spots.filter(t => Math.hypot(t.x, t.z) < this.EDGE + 6);
        const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        const tint = new THREE.Color();
        [0, 1].forEach(kind => {
            // A crown is a cloud of leaf cards whose normals point outwards, so it shades like a volume
            const pos = [], nor = [], uv = [], idx = [];
            const wide = kind ? 2.3 : 3.1, tall = kind ? 3.6 : 2.6, mid = kind ? 5.4 : 5.0;
            for (let i = 0; i < 70; i++) {
                const d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.42, rnd() - 0.5).normalize();
                const lump = 0.72 + 0.28 * Math.sin(d.x * 5 + kind) * Math.cos(d.z * 6) + rnd() * 0.12;
                const c = new THREE.Vector3(d.x * wide * lump, mid + d.y * tall * lump, d.z * wide * lump);
                const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 6, rnd() * 3));
                const s = 1.15 + rnd() * 0.5, base = pos.length / 3;
                [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => {
                    const p = new THREE.Vector3(u * s, v * s, 0).applyQuaternion(turn).add(c);
                    const n = p.clone().sub(new THREE.Vector3(0, mid - 1, 0)).normalize();
                    pos.push(p.x, p.y, p.z);
                    nor.push(n.x, n.y, n.z);
                    uv.push((u + 1) / 2, (v + 1) / 2);
                });
                idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
            const crown = new THREE.BufferGeometry();
            crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            crown.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
            crown.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            crown.setIndex(idx);
            const trunk = new THREE.CylinderGeometry(0.16, 0.34, mid, 8).translate(0, mid / 2 - 0.2, 0);
            const mine = spots.filter(t => t.kind === kind);
            const crowns = new THREE.InstancedMesh(crown, foliage, mine.length);
            const trunks = new THREE.InstancedMesh(trunk, bark, mine.length);
            mine.forEach((t, i) => {
                q.setFromAxisAngle(up, t.spin);
                matrix.compose(new THREE.Vector3(t.x, this.height(t.x, t.z) - 0.1, t.z), q, new THREE.Vector3(t.size, t.size, t.size));
                crowns.setMatrixAt(i, matrix);
                trunks.setMatrixAt(i, matrix);
                crowns.setColorAt(i, tint.setHSL(0.18 + rnd() * 0.08, 0.35, 0.78 + rnd() * 0.18));
            });
            // Lambert flips the normal on back faces, which would make cards blotchy
            foliage.onBeforeCompile = shader => {
                shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
                    'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;');
            };
            crowns.castShadow = trunks.castShadow = true;
            crowns.receiveShadow = false;
            crowns.frustumCulled = trunks.frustumCulled = false;
            scene.add(crowns, trunks);
        });
    },

    // Build one jump. Its rider approaches along `angle`
    jump({ x, z, angle, height, style, number }) {
        const group = new THREE.Group();
        const ground = this.height(x, z);
        group.position.set(x, ground, z);
        group.rotation.y = angle;
        const rails = [];
        const wide = 3.8;
        const paints = {
            red: ['#c4342b', '#f7f4ee'], blue: ['#28589c', '#f7f4ee'], green: ['#2f7a4a', '#f7f4ee'],
            yellow: ['#e8b52c', '#33353a'], natural: ['#8a6844', '#7a5a3a']
        };
        this.materials = this.materials || {};
        const paint = name => this.materials[name] || (this.materials[name] = new THREE.MeshStandardMaterial({
            roughness: 0.45,
            map: this.texture(64, (ctx, s) => {
                for (let i = 0; i < 8; i++) {
                    ctx.fillStyle = paints[name][i % 2];
                    ctx.fillRect(0, i * s / 8, s, s / 8);
                }
            })
        }));
        const plain = colour => this.materials[colour] || (this.materials[colour] = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.75 }));
        const mesh = (geometry, material, px, py, pz) => {
            const m = new THREE.Mesh(geometry, material);
            m.position.set(px, py, pz);
            m.castShadow = m.receiveShadow = true;
            group.add(m);
            return m;
        };
        const rail = (y, depth, colour, tip = 0) => {
            const m = mesh(new THREE.CylinderGeometry(0.055, 0.055, wide, 12), paint(colour), 0, y, depth);
            m.rotation.z = Math.PI / 2 + tip;
            rails.push(m);
        };
        const wings = (depth, tall) => [-1, 1].forEach(side => {
            [0, 0.55].forEach(out => mesh(new THREE.BoxGeometry(0.1, tall - out * 0.6, 0.1), plain('#f5f2ea'), side * (wide / 2 + 0.08 + out), (tall - out * 0.6) / 2, depth));
            [0.3, 0.62, 0.94].forEach(y => mesh(new THREE.BoxGeometry(0.6, 0.07, 0.05), plain('#f5f2ea'), side * (wide / 2 + 0.36), y, depth));
            mesh(new THREE.BoxGeometry(0.75, 0.06, 0.6), plain('#f5f2ea'), side * (wide / 2 + 0.35), 0.03, depth);
        });
        const colour = ['red', 'blue', 'green', 'yellow'][(number || 0) % 4];
        let depth = 0;
        if (style === 'log') {
            const log = mesh(new THREE.CylinderGeometry(height * 0.46, height * 0.5, 5, 14), plain('#6d5137'), 0, height * 0.48, 0);
            log.rotation.z = Math.PI / 2;
        } else if (style === 'wall') {
            mesh(new THREE.BoxGeometry(wide, height - 0.22, 0.4), this.materials.brick || (this.materials.brick = new THREE.MeshStandardMaterial({
                roughness: 0.9,
                map: this.texture(256, (ctx, s) => {
                    ctx.fillStyle = '#d8cfc0';
                    ctx.fillRect(0, 0, s, s);
                    for (let row = 0; row < 6; row++) {
                        for (let c = -1; c < 9; c++) {
                            ctx.fillStyle = ['#a4513d', '#96483a', '#b05c44'][(row * 3 + c * 5 + 9) % 3];
                            ctx.fillRect(c * 32 + (row % 2) * 16 + 1.5, row * s / 6 + 2.5, 29, s / 6 - 5);
                        }
                    }
                })
            })), 0, (height - 0.22) / 2, 0);
            rails.push(mesh(new THREE.BoxGeometry(wide, 0.2, 0.46), plain('#f5f2ea'), 0, height - 0.1, 0));
            wings(0, height + 0.45);
        } else {
            const levels = height > 0.95 ? 3 : 2;
            if (style === 'cross') {
                const tip = Math.atan2(height * 0.8, wide);
                rail(height * 0.55, 0.07, colour, tip);
                rail(height * 0.55, -0.07, colour, -tip);
            } else {
                for (let i = 0; i < levels; i++) rail(height - 0.055 - i * (height * 0.8 / levels), 0, colour);
            }
            wings(0, height + 0.5);
            if (style === 'oxer') {
                depth = 0.9;
                rail(height - 0.03, depth, colour);
                wings(depth, height + 0.5);
            }
        }
        if (style !== 'log') {
            // Flower boxes in front
            const petals = ['#e2574c', '#f2c33d', '#f4f1ee', '#c767a8'];
            [-1.3, 0, 1.3].forEach((px, b) => {
                mesh(new THREE.BoxGeometry(1.1, 0.16, 0.24), plain('#7a5a3e'), px, 0.08, -0.55);
                const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), plain(petals[(b + (number || 0)) % 4]), 16);
                const greens = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), plain('#4f7434'), 14);
                const m4 = new THREE.Matrix4();
                for (let i = 0; i < 16; i++) bush.setMatrixAt(i, m4.makeTranslation(px - 0.5 + i * 0.066, 0.25 + (i * 7 % 5) * 0.02, -0.55 + ((i * 5) % 7 - 3) * 0.03));
                for (let i = 0; i < 14; i++) greens.setMatrixAt(i, m4.makeTranslation(px - 0.5 + i * 0.076, 0.18 + (i * 3 % 4) * 0.015, -0.55 + ((i * 3) % 5 - 2) * 0.03));
                group.add(bush, greens);
            });
        }
        if (number) {
            const sign = mesh(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshBasicMaterial({
                map: this.texture(128, (ctx, s) => {
                    ctx.fillStyle = '#1c2747';
                    ctx.fillRect(0, 0, s, s);
                    ctx.fillStyle = '#fff';
                    ctx.font = 'bold 92px Arial';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(number, s / 2, s / 2 + 6);
                })
            }), -wide / 2 - 1.05, 0.5, -0.35);
            sign.rotation.y = Math.PI;
            sign.material.side = THREE.FrontSide;
            const back = mesh(sign.geometry, sign.material, sign.position.x, sign.position.y, sign.position.z + 0.02);
            back.rotation.y = 0;
        }
        return { x, z, angle, height, depth, wide, number, group, rails, ground, fallen: null };
    }
};
