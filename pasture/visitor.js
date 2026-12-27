import * as THREE from 'three';
import { turnTo } from './range.js';
import { nameTag } from './herd.js';

const { clamp, smoothstep } = THREE.MathUtils;

// The sun shadow is too coarse to catch the small space under a lifted
// paw. Project a soft contact patch from each ankle down to the path.
function contactShade(group, model) {
    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        vertexShader: `
            varying vec2 coord;
            void main() {
                coord = uv * 2. - 1.;
                gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
            }`,
        fragmentShader: `
            varying vec2 coord;
            void main() {
                float opacity = pow(max(0.,1. - dot(coord, coord)), 2.);
                gl_FragColor = vec4(.04,.017,.009, opacity * .61);
            }`,
    });
    const shade = new THREE.InstancedMesh(geometry, material, 5);
    shade.frustumCulled = false;
    group.add(shade);
    const joints = ['wristL','wristR','ankleL','ankleR'].map(n => model.getObjectByName(n));
    const patch = new THREE.Object3D();
    return () => {
        model.updateWorldMatrix(true, true);
        for (let i = 0; i < joints.length; i++) {
            const front = i < 2;
            patch.position.set(0, front ? -.058 : -.052, front ? .026 : .012)
                .applyMatrix4(joints[i].matrixWorld);
            const size = .164 * (1 - smoothstep(patch.position.y, 0, .064));
            patch.position.y = .004;
            patch.scale.set(size, 1, size);
            patch.updateMatrix();
            shade.setMatrixAt(i, patch.matrix);
        }
        patch.position.copy(model.parent.position);
        patch.position.y = .003;
        patch.scale.set(.49, 1, .88);
        patch.rotation.y = model.parent.rotation.y;
        patch.updateMatrix();
        shade.setMatrixAt(4, patch.matrix);
        shade.instanceMatrix.needsUpdate = true;
    };
}

// Clark has his own side of the fence. He can follow a scent along the
// verge, trot back when called, and look between the visitor and the herd.
export function createVisitor(group, register, toy) {
    const dog = new THREE.Group();
    const tag = nameTag('Clark');
    tag.scale.multiplyScalar(.46);
    tag.position.y = .85;
    const ball = toy.clone();
    const home = new THREE.Vector3(-.59, .047, -2.53);
    group.add(dog, ball);
    dog.add(tag);
    let rig, lastStop, lift, speed, called, settleAt, lookAt, petUntil, targetX, targetZ;
    let fetching, tossAt, pickup, mouth, shade;
    const landing = new THREE.Vector3(-1.98, home.y, -1.92);
    const p = dog.position;

    function reset() {
        p.set(-2.42, 0, -1.43);
        dog.rotation.y = 1.94;
        lift = speed = petUntil = 0;
        targetX = p.x;
        targetZ = p.z;
        lastStop = 3.5;
        called = fetching = false;
        ball.position.copy(home);
        ball.visible = true;
        tag.visible = false;
    }
    function call() {
        called = true;
        fetching = false;
        ball.position.copy(home);
        targetX = .09;
        targetZ = -2.78;
        settleAt = lookAt = Infinity;
    }
    function pet(t) {
        petUntil = t + 3.6;
        if (called && Number.isFinite(settleAt)) {
            lookAt = t;
            settleAt = t + 6;
        }
    }
    function toss(t) {
        if (fetching) return;
        called = false;
        fetching = 'chasing';
        pickup = Infinity;
        tossAt = t;
        targetX = landing.x;
        targetZ = landing.z;
    }
    async function load() {
        const { createClark } = await import('./clark.js');
        rig = await createClark();
        dog.add(rig.model);
        mouth = rig.model.getObjectByName('head');
        shade = contactShade(group, rig.model);
        register(dog, ball);
    }
    function update(t, dt, calm, camera, herd) {
        if (!rig) return null;
        if (fetching === 'chasing') {
            const u = clamp((t - tossAt) / .74, 0, 1);
            ball.position.set(THREE.MathUtils.lerp(home.x, targetX, u),
                home.y + 2.45 * u * (1 - u), THREE.MathUtils.lerp(home.z, targetZ, u));
        }
        const dx = targetX - p.x, dz = targetZ - p.z;
        const distance = Math.hypot(dx, dz) - (fetching ? .27 : 0);
        const moving = distance > .075;
        let yaw = dog.rotation.y;
        if (moving) {
            yaw = Math.atan2(dx, dz);
            lastStop = t;
        } else if (fetching) {
            if (pickup === Infinity) pickup = Math.max(t, tossAt + .68);
            if (t > pickup + .42) {
                if (fetching === 'chasing') {
                    fetching = 'returning';
                    targetX = home.x;
                    targetZ = home.z;
                    pickup = Infinity;
                } else call();
            }
        } else if (called) {
            if (settleAt === Infinity) {
                settleAt = t + 11;
                lookAt = t + 2.3;
            }
            const guest = herd.find(a => a.visit);
            const watch = (t < lookAt || t > lookAt + 5) && t >= petUntil;
            const focus = watch ? guest?.g.position || { x: -.55, z: -4.9 } : camera.position;
            yaw = Math.atan2(focus.x - p.x, focus.z - p.z);
            if (!watch) yaw += .29;
            if (t >= settleAt && !calm) {
                called = false;
                lastStop = t;
            }
        } else if (t < petUntil) {
            yaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
        } else if (!calm && t - lastStop > 4.8) {
            targetX = p.x < -.3 ? .65 + Math.random() * 1.27 : -.83 - Math.random() * 1.63;
            targetZ = -2.8 + Math.random() * 1.22;
        }
        const error = turnTo(dog.rotation.y, yaw);
        const turn = clamp(error, -dt * 3.85, dt * 3.85);
        dog.rotation.y += turn;
        const pace = fetching ? 1.58 : called ? 1.38 : .66;
        const desired = moving ? Math.min(pace, 3.2 * distance) * smoothstep(Math.cos(error), .45, .97) : 0;
        speed += clamp(desired - speed, -4.8 * dt, 3.9 * dt);
        p.x += speed * dt * Math.sin(dog.rotation.y);
        p.z += speed * dt * Math.cos(dog.rotation.y);
        if (calm) {
            if (called || fetching) p.set(targetX, 0, targetZ);
            dog.rotation.y = yaw;
            speed = 0;
        }
        const alert = t < petUntil ? 1 : called ? .84 : fetching ? .23 : 0;
        const retrieve = fetching ? smoothstep(t - pickup, 0, .4) : 0;
        lift = Math.max(retrieve, lift - dt * 3.5);
        rig.update(t, calm ? 0 : dt, Math.max(speed, .13 * Math.abs(turn) / Math.max(dt, .001)), alert, lift);
        // A quarter turn of the shoulders leaves the tail and back paws
        // in profile while he keeps his eyes on the visitor.
        if (called && !moving && t >= lookAt && t < lookAt + 5) {
            mouth.rotation.y -= .29 * smoothstep(t - lookAt, 0, .56);
        }
        shade();
        if (fetching === 'returning') ball.position.set(0, -.048, .159).applyMatrix4(mouth.matrixWorld);
        tag.visible = t < petUntil;
        tag.material.opacity = smoothstep(petUntil - t, 0, .32);
        return called ? p : null;
    }
    reset();
    return { load, reset, call, pet, toss, update };
}
