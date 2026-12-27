/**
 * Star Ranch - People and Farm Animals
 * Realistic characters that walk, talk, sit on a horse, and the ranch dog, hens and goats
 */

// Small tools for posing a skeleton on top of its animation
const Rig = {
    q: Array.from({ length: 5 }, () => new THREE.Quaternion()),
    v: Array.from({ length: 8 }, () => new THREE.Vector3()),

    // Rotate a bone about one of the model's own axes (x = sideways, y = up, z = forwards)
    bend(model, bone, axis, angle) {
        if (!bone || !angle) return;
        const [parent, own, turn] = this.q, line = this.v[0];
        bone.parent.getWorldQuaternion(parent);
        model.getWorldQuaternion(own);
        line.set(+(axis === 'x'), +(axis === 'y'), +(axis === 'z')).applyQuaternion(own).applyQuaternion(parent.invert());
        bone.quaternion.premultiply(turn.setFromAxisAngle(line, angle));
    },

    // Turn a bone so its child points along a world direction
    aim(bone, child, direction) {
        const [parent, back, turn] = this.q, from = this.v[1], at = this.v[2];
        bone.updateWorldMatrix(true, false);
        child.updateWorldMatrix(false, false);
        from.setFromMatrixPosition(child.matrixWorld).sub(at.setFromMatrixPosition(bone.matrixWorld)).normalize();
        turn.setFromUnitVectors(from, this.v[3].copy(direction).normalize());
        bone.parent.getWorldQuaternion(parent);
        back.copy(parent).invert();
        bone.quaternion.premultiply(parent).premultiply(turn).premultiply(back);
        bone.updateWorldMatrix(false, false);
        child.updateWorldMatrix(false, false);
    },

    // Bend an arm or leg so its end reaches a point, with the elbow or knee towards the pole
    reach(upper, lower, end, target, pole) {
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        upper.updateWorldMatrix(true, false);
        lower.updateWorldMatrix(false, false);
        end.updateWorldMatrix(false, false);
        a.setFromMatrixPosition(upper.matrixWorld);
        b.setFromMatrixPosition(lower.matrixWorld);
        c.setFromMatrixPosition(end.matrixWorld);
        const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
        const line = target.clone().sub(a), d = clamp(line.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.999);
        line.normalize();
        const side = pole.clone().sub(a);
        side.addScaledVector(line, -side.dot(line)).normalize();
        const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
        const elbow = line.clone().multiplyScalar(cos * l1).addScaledVector(side, Math.sqrt(1 - cos * cos) * l1);
        this.aim(upper, lower, elbow);
        end.updateWorldMatrix(true, false);
        b.setFromMatrixPosition(lower.matrixWorld);
        this.aim(lower, end, a.clone().addScaledVector(line, d).sub(b));
    }
};

