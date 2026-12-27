import * as THREE from 'three';
import { house, barn, yardLevel } from './farmstead.js';

const { lerp, smoothstep } = THREE.MathUtils;

// Keep the paddock level and grade the rise around the farm foundations.
export function meadowHeight(x, z) {
    const roll = Math.sin(x * .094 + z * .078) * .78
        + Math.sin(z * .15 - x * .047) * .38 + Math.cos(x * .23 + z * .13) * .15;
    const field = smoothstep(Math.hypot(x, z + 7), 14.5, 42) * (.36 * roll + .025);
    const yard = smoothstep(Math.max(Math.abs(x + 20) - 24, Math.abs(z + 69) - 13), 0, 12);
    return lerp(yardLevel, field, yard);
}

function makeRandom() {
    let seed = 91012;
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

function makeNoise(random) {
    const grid = Float32Array.from({ length: 4096 }, random);
    const at = (i, j) => grid[(i & 63) + (j & 63) * 64];
    return (x, z) => {
        const i = Math.floor(x), j = Math.floor(z);
        const u = smoothstep(x - i, 0, 1), v = smoothstep(z - j, 0, 1);
        return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
    };
}

// Sample the same moisture, wear and shade for both the turf and its blades.
// The footpath winds out of the gate and frays into shorter grazed grass.
function sampleField(noise, x, z, color) {
    const broad = noise(x * .23, z * .23);
    const tuft = noise(x * 2.9, z * 2.9);
    const fine = noise(x * 8.7, z * 8.7);
    const grass = .5 * broad + .26 * noise(x * .83, z * .83) + .24 * tuft;
    const bend = -.15 * Math.sin(z * 1.43) + .12 * Math.max(0, z) ** 2;
    const gate = Math.abs(x - bend) + Math.max(-4 - z, 0);
    const path = 1 - smoothstep(gate + .46 * tuft + .27 * fine, .6, 1.13);
    // Hoof traffic clears an irregular strip around the stock tank.
    const tank = Math.abs(x - 5.55) + Math.max(Math.abs(z + 9.2) - .72, 0);
    const trampled = 1 - smoothstep(tank + tuft * .24 + fine * .12, .57, 1.33);
    const wear = Math.max(path, .85 * trampled);
    const margin = Math.abs(Math.max(Math.abs(x + .5) - 6.7, Math.abs(z + 11.275) - 7.725));
    const verge = 1 - smoothstep(margin + .4 * tuft, .22, .86);
    const shade = (.67 + .53 * grass + .2 * fine) * (1 - .26 * verge);
    const dry = smoothstep(grass, .31, .77);
    color.setRGB(lerp(.072, .213, dry), lerp(.154, .269, dry), lerp(.028, .049, dry));
    color.lerp(dirt, wear).multiplyScalar(shade);
    return (.047 + tuft * .073 + verge * (.126 + .13 * grass)) * (1 - wear);
}

const dirt = new THREE.Color(0x8f7147);

// Low, soft ambient shade directly beneath the herd complements the
// directional shadow map. The uniforms reference live animal positions.
function herdShade(shader, positions) {
    if (!positions.length) return;
    shader.uniforms.herd = { value: positions };
    shader.vertexShader = `uniform vec3 herd[${positions.length}];\n` + shader.vertexShader.replace(
        '#include <project_vertex>', `
        for (int i = 0; i < ${positions.length}; i++) {
            vec2 d = transformed.xz - herd[i].xz;
            float cover = max(0., 1. - .58 * dot(d, d));
            vColor *= 1. - .45 * cover * cover;
        }
        #include <project_vertex>
    `);
}

// Bake the woodlot once in the alpha channel. Each trunk has dense contact
// shade and a broader, dappled pool of shade under the crown. This also
// keeps the cost of drawing the grass independent of the number of trees.
const fieldSpan = 168;
function canopyShade(data, size, trees) {
    const scale = size / fieldSpan;
    for (const [x, z, height] of trees) {
        const u = x * scale + size / 2 - .5, v = (z + 7) * scale + size / 2 - .5;
        const r = (.64 * height + .45) * scale;
        const reach = Math.ceil(r * 1.35);
        for (let j = Math.max(0, Math.floor(v) - reach); j <= Math.min(size - 1, v + reach); j++) {
            for (let i = Math.max(0, Math.floor(u) - reach); i <= Math.min(size - 1, u + reach); i++) {
                const dx = (i - u) / r, dz = (j - v) / r;
                const offset = (i + j * size) * 4;
                const trunk = Math.max(0, 1 - 24 * (dx * dx + dz * dz));
                const crown = Math.max(0, 1 - (dx - .12) ** 2 - 1.42 * (dz + .08) ** 2);
                const cover = .56 * trunk + crown * crown * (.48 + .23 * data[offset + 2] / 255);
                data[offset + 3] = Math.max(34, data[offset + 3] * (1 - cover));
            }
        }
    }

    // Use the same baked shade at the roots of the instanced blades.
    const at = (i, j) => data[(i + j * size) * 4 + 3];
    return (x, z) => {
        const u = x * scale + size / 2 - .5, v = (z + 7) * scale + size / 2 - .5;
        const i = Math.floor(u), j = Math.floor(v);
        return lerp(lerp(at(i, j), at(i + 1, j), u - i),
                    lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j) / 255;
    };
}

// The sun's high-resolution shadow map is reserved for the herd. Project
// the distant farm's wall footprints onto the turf in the same direction.
function farmShadow(building) {
    const { x, z, yaw, w, d, wall } = building;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const contact = building === house ? `
        vec2 deck = abs(p - vec2(.94, 5.16)) - vec2(2.75, 1.39);
        vec2 steps = abs(p + vec2(3.86, -5.66)) - vec2(2., .64);
        float porch = min(max(deck.x, deck.y), max(steps.x, steps.y));
        shade *= mix(.42, 1., smoothstep(-.12, .63, porch));` : `
        float tank = length((p - vec2(4.29, 5.3)) * vec2(.35, 1.));
        shade *= mix(.24, 1., smoothstep(.22, .74, tank));`;
    return `{
        mat2 rot = mat2(${c}, ${s}, ${-s}, ${c});
        vec2 p = rot * (ground - vec2(${x.toFixed(2)}, ${z.toFixed(2)}));
        vec2 halfSize = vec2(${(w / 2).toFixed(2)}, ${(d / 2).toFixed(2)});
        vec2 edge = abs(p) - halfSize;
        float occlusion = smoothstep(-.25, 1.35, max(edge.x, edge.y));
        vec2 reach = rot * castDir * ${wall};
        vec2 normal = vec2(-reach.y, reach.x) / max(.001, length(reach));
        vec2 rim = abs(p - .5 * reach) - halfSize - .5 * abs(reach);
        float side = abs(dot(normal, p)) - dot(abs(normal), halfSize);
        float sunlit = smoothstep(-.2, .34, max(side, max(rim.x, rim.y)));
        shade *= mix(.27, 1., occlusion) * mix(.39, 1., sunlit);
        ${contact}
    }`;
}

function makeTurf(group, noise, random, herd, trees, time) {
    // Tile a fine irregular grain under the geometry. The colour washes
    // painted into the mesh continue far beyond the individual stems.
    const size = 512;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const a = noise((x + y) / 8, (2 * x - y) / 4);
            const b = noise((x - y) / 2, (x + y) / 8);
            const v = Math.min(255, 20 + 125 * random() + 110 * a + 90 * b);
            const i = 4 * (y * size + x);
            data[i] = v;                                   // fine grain
            data[i + 1] = noise(x / 8, y / 8) * 255;      // smooth washes
            data[i + 2] = b * 255;                         // folded blades
            data[i + 3] = 255;
        }
    }
    const shade = canopyShade(data, size, trees);
    const map = new THREE.DataTexture(data, size, size);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;

    const geo = new THREE.PlaneGeometry(32, 32, 192, 192).rotateX(-Math.PI / 2);
    const { position, uv } = geo.attributes;
    const colors = new Float32Array(position.count * 3);
    const tint = new THREE.Color();
    // Concentrate the mesh in the paddock. Past the fences, fade the
    // small tuft variation into broad swathes before the grid spreads out.
    const stretch = d => d + Math.sign(d) * (2.4 * Math.max(0, Math.abs(d) - 10) ** 2
        + 52 * Math.max(0, Math.abs(d) - 14.5) ** 2);
    const remote = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
        const x = stretch(position.getX(i)), z = stretch(position.getZ(i)) - 7;
        position.setXYZ(i, x, meadowHeight(x, z), z);
        uv.setXY(i, x * .31, z * .31);
        sampleField(noise, x, z, tint);
        const far = smoothstep(Math.max(Math.abs(x), Math.abs(z + 7)), 10, 16);
        if (far > 0) {
            const light = noise(x * .077, z * .077) * .69 + noise(x * .14, z * .14) * .31;
            remote.setRGB(.091 + .12 * light, .147 + .121 * light, .027 + .024 * light);
            tint.lerp(remote, far);
        }
        tint.toArray(colors, 3 * i);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    mat.customProgramCacheKey = () => 'meadow-turf-' + herd.length;
    mat.onBeforeCompile = shader => {
        herdShade(shader, herd);
        shader.uniforms.meadowTime = time;
        // As individual blades thin out, sample increasingly broad patches
        // of turf to keep the distant field legible at grazing angles. Soft
        // cloud shadows cross it at the same speed in every camera view.
        shader.fragmentShader = 'uniform float meadowTime;\n' + shader.fragmentShader.replace(
            '#include <map_fragment>', `
            vec2 field = vMapUv / .31 + vec2(0., 7.);
            float farField = smoothstep(6.5, 12., length(field));
            float shade = texture2D(map, clamp(field / ${fieldSpan.toFixed(1)} + .5, .01, .99)).a;
            vec3 turf = vec3(texture2D(map, vMapUv).r);
            if (farField > 0.) {
                vec3 tuft = texture2D(map, field * .047).rgb;
                vec3 swath = texture2D(map, vec2(field.x - .32 * field.y, field.y) * .013).rgb;
                vec2 drift = field - vec2(.24, .081) * meadowTime;
                float cloud = .67 * texture2D(map, drift * .00136 + .27).g
                            + .33 * texture2D(map, drift * .00392 + .56).g;
                float sun = smoothstep(.24, .71, cloud);
                float dry = smoothstep(.1, .9, .66 * swath.g + .34 * tuft.g);
                float grain = .62 * (tuft.r - .66) + .24 * (swath.r - .66)
                            + .11 * (swath.b - .5) + .16 * (tuft.g - .5);
                vec3 grass = mix(vec3(.79, .9, .77), vec3(1.16, 1.05, .88), dry);
                grass *= mix(vec3(.55, .67, .89), vec3(1.02), sun);
                turf = mix(turf, grass * (.77 + grain), farField);
            }
            vec2 ground = field - vec2(0., 7.);
            if (ground.y < -23.) {
                vec2 castDir = vec2(0.);
                #if NUM_DIR_LIGHTS > 0
                    vec3 sun = inverseTransformDirection(directionalLights[0].direction, viewMatrix);
                    castDir = -sun.xz / max(.29, sun.y);
                #endif
                ${farmShadow(house)}
                ${farmShadow(barn)}
                // A gravel apron by the sliding doors, a bend in the drive
                // and a narrow walk out to the stairs.
                float lane = abs(ground.y + 55. + .016 * (ground.x + 20.) * (ground.x + 20.));
                float worn = max(lane - 1.21, abs(ground.x + 25.) - 13.);
                float apron = length((ground - vec2(-14.2, -61.)) * vec2(.73, .9)) - 4.35;
                float walk = max(abs(ground.x + 37.5) - .73, abs(ground.y + 63.2) - 4.65);
                float edge = min(worn, min(apron, walk)) + texture2D(map, field * .026).g;
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.77, 1.18, 3.8), 1. - smoothstep(.05, .96, edge));
            }
            diffuseColor.rgb *= turf * shade;
        `);
        // Match the distant fields just below the tree line on the sky dome.
        // Blue sky fog here would leave a bright line at the horizon.
        shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
            #ifdef USE_FOG
                float day = smoothstep(.48, .92, fogColor.b);
                vec3 haze = fogColor * mix(vec3(.72, .79, .67), vec3(.82, .77, .136), day);
                float distanceFade = smoothstep(63., 94., length(field)) * (.9 + .11 * (turf.g - .6));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, distanceFade);
            #endif
        `);
    };
    const turf = new THREE.Mesh(geo, mat);
    turf.receiveShadow = true;
    group.add(turf);
    return shade;
}

// Keep the site's lights, shadow filtering and fog. Bend only the tips and
// light the thin leaves on both faces, with a dark occluded root and pale tip.
function windMaterial(time, blades, herd) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => (blades ? 'meadow-grass-' : 'meadow-flowers-') + herd.length;
    mat.onBeforeCompile = shader => {
        herdShade(shader, herd);
        shader.uniforms.meadowTime = time;
        shader.vertexShader = `
            uniform float meadowTime;
            ${blades ? 'attribute vec4 stalk; attribute vec3 lean;' : ''}
            vec2 breeze(vec2 p) {
                float t = meadowTime;
                float gust = sin(.93 * p.x + .63 * p.y - 1.85 * t)
                           + .56 * sin(1.61 * p.y - .79 * p.x + 2.34 * t);
                float ripple = sin(8.2 * p.x + 4.1 * p.y - t * 3.8);
                return vec2(.16 + .14 * gust + .035 * ripple, .063 * gust - .029 * ripple);
            }
        ` + shader.vertexShader.replace('#include <begin_vertex>', blades ? `
            vec2 side = lean.xy;
            float h = position.y;
            vec2 offset = position.x * stalk.w * side
                        + h * h * stalk.z * (vec2(-side.y, side.x) * lean.z + breeze(stalk.xy));
            vec3 transformed = vec3(stalk.x + offset.x, stalk.z * h - .003, stalk.y + offset.y);
            vColor *= (.29 + 1.19 * h + position.x * .23) * vec3(.83 + .41 * h, 1., .9 + .12 * h);
        ` : `
            vec3 transformed = position;
            transformed.xz += breeze(position.xz) * position.y * position.y * 2.1;
        `);
        if (blades) {
            shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
                vec3 objectNormal = normalize(vec3(lean.y * .49, 1., -lean.x * .49));
            `);
        }
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
            '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    };
    return mat;
}

