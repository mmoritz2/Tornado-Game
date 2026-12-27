/**
 * Star Ranch - Riding
 * Ride your own horse: numbered show jumping courses, or a free ride in the countryside
 */

const RIDE_COURSES = {
    novice: { name: 'Novice Cup', height: 0.7, unlockLevel: 1, coins: 150, xp: 50, energy: 10, guide: true },
    intermediate: { name: 'Meadow Classic', height: 0.95, unlockLevel: 4, coins: 400, xp: 120, energy: 12, guide: true },
    advanced: { name: 'Star Grand Prix', height: 1.2, unlockLevel: 8, coins: 1000, xp: 300, energy: 15, guide: false }
};

const RIDE_GAITS = ['Halt', 'Walk', 'Trot', 'Canter', 'Gallop'];

const Ride = {
    active: false,
    paused: false,
    keys: {},
    selectedHorse: null,

    // ---------------------------------------------------------------- setup

    init() {
        const screen = document.createElement('div');
        screen.id = 'ride-screen';
        screen.className = 'hidden';
        screen.innerHTML = `
            <canvas id="ride-canvas"></canvas>
            <div id="ride-loading">Saddling up...</div>
            <div id="ride-top">
                <button id="ride-exit" class="ride-chip" aria-label="Leave ride">✕ Leave</button>
                <div class="ride-stats">
                    <div class="ride-chip"><small id="ride-count-label">Jump</small><b id="ride-count">1/8</b></div>
                    <div class="ride-chip"><small>Time</small><b id="ride-time">0.0</b></div>
                    <div class="ride-chip" id="ride-faults-chip"><small>Faults</small><b id="ride-faults">0</b></div>
                </div>
                <button id="ride-view" class="ride-chip" aria-label="Change camera view">View</button>
            </div>
            <canvas id="ride-map" width="260" height="180"></canvas>
            <div id="ride-message" aria-live="polite"></div>
            <div id="ride-pace">
                <span id="ride-gait">Halt</span>
                <div class="ride-pips"><i></i><i></i><i></i><i></i></div>
                <div class="ride-stamina"><i id="ride-stamina"></i></div>
            </div>
            <div class="ride-pad ride-pad-left">
                <button data-ride="left" aria-label="Turn left">◀</button>
                <button data-ride="right" aria-label="Turn right">▶</button>
            </div>
            <div class="ride-pad ride-pad-right">
                <button data-ride="slower" class="small">Slower</button>
                <button data-ride="faster" class="small">Faster</button>
                <button data-ride="jump" class="jump">Jump</button>
            </div>`;
        document.getElementById('game-container').appendChild(screen);
        this.screen = screen;
        this.ui = {};
        ['loading', 'count', 'count-label', 'time', 'faults', 'faults-chip', 'message', 'gait', 'stamina', 'map', 'canvas']
            .forEach(id => { this.ui[id] = document.getElementById(`ride-${id}`); });
        this.pips = screen.querySelectorAll('.ride-pips i');
        this.jumpButton = screen.querySelector('[data-ride=jump]');

        screen.querySelector('#ride-exit').addEventListener('click', () => this.askToLeave());
        screen.querySelector('#ride-view').addEventListener('click', () => this.nextView());
        screen.querySelectorAll('[data-ride]').forEach(button => {
            const name = button.dataset.ride;
            button.addEventListener('pointerdown', e => {
                e.preventDefault();
                button.setPointerCapture?.(e.pointerId);
                this.press(name);
            });
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, () => this.release(name)));
        });
        screen.addEventListener('contextmenu', e => e.preventDefault());

        const map = {
            ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
            ArrowUp: 'faster', KeyW: 'faster', ArrowDown: 'slower', KeyS: 'slower', Space: 'jump'
        };
        window.addEventListener('keydown', e => {
            if (!this.active || ModalManager.isOpen) return;
            if (e.code === 'Escape') { this.askToLeave(); return; }
            if (e.code === 'KeyC' && !e.repeat) this.nextView();
            if (!map[e.code]) return;
            e.preventDefault();
            if (!e.repeat) this.press(map[e.code]);
        });
        window.addEventListener('keyup', e => map[e.code] && this.release(map[e.code]));
        window.addEventListener('blur', () => { this.keys = {}; });
        window.addEventListener('resize', () => this.active && this.resize());
    },

    press(name) {
        if (!this.active || this.paused || this.finished) return;
        this.keys[name] = true;
        if (name === 'faster') this.gear = Math.min(4, this.gear + 1);
        if (name === 'slower') this.gear = Math.max(0, this.gear - 1);
        if (name === 'jump') this.takeOff();
    },

    release(name) {
        this.keys[name] = false;
    },

    // Why this horse cannot enter, or null
    blocked(horse, courseId) {
        if (horse.isTraining) return `${horse.name} is busy training`;
        if (horse.isSick) return `${horse.name} is sick and needs medicine`;
        const course = RIDE_COURSES[courseId];
        if (!course) return null;
        if (Game.state.player.level < course.unlockLevel) return `Unlocks at level ${course.unlockLevel}`;
        if (horse.needs.energy < course.energy) return `${horse.name} is too tired (needs ${course.energy} energy)`;
        return null;
    },

    async start(horse, courseId) {
        const reason = this.blocked(horse, courseId);
        if (reason) {
            NotificationSystem.warning('Not right now', reason);
            return;
        }
        if (this.active) return;
        this.active = true;
        this.paused = true;
        this.horse = horse;
        this.courseId = courseId;
        this.course = RIDE_COURSES[courseId] || null;
        horse.isResting = false;
        this.screen.classList.remove('hidden');
        this.ui.loading.classList.remove('hidden');
        this.startAudio();

        try {
            await Horse3D.load();
            await new Promise(resolve => setTimeout(resolve, 30)); // let the loading text paint
            if (!this.active) return;
            this.setUpScene();
        } catch (error) {
            console.error('Ride failed to start:', error);
            this.leave();
            NotificationSystem.error('Riding is unavailable', 'This browser could not start 3D graphics');
            return;
        }
        this.ui.loading.classList.add('hidden');
        this.paused = false;
        this.lastFrame = performance.now();
        const loop = now => {
            if (!this.active) return;
            const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
            this.keepSmooth(now - this.lastFrame);
            this.lastFrame = now;
            if (!this.paused && !ModalManager.isOpen && !document.hidden) this.update(dt);
            this.draw();
            requestAnimationFrame(loop);
        };
        if (!this.manual) requestAnimationFrame(loop);
        this.say(this.course ? 'Follow the numbers. Speed up to a canter!' : 'Find the 12 golden horseshoes!', 4);
    },

    setUpScene() {
        const lowPower = isMobile();
        if (!this.renderer) {
            this.renderer = new THREE.WebGLRenderer({ canvas: this.ui.canvas, antialias: true, powerPreference: 'high-performance' });
            this.renderer.outputEncoding = THREE.sRGBEncoding;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 0.92;
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
            this.scene = RideWorld.build(lowPower);
            this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1200);
            this.addMarkers();
        }
        if (this.mount) this.scene.remove(this.mount.root);
        this.mount = Horse3D.create({ breedId: this.horse.breedId, color: this.horse.color, rider: true });
        Object.values(this.mount.actions).forEach(action => action.play().setEffectiveWeight(0));
        this.scene.add(this.mount.root);
        this.weights = { idle: 1, walk: 0, trot: 0, canter: 0, gallop: 0 };

        const stats = this.horse.getEffectiveStats();
        this.speeds = [0, 1.7, 3.8, 6 + stats.speed * 0.008, 8.4 + stats.speed * 0.036];
        this.jumpPower = 0.95 + stats.jumping * 0.0075;
        this.turnSkill = 0.85 + stats.dressage * 0.003;
        this.staminaDrain = 10 / (0.5 + stats.stamina / 100);

        Object.assign(this, {
            gear: 0, speed: 0, turn: 0, phase: 0, clock: 0, time: 0, faults: 0, refusals: 0, knocked: 0, next: 0,
            stamina: 100, air: null, landing: 0, started: false, finished: false, found: 0, messageTime: 0, view: this.view || 0,
            beat: -1, pitch: 0
        });
        this.keys = {};
        this.showRider();
        this.buildCourse();
        this.position = this.course ? new THREE.Vector3(-38, 0, 21) : new THREE.Vector3(4, 0, 46);
        this.heading = this.course ? Math.PI / 2 : 0.5;
        this.position.y = RideWorld.height(this.position.x, this.position.z);
        this.cameraAt = null;
        RideWorld.gate.visible = !!this.course;
        this.ui['count-label'].textContent = this.course ? 'Jump' : 'Found';
        this.ui['faults-chip'].style.display = this.course ? '' : 'none';
        this.resize();
        this.update(0);
    },

    buildCourse() {
        (this.jumps || []).forEach(jump => this.scene.remove(jump.group));
        (this.shoes || []).forEach(shoe => this.scene.remove(shoe));
        const E = Math.PI / 2;
        const h = this.course ? this.course.height : 0.7;
        const layout = [
            [-16, 21, E, 'cross'], [10, 21, E, 'vertical'], [34, 1, Math.PI, 'vertical'], [12, -20, -E, 'oxer'],
            [-14, -20, -E, 'wall'], [-18, -2, E, 'vertical'], [8, -2, E, 'oxer'], [-2, 10, -E, 'vertical']
        ];
        this.jumps = layout.map(([x, z, angle, style], i) => RideWorld.jump({
            x, z, angle, style, number: i + 1, height: h * (i === 0 ? 0.85 : 1)
        }));
        if (!this.course) {
            [[25, 70, 0.6], [78, 38, 1.7], [82, -45, 2.6], [10, -88, -1.5], [-75, -50, -0.7], [-88, 15, 0.2]].forEach(([x, z, angle]) =>
                this.jumps.push(RideWorld.jump({ x, z, angle, style: 'log', height: 0.65 })));
        }
        this.jumps.forEach(jump => this.scene.add(jump.group));

        this.shoes = [];
        if (!this.course) {
            const gold = new THREE.MeshStandardMaterial({ color: '#ffc93c', roughness: 0.25, metalness: 0.6, emissive: '#6b4a00' });
            const shape = new THREE.TorusGeometry(0.42, 0.09, 8, 24, Math.PI * 1.55).rotateZ(-Math.PI * 1.275 + Math.PI);
            const rnd = RideWorld.random(Math.floor(Math.random() * 1e9));
            while (this.shoes.length < 12) {
                const a = (this.shoes.length + rnd() * 0.7) / 12 * Math.PI * 2, r = 64 + rnd() * 80;
                const x = Math.cos(a) * r, z = Math.sin(a) * r;
                if (this.obstacleAt(x, z, 2)) continue;
                const shoe = new THREE.Mesh(shape, gold);
                shoe.position.set(x, RideWorld.height(x, z) + 1.5, z);
                shoe.castShadow = true;
                this.scene.add(shoe);
                this.shoes.push(shoe);
            }
        }

        if (this.course) {
            let path = 22;
            for (let i = 1; i < layout.length; i++) path += Math.hypot(layout[i][0] - layout[i - 1][0], layout[i][1] - layout[i - 1][1]);
            this.timeAllowed = Math.round(path * 1.55 / 5.6);
        }
    },

    addMarkers() {
        this.arrow = new THREE.Mesh(
            new THREE.ConeGeometry(0.42, 0.85, 4).rotateX(Math.PI),
            new THREE.MeshStandardMaterial({ color: '#ffc93c', emissive: '#a86f00', roughness: 0.4 })
        );
        this.zone = new THREE.Mesh(
            new THREE.PlaneGeometry(3.4, 1).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false })
        );
        this.scene.add(this.arrow, this.zone);

        const puff = RideWorld.texture(64, (ctx, s) => {
            const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(235,218,185,.9)');
            g.addColorStop(1, 'rgba(235,218,185,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        });
        this.dust = Array.from({ length: 28 }, () => {
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false }));
            sprite.userData.life = 0;
            this.scene.add(sprite);
            return sprite;
        });
        this.dustNext = 0;
    },

    // Lower the resolution step by step if this device cannot keep up
    keepSmooth(ms) {
        if (document.hidden || ms > 500) return;
        this.frames = (this.frames || 0) + 1;
        this.frameTotal = (this.frameTotal || 0) + ms;
        if (this.frames < 60) return;
        const average = this.frameTotal / this.frames, ratio = this.renderer.getPixelRatio();
        this.frames = this.frameTotal = 0;
        if (average > 26 && ratio > 0.6) {
            this.renderer.setPixelRatio(Math.max(0.6, ratio * 0.8));
            this.resize();
        }
    },

    resize() {
        const w = this.screen.clientWidth, h = this.screen.clientHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.fov = w < h ? 66 : 52;
        this.camera.updateProjectionMatrix();
    },

    // ---------------------------------------------------------------- riding

    forward() {
        return { x: Math.sin(this.heading), z: Math.cos(this.heading) };
    },

    flightTime(power) {
        return 0.66 + 0.16 * power;
    },

    // Power of a jump taken right now
    power() {
        return this.jumpPower * (this.speed < 5 ? 0.8 : 1);
    },

    takeOff() {
        if (this.air) return;
        if (this.speed < 3) {
            this.say('Too slow to jump. Speed up first!', 1.6);
            return;
        }
        const power = this.power();
        this.air = { t: 0, power, length: this.flightTime(power) };
        this.sound('push');
    },

    // Height of the horse above the ground
    lift() {
        if (!this.air) return 0;
        const f = this.air.t / this.air.length;
        return 4 * this.air.power * f * (1 - f);
    },

    // Position relative to a jump: along its approach direction, and sideways
    local(jump, x, z) {
        const dx = x - jump.x, dz = z - jump.z, s = Math.sin(jump.angle), c = Math.cos(jump.angle);
        return { along: dx * s + dz * c - jump.depth / 2, side: dx * c - dz * s };
    },

    obstacleAt(x, z, margin) {
        if (Math.hypot(x - RideWorld.barn.x, z - RideWorld.barn.z) < RideWorld.barn.r + margin) return RideWorld.barn;
        return RideWorld.trees.find(t => Math.abs(t.x - x) < 3 && Math.abs(t.z - z) < 3 && Math.hypot(t.x - x, t.z - z) < 0.5 + margin);
    },

    update(dt) {
        this.clock += dt;
        RideWorld.time.value += dt;
        if (this.started && !this.finished) this.time += dt;

        // Pace
        if (this.gear === 4 && !this.air) {
            this.stamina = Math.max(0, this.stamina - this.staminaDrain * dt);
            if (this.stamina === 0) {
                this.gear = 3;
                this.say(`${this.horse.name} needs a breather`, 1.8);
            }
        } else {
            this.stamina = Math.min(100, this.stamina + 5 * dt);
        }
        if (!this.air) {
            const target = this.speeds[this.gear];
            const rate = target > this.speed ? 3.4 : 5.5;
            this.speed += clamp(target - this.speed, -rate * dt, rate * dt);
        }

        // Steering
        const steer = (this.keys.left ? 1 : 0) - (this.keys.right ? 1 : 0);
        this.turn += (steer - this.turn) * Math.min(1, dt * 7);
        const agility = this.air ? 0.25 : 1.75 - 0.075 * this.speed;
        const moving = clamp(this.speed / 1.2, 0, 1) || (steer ? 0.5 : 0); // can turn on the spot
        this.heading += this.turn * agility * this.turnSkill * moving * dt;

        this.move(dt);

        if (this.air) {
            this.air.t += dt;
            if (this.air.t >= this.air.length) {
                this.air = null;
                this.landing = 1;
                this.sound('land');
                for (let i = 0; i < 6; i++) this.kickDust(1.4);
                if (this.finished && !this.resultShown) this.finishSoon();
            }
        }
        this.landing = Math.max(0, this.landing - dt * 3.5);
        this.position.y = RideWorld.height(this.position.x, this.position.z) + this.lift();

        if (this.course && !this.started && this.speed > 0.4) this.started = true;
        if (!this.course) {
            this.started = true;
            this.collectShoes(dt);
        }
        this.dropRails(dt);
        this.animate(dt);
        this.updateMarkers();
        this.updateDust(dt);
        this.updateCamera(dt);
        this.updateHud(dt);
    },

    move(dt) {
        const f = this.forward();
        const from = { x: this.position.x, z: this.position.z };
        const step = this.speed * dt;
        let x = from.x + f.x * step, z = from.z + f.z * step;

        // Jumps
        for (const jump of this.jumps) {
            const a = this.local(jump, from.x, from.z), b = this.local(jump, x, z);
            if (Math.abs(b.side) > jump.wide / 2 + 0.9 || Math.abs(b.along) > 9) continue;
            const reach = 1.5 + jump.depth / 2;
            if (!this.air) {
                const towards = Math.sign(-a.along) * (b.along - a.along);
                if (towards > 0 && Math.abs(b.along) < reach && Math.abs(a.along) >= Math.abs(b.along)) {
                    this.refuse(jump, a);
                    return;
                }
            } else if (a.along * b.along <= 0 && a.along !== b.along) {
                this.cross(jump, a.along < 0);
            }
        }

        // Arena rail: solid from both sides except at the open gate
        const { x: ax, z: az } = RideWorld.ARENA, pad = 0.9;
        const inside = Math.abs(from.x) < ax && Math.abs(from.z) < az;
        const atGate = !this.course && Math.abs(x - RideWorld.GATE.x) < RideWorld.GATE.half - 0.6 && z > 0;
        if (inside) {
            x = clamp(x, -ax + pad, ax - pad);
            z = clamp(z, -az + pad, atGate ? Infinity : az - pad);
        } else if (Math.abs(x) < ax + pad && Math.abs(z) < az + pad && !atGate) {
            if (Math.abs(from.x) >= ax + pad) x = Math.sign(from.x) * (ax + pad);
            else z = Math.sign(from.z) * (az + pad);
        }

        // Trees and barn
        const hit = this.obstacleAt(x, z, 0.7);
        if (hit) {
            const r = (hit.r || 0.5) + 0.7, d = Math.hypot(x - hit.x, z - hit.z) || 1;
            x = hit.x + (x - hit.x) / d * r;
            z = hit.z + (z - hit.z) / d * r;
        }

        // Edge of the world
        const out = Math.hypot(x, z);
        if (out > RideWorld.EDGE) {
            x *= RideWorld.EDGE / out;
            z *= RideWorld.EDGE / out;
        }

        // Rubbing along something slows the horse down
        const travelled = Math.hypot(x - from.x, z - from.z);
        if (step > 0 && travelled < step * 0.6 && !this.air) this.speed = Math.max(1, this.speed - 14 * dt);
        this.position.x = x;
        this.position.z = z;
    },

    refuse(jump, at) {
        const side = Math.sign(at.along) || -1;
        const back = 5.5;
        this.position.x += Math.sin(jump.angle) * side * back;
        this.position.z += Math.cos(jump.angle) * side * back;
        this.gear = 0;
        this.speed = 0;
        this.turn = 0;
        this.sound('snort');
        if (this.course && !this.finished && jump.number === this.next + 1) {
            this.faults += 4;
            this.refusals++;
            this.say('Refusal! +4 faults. Press Jump just before the fence', 2.6);
        } else {
            this.say('Press Jump to clear it', 1.8);
        }
    },

    cross(jump, rightWay) {
        const fraction = this.air.t / this.air.length;
        const clear = this.lift() + 0.32 >= jump.height || jump.fallen;
        const isNext = this.course && !this.finished && jump.number === this.next + 1;
        if (!clear && jump.rails.length) {
            jump.fallen = { v: 0.6, dir: rightWay ? 1 : -1 };
            this.sound('knock');
        }
        if (!isNext) {
            if (this.course && !this.finished) this.say(`Jump ${this.next + 1} is next`, 1.6);
            else if (clear) this.say('Lovely jump!', 1);
            return;
        }
        if (!rightWay) {
            this.say('Wrong way! Jump it from the other side', 2.2);
            return;
        }
        this.next++;
        if (!clear) {
            this.faults += 4;
            this.knocked++;
            this.say('Rail down! +4 faults', 1.6);
        } else {
            const perfect = Math.abs(fraction - 0.5) < 0.12;
            this.say(perfect ? 'Perfect!' : 'Clear!', 1.1);
            this.sound(perfect ? 'perfect' : 'clear');
        }
        if (this.next === 8) this.finished = true;
    },

    collectShoes(dt) {
        this.shoes = this.shoes.filter(shoe => {
            shoe.rotation.y += dt * 2;
            if (Math.hypot(shoe.position.x - this.position.x, shoe.position.z - this.position.z) > 2.1) return true;
            this.scene.remove(shoe);
            this.found++;
            this.sound('perfect');
            this.say(`Horseshoe ${this.found} of 12`, 1.2);
            if (this.found === 12) {
                this.finished = true;
                this.finishSoon();
            }
            return false;
        });
    },

    dropRails(dt) {
        this.jumps.forEach(jump => {
            if (!jump.fallen || jump.fallen.done) return;
            const rail = jump.rails[0];
            jump.fallen.v -= 9.8 * dt;
            rail.position.y += jump.fallen.v * dt;
            rail.position.z += jump.fallen.dir * 1.4 * dt;
            rail.rotation.y += 0.5 * dt;
            if (rail.position.y < 0.07) {
                rail.position.y = 0.07;
                jump.fallen.done = true;
            }
        });
    },

    // ---------------------------------------------------------------- animation

    STRIDES: { walk: 1.8, trot: 2.8, canter: 4.2, gallop: 6.6 },

    animate(dt) {
        const { root, tilt, actions, mixer, bones } = this.mount;
        const v = this.speed;
        const gait = this.air ? 'idle' : v < 0.25 ? 'idle' : v < 2.6 ? 'walk' : v < 4.9 ? 'trot' : v < 7.7 ? 'canter' : 'gallop';
        const blend = Math.min(1, dt * (this.air ? 13 : 8));
        let stride = 0, moving = 0, total = 0;
        Object.keys(this.weights).forEach(name => {
            this.weights[name] += ((name === gait ? 1 : 0) - this.weights[name]) * blend;
            total += this.weights[name];
            if (this.STRIDES[name]) {
                stride += this.STRIDES[name] * this.weights[name];
                moving += this.weights[name];
            }
        });
        const previous = this.phase;
        if (moving > 0.05 && !this.air) this.phase += v * dt / (stride / moving);
        Object.entries(this.weights).forEach(([name, weight]) => {
            const action = actions[name], length = action.getClip().duration;
            action.setEffectiveWeight(weight / total);
            action.time = ((name === 'idle' ? this.clock / length : this.phase) % 1) * length;
        });
        mixer.update(0);
        if (!this.air && gait !== 'idle') this.hoofbeats(gait, previous, this.phase);

        // Body follows the arc of a jump, and the slope of the ground
        const f = this.forward(), p = this.position;
        let pitch = 0;
        if (this.air) {
            const t = this.air.t / this.air.length;
            pitch = -0.42 * Math.cos(t * Math.PI);
            this.poseJump(bones, t);
        } else {
            pitch = Math.atan2(RideWorld.height(p.x - f.x, p.z - f.z) - RideWorld.height(p.x + f.x, p.z + f.z), 2) + this.landing * 0.07;
        }
        this.pitch += (pitch - this.pitch) * Math.min(1, dt * 16);
        root.position.copy(p);
        root.rotation.y = this.heading;
        tilt.rotation.x = this.pitch;
        tilt.rotation.z = -this.turn * Math.min(1, v / 8) * 0.13;
        tilt.position.y = 0.0;

        // Look into the turn
        this.bend(bones.Neck, 'y', this.turn * 0.16);
        this.bend(bones.Head, 'y', this.turn * 0.12);

        if (this.mount.wings) {
            const beat = this.air ? Math.sin(this.air.t / this.air.length * Math.PI * 2) * 0.7 : Math.sin(this.clock * 2) * 0.06 - 0.12;
            this.mount.wings.forEach(wing => {
                wing.quaternion.copy(wing.userData.rest);
                this.bend(wing, 'z', wing.userData.side * beat);
            });
        }
    },

    // Rotate a bone about one of the horse's own axes (x = sideways, y = up, z = forwards)
    bend(bone, axis, angle) {
        if (!bone || !angle) return;
        const world = this._parent || (this._parent = new THREE.Quaternion());
        const model = this._model || (this._model = new THREE.Quaternion());
        const turn = this._turn || (this._turn = new THREE.Quaternion());
        const line = this._line || (this._line = new THREE.Vector3());
        bone.parent.getWorldQuaternion(world);
        this.mount.model.getWorldQuaternion(model);
        line.set(+(axis === 'x'), +(axis === 'y'), +(axis === 'z')).applyQuaternion(model).applyQuaternion(world.invert());
        bone.quaternion.premultiply(turn.setFromAxisAngle(line, angle));
    },

    poseJump(bones, t) {
        const tuck = Math.sin(Math.PI * clamp(t * 1.25, 0, 1));      // front legs fold first
        const reach = clamp((t - 0.6) / 0.4, 0, 1);                  // then stretch for landing
        const push = clamp(1 - t / 0.35, 0, 1);                      // hind legs drive off the ground
        const trail = Math.sin(Math.PI * clamp((t - 0.2) / 0.8, 0, 1)); // and fold up behind
        ['L', 'R'].forEach((side, i) => {
            const d = i * 0.12;
            this.bend(bones[`FrontShoulder_${side}`], 'x', -(0.75 - d) * tuck - 0.45 * reach);
            this.bend(bones[`FrontForearm_${side}`], 'x', -(0.35 + d) * tuck);
            this.bend(bones[`FrontCannon_${side}`], 'x', (1.75 - d) * tuck);
            this.bend(bones[`HindThigh_${side}`], 'x', 0.75 * push - 0.15 * trail);
            this.bend(bones[`HindGaskin_${side}`], 'x', 0.1 * push + (0.85 + d) * trail);
            this.bend(bones[`HindCannon_${side}`], 'x', 0.1 * push + (0.3 + d) * trail);
        });
        this.bend(bones.Neck, 'x', 0.22 * Math.sin(Math.PI * t));
        this.bend(bones.TailBase, 'x', 0.5 * Math.sin(Math.PI * t));
    },

    kickDust(size) {
        const puff = this.dust[this.dustNext++ % this.dust.length];
        const f = this.forward();
        const back = -0.8 + Math.random() * 1.2;
        puff.position.set(
            this.position.x + f.x * back + (Math.random() - 0.5) * 0.7,
            RideWorld.height(this.position.x, this.position.z) + 0.12,
            this.position.z + f.z * back + (Math.random() - 0.5) * 0.7
        );
        puff.userData.life = 1;
        puff.userData.size = size;
    },

    updateDust(dt) {
        const onSand = Math.abs(this.position.x) < RideWorld.ARENA.x && Math.abs(this.position.z) < RideWorld.ARENA.z;
        this.dust.forEach(puff => {
            if (puff.userData.life <= 0) return;
            puff.userData.life -= dt * 1.5;
            const life = Math.max(0, puff.userData.life);
            puff.scale.setScalar(puff.userData.size * (1.5 - life));
            puff.position.y += dt * 0.35;
            puff.material.opacity = life * (onSand ? 0.34 : 0.1);
        });
    },

    // ---------------------------------------------------------------- guides, camera, HUD

    updateMarkers() {
        const jump = this.course && this.jumps[this.next];
        this.arrow.visible = !!jump;
        this.zone.visible = !!jump && this.course.guide;
        this.ready = false;
        if (!jump) return;
        this.arrow.position.set(jump.x, jump.ground + jump.height + 2 + Math.sin(this.clock * 3) * 0.15, jump.z);
        this.arrow.rotation.y = this.clock * 1.5;

        // Best take-off spot: the top of the arc comes exactly over the rails
        const pace = Math.max(this.speed, 4);
        const power = this.jumpPower * (pace < 5 ? 0.8 : 1);
        const ideal = pace * this.flightTime(power) / 2;
        const s = Math.sin(jump.angle), c = Math.cos(jump.angle), at = jump.depth / 2 - ideal;
        this.zone.position.set(jump.x + s * at, jump.ground + 0.03, jump.z + c * at);
        this.zone.rotation.y = jump.angle;
        const here = this.local(jump, this.position.x, this.position.z);
        const spare = ideal * Math.sqrt(Math.max(0, 1 - (jump.height - 0.32) / power)) * 0.8;
        this.zone.scale.z = Math.max(0.6, spare * 2);
        this.ready = !this.air && this.speed >= 3 && Math.abs(here.along + ideal) < spare && Math.abs(here.side) < jump.wide / 2 && Math.cos(this.heading - jump.angle) > 0.6;
        this.zone.material.color.set(this.ready ? '#3ddc6d' : '#ffffff');
        this.zone.material.opacity = this.ready ? 0.75 : 0.35;
    },

    nextView() {
        this.view = ((this.view || 0) + 1) % 3;
        this.cameraAt = null;
        this.showRider();
    },

    // In the rider's-eye view the rider would block the camera
    showRider() {
        this.mount.model.traverse(node => {
            if (node.isMesh && /^(Silks|Sleeves|Cap|Skin|Gloves|Breeches)$/.test(node.material.name)) node.visible = this.view !== 2;
        });
    },

    updateCamera(dt) {
        const f = this.forward(), p = this.position;
        const ground = RideWorld.height(p.x, p.z);
        const views = [
            { back: 6.6, up: 2.9, side: 0, look: 5, lookUp: 1.35 },
            { back: 1.5, up: 2.3, side: 6.8, look: 0.6, lookUp: 1.15 },
            { back: -0.25, up: 2.5, side: 0, look: 8, lookUp: 1.5 }
        ];
        const v = views[this.view];
        const right = { x: -f.z, z: f.x };
        const lift = this.lift() * (this.view === 2 ? 1 : 0.45);
        const want = new THREE.Vector3(p.x - f.x * v.back + right.x * v.side, ground + v.up + lift, p.z - f.z * v.back + right.z * v.side);
        want.y = Math.max(want.y, RideWorld.height(want.x, want.z) + 0.8);
        const look = new THREE.Vector3(p.x + f.x * v.look, ground + v.lookUp + lift, p.z + f.z * v.look);
        if (!this.cameraAt) {
            this.cameraAt = want.clone();
            this.lookAt = look.clone();
        }
        const ease = this.view === 2 ? 1 : 1 - Math.exp(-dt * 6);
        this.cameraAt.lerp(want, ease);
        this.lookAt.lerp(look, this.view === 2 ? 1 : 1 - Math.exp(-dt * 9));
        this.camera.position.copy(this.cameraAt);
        this.camera.lookAt(this.lookAt);
        RideWorld.sky.position.copy(this.camera.position);
        // Centre the grass ahead of the camera, where it can be seen
        RideWorld.centre.value.set(this.camera.position.x + f.x * 14, 0, this.camera.position.z + f.z * 14);
        RideWorld.sun.target.position.copy(p);
        RideWorld.sun.position.copy(p).add(RideWorld.sunOffset);
    },

    draw() {
        if (this.renderer && this.mount) this.renderer.render(this.scene, this.camera);
    },

    say(text, seconds) {
        this.ui.message.textContent = text;
        this.ui.message.classList.add('show');
        this.messageTime = seconds;
    },

    updateHud(dt) {
        const ui = this.ui;
        if (this.messageTime > 0) {
            this.messageTime -= dt;
            if (this.messageTime <= 0) ui.message.classList.remove('show');
        }
        ui.count.textContent = this.course ? `${Math.min(8, this.next + 1)}/8` : `${this.found}/12`;
        ui.time.textContent = this.course ? `${this.time.toFixed(1)} / ${this.timeAllowed}` : formatTime(Math.floor(this.time));
        ui.faults.textContent = this.faults;
        ui.gait.textContent = RIDE_GAITS[this.gear];
        ui.stamina.style.width = `${this.stamina}%`;
        this.pips.forEach((pip, i) => pip.classList.toggle('on', i < this.gear));
        this.jumpButton.classList.toggle('ready', this.ready && !!this.course.guide);
        this.drawMap();
    },

    drawMap() {
        const canvas = this.ui.map, ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        const scale = this.course ? W / 108 : H / (RideWorld.EDGE * 2.1);
        // The rider starts at the bottom of the map, so +z points down and +x points right
        const at = (x, z) => [W / 2 + x * scale, H / 2 + z * scale];
        ctx.clearRect(0, 0, W, H);
        const { x: ax, z: az } = RideWorld.ARENA;
        const [l, t] = at(-ax, -az);
        ctx.fillStyle = 'rgba(226,208,170,.92)';
        ctx.fillRect(l, t, ax * 2 * scale, az * 2 * scale);
        if (!this.course) {
            const [bx, bz] = at(RideWorld.barn.x, RideWorld.barn.z);
            ctx.fillStyle = '#8d3b2c';
            ctx.fillRect(bx - 11, bz - 5, 22, 10);
            this.shoes.forEach(shoe => {
                const [x, z] = at(shoe.position.x, shoe.position.z);
                ctx.fillStyle = '#ffc93c';
                ctx.beginPath();
                ctx.arc(x, z, 4.5, 0, 7);
                ctx.fill();
            });
        } else {
            ctx.font = 'bold 17px Nunito, Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            this.jumps.forEach((jump, i) => {
                const [x, z] = at(jump.x, jump.z);
                const next = i === this.next;
                ctx.save();
                ctx.translate(x, z);
                ctx.rotate(-jump.angle);
                ctx.fillStyle = next ? '#d8332a' : i < this.next ? '#9b8f77' : '#1c2747';
                ctx.fillRect(-9, -2.5, 18, 5);
                if (next) {
                    // Arrow showing which way to jump
                    ctx.beginPath();
                    ctx.moveTo(-6, 5);
                    ctx.lineTo(6, 5);
                    ctx.lineTo(0, 14);
                    ctx.fill();
                }
                ctx.restore();
                ctx.fillStyle = next ? '#d8332a' : '#1c2747';
                ctx.fillText(i + 1, x - Math.sin(jump.angle) * 15, z - Math.cos(jump.angle) * 15);
            });
        }
        const [px, pz] = at(this.position.x, this.position.z);
        ctx.save();
        ctx.translate(px, pz);
        ctx.rotate(-this.heading);
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#1c2747';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 11);
        ctx.lineTo(7, -7);
        ctx.lineTo(-7, -7);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.restore();
    },

    // ---------------------------------------------------------------- sound (all synthesised)

    startAudio() {
        this.soundOn = StorageManager.loadSettings().soundEnabled;
        if (!this.soundOn) return;
        try {
            this.audio = this.audio || new (window.AudioContext || window.webkitAudioContext)();
            this.audio.resume?.();
            if (!this.noise) {
                this.noise = this.audio.createBuffer(1, this.audio.sampleRate, this.audio.sampleRate);
                const data = this.noise.getChannelData(0);
                for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            }
        } catch (e) {
            this.audio = null;
        }
    },

    thump(frequency, volume, length, type = 'lowpass', delay = 0) {
        if (!this.audio || !this.soundOn) return;
        const start = this.audio.currentTime + delay;
        const source = this.audio.createBufferSource(), filter = this.audio.createBiquadFilter(), gain = this.audio.createGain();
        source.buffer = this.noise;
        filter.type = type;
        filter.frequency.value = frequency;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        source.connect(filter).connect(gain).connect(this.audio.destination);
        source.start(start, Math.random() * 0.5, length + 0.05);
    },

    tone(frequency, delay) {
        if (!this.audio || !this.soundOn) return;
        const start = this.audio.currentTime + delay;
        const osc = this.audio.createOscillator(), gain = this.audio.createGain();
        osc.type = 'triangle';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
        osc.connect(gain).connect(this.audio.destination);
        osc.start(start);
        osc.stop(start + 0.45);
    },

    sound(name) {
        if (name === 'push') this.thump(240, 0.6, 0.16);
        if (name === 'land') { this.thump(170, 0.9, 0.2); this.thump(230, 0.6, 0.15, 'lowpass', 0.09); }
        if (name === 'knock') { this.thump(900, 0.7, 0.09, 'bandpass'); this.thump(620, 0.6, 0.12, 'bandpass', 0.16); this.thump(700, 0.35, 0.1, 'bandpass', 0.42); }
        if (name === 'snort') this.thump(700, 0.4, 0.45, 'bandpass');
        if (name === 'clear') this.tone(660, 0);
        if (name === 'perfect') { this.tone(660, 0); this.tone(880, 0.09); }
        if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.13));
    },

    hoofbeats(gait, from, to) {
        const beats = { walk: [0, 0.25, 0.5, 0.75], trot: [0, 0.5], canter: [0, 0.2, 0.4], gallop: [0, 0.12, 0.26, 0.4] }[gait];
        beats.forEach(beat => {
            if (Math.floor(to - beat) > Math.floor(from - beat)) {
                this.thump(gait === 'walk' ? 300 : 210, gait === 'walk' ? 0.16 : 0.34, 0.1);
                if (this.speed > 3) this.kickDust(0.8);
            }
        });
    },

    // ---------------------------------------------------------------- finishing

    finishSoon() {
        this.resultShown = true;
        this.gear = Math.min(this.gear, 2);
        this.keys = {};
        const wait = () => {
            if (!this.active) return;
            this.gear = 1;
            this.showResult();
        };
        if (this.manual) wait();
        else setTimeout(wait, 1300);
    },

    // Work out the score and pay the rewards
    settle() {
        const horse = this.horse;
        horse.needs.happiness = Math.min(100, horse.needs.happiness + 10);
        horse.bonding = Math.min(100, horse.bonding + 3);
        if (!this.course) {
            const coins = this.found * 5 + (this.found === 12 ? 60 : 0);
            Game.addCoins(coins);
            Game.addPlayerXp(this.found * 2);
            horse.addXp(this.found * 2);
            Game.updateUI();
            Game.save();
            return { coins, xp: this.found * 2 };
        }
        const timeFaults = Math.max(0, Math.ceil((this.time - this.timeAllowed) / 4));
        const total = this.faults + timeFaults;
        const stars = total === 0 ? 3 : total <= 4 ? 2 : 1;
        const share = [0, 0.4, 0.7, 1][stars];
        const coins = Math.round(this.course.coins * share), xp = Math.round(this.course.xp * share);
        horse.needs.energy = Math.max(0, horse.needs.energy - this.course.energy);
        const trained = stars === 3 && horse.training.jumping < 50;
        if (trained) horse.training.jumping++;
        Game.addCoins(coins);
        horse.addXp(xp);
        Game.addPlayerXp(xp);
        Game.updateUI();
        Game.save();
        return { coins, xp, timeFaults, total, stars, trained };
    },

    showResult() {
        const result = this.settle();
        const horse = this.horse, courseId = this.courseId;
        const again = { text: 'Ride again', class: 'primary', onClick: () => { ModalManager.close(); this.leave(); this.start(horse, courseId); } };
        const home = { text: 'Back to ranch', class: 'secondary', onClick: () => ModalManager.close() };
        if (this.course) this.sound('win');
        ModalManager.show({
            title: this.course ? ['', 'Course complete', 'Great round!', 'Clear round!'][result.stars] : 'You found them all!',
            content: this.course ? `
                <div class="ride-stars">${'★'.repeat(result.stars)}<span>${'★'.repeat(3 - result.stars)}</span></div>
                <table class="ride-result">
                    <tr><td>Time</td><td>${this.time.toFixed(1)}s of ${this.timeAllowed}s allowed</td></tr>
                    <tr><td>Rails down</td><td>${this.knocked}</td></tr>
                    <tr><td>Refusals</td><td>${this.refusals}</td></tr>
                    <tr><td>Time faults</td><td>${result.timeFaults}</td></tr>
                    <tr><td><b>Total faults</b></td><td><b>${result.total}</b></td></tr>
                </table>
                <div class="rewards-list"><span>🪙 ${result.coins}</span><span>⭐ ${result.xp} XP</span>${result.trained ? '<span>Jumping +1</span>' : ''}</div>`
                : `<p>All 12 in ${formatTime(Math.floor(this.time))}.</p><div class="rewards-list"><span>🪙 ${result.coins}</span><span>⭐ ${result.xp} XP</span></div>`,
            buttons: [home, again],
            onClose: () => this.leave()
        });
    },

    askToLeave() {
        if (!this.active || this.resultShown) return;
        if (this.finished) return;
        const text = this.course
            ? 'This round will not count.'
            : this.found ? `You keep the ${this.found} horseshoes you found.` : 'Heading back to the ranch?';
        this.keys = {};
        ModalManager.confirm('Leave the ride?', text, () => {
            if (!this.course) this.settle();
            this.leave();
        });
    },

    leave() {
        this.active = false;
        this.paused = true;
        this.resultShown = false;
        this.keys = {};
        this.screen.classList.add('hidden');
        this.ui.message.classList.remove('show');
        Game.updateUI();
        PanelManager.updateRidePanel();
    }
};