const People = {
    // Characters you can play. Sam works on the ranch
    list: [
        { id: 'ellie', name: 'Ellie', clips: 'f' },
        { id: 'marcus', name: 'Marcus', clips: 'm' },
        { id: 'grace', name: 'Grace', clips: 'f' },
        { id: 'tom', name: 'Tom', clips: 'm' },
        { id: 'maya', name: 'Maya', clips: 'f' }
    ],
    staff: { id: 'sam', name: 'Sam', clips: 'm' },
    clips: {},

    get(id) {
        return id === 'sam' ? this.staff : this.list.find(p => p.id === id) || this.list[0];
    },

    // The character chosen by the player
    get mine() {
        return this.get(Game.state?.player.character).id;
    },

    get coach() {
        return this.mine === 'marcus' ? 'grace' : 'marcus';
    },

    portrait(id) {
        return window.PORTRAITS?.[id] || '';
    },

    // Buttons for choosing a character
    choices(chosen) {
        return this.list.map(p => `
            <button type="button" class="character ${p.id === chosen ? 'chosen' : ''}" data-character="${p.id}" aria-pressed="${p.id === chosen}">
                <img src="${this.portrait(p.id)}" alt=""><span>${p.name}</span>
            </button>`).join('');
    },

    listenToChoices(box, onChoose = () => {}) {
        box.querySelectorAll('.character').forEach(button => button.addEventListener('click', () => {
            box.querySelectorAll('.character').forEach(other => {
                other.classList.toggle('chosen', other === button);
                other.setAttribute('aria-pressed', other === button);
            });
            onChoose(button.dataset.character);
        }));
    },

    async load() {
        for (const kind of ['f', 'm']) {
            const gltf = await Assets.model('people-moves', kind);
            this.clips[kind] = {};
            gltf.animations.forEach(clip => { this.clips[kind][clip.name] = this.onTheSpot(clip); });
        }
        await Promise.all([this.mine, this.coach, 'sam'].map(id => Assets.model(`person-${id}`)));
        await Promise.all(['dog', 'hen', 'hen2', 'goat'].map(name => Assets.model('animals', name)));
    },

    // Take the forward movement out of a clip, so the game decides how fast someone moves
    onTheSpot(clip) {
        clip.tracks = clip.tracks.filter(track => track.name.endsWith('.quaternion') || track.name === 'Bip01.position');
        clip.tracks.forEach(track => {
            if (track.name !== 'Bip01.position') return;
            const v = track.values, last = track.times.length - 1, end = track.times[last];
            const dx = v[last * 3] - v[0], dz = v[last * 3 + 2] - v[2];
            clip.stride = Math.hypot(dx, dz) / end;
            for (let i = 0; i <= last; i++) {
                const t = track.times[i] / end;
                v[i * 3] -= dx * t;
                v[i * 3 + 2] -= dz * t;
            }
        });
        return clip;
    },

    // Copy a model, with its hair and feathers cut out cleanly
    copy(gltf) {
        const model = THREE.SkeletonUtils.clone(gltf.scene), bones = {};
        model.traverse(node => {
            if (!node.isMesh && node.name) bones[node.name.replace(/ /g, '_')] = node;
            if (!node.isMesh) return;
            node.castShadow = node.receiveShadow = true;
            node.frustumCulled = false;
            const m = node.material;
            if (m.userData.ready) return;
            m.userData.ready = true;
            if (m.transparent || /opacity/.test(m.name)) {
                m.transparent = false;
                m.depthWrite = true;
                m.alphaTest = 0.35;
                m.side = THREE.DoubleSide;
            }
            m.metalness = 0;
            m.roughness = Math.max(0.62, m.roughness);
            m.envMapIntensity = 0.8;
            if (m.map) m.map.anisotropy = 8;
        });
        return { model, bones };
    },

    async create(id) {
        const info = this.get(id);
        return new Person(info, await Assets.model(`person-${info.id}`), this.clips[info.clips]);
    }
};

class Person {
    constructor(info, gltf, clips) {
        this.info = info;
        Object.assign(this, People.copy(gltf));
        this.root = new THREE.Group();
        this.root.add(this.model);
        this.mixer = new THREE.AnimationMixer(this.model);
        this.actions = {};
        this.weights = {};
        const rest = this.bones.Bip01.position.y;
        Object.entries(clips).forEach(([name, clip]) => {
            // The same steps fit a taller or shorter person
            const fitted = clip.clone(), track = fitted.tracks.find(t => t.name === 'Bip01.position');
            const scale = rest / clips.idle.tracks.find(t => t.name === 'Bip01.position').values[1];
            if (track) for (let i = 1; i < track.values.length; i += 3) track.values[i] *= scale;
            this.actions[name] = this.mixer.clipAction(fitted).play();
            this.actions[name].setEffectiveWeight(name === 'idle' ? 1 : 0);
            this.weights[name] = name === 'idle' ? 1 : 0;
        });
        this.strides = { walk: clips.walk.stride, run: clips.run.stride };
        this.actions.idle.time = Math.random() * 4;
        this.gesture = null;
        this.gaze = 0;
    }

