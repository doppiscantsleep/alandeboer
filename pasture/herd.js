import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { addFlyMask, addWraps, addCatchlights } from './tack.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
const legNames = ['back_l', 'front_l', 'back_r', 'front_r'];
const animals = [
    { name: 'Frank',  home: [-2.54, -7.63], yaw: .79, scale: 1.00, chestnut: true, graze: true },
    { name: 'Tilly',  home: [-.68, -6.72], yaw: -.32, scale: .66, donkey: true },
    { name: 'Blade',  home: [1.02, -7.35], yaw: -.55, scale: 1.065 },
    { name: 'Murray', home: [3.49, -9.11], yaw: -.91, scale: 1.025, mask: true },
];

// Preserve the original hair grain and muscle definition while changing
// the coat. Markings live in bind space so they follow the skin as it moves.
function coat(material, animal) {
    material.roughness = animal.donkey ? .81 : animal.chestnut ? .57 : .43;
    material.customProgramCacheKey = () => animal.name;
    const color = animal.chestnut ? `
        diffuseColor.rgb *= vec3(.94, .71, .68);
    ` : animal.donkey ? `
        float stripe = (1. - smoothstep(.01,.065,abs(p.x))) * smoothstep(1.35,1.58,p.y);
        float belly = (1. - smoothstep(.77,1.08,p.y)) * smoothstep(.35,.75,p.y);
        float pale = max(belly, muzzle);
        vec3 grey = vec3(.97,.94,.93) * (1. - .67 * stripe);
        grey *= 1. - .64 * smoothstep(1.95,2.08,p.y);
        diffuseColor.rgb = f * mix(grey, vec3(2.30,2.25,2.18), pale);
    ` : `
        vec3 bay = ${animal.mask ? 'vec3(.50,.282,.216)' : 'vec3(.245,.172,.161)'};
        float points = 1. - smoothstep(.34,.94,p.y);
        vec3 hair = mix(bay,vec3(.12,.093,.081),points);
        hair = mix(hair,vec3(.16,.111,.091),muzzle);
        ${animal.mask ? 'hair = mix(hair, vec3(1.22,1.19,1.12), (1.-smoothstep(.23,.32,p.y)) * smoothstep(.09,.156,p.y));' : ''}
        diffuseColor.rgb = f * hair;
    `;
    material.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 coatPoint;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\ncoatPoint = position;');
        // Satin highlights on the coat reflect the upper hemisphere.
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
            vec3 skyNormal = inverseTransformDirection(normal, viewMatrix);
            float rim = pow(1.0 - max(0.,dot(normal, normalize(vViewPosition))), 3.);
            float up = smoothstep(-.23,.76,skyNormal.y);
            float sheen = (.007 + .074 * rim) * up * smoothstep(.35,1.2,p.y);
            outgoingLight += hemisphereLights[0].skyColor * sheen;
            #include <opaque_fragment>
        `);
        shader.fragmentShader = 'varying vec3 coatPoint;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            vec3 p = coatPoint;
            float muzzle = smoothstep(1.42,1.68,p.z) * (1. - smoothstep(1.35,1.69,p.y));
            float f = dot(diffuseColor.rgb, vec3(.44,.41,.15));
            ${color}
        `);
    };
}

