/**
 * Star Ranch - 3D Horses
 * Loads the rigged horse, colours it for each breed and takes portraits for the menus
 */

const Horse3D = {
    source: null,
    loading: null,
    photos: {},
    queue: [],
    photoRig: null,

    // body, second coat colour, mane; points = dark lower legs; pattern numbers match the shader below
    coats: {
        bay: { body: '#6e4529', mane: '#17110e', points: 1 },
        chestnut: { body: '#8a5433', mane: '#7a4a2e' },
        black: { body: '#24201f', mane: '#100e0e' },
        palomino: { body: '#d3a05a', mane: '#f1e4c6' },
        buckskin: { body: '#c79c60', mane: '#1b1410', points: 1 },
        gray: { body: '#a9abae', second: '#dcdee0', mane: '#74777b', points: 0.6, pattern: 6 },
        white: { body: '#f1ede6', mane: '#fbf8f2' },
        dun: { body: '#b8925f', mane: '#33251a', points: 1 },
        grulla: { body: '#837d78', mane: '#262322', points: 1 },
        roan: { body: '#94665a', second: '#cbb7ae', mane: '#3a2119', points: 1, pattern: 4 },
        leopard: { body: '#f0ebe2', second: '#3a2820', mane: '#5a463a', pattern: 1 },
        blanket: { body: '#664028', second: '#f2ede5', mane: '#1d1512', pattern: 2 },
        snowflake: { body: '#4a3024', second: '#f2ede5', mane: '#1d1512', pattern: 3 },
        marble: { body: '#e8e2d8', second: '#83786f', mane: '#77706a', pattern: 4 },
        tobiano: { body: '#6e4529', second: '#f4f0e8', mane: '#2a1a12', pattern: 5, seed: 1 },
        overo: { body: '#835036', second: '#f4f0e8', mane: '#7c4122', pattern: 5, seed: 4.3, cover: 0.12 },
        tovero: { body: '#6e442c', second: '#f4f0e8', mane: '#efe8dc', pattern: 5, seed: 8.1, cover: -0.1 },
        splashed: { body: '#2b2423', second: '#f4f0e8', mane: '#1a1615', pattern: 7 },
        piebald: { body: '#231f1f', second: '#f4f0e8', mane: '#171414', pattern: 5, seed: 2.6 },
        skewbald: { body: '#7e4e33', second: '#f4f0e8', mane: '#efe6d8', pattern: 5, seed: 6.2 },
        cremello: { body: '#ecdcb9', mane: '#fbf4e2' },
        midnight: { body: '#1d2550', mane: '#5b7cf0', glow: '#1c2f9a' },
        shadow: { body: '#29292e', mane: '#6d6d7c', glow: '#2c2c40' },
        eclipse: { body: '#2c1444', mane: '#a03ce6', glow: '#4b1080' },
        silver: { body: '#b9bdc6', second: '#e6e9ee', mane: '#f0f2f7', pattern: 6 },
        rainbow: { body: '#f6f0f2', mane: '#ffffff', rainbow: 1 },
        starlight: { body: '#e3def2', mane: '#fff2bd', glow: '#2a2440' },
        celestial: { body: '#b4d3ea', mane: '#fdf3cd', glow: '#122838' },
        stardust: { body: '#d9bfe6', mane: '#fdf0d0', glow: '#2c1838' }
    },

    get supported() {
        if (this._supported === undefined) {
            try {
                const canvas = document.createElement('canvas');
                this._supported = !!(window.THREE && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
            } catch (e) {
                this._supported = false;
            }
        }
        return this._supported;
    },

    load() {
        if (this.loading) return this.loading;
        if (!this.supported) return (this.loading = Promise.reject(new Error('3D graphics are not available')));
        THREE.ColorManagement.legacyMode = false;
        this.loading = new Promise((resolve, reject) => {
            const bytes = Uint8Array.from(atob(window.HORSE_MODEL_GLB), c => c.charCodeAt(0));
            // Without createImageBitmap the loader uses <img>, which also works where fetching blobs is blocked
            const original = window.createImageBitmap;
            window.createImageBitmap = undefined;
            try {
                new THREE.GLTFLoader().parse(bytes.buffer, '', gltf => {
                    this.source = gltf;
                    resolve(gltf);
                }, reject);
            } finally {
                window.createImageBitmap = original;
            }
        });
        return this.loading;
    },

    coatMaterial(source, coat) {
        const material = source.clone();
        const colour = hex => new THREE.Color(hex);
        material.color.set('#ffffff');
        material.roughness = 0.62;
        material.normalScale.setScalar(0.4); // the baked creases are too sharp in sunlight
        if (coat.glow) material.emissive = colour(coat.glow).multiplyScalar(0.12);
        const uniforms = {
            uBody: { value: colour(coat.body) },
            uSecond: { value: colour(coat.second || coat.body) },
            uPoints: { value: coat.points || 0 },
            uPattern: { value: coat.pattern || 0 },
            uSeed: { value: coat.seed || 0 },
            uCover: { value: coat.cover || 0 }
        };
        material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec3 vRest;
                    uniform vec3 uBody, uSecond;
                    uniform float uPoints, uPattern, uSeed, uCover;
                    vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
                    float vn(vec3 p) {
                        vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
                        #define H(o) h3(i + o).x
                        return mix(mix(mix(H(vec3(0,0,0)), H(vec3(1,0,0)), f.x), mix(H(vec3(0,1,0)), H(vec3(1,1,0)), f.x), f.y),
                                   mix(mix(H(vec3(0,0,1)), H(vec3(1,0,1)), f.x), mix(H(vec3(0,1,1)), H(vec3(1,1,1)), f.x), f.y), f.z);
                    }
                    float spots(vec3 p, float size) { // distance to the nearest jittered spot
                        p += 20.; vec3 i = floor(p); float d = 9.;
                        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
                            vec3 c = i + vec3(x, y, z), r = h3(c);
                            d = min(d, distance(p, c + r) / (.6 + .7 * r.x));
                        }
                        return 1. - smoothstep(size - .06, size + .06, d);
                    }`)
                .replace('#include <map_fragment>', `
                    float detail = dot(texture2D(map, vUv).rgb, vec3(.333));
                    vec3 p = vRest;
                    float m = 0.;
                    if (uPattern > .5 && uPattern < 1.5) m = spots(p * 8., .36);
                    else if (uPattern < 2.5 && uPattern > 1.5) m = smoothstep(.0, -.12, p.z + (vn(p * 5.) - .5) * .5) * smoothstep(1.05, 1.2, p.y + (vn(p * 7.) - .5) * .3) * (1. - spots(p * 9., .3));
                    else if (uPattern < 3.5 && uPattern > 2.5) m = spots(p * 17., .24) * smoothstep(.95, 1.25, p.y) * smoothstep(1.35, 1.1, p.z);
                    else if (uPattern < 4.5 && uPattern > 3.5) m = smoothstep(.35, .7, vn(p * 38.) * .6 + vn(p * 9.) * .4) * smoothstep(.7, 1.1, p.y);
                    else if (uPattern < 5.5 && uPattern > 4.5) {
                        float n = vn(p * 2.9 + uSeed) + (vn(p * 9. + uSeed) - .5) * .16;
                        m = smoothstep(.51 + uCover, .53 + uCover, n);
                        m = max(m, smoothstep(.75, .71, p.y + (vn(p * 9.) - .5) * .16)); // white legs
                        m *= 1. - smoothstep(1.42, 1.46, p.z);                          // solid head
                    }
                    else if (uPattern < 6.5 && uPattern > 5.5) m = spots(p * 10., .42) * .75 * smoothstep(.8, 1.2, p.y);
                    else if (uPattern > 6.5) m = max(smoothstep(1.17, 1.13, p.y + (vn(p * 6.) - .5) * .28), smoothstep(1.5, 1.54, p.z));
                    vec3 coat = mix(uBody, uSecond, m);
                    coat = mix(coat, vec3(.012, .010, .009), uPoints * smoothstep(.78, .5, p.y + (vn(p * 8.) - .5) * .1));
                    // pale coats keep less of the dark mottling in the texture
                    float pale = smoothstep(.25, .8, dot(coat, vec3(.333)));
                    diffuseColor.rgb = coat * mix(detail, pow(detail, .45), pale) * 1.15;`);
        };
        return material;
    },

    maneMaterial(source, coat) {
        const material = source.clone();
        material.color.set(coat.mane);
        material.alphaTest = 0.4;
        material.transparent = false;
        material.side = THREE.DoubleSide;
        if (coat.glow) material.emissive = new THREE.Color(coat.glow).multiplyScalar(0.35);
        if (coat.rainbow) {
            material.onBeforeCompile = shader => {
                shader.vertexShader = shader.vertexShader
                    .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
                    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
                    .replace('#include <map_fragment>', `#include <map_fragment>
                        vec3 hue = .55 + .45 * cos(6.283 * (vRest.y * .9 + vRest.z * .6 + vec3(0., .33, .67)));
                        diffuseColor.rgb *= hue * hue;`);
            };
        }
        return material;
    },

    // Build a horse. Call only after load() has finished
    create({ breedId, color, rider = false }) {
        const coat = this.coats[color] || this.coats.bay;
        const model = THREE.SkeletonUtils.clone(this.source.scene);
        const bones = {};
        const done = new Map();
        const dress = {
            Silks: '#1c2747', Sleeves: '#1c2747', Cap: '#15161a', Breeches: '#e9e4d8', Skin: '#b98262', Gloves: '#1a1a1c',
            SaddleCloth: '#f3f0ea', Girth: '#3a2415', Saddle: '#4a2a17', Leather: '#2c1a10'
        };
        model.traverse(node => {
            if (node.isBone) bones[node.name] = node;
            if (!node.isMesh) return;
            node.castShadow = true;
            node.frustumCulled = false;
            const name = node.material.name;
            if (!done.has(name)) {
                let material;
                if (name === 'Coat') material = this.coatMaterial(node.material, coat);
                else if (name === 'ManeTail') material = this.maneMaterial(node.material, coat);
                else {
                    material = node.material.clone();
                    if (dress[name]) material.color.set(dress[name]);
                }
                done.set(name, material);
            }
            const horsePart = ['Coat', 'ManeTail', 'Eye'].includes(name);
            node.visible = horsePart || (rider && name !== 'WhipMat');
            node.material = done.get(name);
        });

        const root = new THREE.Group();
        const tilt = new THREE.Group();
        root.add(tilt);
        tilt.add(model);
        root.updateMatrixWorld(true);

        const extras = {};
        if (rider) extras.reins = this.addReins(model, bones.Head, tilt);
        if (breedId === 'unicorn') this.addHorn(bones.Head);
        if (breedId === 'pegasus') extras.wings = this.addWings(bones.Back);

        const mixer = new THREE.AnimationMixer(model);
        const actions = {};
        this.source.animations.forEach(clip => {
            actions[clip.name] = mixer.clipAction(clip);
        });
        return { root, tilt, model, bones, mixer, actions, ...extras };
    },

    // Replace the model's stiff reins with a pair that runs from the bit to the rider's hands
    addReins(model, head, tilt) {
        const bits = [null, null];
        model.traverse(node => {
            if (!node.isMesh || !/^Reins/.test(node.name) && !/^Reins/.test(node.parent.name)) return;
            node.visible = false;
            const p = node.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) {
                const side = p.getX(i) > 0 ? 0 : 1;
                if (!bits[side] || p.getZ(i) > bits[side].z) bits[side] = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
            }
        });
        const material = new THREE.MeshStandardMaterial({ color: '#2c1a10', roughness: 0.7, side: THREE.DoubleSide });
        return bits.map((bit, side) => {
            const ring = new THREE.Object3D();
            ring.position.copy(bit || new THREE.Vector3(side ? -0.07 : 0.07, 1.72, 1.6));
            ring.updateMatrixWorld(true);
            head.attach(ring);
            const geometry = new THREE.BufferGeometry(), index = [];
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 2 * 3), 3));
            for (let i = 0; i < 12; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
            geometry.setIndex(index);
            const strap = new THREE.Mesh(geometry, material);
            strap.frustumCulled = false;
            strap.castShadow = true;
            tilt.add(strap);
            return { ring, strap };
        });
    },

    // Hang one rein between the bit and a hand
    hangRein({ ring, strap }, tilt, hand) {
        const a = tilt.worldToLocal(new THREE.Vector3().setFromMatrixPosition(ring.matrixWorld)), b = tilt.worldToLocal(hand.clone());
        const position = strap.geometry.attributes.position, side = Math.sign(b.x) || 1;
        for (let i = 0; i <= 12; i++) {
            const t = i / 12, sag = Math.sin(Math.PI * t);
            const x = a.x + (b.x - a.x) * t + side * sag * 0.09, y = a.y + (b.y - a.y) * t - sag * 0.07, z = a.z + (b.z - a.z) * t;
            position.setXYZ(i * 2, x, y + 0.009, z);
            position.setXYZ(i * 2 + 1, x, y - 0.009, z);
        }
        position.needsUpdate = true;
        strap.geometry.computeVertexNormals();
    },

    addHorn(head) {
        const points = [];
        for (let i = 0; i <= 40; i++) {
            const t = i / 40;
            points.push(new THREE.Vector2(0.026 * (1 - t) * (1 + 0.16 * Math.sin(t * 62)) + 0.001, t * 0.42));
        }
        const horn = new THREE.Mesh(
            new THREE.LatheGeometry(points, 16),
            new THREE.MeshStandardMaterial({ color: '#f6e3ae', roughness: 0.25, metalness: 0.35, emissive: '#4a3a14' })
        );
        horn.castShadow = true;
        horn.position.set(0, 2.03, 1.53);
        horn.rotation.x = 0.75;
        horn.updateMatrixWorld(true);
        head.attach(horn);
    },

    addWings(back) {
        const material = new THREE.MeshStandardMaterial({ color: '#f7f5f0', roughness: 0.8, side: THREE.DoubleSide, emissive: '#6d6a64' });
        const feather = (length, width) => {
            const shape = new THREE.Shape();
            shape.moveTo(0, 0);
            shape.quadraticCurveTo(width, length * 0.35, width * 0.75, length * 0.85);
            shape.quadraticCurveTo(width * 0.4, length * 1.04, 0, length);
            shape.quadraticCurveTo(-width * 0.5, length * 0.5, 0, 0);
            return new THREE.ShapeGeometry(shape, 5);
        };
        return [1, -1].map(side => {
            const wing = new THREE.Group();
            [[15, 1.15, 0.1, 0], [13, 0.75, 0.09, 0.012], [11, 0.42, 0.08, 0.024]].forEach(([count, length, width, lift]) => {
                for (let i = 0; i < count; i++) {
                    const t = i / (count - 1);
                    const blade = new THREE.Mesh(feather(length * (0.55 + 0.45 * Math.sin(0.5 + t * 1.9)), width), material);
                    blade.position.set(side * (0.06 + t * 0.62), 0.16 * Math.sin(t * 2.4) + 0.05, -0.02 * t);
                    // Lay each feather flat, pointing backwards and fanning outwards along the wing
                    blade.rotation.order = 'YXZ';
                    blade.rotation.set(-Math.PI / 2 + 0.1, side * -(0.15 + t * 1.05), 0);
                    blade.position.y += lift + i * 0.0015;
                    blade.castShadow = true;
                    wing.add(blade);
                }
            });
            wing.position.set(side * 0.2, 1.72, 0.42);
            wing.rotation.order = 'ZYX';
            wing.rotation.z = side * 0.55;
            wing.updateMatrixWorld(true);
            const pivot = new THREE.Group();
            pivot.position.copy(wing.position);
            pivot.updateMatrixWorld(true);
            pivot.attach(wing);
            back.attach(pivot);
            pivot.userData = { side, rest: pivot.quaternion.clone() };
            return pivot;
        });
    },

    // Portrait as an image URL, or null if it is not ready yet. kind: 'head' or 'body'
    photo(breedId, color, kind = 'head') {
        const key = `${breedId}|${color}|${kind}`;
        if (!this.photos[key] && this.supported && !this.queue.includes(key)) {
            this.queue.push(key);
            this.workQueue();
        }
        return this.photos[key] || null;
    },

    // Take queued portraits one at a time, so a page full of horses never freezes the game
    workQueue() {
        if (this.working || !this.source || !this.queue.length) return;
        this.working = true;
        setTimeout(() => {
            const key = this.queue[0];
            const [breedId, color, kind] = key.split('|');
            this.photos[key] = this.takePhoto(breedId, color, kind);
            this.queue.shift();
            document.querySelectorAll(`.horse-photo-wait[data-key="${key}"]`).forEach(el => {
                el.outerHTML = this.photoTag(breedId, color, kind);
            });
            this.working = false;
            this.workQueue();
        }, 16);
    },

    takePhoto(breedId, color, kind) {

        if (!this.photoRig) {
            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setSize(320, 320, false);
            renderer.outputEncoding = THREE.sRGBEncoding;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            const scene = new THREE.Scene();
            scene.add(new THREE.HemisphereLight('#eaf4ff', '#8a7a5c', 1.1));
            const sun = new THREE.DirectionalLight('#fff3df', 2.6);
            sun.position.set(3, 4, 3);
            scene.add(sun);
            this.photoRig = { renderer, scene, camera: new THREE.PerspectiveCamera(20, 1, 0.1, 50) };
        }
        const { renderer, scene, camera } = this.photoRig;
        const horse = this.create({ breedId, color });
        horse.actions.idle.play();
        horse.mixer.setTime(0.4);
        if (kind === 'head') {
            horse.root.rotation.y = 0.85;
            camera.position.set(1.02, 2.05, 4.6);
            camera.lookAt(0.98, 1.86, 0);
        } else {
            horse.root.rotation.y = 1.2;
            camera.position.set(0.1, 1.8, 9.4);
            camera.lookAt(0.12, 1.16, 0);
        }
        scene.add(horse.root);
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        scene.remove(horse.root);
        horse.model.traverse(node => node.isMesh && node.material.dispose());
        return url;
    },

    // HTML that shows a portrait, or the emoji until the model is ready
    photoTag(breedId, color, kind = 'head') {
        const breed = HORSE_BREEDS[breedId];
        const coat = color || breed.colors[0];
        const url = this.photo(breedId, coat, kind);
        return url
            ? `<img class="horse-photo" src="${url}" alt="${breed.name}">`
            : `<span class="horse-photo-wait" data-key="${breedId}|${coat}|${kind}">${breed.emoji}</span>`;
    },

    init() {
        this.load().then(() => this.workQueue())
            .catch(error => console.warn('3D horses unavailable:', error.message));
    }
};