    // Do something once: 'wave', 'look' or 'talk'
    play(name, seconds = this.actions[name].getClip().duration) {
        this.gesture = { name, left: seconds };
        this.actions[name].time = 0;
    }

    // Blend standing, walking and running for this speed
    update(dt, speed = 0) {
        const w = { idle: 1, walk: 0, run: 0, wave: 0, look: 0, talk: 0 };
        if (speed > 0.1) {
            const running = clamp((speed - 2.1) / 1.2, 0, 1);
            const moving = clamp(speed / 0.8, 0, 1);
            Object.assign(w, { idle: 1 - moving, walk: moving * (1 - running), run: moving * running });
            this.actions.walk.setEffectiveTimeScale(speed / this.strides.walk);
            this.actions.run.setEffectiveTimeScale(speed / this.strides.run);
            this.gesture = null;
        } else if (this.gesture) {
            this.gesture.left -= dt;
            if (this.gesture.left < 0.3) this.gesture = null;
            else Object.assign(w, { idle: 0, [this.gesture.name]: 1 });
        }
        const blend = 1 - Math.exp(-dt * 9);
        let total = 0;
        Object.keys(w).forEach(name => { total += this.weights[name] += (w[name] - this.weights[name]) * blend; });
        Object.keys(w).forEach(name => this.actions[name].setEffectiveWeight(this.weights[name] / total));
        this.mixer.update(dt);
    }