// Fine overlapping locks follow the same three joints as the crest. The
// roots follow the spine, while the ends spread down the sides of the neck.
function combMane(part, animal) {
    const vertices = [], colors = [], joints = [], weights = [], indices = [];
    const id = name => part.skeleton.bones.findIndex(b => b.name === name);
    const root = id('root'), neck = id('neck'), head = id('head');
    const base = new THREE.Color(animal.chestnut ? 0x8e4427 : 0x19151a);
    let seed = 19;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const tint = new THREE.Color();
    for (let k = 0; k < 660; k++) {
        const start = .51 + .92 * random();
        const side = random() > .026 ? -1 : 1;
        const length = (.20 + .17 * random()) * (side < 0 ? 1 : .57);
        const sweep = .067 * random() + .147 - .173 * smoothstep(start, 1.17, 1.46);
        const width = .0023 + .0046 * random();
        const lift = .017 * random() + .005 * Math.sin(start * 47);
        const brightness = .32 + random() ** 2 * 1.78;
        for (let j = 0; j <= 8; j++) {
            const t = j / 8;
            const z = start + sweep * t + .004 * Math.sin(8 * t + start * 41);
            const crest = 2.022 - .26 * ((z - 1.42) / .96) ** 2;
            const bend = Math.sin(Math.PI * t);
            const y = crest + .003 + lift + .018 * bend - length * t ** 1.38;
            const breadth = .247 + .18 * (1.16 - z);
            const x = side * (breadth * (side < 0 ? .85 : .48) * Math.sin(t * 1.37) + .012 * bend + .006 * random()) + .008 * (1 - t);
            const i = vertices.length / 3;
            tint.copy(base).multiplyScalar(brightness * (.65 + .46 * bend));
            for (const edge of [-1, 1]) {
                const d = z + edge * width * (1.05 - t * .95);
                vertices.push(x, y, d);
                tint.toArray(colors, colors.length);
                const h = smoothstep(d - .12 * (y - 1.762), 1.146, 1.463);
                const n = (1 - h) * smoothstep(d + .48 * (y - 1.498), .37, 1.034);
                joints.push(root, neck, head, 0);
                weights.push(1 - h - n, n, h, 0);
            }
            if (j) indices.push(i-2,i-1,i, i,i-1,i+1);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mane = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({
        roughness: .62, vertexColors: true, side: THREE.DoubleSide,
    }));
    mane.bind(part.skeleton, part.bindMatrix);
    mane.receiveShadow = true;
    // The underlying skinned body handles picking.
    mane.raycast = () => {};
    mane.boundingSphere = part.boundingSphere;
    return mane;
}

function buildModel(source, animal) {
    const model = clone(source);
    const bones = {};
    let hair;
    model.traverse(part => {
        if (part.isBone) bones[part.name] = part;
        if (!part.isSkinnedMesh) return;
        // Enclose both raised and lowered poses for picking and culling.
        part.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, .24), 2.3);
        part.castShadow = part.receiveShadow = true;
        const mat = part.material = part.material.clone();
        if (mat.name === 'body') coat(mat, animal);
        if (mat.name === 'mane') {
            mat.color.setHex(animal.chestnut ? 0xa87658 : animal.donkey ? 0x595861 : 0x4e494f);
            mat.roughness = .66;
            const geo = part.geometry = part.geometry.clone();
            const pos = geo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
                if (animal.donkey) {
                    // A short standing mane and a narrow tail with a dark brush.
                    pos.setX(i, x * (z < 0 ? lerp(.47, .14, smoothstep(y, .43, .81)) : .37));
                } else if (z >= 0 && z < 1.57) {
                    // Tuck the coarse locks under the finer strands,
                    // keeping the original forelock and tail.
                    const fade = smoothstep(z, 1.35, 1.57);
                    pos.setX(i, x * lerp(.62, 1, fade));
                    pos.setY(i, y - .045 * (1 - fade));
                }
            }
            if (!animal.donkey) hair = combMane(part, animal);
        }
    });
    if (hair) model.add(hair);
    if (animal.donkey) {
        for (const ear of [bones.ear_l, bones.ear_r]) ear.scale.set(1.32, 1.95, 1.28);
        addWraps(model);
    }
    if (animal.mask) addFlyMask(model);
    addCatchlights(model);
    model.scale.set(.81, 1, animal.donkey ? .94 : 1).multiplyScalar(animal.scale);
    animal.bones = bones;
    animal.legs = legNames.map(key => ({ upper: bones[key], lower: bones[key + '_knee'] }));
    return model;
}

function nameTag(name) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 144;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#112925ed';
    ctx.strokeStyle = '#f2cd88';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 8, 492, 124, 62);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff4cf';
    ctx.font = 'bold 70px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, 256, 92);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({
        map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    tag.renderOrder = 15;
    tag.scale.set(.91, .256, 1);
    tag.visible = false;
    return tag;
}

export function createHerd(group) {
    return animals.map((entry, i) => {
        const g = new THREE.Group();
        g.position.set(entry.home[0], 0, entry.home[1]);
        g.rotation.y = entry.yaw;
        group.add(g);
        const tag = nameTag(entry.name);
        tag.position.set(0, 2.92 * entry.scale, .43);
        g.add(tag);
        return {
            ...entry, g, tag, ph: i * 1.94, stride: 0, pace: 0, walk: false,
            lowered: Number(!!entry.graze), until: 8 + i * 3, noticeUntil: 0, nodUntil: 0, labelUntil: 0,
        };
    });
}

export function frameHerd(herd, portrait) {
    const narrow = [[-2.35,-9.22],[-.42,-6.81],[.55,-7.90],[2.73,-10.07]];
    herd.forEach((a, i) => {
        a.home = portrait ? narrow[i] : animals[i].home;
        a.g.position.set(a.home[0], 0, a.home[1]);
        a.g.rotation.y = a.yaw;
        a.walk = false;
        a.graze = !!animals[i].graze;
        a.lowered = +a.graze;
        a.pace = 0;
        a.until = 8 + i * 3;
        a.labelUntil = a.noticeUntil = a.nodUntil = 0;
    });
}

export async function loadHerd(herd, register) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { scene } = await new GLTFLoader().loadAsync('/pasture/herd.glb');
    const models = herd.map(animal => buildModel(scene, animal));
    for (const [index, animal] of herd.entries()) {
        animal.g.add(models[index]);
        register(animal);
    }
}