function makeBlades(group, material, noise, random, mobile, shade) {
    // A curved ribbon per blade, packed into tiles so off-camera grass is
    // culled. The five model vertices are shared across the entire meadow.
    const blade = new THREE.Float32BufferAttribute([
        -.5, 0, 0, .5, 0, 0, -.31, .62, 0, .31, .62, 0, 0, 1, 0,
    ], 3);
    const index = new THREE.Uint16BufferAttribute([0, 1, 2, 1, 3, 2, 2, 3, 4], 1);
    const tint = new THREE.Color();
    const tileSize = 4;
    const capacity = tileSize * tileSize * (mobile ? 310 : 720);
    const buffer = new Float32Array(capacity * 10);
    for (let i = -3; i < 3; i++) {
        for (let j = -3; j < 3; j++) {
            const cx = (i + .5) * tileSize, cz = (j + .5) * tileSize - 7;
            let n = 0;
            for (let k = 0; k < capacity; k++) {
                const x = cx + (random() - .5) * tileSize;
                const z = cz + (random() - .5) * tileSize;
                const falloff = smoothstep(Math.hypot(x, z + 7), 5, 13);
                if (random() < falloff) continue;
                const height = sampleField(noise, x, z, tint);
                if (height < .013 || height < random() * .053) continue;
                const angle = random() * Math.PI * 2;
                const width = (mobile ? .021 : .014) * (.46 + .93 * random());
                buffer[n++] = x;
                buffer[n++] = z;
                buffer[n++] = height * (.46 + .98 * random());
                buffer[n++] = width;
                buffer[n++] = Math.cos(angle);
                buffer[n++] = Math.sin(angle);
                buffer[n++] = .12 + random() * .85;
                tint.multiplyScalar(.58 + random() * .98);
                if (random() < .025) tint.setRGB(.45, .351, .104);
                tint.multiplyScalar(shade(x, z)).toArray(buffer, n);
                n += 3;
            }
            if (!n) continue;
            const geo = new THREE.InstancedBufferGeometry();
            const data = new THREE.InstancedInterleavedBuffer(buffer.slice(0, n), 10);
            geo.setIndex(index);
            geo.setAttribute('position', blade);
            geo.setAttribute('stalk', new THREE.InterleavedBufferAttribute(data, 4, 0));
            geo.setAttribute('lean', new THREE.InterleavedBufferAttribute(data, 3, 4));
            geo.setAttribute('color', new THREE.InterleavedBufferAttribute(data, 3, 7));
            geo.instanceCount = data.count;
            geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, .22, cz), 3.4);
            const patch = new THREE.Mesh(geo, material);
            patch.receiveShadow = true;
            group.add(patch);
        }
    }
}

