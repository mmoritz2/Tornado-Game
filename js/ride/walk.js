/**
 * Star Ranch - Walking the Ranch
 * Walk round your own ranch in 3D, meet your horses and staff, and place new buildings
 */

const Walk = {
    active: false,   // the 3D ranch replaces the flat one
    keys: {},
    yaw: Math.PI,    // direction the camera looks
    pitch: 0.16,
    distance: 4.4,
    herd: new Map(),
    critters: [],
    staff: [],
    clock: 0,

    // ---------------------------------------------------------------- setup

    init() {
        const view = document.createElement('div');
        view.id = 'walk-view';
        view.className = 'hidden';
        view.innerHTML = `
            <div id="walk-labels" aria-hidden="true"></div>
            <div id="walk-hint"></div>
            <div id="walk-stick" aria-label="Walk"><i></i></div>
            <div id="walk-prompt" class="hidden" aria-live="polite"></div>
            <div id="walk-place" class="hidden">
                <span></span>
                <button class="btn secondary" data-place="cancel">Cancel</button>
                <button class="btn primary" data-place="ok">Place here</button>
            </div>`;
        const loading = document.createElement('div');
        loading.id = 'walk-loading';
        loading.className = 'hidden';
        loading.innerHTML = '<div><b>Opening the ranch gates</b><div class="walk-bar"><i></i></div></div>';
        const main = document.getElementById('main-content');
        main.append(view, loading);
        Object.assign(this, { view, loading, main });
        this.ui = {};
        ['labels', 'hint', 'stick', 'prompt', 'place'].forEach(id => { this.ui[id] = document.getElementById(`walk-${id}`); });
        this.touch = window.matchMedia('(pointer: coarse)').matches;
        view.classList.toggle('touch', this.touch);

        const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ShiftLeft: 'run', ShiftRight: 'run' };
        window.addEventListener('keydown', e => {
            if (!this.playing || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
            if (e.code === 'Escape') this.stopPlacing();
            if (map[e.code]) {
                this.keys[map[e.code]] = true;
                this.goal = null;
                if (e.code.startsWith('Arrow')) e.preventDefault();
            }
            if (!e.repeat) this.ui.prompt.querySelector(`[data-key="${e.code}"]`)?.click();
        });
        window.addEventListener('keyup', e => { if (map[e.code]) this.keys[map[e.code]] = false; });
        window.addEventListener('blur', () => { this.keys = {}; });
        this.listenToPointer(view);
        this.listenToStick(this.ui.stick);
        this.ui.place.querySelector('[data-place=cancel]').addEventListener('click', () => this.stopPlacing());
        this.ui.place.querySelector('[data-place=ok]').addEventListener('click', () => this.place());
    },

    // True while the player can walk about
    get playing() {
        return this.active && !Ride.active && !ModalManager.isOpen;
    },

    async enter() {
        if (this.active) return;
        const bar = this.loading.querySelector('i');
        this.loading.classList.remove('hidden');
        try {
            await Stage.load(done => { bar.style.width = `${Math.round(done * 100)}%`; });
            this.scene = Stage.scene;
            Buildings3D.sync();
            Ride.prepare();
            await this.changePlayer();
            this.position = this.position || this.freeSpot(0, 90, 0.5);
            this.heading = this.heading ?? Math.PI;
            await this.addStaff();
            await this.addCritters();
        } catch (error) {
            // Fall back to the flat ranch
            console.error('3D ranch unavailable:', error);
            this.loading.classList.add('hidden');
            NotificationSystem.warning('Simple view', 'This browser could not start the 3D ranch');
            return;
        }
        this.active = true;
        this.speed = 0;
        this.main.classList.add('in-3d');
        this.view.classList.remove('hidden');
        Stage.attach(this.main);
        this.syncHerd();
        this.loading.classList.add('hidden');
        this.hint(this.touch ? 'Left circle to walk, drag to look around, tap things to use them' : 'WASD or arrows to walk, Shift to run, drag to look around, click things to use them', 9);
        this.last = performance.now();
        const loop = now => {
            const ms = now - this.last;
            this.last = now;
            if (!Ride.active && !document.hidden) {
                Stage.keepSmooth(ms);
                this.update(Math.min(0.05, ms / 1000));
                Stage.render();
            }
            requestAnimationFrame(loop);
        };
        if (!this.manual) requestAnimationFrame(loop);
    },

    // Put the chosen character in the world
    async changePlayer() {
        const person = await People.create(People.mine);
        if (this.person) this.scene.remove(this.person.root);
        this.person = person;
        person.root.visible = !Ride.active;
        this.scene.add(person.root);
    },

    async setCharacter(id) {
        Game.state.player.character = id;
        Game.save();
        if (!this.active) return;
        await this.changePlayer();
        await this.addStaff();
        this.person.play('wave');
    },

    async addStaff() {
        this.staff.forEach(s => this.scene.remove(s.person.root));
        const sam = await People.create('sam'), coach = await People.create(People.coach);
        const place = (person, role, x, z, heading) => {
            const at = this.freeSpot(x, z, 0.6);
            this.scene.add(person.root);
            person.root.position.set(at.x, RideWorld.height(at.x, at.z), at.z);
            person.root.rotation.y = heading;
            return { person, role, heading, want: { x, z }, name: role === 'coach' ? `Coach ${person.info.name}` : person.info.name, next: 3 + Math.random() * 5 };
        };
        this.staff = [place(sam, 'hand', -5, 84.5, 0.6), place(coach, 'coach', 5.6, 41, -0.3)];
    },

    async addCritters() {
        if (this.critters.length) return;
        const add = async (kind, x, z) => {
            const at = this.freeSpot(x, z, 0.6), critter = new Critter(kind, await Assets.model('animals', kind), at.x, at.z);
            this.scene.add(critter.root);
            this.critters.push(critter);
        };
        await add('dog', 2, 92);
        for (const [kind, x, z] of [['hen', -9, 80], ['hen2', -10.5, 81.5], ['hen', -8, 82.5], ['hen2', -12, 79.5], ['hen', -7, 79.8], ['goat', 14, 88], ['goat', 17, 90.5]]) await add(kind, x, z);
    },

    // The nearest open spot to a point
    freeSpot(x, z, radius) {
        for (let r = 0; r < 40; r += 0.8) {
            for (let i = 0; i < 12; i++) {
                const a = i / 12 * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
                if (RideWorld.isClear(px, pz, radius)) return new THREE.Vector3(px, 0, pz);
                if (!r) break;
            }
        }
        return new THREE.Vector3(x, 0, z);
    },

    // ---------------------------------------------------------------- input

    listenToPointer(view) {
        let drag = null;
        view.addEventListener('pointerdown', e => {
            if (e.target !== view || !this.active) return;
            document.activeElement?.blur?.();
            view.setPointerCapture(e.pointerId);
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
            if (this.placing) this.movePlacing(e);
        });
        view.addEventListener('pointermove', e => {
            if (this.placing && (drag || e.pointerType === 'mouse')) this.movePlacing(e);
            if (!drag || e.pointerId !== drag.id) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            drag.moved += Math.abs(dx) + Math.abs(dy);
            drag.x = e.clientX;
            drag.y = e.clientY;
            if (this.placing) return;
            this.yaw -= dx * 0.0055;
            this.pitch = clamp(this.pitch + dy * 0.004, -0.22, 1.1);
            this.looked = this.clock;
        });
        const end = e => {
            if (!drag || e.pointerId !== drag.id) return;
            const tap = drag.moved < 8 && e.type === 'pointerup';
            drag = null;
            if (!tap) return;
            if (this.placing) {
                if (e.pointerType === 'mouse') this.place();
            } else if (this.playing) this.tap(e);
        };
        view.addEventListener('pointerup', end);
        view.addEventListener('pointercancel', end);
        view.addEventListener('wheel', e => {
            e.preventDefault();
            this.distance = clamp(this.distance * (1 + e.deltaY * 0.001), 1.9, 10);
        }, { passive: false });
    },

    listenToStick(stick) {
        const knob = stick.querySelector('i');
        const move = e => {
            const box = stick.getBoundingClientRect(), r = box.width / 2;
            let x = (e.clientX - box.left - r) / r, y = (e.clientY - box.top - r) / r;
            const d = Math.hypot(x, y);
            if (d > 1) { x /= d; y /= d; }
            this.stick = { x, y };
            this.goal = null;
            knob.style.transform = `translate(${x * r * 0.55}px, ${y * r * 0.55}px)`;
        };
        stick.addEventListener('pointerdown', e => {
            e.preventDefault();
            stick.setPointerCapture(e.pointerId);
            move(e);
        });
        stick.addEventListener('pointermove', e => this.stick && move(e));
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => stick.addEventListener(type, () => {
            this.stick = null;
            knob.style.transform = '';
        }));
    },

    // Line from the camera through a point on the screen
    ray(e) {
        const box = this.main.getBoundingClientRect();
        const caster = new THREE.Raycaster();
        caster.setFromCamera({ x: (e.clientX - box.left) / box.width * 2 - 1, y: 1 - (e.clientY - box.top) / box.height * 2 }, Stage.camera);
        return caster.ray;
    },

    // Tap a horse, person or building to use it, or the ground to walk there
    tap(e) {
        const ray = this.ray(e), hits = [], at = new THREE.Vector3();
        const ball = (position, height, radius, use) => {
            const centre = at.copy(position).setY(position.y + height).clone();
            if (ray.distanceToPoint(centre) < radius) hits.push([centre.distanceTo(ray.origin), use]);
        };
        this.herd.forEach(h => h.mount.root.visible && ball(h.position, 1.2, 1, () => PanelManager.showHorseDetail(h.horse)));
        this.staff.forEach(s => ball(s.person.root.position, 1.1, 0.75, () => this.talk(s)));
        this.critters.forEach(c => ball(c.position, c.size * 0.6, 0.45, () => this.petCritter(c)));
        Buildings3D.sites.forEach(site => {
            const size = BUILDINGS[site.placed.id], tall = size.capacity ? 4 : 1.2;
            const box = new THREE.Box3(new THREE.Vector3(site.at.x - site.at.w / 2 + 0.6, 0, site.at.z - site.at.d / 2 + 0.6), new THREE.Vector3(site.at.x + site.at.w / 2 - 0.6, tall, site.at.z + site.at.d / 2 - 0.6));
            const hit = ray.intersectBox(box, new THREE.Vector3());
            // Open fields are for walking in, so only their information prompt opens them
            const open = [BUILDING_TYPES.PASTURE, BUILDING_TYPES.TRAINING].includes(size.type) || size.capacity === undefined && site.at.w > 12;
            if (hit && !open) hits.push([hit.distanceTo(ray.origin), () => PanelManager.showBuildingInfo(site.placed)]);
        });
        hits.sort((a, b) => a[0] - b[0]);
        if (hits.length && hits[0][0] < 60) {
            hits[0][1]();
            return;
        }
        const ground = this.groundPoint(ray);
        if (ground) this.goal = { x: ground.x, z: ground.z, stuck: 0 };
    },

    groundPoint(ray) {
        const p = new THREE.Vector3();
        for (let t = 1; t < 140; t += 0.5) {
            ray.at(t, p);
            if (p.y <= RideWorld.height(p.x, p.z)) return p;
        }
        return null;
    },

    // ---------------------------------------------------------------- every frame

    update(dt) {
        this.clock += dt;
        RideWorld.time.value += dt;
        if ((this.sinceSync = (this.sinceSync || 0) + dt) > 0.5) {
            this.sinceSync = 0;
            this.sync();
        }
        if (this.placing) this.speed = 0;
        else this.move(dt);
        this.live(dt, this.position);

        const person = this.person;
        person.root.position.copy(this.position);
        person.root.rotation.y = this.heading;
        person.update(dt, this.speed);
        const near = this.target?.position;
        person.lookAt(this.speed < 0.2 && near ? near : null, dt);
        if (this.petting) {
            this.petting.t += dt / 1.9;
            const t = this.petting.t;
            if (t >= 1) this.petting = null;
            else person.touch(this.petting.point(), Math.sin(Math.PI * t) ** 0.6);
        }
        this.updateCamera(dt);
        this.updatePrompt();
        this.updateLabels();
        if (this.hintLeft > 0 && (this.hintLeft -= dt) <= 0) this.ui.hint.classList.remove('show');
    },

    // Which way the player wants to go, relative to the camera
    input() {
        if (!this.playing) return null;
        let x = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0), y = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0), run = this.keys.run;
        if (this.stick) {
            x = this.stick.x;
            y = -this.stick.y;
            run = Math.hypot(x, y) > 0.88;
        }
        const size = Math.hypot(x, y);
        if (size > 0.15) {
            const angle = this.yaw + Math.atan2(-x, y);
            return { angle, speed: run ? 4.7 : 1.8 * (this.stick ? clamp(size * 1.2, 0.4, 1) : 1) };
        }
        if (this.goal) {
            const dx = this.goal.x - this.position.x, dz = this.goal.z - this.position.z, d = Math.hypot(dx, dz);
            if (d < 0.35 || this.goal.stuck > 0.7) {
                this.goal = null;
                return null;
            }
            return { angle: Math.atan2(dx, dz), speed: d > 9 ? 4.7 : 1.8 };
        }
        return null;
    },

    move(dt) {
        const want = this.petting ? null : this.input();
        this.speed += ((want ? want.speed : 0) - this.speed) * (1 - Math.exp(-dt * 9));
        if (this.speed < 0.05) this.speed = 0;
        if (want) {
            const turn = want.angle - this.heading;
            this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 10));
            // The camera swings round behind when it has been left alone
            if (this.clock - (this.looked ?? -9) > 1.2 && !this.stick) {
                const lag = this.heading - this.yaw, swing = Math.atan2(Math.sin(lag), Math.cos(lag));
                if (Math.abs(swing) < 2.4) this.yaw += swing * Math.min(1, dt * 1.1);
            }
        }
        const step = this.speed * dt, p = this.position;
        const [x, z] = RideWorld.collide(p.x + Math.sin(this.heading) * step, p.z + Math.cos(this.heading) * step, 0.32, this.bodies());
        const gone = Math.hypot(x - p.x, z - p.z);
        if (this.goal) this.goal.stuck = gone < step * 0.3 ? this.goal.stuck + dt : 0;
        p.set(x, RideWorld.height(x, z), z);
        // Footsteps
        const before = this.steps || 0;
        this.steps = before + gone / (this.speed > 2.5 ? 1.25 : 0.72);
        if (Math.floor(this.steps) > Math.floor(before)) Ride.thump(RideWorld.isGrass(x, z) ? 420 : 900, this.speed > 2.5 ? 0.07 : 0.035, 0.07);
    },

    // Things that move or belong to the arena also block the way
    bodies() {
        const list = [...RideWorld.arenaSolids, ...Ride.jumpSolids];
        this.herd.forEach(h => {
            if (!h.mount.root.visible) return;
            const fx = Math.sin(h.heading), fz = Math.cos(h.heading);
            [-0.6, 0.1, 0.8].forEach(k => list.push({ x: h.position.x + fx * k, z: h.position.z + fz * k, r: 0.36 }));
        });
        this.staff.forEach(s => list.push({ x: s.person.root.position.x, z: s.person.root.position.z, r: 0.3 }));
        return list;
    },

    updateCamera(dt) {
        const camera = Stage.camera;
        if (this.placing) {
            const tall = camera.aspect < 1;
            const want = new THREE.Vector3(this.placing.look.x, tall ? 92 : 58, this.placing.look.z + (tall ? 52 : 40));
            this.over = this.over || camera.position.clone();
            this.over.lerp(want, 1 - Math.exp(-dt * 5));
            camera.position.copy(this.over);
            camera.lookAt(this.placing.look);
            RideWorld.follow(camera, this.placing.look, { x: 0, z: -1 });
            return;
        }
        this.over = null;
        const f = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }, p = this.position;
        const flat = Math.cos(this.pitch), aim = new THREE.Vector3(p.x - f.z * 0.28, p.y + 1.42, p.z + f.x * 0.28);
        const wide = this.distance * (camera.aspect < 1 ? 1.15 : 1);
        let room = wide;
        for (let d = 0.6; d <= wide; d += 0.3) {
            const x = aim.x - f.x * flat * d, z = aim.z - f.z * flat * d, y = aim.y + Math.sin(this.pitch) * d;
            const [cx, cz] = y < 5 ? RideWorld.collide(x, z, 0.25, [], true) : [x, z];
            if (Math.hypot(cx - x, cz - z) > 0.02) {
                room = Math.max(0.7, d - 0.3);
                break;
            }
        }
        this.room = room < (this.room ?? room) ? room : (this.room ?? room) + (room - (this.room ?? room)) * (1 - Math.exp(-dt * 4));
        const at = new THREE.Vector3(aim.x - f.x * flat * this.room, aim.y + Math.sin(this.pitch) * this.room, aim.z - f.z * flat * this.room);
        at.y = Math.max(at.y, RideWorld.height(at.x, at.z) + 0.3);
        camera.position.copy(at);
        camera.lookAt(aim);
        this.person.root.visible = this.room > 0.9;
        RideWorld.follow(camera, p, f);
    },

    hint(text, seconds) {
        this.ui.hint.textContent = text;
        this.ui.hint.classList.add('show');
        this.hintLeft = seconds;
    },

    // ---------------------------------------------------------------- horses, staff and animals

    // Follow changes in the saved game: new horses, new and removed buildings
    sync() {
        this.syncHerd();
        if (Buildings3D.sync()) {
            this.staff.forEach(s => {
                const at = this.freeSpot(s.want.x, s.want.z, 0.6);
                s.person.root.position.set(at.x, 0, at.z);
            });
            this.herd.forEach(h => {
                h.home = this.homeFor(h.horse);
                if (!RideWorld.isClear(h.position.x, h.position.z, 0.8)) h.position.copy(this.freeSpot(h.position.x, h.position.z, 0.9));
            });
        }
    },

    syncHerd() {
        Game.horses.forEach(horse => {
            if (this.herd.has(horse.id)) return;
            const mount = Horse3D.create({ breedId: horse.breedId, color: horse.color });
            Object.values(mount.actions).forEach(action => action.play().setEffectiveWeight(0));
            const home = this.homeFor(horse), position = this.freeSpot(home.x, home.z, 1.1);
            this.herd.set(horse.id, {
                horse, mount, home, position, heading: Math.random() * 6.28, speed: 0, phase: Math.random(), clock: Math.random() * 9,
                weights: { idle: 1, walk: 0, trot: 0 }, graze: 0, gaze: 0, wait: Math.random() * 6, eating: Math.random() < 0.6
            });
            this.scene.add(mount.root);
        });
        this.herd.forEach((h, id) => {
            if (Game.horses.some(horse => horse.id === id)) return;
            this.scene.remove(h.mount.root);
            this.herd.delete(id);
        });
    },

    // Horses live in a pasture if there is one, or else round the yard
    homeFor(horse) {
        const index = Math.max(0, Game.horses.indexOf(horse));
        const fields = Buildings3D.sites.filter(s => BUILDINGS[s.placed.id].type === BUILDING_TYPES.PASTURE);
        if (fields.length) {
            const field = fields[index % fields.length].at, a = index * 2.4;
            return { x: field.x + Math.cos(a) * field.w * 0.22, z: field.z + Math.sin(a) * field.d * 0.22, r: field.w * 0.3 };
        }
        const spots = [[5, 80], [-13, 86], [12, 72], [-3, 98], [20, 96], [-24, 90], [26, 78], [-30, 74], [10, 101], [31, 64]];
        const [x, z] = spots[index % spots.length], ring = Math.floor(index / spots.length);
        return { x: x + ring * 3.4, z: z + ring * 2.6, r: 7 };
    },

    // Everything that lives on the ranch. Also runs while you ride
    live(dt, friend) {
        Buildings3D.tick(RideWorld.time.value);
        const limit = Stage.low ? 5 : 14;
        const near = [...this.herd.values()].map(h => [Math.hypot(h.position.x - friend.x, h.position.z - friend.z), h]).sort((a, b) => a[0] - b[0]);
        near.forEach(([d, h], i) => {
            const show = i < limit && d < 130 && !(Ride.active && Ride.horse === h.horse);
            h.mount.root.visible = show;
            if (show) this.liveHorse(h, dt, friend, d);
        });
        this.critters.forEach(c => {
            c.root.visible = Math.hypot(c.position.x - friend.x, c.position.z - friend.z) < 75;
            if (c.root.visible) c.update(dt, c.type === 'dog' && Ride.active ? { x: c.position.x, z: c.position.z } : friend);
        });
        this.staff.forEach(s => {
            const root = s.person.root, d = Math.hypot(root.position.x - friend.x, root.position.z - friend.z);
            root.visible = d < 110;
            if (!root.visible) return;
            const facing = d < 5 ? Math.atan2(friend.x - root.position.x, friend.z - root.position.z) : s.heading;
            const turn = facing - root.rotation.y;
            root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 2.5);
            if ((s.next -= dt) < 0) {
                s.next = 7 + Math.random() * 9;
                if (d > 5) s.person.play('look');
            }
            if (d < 9 && !s.greeted) {
                s.greeted = true;
                s.person.play('wave');
            }
            if (d > 25) s.greeted = false;
            s.person.update(dt, 0);
            s.person.lookAt(d < 7 ? friend : null, dt);
        });
    },

    liveHorse(h, dt, friend, distance) {
        const sleepy = h.horse.isResting;
        h.clock += dt;
        h.wait -= dt;
        const visited = distance < 2.6 && !Ride.active;
        if (visited || sleepy) {
            h.goal = null;
            h.eating = false;
            h.wait = Math.max(h.wait, 1.5);
        } else if (h.wait < 0) {
            const walk = Math.random() < 0.4;
            h.wait = walk ? 14 : 5 + Math.random() * 11;
            h.eating = !walk && Math.random() < 0.75;
            if (walk) {
                const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * h.home.r;
                h.goal = { x: h.home.x + Math.cos(a) * r, z: h.home.z + Math.sin(a) * r };
            }
        }
        let want = 0, turn = 0;
        if (h.goal) {
            const dx = h.goal.x - h.position.x, dz = h.goal.z - h.position.z;
            if (Math.hypot(dx, dz) < 1) {
                h.goal = null;
                h.wait = 0;
            } else {
                want = 1.25;
                const angle = Math.atan2(dx, dz) - h.heading;
                turn = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -1, 1);
            }
        }
        h.speed += (want - h.speed) * Math.min(1, dt * 2.5);
        h.heading += turn * 0.9 * dt * clamp(h.speed, 0, 1);
        if (h.speed > 0.05) {
            const step = h.speed * dt, others = [];
            this.herd.forEach(o => o !== h && others.push({ x: o.position.x, z: o.position.z, r: 1.1 }));
            if (!Ride.active) others.push({ x: friend.x, z: friend.z, r: 0.6 });
            const [x, z] = RideWorld.collide(h.position.x + Math.sin(h.heading) * step, h.position.z + Math.cos(h.heading) * step, 0.85, [...others, ...RideWorld.arenaSolids]);
            if (Math.hypot(x - h.position.x, z - h.position.z) < step * 0.5) h.goal = null;
            h.position.set(x, RideWorld.height(x, z), z);
        }
        const { mount } = h, { bones } = mount;
        // Legs
        const moving = clamp(h.speed / 0.7, 0, 1);
        h.weights.walk += (moving - h.weights.walk) * Math.min(1, dt * 6);
        h.phase += h.speed * dt / 1.8;
        const idle = mount.actions.idle, walk = mount.actions.walk;
        idle.setEffectiveWeight(1 - h.weights.walk);
        walk.setEffectiveWeight(h.weights.walk);
        idle.time = h.clock % idle.getClip().duration;
        walk.time = (h.phase % 1) * walk.getClip().duration;
        mount.mixer.update(0);
        mount.root.position.copy(h.position);
        mount.root.rotation.y = h.heading;
        mount.root.updateMatrixWorld(true);
        // Head down to graze, or round to look at a visitor
        h.graze += ((h.eating && h.speed < 0.2 ? 1 : 0) - h.graze) * Math.min(1, dt * 1.4);
        let gaze = 0;
        if (visited) {
            const angle = Math.atan2(friend.x - h.position.x, friend.z - h.position.z) - h.heading;
            gaze = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -1.1, 1.1);
        } else if (!h.eating) gaze = Math.sin(h.clock * 0.23) * 0.3;
        h.gaze += (gaze - h.gaze) * Math.min(1, dt * 2);
        const m = mount.model, down = Math.max(h.graze, sleepy ? 0.35 : 0);
        Rig.bend(m, bones.Neck, 'x', down * this.GRAZE.neck);
        bones.Neck.updateWorldMatrix(false, false);
        Rig.bend(m, bones.Head, 'x', down * this.GRAZE.head + h.graze * Math.sin(h.clock * 5) * 0.03);
        Rig.bend(m, bones.Neck, 'y', h.gaze * 0.45 + h.graze * Math.sin(h.clock * 0.7) * 0.12);
        Rig.bend(m, bones.Head, 'y', h.gaze * 0.3);
        const flick = Math.max(0, Math.sin(h.clock * 0.9)) ** 6;
        Rig.bend(m, bones.TailBase, 'z', flick * Math.sin(h.clock * 7) * 0.35);
        if (mount.wings) {
            mount.wings.forEach(wing => {
                wing.quaternion.copy(wing.userData.rest);
                Rig.bend(m, wing, 'z', wing.userData.side * (Math.sin(h.clock * 1.4) * 0.05 - 0.15));
            });
        }
    },

    GRAZE: { neck: 1.5, head: 0.12 },

    // ---------------------------------------------------------------- meeting things

    // The most useful thing within reach
    findTarget() {
        if (this.placing || !this.playing || PanelManager.activePanel) return null;
        const p = this.position, options = [];
        const add = (kind, thing, position, reach) => {
            const dx = position.x - p.x, dz = position.z - p.z, d = Math.hypot(dx, dz);
            const ahead = d < 0.01 ? 1 : (dx * Math.sin(this.heading) + dz * Math.cos(this.heading)) / d;
            if (d < reach) options.push({ kind, thing, position, score: d - ahead * 0.8 });
        };
        this.herd.forEach(h => h.mount.root.visible && add('horse', h, h.position, 2.5));
        this.staff.forEach(s => add('person', s, s.person.root.position, 2.4));
        this.critters.forEach(c => c.type !== 'hen' && this.speed < 0.3 && add('critter', c, c.position, 1.5));
        options.forEach(o => { if (o.kind === 'critter') o.score += 1.2; });
        if (!options.length) {
            Buildings3D.sites.forEach(site => {
                const { at } = site, dx = Math.max(0, Math.abs(p.x - at.x) - at.w / 2), dz = Math.max(0, Math.abs(p.z - at.z) - at.d / 2), d = Math.hypot(dx, dz);
                if (d < 0.9 && !['fence', 'tree'].includes(site.placed.id)) options.push({ kind: 'building', thing: site, position: null, score: d });
            });
        }
        return options.sort((a, b) => a.score - b.score)[0] || null;
    },

    updatePrompt() {
        const target = this.findTarget();
        this.target = target;
        let key = '';
        if (target) {
            const t = target.thing;
            if (target.kind === 'horse') key = `${t.horse.id}|${t.horse.isResting}|${t.horse.isTraining}|${Math.floor(t.horse.needs.hunger / 10)}|${Math.floor(t.horse.needs.happiness / 10)}`;
            if (target.kind === 'person') key = t.role;
            if (target.kind === 'critter') key = t.kind;
            if (target.kind === 'building') key = t.placed.instanceId || t.placed.id;
        }
        if (key === this.promptKey) return;
        this.promptKey = key;
        this.ui.prompt.classList.toggle('hidden', !target);
        if (!target) {
            this.ui.prompt.innerHTML = '';
            return;
        }
        const show = (title, detail, buttons) => {
            this.ui.prompt.innerHTML = `<div><b></b><span></span></div><nav>${buttons.map(([text, code, , main], i) =>
                `<button class="btn ${main ? 'primary' : 'secondary'}" data-i="${i}" ${code ? `data-key="Key${code}"` : ''}>${text}${code && !this.touch ? `<kbd>${code}</kbd>` : ''}</button>`).join('')}</nav>`;
            this.ui.prompt.querySelector('b').textContent = title;
            this.ui.prompt.querySelector('span').textContent = detail;
            this.ui.prompt.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
                button.blur();
                buttons[button.dataset.i][2]();
            }));
        };
        const t = target.thing;
        if (target.kind === 'horse') {
            const horse = t.horse, breed = HORSE_BREEDS[horse.breedId];
            const mood = horse.isSick ? 'Feeling sick' : horse.isTraining ? 'Busy training' : horse.isResting ? 'Resting' : horse.needs.hunger < 40 ? 'Hungry' : horse.needs.cleanliness < 40 ? 'Needs a brush' : 'Happy to see you';
            show(horse.name, `${breed.name}. ${mood}`, [
                ['Pet', 'E', () => this.pet(t)],
                ['Feed', 'F', () => this.care(t, 'feed')],
                ['Groom', 'G', () => this.care(t, 'groom')],
                ['Ride', 'R', () => this.mountUp(t), true],
                ['More', '', () => PanelManager.showHorseDetail(horse)]
            ]);
        } else if (target.kind === 'person') {
            show(t.name, t.role === 'coach' ? 'Riding coach' : 'Ranch hand', [['Talk', 'E', () => this.talk(t), true]]);
        } else if (target.kind === 'critter') {
            show(t.type === 'dog' ? 'Scout' : 'Goat', t.type === 'dog' ? 'Your ranch dog' : 'Always hungry', [['Pet', 'E', () => this.petCritter(t), true]]);
        } else {
            const building = BUILDINGS[t.placed.id];
            show(building.name, building.capacity ? `Room for ${building.capacity} horses` : 'Part of your ranch', [['Look', 'E', () => PanelManager.showBuildingInfo(t.placed)]]);
        }
    },

    face(position) {
        this.heading = Math.atan2(position.x - this.position.x, position.z - this.position.z);
        this.goal = null;
    },

    pet(h) {
        if (this.petting) return;
        const result = CareSystem.petHorse(h.horse);
        this.face(h.position);
        const side = Math.sign(Math.cos(h.heading) * (this.position.x - h.position.x) - Math.sin(h.heading) * (this.position.z - h.position.z)) || 1;
        this.petting = { t: 0, point: () => h.mount.model.localToWorld(new THREE.Vector3(side * 0.2, 1.42 + 0.05 * Math.sin(this.clock * 6), 0.55)) };
        this.toast(result.message);
        Ride.sound('snort');
    },

    petCritter(c) {
        if (Math.hypot(c.position.x - this.position.x, c.position.z - this.position.z) > 2) {
            this.goal = { x: c.position.x, z: c.position.z, stuck: 0 };
            return;
        }
        if (this.petting) return;
        this.face(c.position);
        this.toast({ dog: 'Scout wags happily', goat: 'The goat nibbles your sleeve', hen: 'Cluck!' }[c.type]);
        c.wait = 3;
        c.goal = null;
    },

    toast(text) {
        this.hint(text, 2.6);
    },

    care(h, id) {
        const action = CareSystem.getAvailableActions(h.horse, Game.state.inventory).find(a => a.id === id);
        this.face(h.position);
        if (action) PanelManager.handleHorseAction(h.horse, action);
        else NotificationSystem.info(id === 'feed' ? 'No food left' : 'No brushes yet', 'You can buy some in the shop');
    },

    talk(s) {
        s.person.play('talk', 9);
        const face = People.portrait(s.person.info.id);
        const picture = face ? `<img class="talk-face" src="${face}" alt="">` : '';
        const say = (text, buttons) => ModalManager.show({ title: s.name, content: `${picture}<p class="modal-message">${text}</p>`, buttons });
        const close = { text: 'Bye for now', class: 'secondary', onClick: () => ModalManager.close() };
        if (s.role === 'coach') {
            say('The arena is raked and ready. Fancy a jumping round, or a gallop through the hills?', [close, {
                text: 'Choose a ride', class: 'primary', onClick: () => { ModalManager.close(); PanelManager.handleNavClick('ride'); }
            }]);
            return;
        }
        say(this.advice(), [close]);
    },

    // What Sam has noticed today
    advice() {
        const horses = Game.horses, name = h => h.name.replace(/[<>&]/g, '');
        const sick = horses.find(h => h.isSick), hungry = horses.find(h => h.needs.hunger < 45), dirty = horses.find(h => h.needs.cleanliness < 45), tired = horses.find(h => h.needs.energy < 35);
        if (!horses.length) return 'The stable is empty. Have a look in the shop, there are some lovely horses for sale.';
        if (sick) return `${name(sick)} looks poorly today. Some medicine from the shop would help.`;
        if (hungry) return `${name(hungry)} keeps looking at the feed bucket. I think a meal is due.`;
        if (dirty) return `${name(dirty)} has been rolling in the mud again. Time for a good brush.`;
        if (tired) return `${name(tired)} has worked hard. A rest would do that horse good.`;
        if (horses.length >= Game.ranch.getHorseCapacity()) return 'Every stall is full. If you want more horses, build another stable from the shop.';
        const tips = [
            'All is quiet and everyone is fed. The hens are laying well too.',
            'If you build a pasture, the horses will spend their days grazing in it.',
            'Walk up to any horse and press Ride. You can go anywhere you like from here.',
            'A well groomed, well fed horse does better at competitions.'
        ];
        this.tip = ((this.tip ?? -1) + 1) % tips.length;
        return tips[this.tip];
    },

    // ---------------------------------------------------------------- riding

    mountUp(h) {
        Ride.start(h.horse, 'free', { x: h.position.x, z: h.position.z, heading: h.heading });
    },

    // Get off next to the horse
    dismount(horse, position, heading, stay) {
        const h = this.herd.get(horse.id);
        if (stay) {
            if (h) {
                h.position.copy(position);
                h.position.y = RideWorld.height(position.x, position.z);
                h.heading = heading;
                h.speed = 0;
                h.goal = null;
                h.eating = false;
                h.wait = 12;
                // Stay where the ride ended, unless that is far from home
                if (RideWorld.outside(position.x, position.z) > 0) h.position.copy(this.freeSpot(h.home.x, h.home.z, 1));
            }
            const from = h ? h.position : position;
            this.position.copy(this.freeSpot(from.x + Math.cos(heading) * 1.5, from.z - Math.sin(heading) * 1.5, 0.4));
            this.heading = this.yaw = heading;
        }
        this.keys = {};
        this.speed = 0;
        this.room = null;
        this.person.root.visible = true;
        this.promptKey = null;
        Stage.attach(this.main);
        this.last = performance.now();
    },

    // ---------------------------------------------------------------- building

    startPlacing(id) {
        this.stopPlacing();
        const first = Game.ranch.getStables()[0], size = BUILDINGS[id].size;
        this.placing = { id, x: 0, y: 0, look: new THREE.Vector3(0, 0, 77), group: new THREE.Group() };
        const mark = new THREE.Mesh(new THREE.PlaneGeometry(size.width * 4, size.height * 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }));
        mark.position.y = 0.12;
        mark.renderOrder = 3;
        this.placing.mark = mark;
        const site = Buildings3D.create({ id, x: 0, y: 0 });
        site.group.position.set(0, 0, 0);
        this.placing.group.add(mark, site.group);
        // Lines of the building grid
        const lines = [], { x: gx, z: gz } = RideWorld.RANCH, w = Game.ranch.gridWidth, h = Game.ranch.gridHeight;
        for (let i = 0; i <= w; i++) lines.push(gx + i * 4, 0.1, gz, gx + i * 4, 0.1, gz + h * 4);
        for (let i = 0; i <= h; i++) lines.push(gx, 0.1, gz + i * 4, gx + w * 4, 0.1, gz + i * 4);
        this.gridLines = this.gridLines || new THREE.LineSegments(
            new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)),
            new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false })
        );
        this.scene.add(this.placing.group, this.gridLines);
        this.ui.place.classList.remove('hidden');
        this.ui.place.querySelector('span').textContent = `${BUILDINGS[id].name}, ${formatNumber(BUILDINGS[id].price)} coins`;
        // Start on open ground close to the first stable
        const from = first ? { x: first.x + 5, y: first.y + 3 } : { x: 9, y: 6 };
        let best = null;
        for (let y = 0; y <= h - size.height; y++) {
            for (let x = 0; x <= w - size.width; x++) {
                const d = Math.hypot(x - from.x, y - from.y);
                if (Game.ranch.canPlaceBuilding(id, x, y) && (!best || d < best.d)) best = { x, y, d };
            }
        }
        this.setPlace(best ? best.x : 0, best ? best.y : 0);
    },

    setPlace(x, y) {
        const p = this.placing, size = BUILDINGS[p.id].size;
        p.x = clamp(x, 0, Game.ranch.gridWidth - size.width);
        p.y = clamp(y, 0, Game.ranch.gridHeight - size.height);
        const at = Buildings3D.centre(p.id, p.x, p.y);
        p.group.position.set(at.x, 0, at.z);
        p.ok = Game.ranch.canPlaceBuilding(p.id, p.x, p.y);
        p.mark.material.color.set(p.ok ? '#4be07a' : '#ff3b30');
        this.ui.place.querySelector('[data-place=ok]').disabled = !p.ok;
    },

    movePlacing(e) {
        const ground = this.groundPoint(this.ray(e));
        const size = BUILDINGS[this.placing.id].size, corner = RideWorld.RANCH;
        if (ground) this.setPlace(Math.round((ground.x - corner.x) / 4 - size.width / 2), Math.round((ground.z - corner.z) / 4 - size.height / 2));
    },

    place() {
        const p = this.placing;
        if (!p) return;
        if (!p.ok) {
            this.hint('Something is already there', 2);
            return;
        }
        if (!Game.placeBuilding(p.id, p.x, p.y).success) return;
        const { id } = p, again = id === 'fence' && Game.state.player.coins >= BUILDINGS[id].price;
        this.stopPlacing();
        this.sync();
        [this.position].forEach(at => { if (!RideWorld.isClear(at.x, at.z, 0.32)) at.copy(this.freeSpot(at.x, at.z, 0.4)); });
        if (again) this.startPlacing(id); // fences are built in rows
        else {
            // Turn to face the new building
            const at = Buildings3D.centre(id, p.x, p.y);
            this.yaw = Math.atan2(at.x - this.position.x, at.z - this.position.z);
        }
    },

    stopPlacing() {
        if (!this.placing) return;
        this.scene.remove(this.placing.group, this.gridLines);
        this.placing = null;
        this.room = null;
        this.ui.place.classList.add('hidden');
    },

    // ---------------------------------------------------------------- name tags

    updateLabels() {
        const box = this.ui.labels, camera = Stage.camera, tags = [];
        if (!this.placing) {
            this.herd.forEach(h => h.mount.root.visible && tags.push([h.position, 2.55 - h.graze * 0.4, h.horse.name + (h.horse.isSick ? ' 💊' : h.horse.needs.hunger < 40 ? ' 🥕' : ''), 26]));
            this.staff.forEach(s => tags.push([s.person.root.position, 2, s.name, 16]));
        }
        const W = this.main.clientWidth, H = this.main.clientHeight, v = this._v || (this._v = new THREE.Vector3());
        let used = 0;
        tags.forEach(([position, height, text, range]) => {
            const d = Math.hypot(position.x - this.position.x, position.z - this.position.z);
            if (d > range) return;
            v.set(position.x, position.y + height, position.z).project(camera);
            if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return;
            const tag = box.children[used] || box.appendChild(document.createElement('span'));
            used++;
            if (tag.textContent !== text) tag.textContent = text;
            tag.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v.y) / 2 * H).toFixed(1)}px)`;
            tag.style.opacity = clamp((range - d) / 6, 0, 1).toFixed(2);
        });
        for (let i = used; i < box.children.length; i++) box.children[i].style.opacity = 0;
    }
};