    // Turn the head towards a point nearby
    lookAt(point, dt) {
        let want = 0;
        if (point) {
            const angle = Math.atan2(point.x - this.root.position.x, point.z - this.root.position.z) - this.root.rotation.y;
            want = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -1.15, 1.15);
        }
        this.gaze += (want - this.gaze) * (1 - Math.exp(-dt * 4));
        Rig.bend(this.model, this.bones.Bip01_Neck, 'y', this.gaze * 0.45);
        Rig.bend(this.model, this.bones.Bip01_Head, 'y', this.gaze * 0.45);
    }

    // Stretch the right hand out to a point, by an amount from 0 to 1
    touch(point, amount) {
        const b = this.bones, hand = new THREE.Vector3();
        this.root.updateMatrixWorld(true);
        hand.setFromMatrixPosition(b.Bip01_R_Hand.matrixWorld).lerp(point, amount);
        const pole = this.model.localToWorld(new THREE.Vector3(-0.7, 0.4, -0.3));
        Rig.reach(b.Bip01_R_UpperArm, b.Bip01_R_Forearm, b.Bip01_R_Hand, hand, pole);
    }

    addHelmet() {
        if (this.helmet) return;
        const kit = new Kit(), group = new THREE.Group();
        const shell = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.32 });
        const trim = new THREE.MeshStandardMaterial({ color: '#4b4f58', roughness: 0.5, metalness: 0.4 });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.128, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.53), shell);
        dome.scale.set(0.94, 1.02, 1.14);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.008, 8, 40).rotateX(Math.PI / 2), trim);
        band.scale.set(0.94, 1, 1.14);
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.012, 6, 30, Math.PI).rotateY(Math.PI / 2), trim);
        stripe.scale.set(1, 1.01, 1.12);
        const peakShape = new THREE.CylinderGeometry(0.115, 0.122, 0.012, 28, 1, false, -Math.PI / 2, Math.PI);
        const peak = new THREE.Mesh(peakShape, shell);
        peak.scale.set(0.95, 1, 1);
        peak.position.set(0, 0.002, 0.085);
        peak.rotation.x = 0.2;
        group.add(dome, band, stripe, peak);
        group.traverse(node => { node.castShadow = true; });
        // Place it over the head while the person stands upright, then let the head carry it
        this.root.updateMatrixWorld(true);
        const head = new THREE.Vector3().setFromMatrixPosition(this.bones.Bip01_Head.matrixWorld);
        this.root.worldToLocal(head);
        group.position.set(head.x, head.y + 0.115, head.z + 0.028);
        this.root.add(group);
        group.updateMatrixWorld(true);
        this.bones.Bip01_Head.attach(group);
        this.helmet = group;
    }

    // Sit on a horse, following the seat, stirrups and reins of its tack. fold: 0 upright, 1 jumping position
    ride(mount, dt, fold) {
        const b = this.bones, at = name => new THREE.Vector3().setFromMatrixPosition(mount.bones[name].matrixWorld);
        if (this.root.parent !== mount.tilt) {
            mount.tilt.add(this.root);
            this.root.position.set(0, 0, 0);
            this.root.rotation.set(0, 0, 0);
        }
        Object.keys(this.weights).forEach(name => {
            this.weights[name] = name === 'idle' ? 1 : 0;
            this.actions[name].setEffectiveWeight(this.weights[name]);
        });
        this.mixer.update(dt * 0.5);
        mount.root.updateMatrixWorld(true);
        const seat = mount.tilt.worldToLocal(at('J_Pelvis'));
        const hips = mount.tilt.worldToLocal(new THREE.Vector3().setFromMatrixPosition(b.Bip01_Pelvis.matrixWorld));
        this.root.position.add(seat).sub(hips);
        this.root.position.y += this.seatLift + fold * 0.1;
        this.root.position.z += this.seatBack;
        this.root.updateMatrixWorld(true);

        // Lean from the hips and keep looking ahead
        const lean = 0.1 + fold * 0.75;
        ['Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2'].forEach(name => {
            Rig.bend(this.model, b[name], 'x', lean / 3);
            b[name].updateWorldMatrix(false, false);
        });
        Rig.bend(this.model, b.Bip01_Neck, 'x', -lean * 0.45);
        b.Bip01_Neck.updateWorldMatrix(false, false);
        Rig.bend(this.model, b.Bip01_Head, 'x', -lean * 0.4);
        this.root.updateMatrixWorld(true);

        const local = v => mount.tilt.localToWorld(v);
        const forward = new THREE.Vector3(0, 0, 1).transformDirection(mount.tilt.matrixWorld);
        [['L', 1], ['R', -1]].forEach(([side, s]) => {
            const foot = at(`J_Foot_${side}`), knee = mount.tilt.worldToLocal(at(`J_Shin_${side}`));
            knee.x += s * 0.35;
            knee.z += 0.5;
            Rig.reach(b[`Bip01_${side}_Thigh`], b[`Bip01_${side}_Calf`], b[`Bip01_${side}_Foot`], foot, local(knee));
            const toe = forward.clone().addScaledVector(new THREE.Vector3(s, 0, 0).transformDirection(mount.tilt.matrixWorld), 0.22);
            toe.y -= 0.34;
            Rig.aim(b[`Bip01_${side}_Foot`], b[`Bip01_${side}_Toe0`], toe);

            // Hands low in front of the saddle, following the horse's movement
            const hold = mount.tilt.worldToLocal(at(`J_Hand_${side}`));
            hold.set(s * 0.1, hold.y - 0.2 + fold * 0.06, hold.z - 0.34 + fold * 0.22);
            const hand = local(hold), elbow = mount.tilt.worldToLocal(new THREE.Vector3().setFromMatrixPosition(b[`Bip01_${side}_UpperArm`].matrixWorld));
            elbow.x += s * 0.16;
            elbow.y -= 0.6;
            elbow.z -= 0.35;
            const wrist = hand.clone().addScaledVector(forward, -0.07);
            Rig.reach(b[`Bip01_${side}_UpperArm`], b[`Bip01_${side}_Forearm`], b[`Bip01_${side}_Hand`], wrist, local(elbow));
            const knuckle = b[`Bip01_${side}_Finger2`] || b[`Bip01_${side}_Finger1`];
            if (knuckle) {
                const grip = forward.clone();
                grip.y -= 0.25;
                Rig.aim(b[`Bip01_${side}_Hand`], knuckle, grip);
            }
            this.curl(side);
            const grip = new THREE.Vector3().setFromMatrixPosition(b[`Bip01_${side}_Hand`].matrixWorld).addScaledVector(forward, 0.07);
            Horse3D.hangRein(mount.reins[s > 0 ? 0 : 1], mount.tilt, grip);
        });
    }

    // Close the fingers round the reins
    curl(side) {
        const hand = this.bones[`Bip01_${side}_Hand`];
        [1, 2, 3, 4].forEach(f => ['', '1', '2'].forEach(joint => {
            const bone = this.bones[`Bip01_${side}_Finger${f}${joint}`];
            if (bone) bone.rotateZ(-0.75);
        }));
        hand.updateMatrixWorld(true);
    }
}
Person.prototype.seatLift = -0.1;
Person.prototype.seatBack = -0.02;