function makeFlowers(group, material, noise, random) {
    const vertices = [], colors = [], indices = [];
    const tint = new THREE.Color();
    const pollen = new THREE.Color(0xffaf19);
    const white = new THREE.Color(0xfffce7);
    const gold = new THREE.Color(0xf8cf24);
    const vertex = (x, y, z, c) => {
        colors.push(c.r, c.g, c.b);
        return vertices.push(x, y, z) / 3 - 1;
    };
    for (let i = 0; i < 145; i++) {
        const cx = (random() - .5) * 15;
        const cz = -2.3 - 11 * random();
        const edge = Math.abs(Math.abs(cx + .5) - 6.7) < 1 || Math.abs(cz + 3.55) < .95;
        if (!edge && random() < .77) continue;
        const petals = random() < .28 ? gold : white;
        const count = 3 + random() * (edge ? 14 : 5);
        for (let j = 0; j < count; j++) {
            const x = cx + random() * .76 - .38, z = cz + random() * .76 - .38;
            const grass = sampleField(noise, x, z, tint);
            if (grass < .054) continue;
            const y = grass * (1.1 + .51 * random());
            const s = .012 + random() * .014;
            const stem = vertex(x - .002, 0, z, tint);
            vertex(x + .002, 0, z, tint);
            vertex(x - .001, y, z, tint);
            vertex(x + .001, y, z, tint);
            indices.push(stem, stem + 1, stem + 2, stem + 2, stem + 1, stem + 3);
            const center = vertex(x, y + s * .33, z, pollen);
            const tilt = random() * 1.65 - .62;
            const tip = random() - .5;
            for (let p = 0; p < 8; p++) {
                const a = p * Math.PI / 4, dx = s * Math.cos(a), dz = s * Math.sin(a);
                const rise = dz * tilt + dx * tip, h = y + rise;
                const v = vertex(x + dx * .30, y + rise * .30, z + dz * .30, pollen);
                vertex(x + dx * .71 - dz * .28, h + s * .17, z + dz * .71 + dx * .28, petals);
                vertex(x + dx * .71 + dz * .28, h + s * .17, z + dz * .71 - dx * .28, petals);
                vertex(x + dx, h + s * .27, z + dz, petals);
                indices.push(center, p === 7 ? center + 1 : v + 4, v, v, v + 1, v + 2, v + 1, v + 3, v + 2);
            }
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const flowers = new THREE.Mesh(geo, material);
    flowers.receiveShadow = true;
    group.add(flowers);
}

export function createMeadow(group, mobile, herd = [], trees = []) {
    const time = { value: 0 };
    const random = makeRandom();
    const noise = makeNoise(random);
    const shade = makeTurf(group, noise, random, herd, trees, time);
    makeBlades(group, windMaterial(time, true, herd), noise, random, mobile, shade);
    makeFlowers(group, windMaterial(time, false, herd), noise, random);
    return seconds => { time.value = seconds; };
}
