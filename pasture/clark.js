import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
const { PI, sin, cos } = Math;
const turn = 2 * PI;

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
}

function painted(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
}

// Short guard hairs pick up the exact coat colour at their roots. They use
// the same joints as the underlying surface when the ears and tail move.
function brushCoat(skin) {
    const { position, normal, uv, skinIndex, skinWeight } = skin.geometry.attributes;
    const points = [], normals = [], coords = [], joints = [], weights = [], colors = [];
    const root = new THREE.Vector3(), n = new THREE.Vector3(), tangent = new THREE.Vector3();
    const p = new THREE.Vector3(), side = new THREE.Vector3();
    let seed = 1643;
    const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
    for (let i = 0; i < position.count; i++) {
        root.fromBufferAttribute(position, i);
        if (root.y < .04 || root.z > .35 || random() < .22) continue;
        n.fromBufferAttribute(normal, i).normalize();
        const back = smoothstep(root.y, .18, .32) * (1 - smoothstep(root.y, .42, .54));
        tangent.set(random() * .33 - .165, -.83 + .51 * back, -.3 - .62 * back);
        if (root.z < -.17 && root.y > .407) tangent.set(0, 1, random() * .26 - .12);
        tangent.addScaledVector(n, .34 - tangent.dot(n)).normalize();
        side.crossVectors(tangent, n).normalize().multiplyScalar(.00016 + random() * .00035);
        const length = (.005 + .005 * random()) * (root.y > .48 ? .4 : 1);
        const value = .74 + random() * .45;
        for (const edge of [-1, 1, 0]) {
            p.copy(root).addScaledVector(side, edge).addScaledVector(tangent, edge ? 0 : length);
            points.push(p.x, p.y, p.z);
            normals.push(n.x, n.y, n.z);
            coords.push(uv.getX(i), uv.getY(i));
            joints.push(skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i));
            weights.push(skinWeight.getX(i), skinWeight.getY(i), skinWeight.getZ(i), skinWeight.getW(i));
            const shade = edge ? value : value * 1.18;
            colors.push(shade, shade, shade);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const fur = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({
        map: skin.material.map, vertexColors: true, roughness: .72,
    }));
    fur.bind(skin.skeleton, skin.bindMatrix);
    fur.frustumCulled = false;
    fur.receiveShadow = true;
    fur.raycast = () => {};
    skin.parent.add(fur);
}

function collar(neck) {
    const leather = painted(1024, 64, (ctx, w, h) => {
        ctx.fillStyle = '#b20a18';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#700814';
        for (let i = 0; i < w; i += 3) ctx.fillRect(i, 0, 1, h);
        for (const y of [27, 45]) {
            ctx.fillStyle = '#e89967';
            for (let x = 0; x < w; x += 9) ctx.fillRect(x, y, 6, 2);
        }
        ctx.strokeStyle = '#694021';
        ctx.lineWidth = 4;
        ctx.strokeRect(320, 22, 48, 22);
        ctx.strokeStyle = '#dfb45e';
        ctx.lineWidth = 2;
        ctx.strokeRect(320, 21, 48, 22);
        ctx.fillStyle = '#d4a851';
        for (let x = 381; x < 478; x += 22) ctx.fillRect(x, 31, 6, 3);
    });
    const red = new THREE.MeshStandardMaterial({ map: leather, roughness: .6, side: THREE.DoubleSide });
    const brass = new THREE.MeshStandardMaterial({ color: 0xedb951, metalness: .34, roughness: .3 });
    // A turned edge gives the leather band thickness when seen from above.
    const profile = [[.092, -.015], [.1, -.016], [.101, -.015], [.097, -.013],
        [.094, .013], [.092, .016], [.089, .016], [.084, .013], [.092, -.015]];
    const strap = mesh(neck, new THREE.LatheGeometry(
        profile.map(([x, y]) => new THREE.Vector2(x, y)), 48
    ), red, 0, .086, .039);
    const { position, uv } = strap.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        uv.setY(i, .45 + position.getY(i) * 11);
    }
    strap.rotation.x = .445;
    const ring = mesh(strap, new THREE.TorusGeometry(.011, .0018, 6, 18), brass, 0, -.015, .102);
    ring.rotation.y = PI / 2;
    const tag = new THREE.Group();
    strap.add(tag);
    tag.position.set(0, -.024, .106);
    const disk = mesh(tag, new THREE.CylinderGeometry(.019, .019, .0032, 32), brass, 0, -.016, 0);
    disk.rotation.x = PI / 2;
    const engraving = painted(192, 192, ctx => {
        ctx.fillStyle = '#edbb56';
        ctx.fillRect(0, 0, 192, 192);
        ctx.strokeStyle = '#995f21';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(96, 96, 87, 0, turn);
        ctx.stroke();
        ctx.fillStyle = '#5c3715';
        ctx.font = 'bold 41px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLARK', 96, 113);
    });
    mesh(tag, new THREE.CircleGeometry(.019, 32), new THREE.MeshStandardMaterial({
        map: engraving, metalness: .22, roughness: .33,
    }), 0, -.016, .0017);
    return tag;
}