// A dog, hen or goat. Its steps are worked out in code
class Critter {
    constructor(kind, gltf, x, z) {
        this.kind = kind;
        this.type = kind.replace(/\d/, '');
        const { model, bones } = People.copy(gltf);
        this.model = model;
        this.bones = {};
        this.rest = [];
        Object.entries(bones).forEach(([name, bone]) => {
            this.bones[name.replace(/^(dog|chicken|goat)_/, '')] = bone;
            this.rest.push([bone, bone.quaternion.clone()]);
        });
        this.root = new THREE.Group();
        this.root.add(model);
        this.position = new THREE.Vector3(x, 0, z);
        this.home = { x, z };
        this.heading = Math.random() * 6;
        this.speed = 0;
        this.phase = Math.random();
        this.clock = Math.random() * 20;
        this.eat = 0;
        this.wait = Math.random() * 4;
        this.size = { dog: 0.5, hen: 0.34, goat: 0.95 }[this.type];
        this.gait = { dog: 0.85, hen: 0.22, goat: 0.9 }[this.type];
        this.radius = { dog: 0.3, hen: 0.15, goat: 0.42 }[this.type];
        if (this.type === 'dog') model.scale.setScalar(0.92);
        if (this.type === 'goat') model.scale.setScalar(0.9);
    }

    // Decide where to go. The dog follows its friend and the others wander near home
    think(dt, friend) {
        this.wait -= dt;
        if (this.type === 'dog') {
            const dx = friend.x - this.position.x, dz = friend.z - this.position.z, d = Math.hypot(dx, dz);
            if (d > 60) this.position.set(friend.x - 3, 0, friend.z + 3);
            this.goal = d > (this.goal ? 1.9 : 3.4) ? { x: friend.x, z: friend.z } : null;
            this.want = this.goal ? clamp((d - 1.4) * 1.5, 0.8, 6.2) : 0;
            this.eating = false;
            return;
        }
        if (this.goal && Math.hypot(this.goal.x - this.position.x, this.goal.z - this.position.z) < 0.3) this.goal = null;
        if (this.wait < 0) {
            this.wait = 2 + Math.random() * (this.type === 'hen' ? 4 : 9);
            const move = !this.goal && Math.random() < 0.6;
            const r = this.type === 'hen' ? 4 : 7, a = Math.random() * 6.283;
            this.goal = move ? { x: this.home.x + Math.cos(a) * r * Math.random(), z: this.home.z + Math.sin(a) * r * Math.random() } : null;
            this.eating = !move && Math.random() < 0.75;
        }
        // Hens scatter when someone runs up
        const near = Math.hypot(friend.x - this.position.x, friend.z - this.position.z);
        const scared = this.type === 'hen' && near < 1.3;
        if (scared) {
            const a = Math.atan2(this.position.x - friend.x, this.position.z - friend.z) + (Math.random() - 0.5);
            this.goal = { x: this.position.x + Math.sin(a) * 2.5, z: this.position.z + Math.cos(a) * 2.5 };
            this.wait = 2;
            this.eating = false;
        }
        this.want = this.goal ? (scared || near < 2 ? 2.2 : this.type === 'hen' ? 0.45 : 0.7) : 0;
    }

