import * as THREE from 'three';
import { meadowHeight } from './meadow.js';
import { createFarmstead } from './farmstead.js';

const { lerp, smoothstep } = THREE.MathUtils;

function farmSky(group, farm) {
    // The photo spans half a turn. Reflect it on the back of the dome,
    // keeping the distant farm level as the camera climbs over the fence.
    const uniforms = {
        farm: { value: farm },
        sunDir: { value: new THREE.Vector3() },
        evening: { value: 0 },
        light: { value: 1 },
        haze: { value: 0 },
        drift: { value: 0 },
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
        uniforms, depthWrite: false, side: THREE.BackSide, toneMapped: false,
        vertexShader: `
            varying vec3 ray;
            void main() {
                ray = position;
                vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * ray, 1.);
                gl_Position = clip.xyww;
            }`,
        fragmentShader: `
            varying vec3 ray;
            uniform sampler2D farm;
            uniform vec3 sunDir;
            uniform float light, evening, haze, drift;
            void main() {
                vec3 dir = normalize(ray);
                float u = .321 + atan(dir.x, -dir.z) / 3.141593;
                float v = .181 + asin(dir.y) * 1.44;
                u += drift * smoothstep(.29, .74, v);
                // Use an unbuilt stretch of the tree line behind the 3D farm.
                // Fold U the same way as mirrored wrapping so the photograph's
                // old buildings never reappear when looking back over the gate.
                float across = 1. - abs(mod(u, 2.) - 1.);
                vec3 rgb = texture2D(farm, vec2(across, v)).rgb;
                float houses = smoothstep(.152, .172, across) - smoothstep(.279, .299, across);
                float shed = smoothstep(.415, .432, across) - smoothstep(.451, .468, across);
                float mask = (houses + shed) * (1. - smoothstep(.244, .26, v));
                rgb = mix(rgb, texture2D(farm, vec2(across + .47, v)).rgb, mask);
                rgb = mix(vec3(.237, .286, .016), rgb, smoothstep(.01, .145, v));
                float sky = smoothstep(.211, .295, v);
                rgb = mix(rgb, vec3(.026,.126,.36), smoothstep(.89, 1.26, v));
                float glow = max(0., dot(dir, sunDir));
                float horizon = exp(-abs(dir.y) * 4.);
                // Low-angle sunlight warms the clouds, leaving the upper
                // sky and the field in blue shadow at either end of the day.
                vec3 late = rgb * vec3(.91,.41,.29) + vec3(.045,.024,.092);
                late += vec3(.39,.12,.03) * horizon * sky;
                rgb = mix(rgb, late, evening);
                rgb += sky * haze * (vec3(1.,.65,.29) * pow(glow, 12.) * (.25 + evening)
                                  + vec3(1.,.88,.63) * pow(glow, 280.) * .79);
                gl_FragColor = vec4(rgb * light, 1.);
                #include <colorspace_fragment>
            }`,
    }));
    sky.frustumCulled = false;
    sky.renderOrder = 10;
    group.add(sky);
    return sky;
}

