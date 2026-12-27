/**
 * Star Ranch - 3D Assets
 * Loads the big model and texture files only when the 3D world needs them.
 * They are script files, so the game also works when opened straight from disk
 */

const Assets = {
    data: {},
    waiting: {},
    pictures: {},
    models: {},

    // Called by each file in js/assets
    add(name, data) {
        this.data[name] = data;
    },

    load(name) {
        if (!this.waiting[name]) {
            this.waiting[name] = new Promise((resolve, reject) => {
                if (this.data[name]) return resolve(this.data[name]);
                const script = document.createElement('script');
                script.src = `js/assets/${name}.js`;
                script.onload = () => this.data[name] ? resolve(this.data[name]) : reject(new Error(`${name} is empty`));
                script.onerror = () => {
                    delete this.waiting[name]; // allow another try
                    reject(new Error(`${name} could not be loaded`));
                };
                document.head.appendChild(script);
            });
        }
        return this.waiting[name];
    },

    // Decode every scenery picture once
    async loadPictures() {
        const urls = await this.load('scenery-textures');
        await Promise.all(Object.entries(urls).map(([name, url]) => new Promise((resolve, reject) => {
            if (this.pictures[name]) return resolve();
            const image = new Image();
            image.onload = () => { this.pictures[name] = image; resolve(); };
            image.onerror = () => reject(new Error(`Picture ${name} failed`));
            image.src = url;
        })));
    },

    texture(name, { colour = !name.endsWith('_n'), repeat = true } = {}) {
        const key = `${name}|${colour}|${repeat}`;
        this.textures = this.textures || {};
        if (!this.textures[key]) {
            const texture = new THREE.Texture(this.pictures[name]);
            if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
            if (colour) texture.encoding = THREE.sRGBEncoding;
            texture.anisotropy = 8;
            texture.needsUpdate = true;
            this.textures[key] = texture;
        }
        return this.textures[key];
    },

    // Turn base64 GLB data into a three.js model
    parse(base64) {
        return new Promise((resolve, reject) => {
            const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
            // Without createImageBitmap the loader uses <img>, which also works where fetching blobs is blocked
            const original = window.createImageBitmap;
            window.createImageBitmap = undefined;
            try {
                new THREE.GLTFLoader().parse(bytes.buffer, '', resolve, reject);
            } finally {
                window.createImageBitmap = original;
            }
        });
    },

    // One model out of a file: a file holds either a single model or several by name
    model(file, name) {
        const key = `${file}/${name || ''}`;
        if (!this.models[key]) {
            this.models[key] = this.load(file).then(data => this.parse(name ? data[name] : data));
        }
        return this.models[key];
    },

    // Geometry packed as small whole numbers by the tree exporter
    unpack(part) {
        const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer;
        const geometry = new THREE.BufferGeometry();
        const pos = Float32Array.from(new Int16Array(bytes(part.pos)), v => v / 32767 * part.scale);
        const uv = Float32Array.from(new Int16Array(bytes(part.uv)), v => v / 32767 * part.uvScale);
        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        const packed = new Int8Array(bytes(part.nor)), normals = new Float32Array(packed.length / 4 * 3);
        for (let i = 0; i < packed.length / 4; i++) {
            for (let k = 0; k < 3; k++) normals[i * 3 + k] = packed[i * 4 + k] / 127;
        }
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geometry.setIndex(new THREE.BufferAttribute(part.wide ? new Uint32Array(bytes(part.idx)) : new Uint16Array(bytes(part.idx)), 1));
        return geometry;
    }
};