    update(dt, friend) {
        this.think(dt, friend);
        this.clock += dt;
        if (this.goal) {
            const angle = Math.atan2(this.goal.x - this.position.x, this.goal.z - this.position.z) - this.heading;
            this.heading += clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -5 * dt, 5 * dt);
        }
        this.speed += (this.want - this.speed) * Math.min(1, dt * 5);
        const step = this.speed * dt;
        const [x, z] = RideWorld.collide(this.position.x + Math.sin(this.heading) * step, this.position.z + Math.cos(this.heading) * step, this.radius, RideWorld.arenaSolids);
        if (this.goal && this.type !== 'dog' && Math.hypot(x - this.position.x, z - this.position.z) < step * 0.4) this.goal = null;
        this.position.set(x, RideWorld.height(x, z), z);
        this.root.position.copy(this.position);
        this.root.rotation.y = this.heading;
        this.pose(dt);
    }

    pose(dt) {
        const b = this.bones, m = this.model, bend = (bone, axis, angle) => Rig.bend(m, b[bone], axis, angle);
        this.rest.forEach(([bone, q]) => bone.quaternion.copy(q));
        this.root.updateMatrixWorld(true);
        const v = this.speed, pace = this.gait * (1 + v * 0.16);
        this.phase += v * dt / pace;
        const p = this.phase * Math.PI * 2, swing = Math.min(1, v / 0.4) * (this.type === 'hen' ? 0.5 : 0.36 + v * 0.05);
        const t = this.clock;
        this.eat += ((this.eating ? 1 : 0) - this.eat) * Math.min(1, dt * 3);
        const leg = (upper, lower, foot, phase, back) => {
            const s = Math.sin(phase), lift = Math.max(0, Math.cos(phase));
            bend(upper, 'x', -s * swing);
            bend(lower, 'x', (back ? 1 : -1) * lift * swing * 1.2);
            bend(foot, 'x', (back ? -0.4 : 1.4) * lift * swing);
        };
        if (this.type === 'hen') {
            leg('L_Thigh', 'L_Calf', 'L_Foot', p, true);
            leg('R_Thigh', 'R_Calf', 'R_Foot', p + Math.PI, true);
            // Quick pecks at the ground
            const beat = (t * 0.9) % 1, peck = this.eat * (0.55 + 0.45 * Math.abs(Math.sin(beat * Math.PI * 3)));
            bend('Spine', 'x', peck * 0.5);
            bend('Neck', 'x', peck * 0.9 + (v > 0.1 ? 0.18 * Math.sin(p * 2) : 0));
            bend('Head', 'y', (1 - this.eat) * Math.round(Math.sin(t * 1.3) * 1.4) * 0.4);
        } else {
            // Diagonal pairs of legs move together
            leg('L_Thigh', 'L_Calf', 'L_Foot', p, true);
            leg('R_UpperArm', 'R_Forearm', 'R_Hand', p, false);
            leg('R_Thigh', 'R_Calf', 'R_Foot', p + Math.PI, true);
            leg('L_UpperArm', 'L_Forearm', 'L_Hand', p + Math.PI, false);
            m.position.y = Math.abs(Math.sin(p)) * 0.025 * Math.min(1, v / 2);
            bend('Neck', 'x', this.eat * 0.75);
            bend('Neck1', 'x', this.eat * 0.35);
            bend('Head', 'x', this.eat * (0.1 + 0.05 * Math.sin(t * 9)));
            bend('Head', 'y', (1 - this.eat) * Math.sin(t * 0.6) * 0.3);
            if (this.type === 'dog') {
                const wag = Math.sin(t * (v > 0.3 ? 9 : 13)) * 0.32;
                ['Tail', 'Tail1', 'Tail2'].forEach(name => bend(name, 'y', wag));
            }
        }
    }
}
