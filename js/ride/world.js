/**
 * Star Ranch - The World
 * Builds the landscape shared by the ranch and the rides: sky, ground, grass, trees, arena and jumps.
 * Units are metres. The arena is in the middle and the ranch buildings stand south of it (+z)
 */

const RideWorld = {
    ARENA: { x: 48, z: 31 },
    GATE: { x: 0, half: 4 }, // opening in the arena rail on the +z side
    TILE: 4,                 // one ranch grid tile
    RANCH: { x: -40, z: 46 }, // corner of ranch tile 0,0
    MIDDLE: 35,              // z of the centre of the flat land
    REACH: 92,               // how far past the flat land you can go
    MAP: 200,                // size of the painted ground map

    ss(a, b, v) {
        const t = clamp((v - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    },

    // Distance outside the flat land that holds the arena and ranch
    outside(x, z) {
        return Math.hypot(Math.max(0, Math.abs(x) - 62), Math.max(0, Math.abs(z - this.MIDDLE) - 78));
    },

    // Ground height. The grass shader repeats this formula, so change both together
    height(x, z) {
        const d = this.outside(x, z);
        if (d <= 0) return 0;
        return this.ss(0, 55, d) * (2.4 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 1.2 * Math.sin(x * 0.07 + z * 0.05))
            + this.ss(80, 300, d) * 46 * (0.6 + 0.4 * Math.sin(x * 0.02) * Math.cos(z * 0.017));
    },

    // How wooded a place is, from 0 (meadow) to 1 (forest)
    forest(x, z) {
        const d = this.outside(x, z);
        const n = 0.5 + 0.28 * Math.sin(x * 0.034 + 1.7 * Math.sin(z * 0.021)) + 0.28 * Math.cos(z * 0.039 + x * 0.013);
        return clamp((n - 0.62) * 3, 0, 1) * this.ss(8, 40, d) + this.ss(70, 150, d) * 0.8;
    },

    // Keep a point inside the world
    keepIn(x, z) {
        const d = this.outside(x, z);
        if (d <= this.REACH) return [x, z];
        const nx = clamp(x, -62, 62), nz = clamp(z, this.MIDDLE - 78, this.MIDDLE + 78);
        return [nx + (x - nx) / d * this.REACH, nz + (z - nz) / d * this.REACH];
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

    // Quality settings for this device
    chooseQuality(low) {
        this.low = low;
        this.quality = low
            ? { grass: 11000, shadow: 1024, reach: 24, nearTrees: 4, treeRange: 26, plants: 0.35, forest: 2600 }
            : { grass: 42000, shadow: 2048, reach: 34, nearTrees: 12, treeRange: 48, plants: 1, forest: 5200 };
    },

    async load() {
        await Assets.loadPictures();
        this.treeData = await Assets.load('trees');
        const names = Object.keys(await Assets.load('scenery-models'));
        const models = await Promise.all(names.map(name => Assets.model('scenery-models', name)));
        this.models = {};
        names.forEach((name, i) => { this.models[name] = models[i].scene; });
    },

    build(renderer, low) {
        this.chooseQuality(low);
        const scene = new THREE.Scene();
        const rnd = this.random(7);
        this.scene = scene;
        this.renderer = renderer;
        this.time = { value: 0 };
        this.centre = { value: new THREE.Vector3() };
        this.solids = [];
        this.crowds = [];

        this.haze = new THREE.Color().setRGB(0.72, 0.79, 0.86); // drawn as is, matches the sky's horizon
        scene.fog = new THREE.Fog(this.haze, 40, 900);
        const sun = new THREE.DirectionalLight('#ffecd0', 3.0);
        this.sunOffset = new THREE.Vector3(0.62, 1.12, 0.79).normalize().multiplyScalar(70);
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(this.quality.shadow);
        const reach = this.quality.reach;
        Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 5, far: 170 });
        sun.shadow.normalBias = 0.05;
        sun.shadow.bias = -0.0004;
        scene.add(sun, sun.target);
        this.sun = sun;

        this.addSky(scene);
        this.plantTrees(rnd);
        this.addGround(scene);
        this.addMountains(scene);
        this.addGrass(scene);
        this.addArena(scene);
        this.addTrees(scene);
        this.addPlants(scene, rnd);
        this.paintMap([]);
        return scene;
    },

    // Soft light from the sky, shared by materials that do not read the environment picture
    AMBIENT: 'vec3(.40, .47, .56)',

    // ---------------------------------------------------------------- sky

    addSky(scene) {
        const map = Assets.texture('sky', { colour: false });
        map.wrapT = THREE.ClampToEdgeWrapping;
        const toSun = this.sunOffset.clone().normalize();
        const dome = linear => new THREE.Mesh(
            new THREE.SphereGeometry(1400, 48, 32),
            new THREE.ShaderMaterial({
                side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
                uniforms: { uSky: { value: map }, uHaze: { value: this.haze }, uTurn: { value: 0.5947 - Math.atan2(toSun.z, toSun.x) / (2 * Math.PI) } },
                vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
                fragmentShader: `
                    varying vec3 vDir; uniform sampler2D uSky; uniform vec3 uHaze; uniform float uTurn;
                    void main() {
                        vec3 d = normalize(vDir);
                        float u = atan(d.z, d.x) / 6.28318531 + uTurn;
                        float v = 1. - acos(clamp(d.y, -1., 1.)) / 3.14159265 * 1024. / 560.;
                        vec3 col = textureLod(uSky, vec2(fract(u), clamp(v, .002, .998)), 0.).rgb;
                        col = mix(vec3(dot(col, vec3(.3, .5, .2))), col, .88);
                        col = pow(col, vec3(.60)) * vec3(1.0, 1.01, 1.02);
                        col = mix(col, uHaze, smoothstep(.13, .015, d.y) * .9);
                        ${linear ? `
                        vec3 ground = vec3(.10, .12, .055);
                        col = pow(col, vec3(2.2)) * .95;
                        col = mix(col, ground, smoothstep(.02, -.05, d.y));` : ''}
                        gl_FragColor = vec4(col, 1.);
                    }`
            })
        );
        this.sky = dome(false);
        this.sky.renderOrder = -10;
        this.sky.frustumCulled = false;
        scene.add(this.sky);

        // Light everything with the same sky
        const studio = new THREE.Scene();
        studio.add(dome(true));
        const maker = new THREE.PMREMGenerator(this.renderer);
        scene.environment = maker.fromScene(studio, 0, 1, 3000).texture;
        maker.dispose();
    },

    addMountains(scene) {
        const rnd = this.random(21), table = Array.from({ length: 4096 }, () => rnd());
        const lattice = (x, y) => table[((x & 63) + (y & 63) * 64)];
        const noise = (x, y) => {
            const ix = Math.floor(x), iy = Math.floor(y), fx = this.ss(0, 1, x - ix), fy = this.ss(0, 1, y - iy);
            const a = lattice(ix, iy), b = lattice(ix + 1, iy), c = lattice(ix, iy + 1), d = lattice(ix + 1, iy + 1);
            return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
        };
        const ridged = (x, y) => {
            let sum = 0, size = 0.55, f = 1;
            for (let i = 0; i < 6; i++) {
                const n = 1 - Math.abs(noise(x * f, y * f) * 2 - 1);
                sum += n * n * size;
                size *= 0.5;
                f *= 2.07;
            }
            return sum;
        };
        const hills = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 3) * 0.17;
        const around = this.low ? 300 : 460, deep = this.low ? 40 : 64, positions = [], colours = [], index = [];
        for (let j = 0; j <= deep; j++) {
            const r = 330 + Math.pow(j / deep, 1.25) * 900;
            for (let i = 0; i <= around; i++) {
                const a = (i % around) / around * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r + this.MIDDLE;
                const range = this.ss(380, 900, r) * (0.55 + 0.45 * Math.sin(a * 2 + 0.6) + 0.25 * Math.sin(a * 5 + 2));
                const y = 14 + this.ss(330, 520, r) * 30 + Math.max(0, range) * (120 * hills(x * 0.0046, z * 0.0046) + 150 * Math.pow(ridged(x * 0.0034 + 9, z * 0.0034 + 9), 1.6));
                positions.push(x, y - (j === 0 ? 40 : 0), z);
            }
        }
        for (let j = 0; j < deep; j++) {
            for (let i = 0; i < around; i++) {
                const a = j * (around + 1) + i, b = a + around + 1;
                index.push(a, a + 1, b, a + 1, b + 1, b);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setIndex(index);
        geometry.computeVertexNormals();
        const woods = new THREE.Color('#1f301b'), rock = new THREE.Color('#5d574d'), snow = new THREE.Color('#d5dce4'), mixed = new THREE.Color();
        const normal = geometry.attributes.normal;
        for (let i = 0; i < normal.count; i++) {
            const y = positions[i * 3 + 1], steep = 1 - normal.getY(i);
            mixed.copy(woods).lerp(rock, clamp(this.ss(0.2, 0.42, steep) * 0.8 + this.ss(105, 190, y + rnd() * 26), 0, 1));
            mixed.lerp(snow, this.ss(170, 225, y - steep * 110) * 0.85);
            colours.push(mixed.r, mixed.g, mixed.b);
        }
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
        const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: Assets.texture('cliff') });
        material.onBeforeCompile = shader => {
            shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', 'vUv = vec2(position.x * .8 + position.z * .6 + position.y * .5, position.z * .8 - position.x * .6 + position.y) * .0125;')
                .replace('#include <common>', '#define USE_UV\n#include <common>');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <map_fragment>', 'float grit = dot(texture2D(map, vUv).rgb, vec3(.33)); diffuseColor.rgb *= .5 + grit * 1.9;')
                .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${this.AMBIENT} * vec3(.7, .85, 1.1);`);
        };
        const mountains = new THREE.Mesh(geometry, material);
        mountains.frustumCulled = false;
        scene.add(mountains);
    },

    // ---------------------------------------------------------------- ground

    addGround(scene) {
        const geometry = new THREE.PlaneGeometry(840, 840, 280, 280).rotateX(-Math.PI / 2).translate(0, 0, this.MIDDLE);
        const position = geometry.attributes.position;
        const shade = new Float32Array(position.count).fill(1);
        const row = 281, step = 3;
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i), z = position.getZ(i), y = this.height(x, z);
            // Sink the outer rim so the mountains cover it
            position.setY(i, y - this.ss(385, 420, Math.max(Math.abs(x), Math.abs(z - this.MIDDLE))) * 60);
        }
        // The forest floor is darker
        this.trees.forEach(t => {
            const ci = Math.round((t.x + 420) / step), cj = Math.round((t.z - this.MIDDLE + 420) / step);
            for (let dj = -1; dj <= 1; dj++) {
                for (let di = -1; di <= 1; di++) {
                    const i = ci + di, j = cj + dj;
                    if (i < 0 || j < 0 || i >= row || j >= row || this.outside(t.x, t.z) < 30) continue;
                    shade[j * row + i] *= di || dj ? 0.86 : 0.72;
                }
            }
        });
        const colours = new Float32Array(position.count * 3);
        shade.forEach((v, i) => colours.fill(Math.max(0.42, v), i * 3, i * 3 + 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
        geometry.computeVertexNormals();

        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = this.low ? 1024 : 2048;
        this.mapCanvas = canvas;
        this.mapTexture = new THREE.CanvasTexture(canvas);
        this.mapTexture.anisotropy = 4;
        this.mask = { value: this.mapTexture };

        const material = new THREE.MeshStandardMaterial({ map: Assets.texture('grass'), vertexColors: true, roughness: 1, envMapIntensity: 0.85 });
        const uniforms = {
            uMask: this.mask, uMeadow: { value: Assets.texture('meadow') }, uPath: { value: Assets.texture('path') }, uSand: { value: Assets.texture('sand') },
            uGrassN: { value: Assets.texture('grass_n') }, uPathN: { value: Assets.texture('path_n') }, uSandN: { value: Assets.texture('sand_n') }
        };
        material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec2 vAt;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec2 vAt;
                    uniform sampler2D uMask, uMeadow, uPath, uSand, uGrassN, uPathN, uSandN;
                    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                    float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
                        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`)
                .replace('#include <map_fragment>', `
                    vec2 at = vAt;
                    vec2 mapUv = (at + (vec2(soft(at * .8), soft(at * .8 + 31.)) - .5) * .9 - vec2(0., ${this.MIDDLE}.)) / ${this.MAP}. + .5;
                    vec3 mask = texture2D(uMask, vec2(mapUv.x, 1. - mapUv.y)).rgb;
                    mask *= step(abs(mapUv.x - .5), .499) * step(abs(mapUv.y - .5), .499);
                    float patches = soft(at * .06) * .6 + soft(at * .21) * .4;
                    float far = smoothstep(18., 130., vViewPosition.z);
                    vec2 g = at * .42;
                    vec3 near = texture2D(map, g).rgb;
                    vec3 wide = texture2D(map, mat2(.8, .6, -.6, .8) * at * .087).rgb;
                    vec3 meadow = texture2D(uMeadow, mat2(.6, -.8, .8, .6) * at * .23).rgb;
                    vec3 turf = mix(near, meadow, smoothstep(.35, .75, patches) * .75);
                    turf = mix(turf, wide, .25 + far * .6);
                    // Push the scan from late summer towards green pasture
                    float light = dot(turf, vec3(.3, .6, .1));
                    turf = mix(vec3(light), turf, .55) * mix(vec3(.60, .92, .30), vec3(.98, 1.02, .46), smoothstep(.3, .85, soft(at * .035 + 7.)));
                    turf *= .74 + .3 * patches;
                    vec3 path = texture2D(uPath, at * .33).rgb;
                    vec3 sand = texture2D(uSand, at * .3).rgb * vec3(1.2, 1.4, 1.42);
                    sand = mix(sand, vec3(dot(sand, vec3(.33))) * vec3(1.1, 1., .82), .7) * (.86 + .28 * soft(at * .4));
                    float grit = dot(path, vec3(.33)), tuft = soft(at * 3.1) * .6 + soft(at * 9.) * .4;
                    float isPath = smoothstep(.36, .62, mask.r + (tuft - .5) * .45 + (grit - .3) * .3);
                    float isSand = smoothstep(.4, .6, mask.g + (tuft - .5) * .25);
                    turf *= vec3(.40, .47, .36);
                    diffuseColor.rgb = mix(mix(turf, path * vec3(.62, .58, .52), isPath), sand * .62, isSand);
                    diffuseColor.rgb *= 1. - mask.b * .55;`)
                .replace('#include <normal_fragment_maps>', `
                    vec3 bump = mix(mix(texture2D(uGrassN, g).xyz, texture2D(uPathN, at * .33).xyz, isPath), texture2D(uSandN, at * .3).xyz, isSand) * 2. - 1.;
                    normal = normalize(normal + (viewMatrix * vec4(bump.x, 0., bump.y, 0.)).xyz * mix(1.1, .25, far));`);
        };
        const ground = new THREE.Mesh(geometry, material);
        ground.receiveShadow = true;
        ground.frustumCulled = false;
        scene.add(ground);
    },

    // Paint paths, sand and soft shade: red = path, green = sand, blue = shade. No grass grows on red or green
    paintMap(marks) {
        const canvas = this.mapCanvas, ctx = canvas.getContext('2d');
        const scale = canvas.width / this.MAP;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2 - this.MIDDLE * scale);
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = ctx.lineJoin = 'round';
        const colours = { path: '255,0,0', sand: '0,255,0', shade: '0,0,255' };
        const { x: ax, z: az } = this.ARENA;
        const always = [
            { kind: 'sand', rect: [-ax, -az, ax * 2, az * 2] },
            { kind: 'path', line: [[0, az - 1], [0, 41], [1.5, 60], [0, 82]], wide: 4.2 },
            { kind: 'path', line: [[0, 82], [-22, 80], [-36, 82]], wide: 2.6 },
            { kind: 'path', line: [[0, 82], [18, 84], [37, 80]], wide: 2.4 }
        ];
        const shade = this.trees.filter(t => this.outside(t.x, t.z) < 38).map(t => ({ kind: 'shade', blob: [t.x, t.z, 3.6 * t.size], strength: 0.75 }));
        [...always, ...marks, ...shade].forEach(mark => {
            const colour = colours[mark.kind], strength = mark.strength ?? 1;
            ctx.fillStyle = ctx.strokeStyle = `rgba(${colour},${strength})`;
            if (mark.rect) ctx.fillRect(...mark.rect);
            if (mark.blob) {
                const [x, z, r] = mark.blob, glow = ctx.createRadialGradient(x, z, 0, x, z, r);
                glow.addColorStop(0, `rgba(${colour},${strength})`);
                glow.addColorStop(mark.kind === 'shade' ? 0.35 : 0.7, `rgba(${colour},${strength * (mark.kind === 'shade' ? 0.6 : 1)})`);
                glow.addColorStop(1, `rgba(${colour},0)`);
                ctx.fillStyle = glow;
                ctx.fillRect(x - r, z - r, r * 2, r * 2);
            }
            if (mark.ellipse) {
                ctx.beginPath();
                ctx.ellipse(...mark.ellipse, 0, 0, 7);
                mark.wide ? (ctx.lineWidth = mark.wide, ctx.stroke()) : ctx.fill();
            }
            if (mark.line) {
                ctx.lineWidth = mark.wide;
                ctx.beginPath();
                mark.line.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z));
                ctx.stroke();
            }
        });
        this.mapTexture.needsUpdate = true;
        this.mapPixels = null;
    },

    // Is this spot free of paths, sand and buildings?
    isGrass(x, z) {
        const size = 256;
        if (!this.mapPixels) {
            const small = document.createElement('canvas');
            small.width = small.height = size;
            const ctx = small.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(this.mapCanvas, 0, 0, size, size);
            this.mapPixels = ctx.getImageData(0, 0, size, size).data;
        }
        const u = Math.floor((x / this.MAP + 0.5) * size), v = Math.floor(((z - this.MIDDLE) / this.MAP + 0.5) * size);
        if (u < 0 || v < 0 || u >= size || v >= size) return true;
        return this.mapPixels[(v * size + u) * 4] + this.mapPixels[(v * size + u) * 4 + 1] < 60;
    },

    // Grass follows the camera: tufts wrap around it, so a small patch covers the whole field
    addGrass(scene) {
        const vertices = [], tips = [];
        const rnd = this.random(3);
        // A wild flower: thin stem and a ring of petals
        const petals = [], petalTips = [];
        const point = (x, y, z, tip) => { petals.push(x, y, z); petalTips.push(tip); };
        point(-0.004, 0, 0, 0); point(0.004, 0, 0, 0); point(0, 0.97, 0.01, 0.5);
        for (let i = 0; i < 7; i++) {
            const a = i / 7 * 6.283, b = a + 0.72, r = 0.036;
            point(0, 0.965, 0.01, 1.2);
            point(Math.cos(b) * r, 1.05, Math.sin(b) * r + 0.01, 1);
            point(Math.cos(a) * r, 1.05, Math.sin(a) * r + 0.01, 1);
        }
        for (let b = 0; b < 6; b++) {
            const a = b * 1.05 + rnd(), out = 0.03 + rnd() * 0.13, ox = Math.cos(a * 2.3) * out, oz = Math.sin(a * 2.3) * out;
            const w = 0.0075 + rnd() * 0.005, dx = Math.cos(a) * w, dz = Math.sin(a) * w, tall = 0.55 + rnd() * 0.45, lean = 0.12 + rnd() * 0.3;
            const lx = -Math.sin(a) * lean, lz = Math.cos(a) * lean;
            const p = [[-dx, 0, -dz], [dx, 0, dz], [-dx * 0.85 + lx * 0.25, 0.5 * tall, -dz * 0.85 + lz * 0.25], [dx * 0.85 + lx * 0.25, 0.5 * tall, dz * 0.85 + lz * 0.25], [lx, tall * (1 - lean * 0.4), lz]];
            [0, 1, 2, 1, 3, 2, 2, 3, 4].forEach(i => {
                vertices.push(p[i][0] + ox, p[i][1], p[i][2] + oz);
                tips.push(i < 2 ? 0 : i < 4 ? 0.5 : 1);
            });
        }
        this.lawn = [];
        const layer = (count, size, tallness, width, flowers = false) => {
            const geometry = new THREE.InstancedBufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(flowers ? petals : vertices, 3));
            geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(flowers ? petals.length : vertices.length), 3));
            geometry.setAttribute('tip', new THREE.Float32BufferAttribute(flowers ? petalTips : tips, 1));
            const seeds = new Float32Array(count * 4);
            for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
            geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
            geometry.instanceCount = count;
            this.lawn.push(geometry);
            const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
            // Each layer has its own shader, so three.js must not share one between them
            material.customProgramCacheKey = () => `grass-${size}-${flowers}`;
            material.onBeforeCompile = shader => {
                Object.assign(shader.uniforms, { uTime: this.time, uCentre: this.centre, uMask: this.mask });
                shader.vertexShader = shader.vertexShader
                    .replace('#include <common>', `#include <common>
                        attribute vec4 seed; attribute float tip;
                        uniform float uTime; uniform vec3 uCentre; uniform sampler2D uMask; varying vec3 vCol;
                        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
                            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
                        float groundAt(vec2 p) {
                            float d = length(max(abs(p - vec2(0., ${this.MIDDLE}.)) - vec2(62., 78.), 0.));
                            return smoothstep(0., 55., d) * (2.4 * sin(p.x * .031 + 1.) * cos(p.y * .027) + 1.2 * sin(p.x * .07 + p.y * .05))
                                + smoothstep(80., 300., d) * 46. * (.6 + .4 * sin(p.x * .02) * cos(p.y * .017));
                        }`)
                    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(sin(seed.w * 6.283) * .35, 1., cos(seed.w * 6.283) * .35));')
                    .replace('#include <begin_vertex>', `
                        const float SIZE = ${size.toFixed(1)};
                        vec2 at = mod(seed.xy * SIZE - uCentre.xz, SIZE) - SIZE * .5 + uCentre.xz;
                        float away = distance(at, uCentre.xz);
                        vec2 mapUv = (at - vec2(0., ${this.MIDDLE}.)) / ${this.MAP}. + .5;
                        vec3 mask = textureLod(uMask, vec2(mapUv.x, 1. - mapUv.y), 0.).rgb * step(abs(mapUv.x - .5), .499) * step(abs(mapUv.y - .5), .499);
                        float lush = soft(at * .21) * .6 + soft(at * .06) * .4;
                        float grow = (1. - smoothstep(SIZE * .32, SIZE * .49, away)) * ${tallness.toFixed(2)} * (.55 + .6 * seed.z) * (.55 + .8 * lush);
                        grow *= 1. - smoothstep(.12, .5, mask.r + mask.g + (seed.z - .5) * .3);
                        ${flowers ? `
                        float drift = smoothstep(.52, .72, soft(at * .11 + 40.)) + step(.985, seed.w);
                        grow *= step(seed.z, drift * .5) * 1.5;` : ''}
                        ${size > 100 ? 'grow *= smoothstep(9., 18., distance(at, cameraPosition.xz)); // coarse blades only far away' : ''}
                        float a = seed.w * 6.283;
                        vec3 p = position;
                        p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz * ${width.toFixed(2)};
                        float gust = soft(at * .12 - uTime * vec2(.9, .55));
                        p.xz += tip * tip * (gust * .55 + .1 * sin(uTime * 2.6 + seed.x * 40.)) * vec2(.32, .2);
                        p.y *= grow;
                        p.xz *= min(1., grow * 9.);
                        vec3 transformed = vec3(at.x, groundAt(at) - .015, at.y) + p;
                        float warm = smoothstep(.3, .85, soft(at * .035 + 7.));
                        vec3 base = mix(vec3(.018, .034, .007), vec3(.034, .040, .010), warm);
                        vec3 top = mix(vec3(.066, .125, .020), vec3(.135, .155, .038), clamp(warm * .8 + (seed.z - .5) * .5, 0., 1.));
                        top = mix(top, vec3(.24, .20, .09), step(.93, seed.w) * .8);
                        ${flowers ? `
                        float kind = soft(at * .05 + 90.) + (seed.x - .5) * .3;
                        vec3 petal = kind < .42 ? vec3(.80, .78, .70) : kind < .6 ? vec3(.85, .58, .03) : vec3(.34, .17, .62);
                        vec3 eye = kind < .42 ? vec3(.80, .46, .02) : petal * .55;
                        vCol = tip < .6 ? vec3(.05, .10, .015) : mix(petal, eye, step(1.01, tip) * .9);` : `
                        vCol = mix(base, top, tip) * (.8 + .4 * lush) * (1. - mask.b * .5);`}`);
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', '#include <common>\nvarying vec3 vCol;')
                    .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;')
                    .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')
                    .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${this.AMBIENT} * 1.15;`);
            };
            const grass = new THREE.Mesh(geometry, material);
            grass.frustumCulled = false;
            grass.receiveShadow = true;
            scene.add(grass);
        };
        layer(this.quality.grass, this.low ? 26 : 32, 0.24, 0.85);
        layer(Math.round(this.quality.grass * 0.75), 115, 0.3, 3);
        layer(Math.round(this.quality.grass * 0.5), 46, 0.3, 1.15, true);
    },

    // ---------------------------------------------------------------- trees

    // Decide where trees stand
    plantTrees(rnd) {
        this.trees = [];
        const keepClear = [[70, 20], [78, -45], [10, -72], [-75, -50], [-85, 15], [-72, 95]];
        const kinds = ['oak', 'ash', 'pine'];
        const add = (x, z, kind, size) => this.trees.push({ x, z, kind, size, y: this.height(x, z), turn: rnd() < 0.5 ? 0 : 1, tint: 0.82 + rnd() * 0.3 });
        // A few big old trees around the yard and arena
        [[-53, -12, 'oak'], [54, 12, 'oak'], [-52, 38, 'ash'], [53, 40, 'oak'], [-47, 72, 'oak'], [47, 98, 'ash'], [-30, 111, 'oak'], [14, 112, 'ash'], [-14, -39, 'ash'], [34, -38, 'oak']]
            .forEach(([x, z, kind]) => add(x, z, kind, 0.95 + rnd() * 0.25));
        let tries = 0;
        while (this.trees.length < this.quality.forest && tries++ < 90000) {
            const x = (rnd() - 0.5) * 800, z = (rnd() - 0.5) * 800 + this.MIDDLE, d = this.outside(x, z);
            if (d < 7 || Math.hypot(x, z - this.MIDDLE) > 400) continue;
            if (rnd() > this.forest(x, z) * 0.95 + 0.006) continue;
            if (keepClear.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 11)) continue;
            if (d < 130 && this.trees.some(t => Math.abs(t.x - x) < 6 && Math.abs(t.z - z) < 6 && Math.hypot(t.x - x, t.z - z) < 5)) continue;
            const high = this.ss(60, 200, d) * 0.5 + 0.12;
            add(x, z, rnd() < high ? 'pine' : kinds[Math.floor(rnd() * 2)], 0.72 + rnd() * 0.5);
        }
    },

    treeMaterials(leafName) {
        const windy = shader => {
            shader.uniforms.uTime = this.time;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nuniform float uTime;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                    #ifdef USE_INSTANCING
                    float sway = instanceMatrix[3].x * .3 + instanceMatrix[3].z * .2;
                    #else
                    float sway = 0.;
                    #endif
                    transformed.xz += vec2(sin(uTime * 1.3 + sway + position.y * .4), cos(uTime * 1.1 + sway + position.x)) * .012 * max(position.y - 1.5, 0.);
                    transformed += .03 * sin(uTime * 3.1 + position.x * 7. + position.z * 5.) * (uv.y - .1);`);
        };
        const leaf = new THREE.MeshLambertMaterial({ map: Assets.texture(leafName), alphaTest: 0.42, side: THREE.DoubleSide });
        leaf.map.anisotropy = 4;
        leaf.onBeforeCompile = shader => {
            windy(shader);
            const sun = this.sunOffset.clone().normalize();
            shader.fragmentShader = shader.fragmentShader
                // Cards keep the rounded normals of the crown on both faces, so the tree shades like a volume
                .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')
                .replace('#include <map_fragment>', '#include <map_fragment>\nvec2 texel = vUv * 512.; float mip = .5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))); diffuseColor.a *= 1. + max(0., mip) * .3;\ndiffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .82) * vec3(.52, .50, .42);')
                .replace('#include <emissivemap_fragment>', `
                    float through = max(0., dot(normalize(vViewPosition), -(viewMatrix * vec4(${sun.x.toFixed(3)}, ${sun.y.toFixed(3)}, ${sun.z.toFixed(3)}, 0.)).xyz));
                    totalEmissiveRadiance += diffuseColor.rgb * (${this.AMBIENT} * (.62 + .3 * normal.y) + vec3(.9, .95, .25) * pow(through, 2.) * .7);`);
        };
        const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf.map, alphaTest: 0.42 });
        depth.onBeforeCompile = windy;
        return { leaf, depth };
    },

    addTrees(scene) {
        const bark = new THREE.MeshStandardMaterial({ map: Assets.texture('bark'), normalMap: Assets.texture('bark_n'), roughness: 1, color: '#cfc4b4' });
        const max = this.quality.nearTrees;
        this.species = {};
        Object.entries(this.treeData).forEach(([kind, data]) => {
            const leafMaterial = this.treeMaterials(data.leaf);
            const wood = Assets.unpack(data.wood), leaves = Assets.unpack(data.crown);
            const woodUv = wood.attributes.uv;
            for (let i = 0; i < woodUv.count; i++) woodUv.setXY(i, woodUv.getX(i) * 2, wood.attributes.position.getY(i) * 0.5);
            const slots = kind === 'bush' ? Math.round(18 * this.quality.plants) + 4 : max;
            const make = (geometry, material, depth) => {
                const mesh = new THREE.InstancedMesh(geometry, material, slots);
                for (let i = 0; i < slots; i++) mesh.setColorAt(i, new THREE.Color('#fff'));
                mesh.count = 0;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                mesh.frustumCulled = false;
                if (depth) mesh.customDepthMaterial = depth;
                scene.add(mesh);
                return mesh;
            };
            this.species[kind] = {
                wood: make(wood, bark), leaves: make(leaves, leafMaterial.leaf, leafMaterial.depth),
                woodGeometry: wood, leafGeometry: leaves, bark, ...leafMaterial, slots
            };
        });
        this.addDistantTrees(scene);
        this.solids.push(...this.trees.filter(t => this.outside(t.x, t.z) < this.REACH + 4).map(t => ({ x: t.x, z: t.z, r: 0.42 * t.size })));
    },

    // Photograph each kind of tree from eight sides. Far trees are flat pictures that turn to face you
    addDistantTrees(scene) {
        const cell = this.low ? 192 : 256, sides = 8, kinds = ['oak', 'ash', 'pine'], turns = 2;
        const target = new THREE.WebGLRenderTarget(cell * sides, cell * kinds.length * turns, {
            type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter
        });
        const studio = new THREE.Scene();
        const sun = this.sun.clone(false);
        sun.castShadow = false;
        sun.position.copy(this.sunOffset);
        studio.add(sun, sun.target);
        studio.environment = scene.environment;
        const camera = new THREE.OrthographicCamera(-8.5, 8.5, 16.4, -0.6, 0.1, 60);
        const renderer = this.renderer, clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha();
        renderer.setRenderTarget(target);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.autoClear = false;
        kinds.forEach((kind, k) => {
            const { woodGeometry, leafGeometry, bark, leaf } = this.species[kind];
            const tree = new THREE.Group();
            tree.add(new THREE.Mesh(woodGeometry, bark), new THREE.Mesh(leafGeometry, leaf));
            studio.add(tree);
            for (let turn = 0; turn < turns; turn++) {
                tree.rotation.y = turn * 2.4;
                for (let side = 0; side < sides; side++) {
                    const a = side / sides * Math.PI * 2;
                    camera.position.set(Math.cos(a) * 30, 0, Math.sin(a) * 30);
                    camera.lookAt(0, 0, 0);
                    target.viewport.set(side * cell, (k * turns + turn) * cell, cell, cell);
                    target.scissor.copy(target.viewport);
                    target.scissorTest = true;
                    renderer.setRenderTarget(target);
                    renderer.render(studio, camera);
                }
            }
            studio.remove(tree);
        });
        renderer.setRenderTarget(null);
        renderer.setClearColor(clear, alpha);
        renderer.autoClear = true;

        const count = this.trees.length;
        const quad = new THREE.InstancedBufferGeometry();
        quad.setAttribute('position', new THREE.Float32BufferAttribute([-8.5, -0.6, 0, 8.5, -0.6, 0, 8.5, 16.4, 0, -8.5, 16.4, 0], 3));
        quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        quad.setIndex([0, 1, 2, 0, 2, 3]);
        this.farSpots = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
        this.farLooks = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
        this.trees.forEach((t, i) => {
            this.farSpots.setXYZW(i, t.x, t.y - 0.1, t.z, t.size);
            this.farLooks.setXY(i, kinds.indexOf(t.kind) * turns + t.turn, t.tint);
            t.index = i;
        });
        quad.setAttribute('spot', this.farSpots);
        quad.setAttribute('look', this.farLooks);
        quad.instanceCount = count;
        const material = new THREE.ShaderMaterial({
            fog: true,
            uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uAtlas: { value: target.texture } },
            vertexShader: `
                attribute vec4 spot; attribute vec2 look; varying vec2 vA, vB; varying float vMix, vTint;
                #include <fog_pars_vertex>
                void main() {
                    vec2 d = normalize(cameraPosition.xz - spot.xz);
                    vec3 side = vec3(d.y, 0., -d.x);
                    vec3 world = spot.xyz + (side * position.x + vec3(0., position.y, 0.)) * spot.w;
                    float turn = fract(atan(d.y, d.x) / 6.28318531 + 1.) * 8.;
                    vMix = fract(turn);
                    vec2 inset = mix(vec2(.004), vec2(.996), uv);
                    vA = vec2((mod(floor(turn), 8.) + inset.x) / 8., (look.x + inset.y) / 6.);
                    vB = vec2((mod(floor(turn) + 1., 8.) + inset.x) / 8., vA.y);
                    vTint = look.y;
                    vec4 mvPosition = viewMatrix * vec4(world, 1.);
                    gl_Position = projectionMatrix * mvPosition;
                    #include <fog_vertex>
                }`,
            fragmentShader: `
                uniform sampler2D uAtlas; varying vec2 vA, vB; varying float vMix, vTint;
                #include <common>
                #include <fog_pars_fragment>
                void main() {
                    // Show the nearer photo, with a short dissolve between two
                    float pick = step(.5, clamp((vMix - .5) * 2.5 + .5, 0., 1.) + (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5) - .5) * .9);
                    vec4 t = pick < .5 ? texture2D(uAtlas, vA) : texture2D(uAtlas, vB);
                    if (t.a < .3) discard;
                    gl_FragColor = vec4(t.rgb / t.a * vTint, 1.);
                    #include <tonemapping_fragment>
                    #include <encodings_fragment>
                    #include <fog_fragment>
                }`
        });
        const far = new THREE.Mesh(quad, material);
        far.frustumCulled = false;
        scene.add(far);
        this.farTrees = far;
    },

    // Swap the nearest trees for full 3D ones
    updateTrees(x, z) {
        const range = this.quality.treeRange, near = [];
        this.trees.forEach(t => {
            const d = Math.hypot(t.x - x, t.z - z);
            if (t.near) this.farSpots.setW(t.index, t.size);
            t.near = false;
            if (d < range) near.push([d, t]);
        });
        near.sort((a, b) => a[0] - b[0]);
        const used = { oak: 0, ash: 0, pine: 0 };
        const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
        let total = 0;
        near.forEach(([, t]) => {
            const kind = this.species[t.kind];
            if (total >= this.quality.nearTrees * 1.6 || used[t.kind] >= kind.slots) return;
            matrix.compose(new THREE.Vector3(t.x, t.y - 0.1, t.z), q.setFromAxisAngle(up, t.turn * 2.4), new THREE.Vector3().setScalar(t.size));
            const i = used[t.kind]++;
            total++;
            t.near = true;
            this.farSpots.setW(t.index, 0);
            [kind.wood, kind.leaves].forEach(mesh => {
                mesh.setMatrixAt(i, matrix);
                mesh.setColorAt(i, tint.setScalar(t.tint));
            });
        });
        Object.entries(used).forEach(([name, count]) => {
            [this.species[name].wood, this.species[name].leaves].forEach(mesh => {
                mesh.count = count;
                mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
            });
        });
        this.farSpots.needsUpdate = true;
    },

    // ---------------------------------------------------------------- small plants and rocks

    // The meshes inside a scanned model, ready to copy many times
    parts(name) {
        const list = [];
        this.models[name].updateMatrixWorld(true);
        this.models[name].traverse(node => {
            if (!node.isMesh) return;
            const geometry = node.geometry.clone().applyMatrix4(node.matrixWorld);
            const material = node.material;
            if (material.transparent || material.alphaTest) {
                material.transparent = false;
                material.alphaTest = 0.4;
                material.side = THREE.DoubleSide;
                material.color.setScalar(1.7); // the scans are darker than the lawn
            }
            list.push({ geometry, material });
        });
        return list;
    },

    // Thousands of plants exist, but only the nearest are drawn
    addPlants(scene, rnd) {
        const wants = [
            ['grass_medium_01', 4200, 170, 20, 1.6, (x, z) => 1],
            ['dandelion_01', 3000, 110, 22, 1.7, (x, z) => 1],
            ['celandine_01', 2600, 90, 20, 1.6, (x, z) => 0.35 + this.forest(x, z)],
            ['flower_heliophila', 700, 26, 30, 1.0, (x, z) => this.outside(x, z) > 2 ? 1 : 0],
            ['periwinkle_plant', 420, 30, 24, 1.1, (x, z) => this.outside(x, z) > 2 ? 1 : 0.05],
            ['fern_02', 420, 26, 32, 0.95, (x, z) => this.forest(x, z)],
            ['rock_moss_set_01', 150, 26, 120, 0.42, (x, z) => this.outside(x, z) > 4 ? 0.4 + this.forest(x, z) : 0]
        ];
        wants.forEach(([name, total, slots, range, size, chance]) => {
            const parts = this.parts(name), spots = parts.map(() => []);
            const amount = Math.round(total * (this.low ? 0.6 : 1));
            let made = 0, tries = 0;
            while (made < amount && tries++ < amount * 14) {
                // Plants grow in drifts
                const wide = rnd() < 0.5 ? 0.5 : 1, cx = (rnd() - 0.5) * 260 * wide, cz = (rnd() - 0.5) * 300 * wide + this.MIDDLE + (wide < 1 ? 30 : 0);
                if (rnd() > chance(cx, cz)) continue;
                const group = name.startsWith('rock') ? 1 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 9);
                for (let i = 0; i < group && made < amount; i++) {
                    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * (1 + group * 0.32), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
                    spots[Math.floor(rnd() * parts.length)].push({ x, z, y: this.height(x, z), spin: rnd() * 6.283, size: size * (0.7 + rnd() * 0.65) });
                    made++;
                }
            }
            parts.forEach((part, i) => {
                const limit = Math.max(3, Math.round(slots * this.quality.plants / parts.length * (name.startsWith('rock') ? 2 : 1.6)));
                const mesh = new THREE.InstancedMesh(part.geometry, part.material, limit);
                mesh.count = 0;
                mesh.receiveShadow = true;
                mesh.castShadow = /rock|fern/.test(name);
                mesh.frustumCulled = false;
                scene.add(mesh);
                this.crowds.push({ mesh, range, limit, spots: spots[i], rock: name.startsWith('rock') });
            });
        });
        // Bushes along the woods and fences
        const bushes = [];
        let tries = 0;
        while (bushes.length < 260 && tries++ < 9000) {
            const x = (rnd() - 0.5) * 270, z = (rnd() - 0.5) * 300 + this.MIDDLE, f = this.forest(x, z);
            if (this.outside(x, z) < 5 || f < 0.05 || f > 0.75) continue;
            bushes.push({ x, z, y: this.height(x, z) - 0.05, spin: rnd() * 6.283, size: 0.6 + rnd() * 0.75 });
        }
        const bush = this.species.bush;
        [bush.wood, bush.leaves].forEach(mesh => this.crowds.push({ mesh, range: 110, limit: bush.slots, spots: bushes, rock: true }));
        // Big rocks are solid
        this.crowds.filter(c => c.mesh.material.name.includes('rock')).forEach(c => c.spots.forEach(s => {
            if (s.size > 0.4) this.solids.push({ x: s.x, z: s.z, r: s.size * 1.1 });
        }));
    },

    updatePlants(x, z) {
        const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
        this.crowds.forEach(crowd => {
            const near = [];
            crowd.spots.forEach(s => {
                const d = Math.abs(s.x - x) + Math.abs(s.z - z);
                if (d < crowd.range * 1.4) near.push([d, s]);
            });
            near.sort((a, b) => a[0] - b[0]);
            let i = 0;
            for (const [, s] of near) {
                if (i >= crowd.limit) break;
                if (s.free === undefined) s.free = this.isGrass(s.x, s.z);
                if (!s.free) continue;
                crowd.mesh.setMatrixAt(i++, matrix.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.spin), size.setScalar(s.size)));
            }
            crowd.mesh.count = i;
            crowd.mesh.instanceMatrix.needsUpdate = true;
        });
    },

    // Draw less on a device that cannot keep up
    thin() {
        this.lawn.forEach(geometry => { geometry.instanceCount = Math.round(geometry.instanceCount * 0.7); });
        this.quality.nearTrees = Math.max(2, Math.round(this.quality.nearTrees * 0.7));
        this.lastSwap = null;
    },

    // Buildings moved, so check again where plants may stand
    refreshPlants() {
        this.crowds.forEach(crowd => crowd.spots.forEach(s => { s.free = undefined; }));
        this.lastSwap = null;
    },

    // Call every frame with the camera, and the person or horse it follows
    follow(camera, subject, facing) {
        this.sky.position.copy(camera.position);
        this.centre.value.set(camera.position.x + facing.x * 11, 0, camera.position.z + facing.z * 11);
        const last = this.lastSwap;
        if (!last || Math.hypot(last.x - subject.x, last.z - subject.z) > 3) {
            this.lastSwap = { x: subject.x, z: subject.z };
            this.updateTrees(camera.position.x, camera.position.z);
            this.updatePlants(subject.x + facing.x * 5, subject.z + facing.z * 5);
        }
        // Move the shadow in whole pixels so edges do not shimmer
        const texel = this.quality.reach * 2 / this.quality.shadow * 8;
        const ahead = this.quality.reach * 0.35;
        const tx = Math.round((subject.x + facing.x * ahead) / texel) * texel, tz = Math.round((subject.z + facing.z * ahead) / texel) * texel;
        this.sun.target.position.set(tx, this.height(tx, tz), tz);
        this.sun.position.copy(this.sun.target.position).add(this.sunOffset);
    },

    // Push a round body out of everything solid. Returns the new spot. over: pass over fences
    collide(x, z, radius, extra = [], over = false) {
        for (let pass = 0; pass < 2; pass++) {
            for (const list of [this.solids, extra]) {
                for (const s of list) {
                    if (over && s.low) continue;
                    if (s.r !== undefined) {
                        const dx = x - s.x, dz = z - s.z, reach = s.r + radius;
                        if (Math.abs(dx) >= reach || Math.abs(dz) >= reach) continue;
                        const d = Math.hypot(dx, dz);
                        if (d >= reach) continue;
                        x = s.x + (d ? dx / d : 1) * reach;
                        z = s.z + (d ? dz / d : 0) * reach;
                    } else {
                        if (x <= s.x1 - radius || x >= s.x2 + radius || z <= s.z1 - radius || z >= s.z2 + radius) continue;
                        const nx = clamp(x, s.x1, s.x2), nz = clamp(z, s.z1, s.z2);
                        let dx = x - nx, dz = z - nz;
                        const d = Math.hypot(dx, dz);
                        if (d >= radius) continue;
                        if (d > 0) {
                            x = nx + dx / d * radius;
                            z = nz + dz / d * radius;
                        } else {
                            // Inside: leave by the nearest side
                            const gaps = [x - s.x1, s.x2 - x, z - s.z1, s.z2 - z], least = gaps.indexOf(Math.min(...gaps));
                            if (least === 0) x = s.x1 - radius;
                            if (least === 1) x = s.x2 + radius;
                            if (least === 2) z = s.z1 - radius;
                            if (least === 3) z = s.z2 + radius;
                        }
                    }
                }
            }
        }
        return this.keepIn(x, z);
    },

    isClear(x, z, radius) {
        const [nx, nz] = this.collide(x, z, radius);
        return Math.hypot(nx - x, nz - z) < 0.01;
    },

    // ---------------------------------------------------------------- arena

    addArena(scene) {
        const { x: ax, z: az } = this.ARENA, gate = this.GATE.half;
        const kit = new Kit();
        const rail = (x1, z1, x2, z2) => kit.fence(x1, z1, x2, z2, { material: 'white', rails: [0.5, 0.92, 1.3], height: 1.42, gap: 3 });
        rail(-ax, -az, ax, -az);
        rail(-ax, -az, -ax, az);
        rail(ax, -az, ax, az);
        rail(-ax, az, -gate, az);
        rail(gate, az, ax, az);
        [-gate, gate].forEach(x => {
            kit.box('white', 0.26, 2.1, 0.26, x, 1.05, az);
            kit.box('white', 0.36, 0.08, 0.36, x, 2.14, az);
        });
        scene.add(kit.finish());

        // Gate, closed for competitions
        const bars = new Kit();
        [0.35, 0.65, 0.95, 1.25].forEach(y => bars.box('white', gate * 2 - 0.3, 0.1, 0.05, 0, y, az));
        bars.box('white', gate * 2, 0.09, 0.045, 0, 0.8, az + 0.04, 0, 0, 0.13);
        this.gate = bars.finish();
        this.gate.visible = false;
        scene.add(this.gate);

        // Bunting along the far rail
        const flags = new THREE.BufferGeometry(), points = [], colours = [];
        const palette = ['#b8362c', '#e0b030', '#2c5796', '#ece9e0', '#377a4c'].map(c => new THREE.Color(c));
        for (let i = 0; i < 192; i++) {
            const x = -ax + i * 0.5, y = 2.62 - 0.32 * Math.sin(((i % 12) / 12) * Math.PI);
            points.push(x, y, -az - 0.35, x + 0.34, y, -az - 0.35, x + 0.17, y - 0.34, -az - 0.35);
            const c = palette[i % 5];
            for (let k = 0; k < 3; k++) colours.push(c.r, c.g, c.b);
        }
        flags.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        flags.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
        flags.computeVertexNormals();
        scene.add(new THREE.Mesh(flags, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 })));
        const poles = new Kit();
        for (let i = 0; i <= 16; i++) poles.cylinder('white', 0.04, 0.045, 2.7, -ax + i * 6, 1.35, -az - 0.35);
        scene.add(poles.finish());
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