function woodlot(group, atlas, trunks) {
    // A pair of irregular, overlapping shelterbelts gives parallax against
    // the horizon. Cut the outline around the four neighbouring crowns.
    const edges = [
        [2, 2, 2, 2, 2, 2, 2, 2, 2],
        [550, 566, 571, 592, 640, 652, 648, 607, 566],
        [1030, 1060, 1019, 1001, 978, 974, 970, 990, 995],
        [1680, 1690, 1710, 1710, 1695, 1686, 1686, 1704, 1715],
        [2171, 2171, 2171, 2171, 2171, 2171, 2171, 2171, 2171],
    ];
    const vertices = [], uvs = [], colors = [], indices = [];
    let seed = 7393;
    const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    function tree(x, z, height, type, hedge = false) {
        trunks.push([x, z, height]);
        const base = meadowHeight(x, z) - (hedge ? .49 * height : .37);
        const yaw = Math.atan2(-x, -7 - z) + (rand() - .5) * .82;
        const size = height / 724;
        const tone = .73 + rand() * .33;
        for (let j = 0; j <= 8; j++) {
            const i = vertices.length / 3;
            for (const side of [type, type + 1]) {
                const u = edges[side][j] + (side === type ? 4 : -4);
                const dx = (u - [315, 814, 1332, 1930][type]) * size;
                vertices.push(x + Math.cos(yaw) * dx, base + height * j / 8, z - Math.sin(yaw) * dx);
                uvs.push(u / 2172, j / 8);
                const t = (.53 + .47 * Math.min(1, j / 3)) * tone;
                colors.push(t, t, t * 1.12);
            }
            if (j) indices.push(i-2, i-1, i, i-1, i+1, i);
        }
    }
    for (let i = 0; i < 200; i++) {
        const angle = i * 2.4, r = 25 + 48 * rand();
        const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
        // Leave the vista of the farmhouse open.
        if (z < 0 && x / -z > -.78 && x / -z < .5) continue;
        tree(x, z - 7, 3.2 + rand() ** 2 * 9, Math.floor(rand() * 4));
    }
    for (const cluster of [[-10,-13,6,0], [-13,-16,8,3], [11.4,-15,7.9,2], [9.8,-19,4.8,1],
                            [12,-22,6,1], [8.7,-22,3.3,1], [-8,6,8,2], [9,4,6,3], [10,6,5,0]]) {
        tree(...cluster);
    }
    // A low shelterbelt recedes behind the roofs. Keep it low enough
    // that the chimney and cupola have a clear silhouette.
    for (let x = -51; x < 21; x += 2 + 2.2 * rand()) {
        tree(x, -82 - 5 * rand(), 3.5 + rand() * 3.2, Math.floor(rand() * 4));
    }
    // Individual windbreaks leave the sightline to the balcony clear.
    for (const cluster of [[-44,-74,9,2], [-42,-65,7,0], [-39,-77,9,3],
                            [-29,-79,10,2], [-22,-72,10.1,1], [-20,-68,6,3],
                            [-21,-63,4.4,1], [-5,-76,9,0], [0,-73,8.7,3], [2,-64,6.2,1]]) {
        tree(...cluster);
    }
    for (const [x, z, h, type] of [[-41,-69,4,2], [-40,-67,3.2,0], [-35,-66,2.4,0],
             [-28,-65,2.1,2], [-26,-65,3,0], [-24,-66,3.7,0], [-22,-65,2.5,2],
             [-20,-64,3,0], [-20,-62,2.4,2], [-5,-60,2.9,0], [-2,-61,3.8,2], [-1,-66,4.8,0]]) {
        tree(x, z, h, type, true);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshBasicMaterial({
        map: atlas, alphaTest: .46, vertexColors: true, side: THREE.DoubleSide, toneMapped: false,
    });
    group.add(new THREE.Mesh(geometry, material));
    return material;
}

function swallows(group) {
    const flock = [];
    const ink = new THREE.MeshBasicMaterial({color: 0x242031, side: THREE.DoubleSide});
    for (let i = 0; i < 5; i++) {
        const bird = new THREE.Group();
        const wing = new THREE.BufferGeometry();
        wing.setAttribute('position', new THREE.Float32BufferAttribute([
            0, 0, .095, .108, .024, .027, .24, .004, -.08, .1, .01, -.036,
            0, 0, -.06, .051, -.01, -.176, 0, 0, -.105,
        ], 3));
        wing.setIndex([0,1,3,1,2,3,0,3,4,4,5,6]);
        const l = new THREE.Mesh(wing, ink), r = new THREE.Mesh(wing, ink);
        r.scale.x = -1;
        bird.add(l, r);
        group.add(bird);
        flock.push({bird,l,r});
    }
    return t => flock.forEach(({bird,l,r}, i) => {
        const a = t * .139 + i * .156 - 1.87;
        bird.position.set(Math.cos(a) * (22 + i), 6 + i * .67 + Math.sin(a * 5 + i), Math.sin(a) * 21 - 7);
        bird.rotation.set(0, -a, .42 * Math.sin(4 * a + i));
        l.rotation.z = .2 + Math.sin(t * 29 + i) * Math.max(0, Math.sin(2.4 * t + i)) * .7;
        r.rotation.z = -l.rotation.z;
    });
}

export function createLandscape(group, mobile, trunks) {
    const loader = new THREE.TextureLoader();
    const farm = loader.load('/pasture/farm.webp');
    farm.wrapS = THREE.MirroredRepeatWrapping;
    farm.colorSpace = THREE.SRGBColorSpace;
    const trees = loader.load('/pasture/trees.webp');
    trees.colorSpace = THREE.SRGBColorSpace;
    const dome = farmSky(group, farm);
    const sky = dome.material.uniforms;
    const leaves = woodlot(group, trees, trunks);
    const birds = swallows(group);
    const updateFarmLights = createFarmstead(group);
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.target.position.set(0, 0, -7);
    const size = mobile ? 1024 : 2048;
    sun.shadow.mapSize.set(size, size);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, bottom: -11, top: 11, near: .4, far: 54 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .014;
    sun.shadow.bias = -.00018;
    group.add(sun, sun.target);

    const blue = new THREE.Color(0xc4ddff), peach = new THREE.Color(0xffb697);
    const noon = new THREE.Color(0xffefce), gold = new THREE.Color(0xff8f3d);
    let breeze = 0;
    return (scene, hemi, fill, params, dt, calm) => {
        const {time, brightness, lampBrightness} = params;
        const late = smoothstep(Math.abs(time - .5), .1, .5);
        const warmth = smoothstep(Math.abs(time - .45), .00, .52);
        const angle = (time - .5) * 5.12;
        const direction = sky.sunDir.value.set(-Math.sin(angle), .142 + Math.sin(Math.PI * time) * .63, Math.cos(angle) - .83).normalize();
        sun.position.copy(sun.target.position).addScaledVector(direction, 25);
        sun.intensity = brightness * lampBrightness * lerp(3.12, 2.18, late);
        sun.color.copy(noon).lerp(gold, warmth);
        hemi.intensity = brightness * lerp(1.68, .65, late);
        hemi.color.copy(blue).lerp(peach, late * .49);
        hemi.groundColor.setHex(0x96966a);
        fill.intensity = brightness * lerp(.72, .22, late);
        fill.color.copy(blue);
        scene.fog.color.copy(blue).lerp(peach, late).multiplyScalar(.84 - late * .3);
        scene.background.copy(scene.fog.color);
        scene.fog.density = .009 + late * .005;
        dome.visible = !!farm.image;
        leaves.visible = !!trees.image;
        updateFarmLights(late, brightness);
        sky.evening.value = late;
        sky.light.value = Math.pow(brightness, .52) * (1 - .28 * late);
        sky.haze.value = lampBrightness;
        leaves.color.copy(sun.color).multiplyScalar((.54 + .37 * lampBrightness) * brightness * (1 - .55 * late));
        if (!calm) breeze += dt;
        sky.drift.value = Math.sin(breeze * .021) * .046;
        birds(breeze);
        return breeze;
    };
}