function roam(a, herd, t) {
    a.graze = Math.random() < .57;
    a.until = t + 6 + Math.random() * 9;
    if (Math.random() > .36) return;
    // Walk between nearby patches, keeping a clear lane for neighbouring heads.
    const p = a.g.position;
    for (let i = 0; i < 6; i++) {
        const x = a.home[0] + (Math.random() - .5) * 1.7;
        const z = a.home[1] - Math.random() * 2.35 + .34;
        if (Math.hypot(x - p.x, z - p.z) < 1.05) continue;
        if (herd.some(b => {
            if (a === b) return false;
            const radius = (a.scale + b.scale) * 1.14;
            return Math.hypot(x - b.g.position.x, z - b.g.position.z) < radius ||
                (b.walk && Math.hypot(x - b.destX, z - b.destZ) < radius);
        })) continue;
        a.destX = x;
        a.destZ = z;
        a.walk = true;
        break;
    }
}

const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function animateHerd(herd, t, dt, now, calm, camera, dog) {
    for (const a of herd) {
        if (!a.bones) continue;
        const { g, bones, ph, scale } = a;
        const p = g.position;
        const watch = now < a.noticeUntil;
        const beat = t + ph;
        if (calm) a.walk = false;
        if (t > a.until && !calm && !watch && !a.walk) roam(a, herd, t);

        let yaw = a.yaw;
        let step = 0;
        if (a.walk && !watch) {
            const dx = a.destX - p.x, dz = a.destZ - p.z;
            const distance = Math.hypot(dx, dz);
            yaw = Math.atan2(dx, dz);
            const align = Math.max(0, Math.cos(angleTo(g.rotation.y, yaw)));
            step = Math.min(distance, .62 * scale * dt * align * align);
            if (distance < .055) {
                a.walk = false;
                a.until = t + 7;
            } else {
                p.x += step * dx / distance;
                p.z += step * dz / distance;
            }
        }
        const turn = angleTo(g.rotation.y, yaw);
        g.rotation.y += clamp(turn, -dt, dt);
        const turning = Math.min(1, Math.abs(turn) * 2);
        const speed = Math.max(step / Math.max(dt * scale, .00001), turning * .27);
        a.stride += speed * dt * 6.6;
        a.pace = damp(a.pace, speed * 1.6, 9, dt);

        // Four-beat walk. The hoof travels back during stance and clears
        // the grass on the return stroke, flexing the knee or hock.
        a.legs.forEach(({upper, lower}, i) => {
            const phase = a.stride - i * Math.PI * .5;
            const lift = Math.max(0, Math.sin(phase)) ** 2;
            const knee = (i % 2 ? .53 : -.41) * lift * a.pace;
            upper.rotation.x = Math.cos(phase) * .205 * a.pace - knee * .5 + .042 * Math.sin(i * 2 + ph);
            lower.rotation.x = knee;
        });
        const focus = dog || camera.position;
        const look = angleTo(g.rotation.y, Math.atan2(focus.x - p.x, focus.z - p.z));
        const target = watch ? clamp(look, -.76, .76) : Math.sin(.61 * beat) * .115;
        a.lowered = damp(a.lowered, a.graze && !watch && !a.walk ? 1 : 0, 2.6, dt);
        const graze = a.lowered;
        const nod = now < a.nodUntil ? .145 * Math.sin((a.nodUntil - now) * 8) : 0;
        const bob = .024 * Math.sin(beat * 1.7) + a.pace * Math.sin(a.stride * 2) * .042;
        bones.neck.rotation.order = 'YXZ';
        bones.neck.rotation.y = damp(bones.neck.rotation.y, target * .46, 3.4, dt);
        bones.neck.rotation.x = lerp(watch ? -.41 : -.225 + bob, 1.405 + bob * .39, graze);
        bones.head.rotation.y = damp(bones.head.rotation.y, target * .54, 4.2, dt);
        bones.head.rotation.x = lerp(.175 + bob + nod, -.76 + Math.sin(beat * 4.2) * .028, graze);
        const flick = Math.max(0, Math.sin(beat * 1.82)) ** 13;
        bones.ear_l.rotation.z = (a.donkey ? -.21 : .16) - flick * .32;
        bones.ear_r.rotation.z = (a.donkey ? .24 : -.10) + .12 * Math.sin(beat * 1.45);
        const swish = Math.sin(beat * 4) * (.048 + .49 * Math.max(0, Math.sin(beat * .89)) ** 4);
        bones.tail.rotation.z = swish;
        bones.tail_tip.rotation.z = .12 * Math.sin(beat * 4 - .74) + swish * .34;
        bones.root.scale.x = 1 + .006 * Math.sin(beat * 1.42);
        a.tag.visible = now < a.labelUntil;
        a.tag.material.opacity = smoothstep(a.labelUntil - now, 0, .4);
    }
}