function whiskers(head) {
    const points = [];
    for (const sign of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
            const x = sign * (.028 + .013 * i / 8);
            const y = -.026 + .011 * cos(i * 7.2);
            const z = .159 - .0049 * i;
            const sweep = .014 * cos(i * 2.13) - .024;
            const curve = new THREE.QuadraticBezierCurve3(
                new THREE.Vector3(x, y, z),
                new THREE.Vector3(x + sign * .024, y + .007, z + .33 * sweep),
                new THREE.Vector3(x + sign * (.042 + .009 * sin(i * 2)), y - .008 + .008 * sin(i * 3.3), z + sweep)
            ).getPoints(5);
            for (let k = 1; k < curve.length; k++) {
                curve[k - 1].toArray(points, points.length);
                curve[k].toArray(points, points.length);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.LineBasicMaterial({ color: 0x4b4139, transparent: true, opacity: .18, depthWrite: false });
    head.add(new THREE.LineSegments(geometry, material));
}

function eyes(head) {
    const iris = new THREE.MeshStandardMaterial({ color: 0x653617, roughness: .22 });
    const pupil = new THREE.MeshStandardMaterial({ color: 0x0d0908, roughness: .13 });
    const reflection = new THREE.MeshBasicMaterial({ color: 0xddecfc });
    const ball = new THREE.SphereGeometry(1, 18, 10);
    return [-1, 1].map(sign => {
        const eye = new THREE.Group();
        head.add(eye);
        eye.position.set(sign * .046, .0475, .0815);
        eye.rotation.y = sign * .42;
        mesh(eye, ball, iris).scale.set(.014, .0108, .007);
        mesh(eye, ball, pupil, -sign * .0014, .0005, .0032).scale.set(.0086, .0089, .0055);
        mesh(eye, ball, reflection, -.003, .004, .008).scale.set(.002, .0015, .0009);
        return eye;
    });
}

// A leg is solved in the dog's sagittal plane. Hip and shoulder joints bend
// in opposite directions. Keep the pad level through the planted part of a step.
function leg(bones, side, front) {
    const upper = bones[(front ? 'front' : 'rear') + side];
    const lower = bones[(front ? 'elbow' : 'knee') + side];
    const hock = bones['hock' + side];
    const paw = bones[(front ? 'wrist' : 'ankle') + side];
    const joint = front ? paw : hock;
    const lengthA = Math.hypot(lower.position.y, lower.position.z);
    const lengthB = Math.hypot(joint.position.y, joint.position.z);
    const angleA = Math.atan2(-lower.position.z, -lower.position.y);
    const angleB = Math.atan2(-joint.position.z, -joint.position.y);
    const reach = -lower.position.y - joint.position.y;
    const restZ = lower.position.z + joint.position.z;
    const height = upper.position.y;
    return (phase, stride, stance, amount, bob) => {
        const swing = Math.max(0, (phase - stance) / (1 - stance));
        const arc = sin(PI * swing) ** 2;
        // The paw moves backward at ground speed until toe-off, then swings forward.
        const z = stride * (.5 * stance - phase + smoothstep(swing, 0, 1));
        const lift = amount * arc;
        const ankle = front ? 0 : -.65 * z / .19 + .21 * lift;
        const y = reach + bob - lift * (front ? .062 : .055) + .086 * (1 - cos(ankle));
        const dz = restZ + z + .086 * sin(ankle);
        // A little scapular travel keeps the toes grounded at full extension.
        const maxY = Math.sqrt(Math.max(0, (lengthA + lengthB - .0008) ** 2 - dz ** 2));
        upper.position.y = height - Math.max(0, y - maxY);
        const solvedY = Math.min(y, maxY);
        const r = Math.max(.01, Math.hypot(solvedY, dz));
        const spread = (r * r + lengthA ** 2 - lengthB ** 2) / (2 * r * lengthA);
        const a = Math.atan2(-dz, solvedY) + (front ? 1 : -1) * Math.acos(clamp(spread, -1, 1));
        const b = Math.atan2(-dz - lengthA * sin(a), solvedY - lengthA * cos(a));
        upper.rotation.x = a - angleA;
        lower.rotation.x = b - angleB - upper.rotation.x;
        if (!front) hock.rotation.x = ankle - (b - angleB);
        paw.rotation.x = (front ? angleB - b : -ankle) + .4 * lift;
    };
}

export async function createClark() {
    const { scene: model } = await new GLTFLoader().loadAsync('/pasture/clark.glb');
    const skin = model.getObjectByName('Clark');
    skin.castShadow = skin.receiveShadow = true;
    // Picking can happen mid-stride, with the muzzle in the grass too.
    skin.boundingBox = new THREE.Box3(new THREE.Vector3(-.29, -.08, -.49), new THREE.Vector3(.29, .79, .61));
    skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .32, .05), .72);
    brushCoat(skin);
    const closure = { value: 0 };
    // The damp nose reflects the sky more sharply than the coat.
    skin.material.onBeforeCompile = shader => {
        shader.uniforms.eyeClosure = closure;
        shader.vertexShader = 'varying vec3 restPoint;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nrestPoint = position;');
        shader.fragmentShader = 'uniform float eyeClosure; varying vec3 restPoint;\n' + shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>', `
                #include <roughnessmap_fragment>
                // Cover the painted eyes as the eyelids close over the corneas.
                vec2 p = vec2(abs(restPoint.x)-.046, restPoint.y-.555);
                float socket = 1. - smoothstep(.011,.019,length(p*vec2(.79,1.)));
                float fold = smoothstep(.0006,.0028,abs(p.y + .002 - 9. * p.x * p.x));
                vec3 lid = mix(vec3(.019,.009,.005), vec3(.35,.142,.043), fold);
                diffuseColor.rgb = mix(diffuseColor.rgb, lid,
                    socket * eyeClosure * smoothstep(.326,.343,restPoint.z));
                float nose = smoothstep(.433, .449, restPoint.z) * (1. - smoothstep(.023,.032,abs(restPoint.x)));
                roughnessFactor = mix(roughnessFactor,.34,nose);
            `).replace('#include <opaque_fragment>', `
                float edge = pow(1. - max(0., dot(normal, normalize(vViewPosition))), 3.);
                outgoingLight += vec3(.83,.88,1.) * (.025 * edge + nose * .019);
                #include <opaque_fragment>
            `);
    };
    const bones = Object.fromEntries(skin.skeleton.bones.map(b => [b.name, b]));
    const { body, neck, head, tail, tip } = bones;
    const tag = collar(neck);
    const pair = eyes(head);
    whiskers(head);
    const feet = [leg(bones, 'L', true), leg(bones, 'R', true), leg(bones, 'R', false), leg(bones, 'L', false)];
    const rest = body.position.y;
    let cycle = 0, moving = 0, alert = 0, wave = 0;

    function update(t, dt, speed, attention, retrieve = 0) {
        if (!dt) {
            t = 0;
            cycle = moving = wave = 0;
            alert = attention;
        } else {
            moving = damp(moving, smoothstep(speed, .01, .29), 15, dt);
            alert = damp(alert, attention, 6, dt);
        }
        const stride = clamp(.29 + .15 * speed, .29, .54);
        const trot = smoothstep(speed, .67, 1.45);
        cycle = (cycle + dt * speed / stride) % 1;
        const beat = cycle * turn;
        const bob = moving * (.007 * sin(2 * beat - .55) - .005) + .0023 * sin(t * 3.2);
        body.position.y = rest + bob;
        const offset = lerp(.21, .025, trot);
        const stance = lerp(.56, .42, trot);
        for (let i = 0; i < 4; i++) {
            const phase = (cycle + .5 * (i % 2) + (i >= 2 ? offset : 0)) % 1;
            feet[i](phase, stride * moving, stance, moving, bob);
        }
        const sniff = Math.max(retrieve, smoothstep(cos(t * .56 - 2.68), .54, .965) * (1 - alert) * (1 - moving));
        neck.rotation.x = .05 + 1.715 * sniff - .16 * alert + .08 * moving + .018 * sin(t * 2.7);
        neck.rotation.y = .096 * sin(t * 1.3) + .085 * sniff * sin(t * 2.8);
        head.rotation.x = .07 * sin(1.91 * t) - .17 * alert + .068 * sniff * sin(12 * t) + .04 * moving * sin(beat * 2);
        head.rotation.y = .19 * sin(.89 * t) * (1 - .8 * alert);
        head.rotation.z = .057 * sin(1.44 * t) + alert * .11 * cos(t * 1.24);
        const flap = moving * .16 * sin(beat * 2 - 1.15) - .96 * sniff;
        bones.earL.rotation.x = flap + .04 * sin(3 * t);
        bones.earR.rotation.x = flap + .043 * sin(3 * t + 1);
        bones.earL.rotation.z = .11 * alert + .04 * sin(4.2 * t);
        bones.earR.rotation.z = -.11 * alert - .04 * sin(3.8 * t);
        const wag = .20 + .38 * alert + .06 * moving;
        wave = (wave + dt * (7 + 7 * alert + 2 * sin(t * 1.4))) % turn;
        tail.rotation.z = wag * sin(wave);
        tail.rotation.x = -.22 + alert * .27 + .08 * cos(wave * .5);
        tip.rotation.z = .63 * wag * sin(wave - .9);
        tip.rotation.x = .13 * cos(wave - 1.1);
        tag.rotation.x = -.49 - .4 * neck.rotation.x + .21 * moving * sin(beat * 2);
        tag.rotation.z = .23 * moving * cos(beat) + .045 * sin(t * 3.2);
        closure.value = smoothstep(cos(t * 1.85 + 1.3), .976, 1);
        for (const eye of pair) eye.scale.y = 1 - .94 * closure.value;
    }

    update(0, 0, 0, 0);
    return { model, update };
}
