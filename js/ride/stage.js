/**
 * Star Ranch - The Stage
 * One 3D scene, camera and canvas, shared by walking round the ranch and riding
 */

const Stage = {
    ready: false,
    loading: null,

    // Fetch everything and build the world once. onProgress gets 0 to 1
    load(onProgress = () => {}) {
        this.onProgress = onProgress;
        if (this.loading) return this.loading;
        this.loading = this.setUp().catch(error => {
            this.loading = null;
            throw error;
        });
        return this.loading;
    },

    async setUp() {
        if (!Horse3D.supported) throw new Error('3D graphics are not available');
        const steps = ['scenery-textures', 'trees', 'scenery-models', 'people-moves', 'animals'];
        let done = 0;
        const tick = () => this.onProgress(++done / (steps.length + 4));
        await Promise.all([...steps.map(name => Assets.load(name).then(tick)), Horse3D.load().then(tick)]);
        await RideWorld.load();
        tick();
        await People.load();
        tick();
        await new Promise(resolve => setTimeout(resolve, 30)); // let the progress bar paint
        this.build();
        tick();
        this.ready = true;
    },

    build() {
        const low = this.low = isMobile() || (window.matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 1100);
        const canvas = document.createElement('canvas');
        canvas.id = 'stage-canvas';
        this.canvas = canvas;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.96;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.4 : 2));
        this.renderer = renderer;
        this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1700);
        this.scene = RideWorld.build(renderer, low);
        window.addEventListener('resize', () => this.resize());
    },

    // Show the picture inside this element
    attach(parent) {
        if (this.canvas.parentElement !== parent) parent.prepend(this.canvas);
        this.resize();
    },

    resize() {
        const parent = this.canvas.parentElement;
        if (!parent || !parent.clientWidth) return;
        const w = parent.clientWidth, h = parent.clientHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.fov = w < h ? 64 : 52;
        this.camera.updateProjectionMatrix();
    },

    render() {
        this.renderer.render(this.scene, this.camera);
    },

    // Lower the resolution and the detail step by step if this device cannot keep up
    keepSmooth(ms) {
        if (document.hidden || ms > 500) return;
        this.frames = (this.frames || 0) + 1;
        this.frameTotal = (this.frameTotal || 0) + ms;
        if (this.frames < 60) return;
        const average = this.frameTotal / this.frames, ratio = this.renderer.getPixelRatio();
        this.frames = this.frameTotal = 0;
        if (average > 26 && RideWorld.lawn[0].instanceCount > 3000) RideWorld.thin();
        if (average > 26 && ratio > 0.6) {
            this.renderer.setPixelRatio(Math.max(0.6, ratio * 0.8));
            this.resize();
        }
    }
};
