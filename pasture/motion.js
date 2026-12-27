import { MathUtils } from 'three';
import { range, turnTo } from './range.js';

const { clamp, damp, lerp, smoothstep } = MathUtils;
const tau = 2 * Math.PI;
const random = (low, high) => low + (high - low) * Math.random();

export function resetMotion(a, i) {
    Object.assign(a, {
        listen: 0, look: 0, alert: 0, focus: 0, sniff: 0,
        nextLook: .9 + i, nextBlink: .6 + i * .84, blinkStart: -5,
        nextFlick: .35 + i * .53, flickStart: -5, earSide: 1,
        nextSwish: [1.8, 3.7, .47, 2.7][i], swishStart: -5, swishSide: 1,
        chew: 0, mouth: 0, bite: 0, biteAt: 0, nextBite: 1 + i,
        lean: 0, shift: 0, nextShift: 2 + i, breath: i * 1.93,
    });
}

// A foot stays on the ground for just over half of its cycle. Its local
// velocity during that interval cancels the translation and turn of the body.
// Then it swings forward with the knee breaking in front or the hock behind.
function walk(a, dt) {
    const { bones, scale, speed, yawRate } = a;
    const velocity = speed / scale;
    const moving = Math.max(velocity, Math.abs(yawRate) * .66);
    a.pace = damp(a.pace, smoothstep(moving, .012, .68), 10, dt);
    const cadence = .65 + .25 * velocity + .21 * Math.abs(yawRate);
    a.stride = (a.stride + cadence * dt * Math.min(1, a.pace * 3)) % 1;
    const beat = a.stride * tau;
    const sway = a.pace * Math.sin(beat - .3);
    const bob = a.pace * Math.sin(beat * 2 + .5);
    const weight = a.lean * (1 - a.pace);
    bones.root.position.y = bob * .013 - .016 * a.pace;
    bones.root.position.x = sway * .027 + weight * .023;
    bones.root.rotation.z = -.012 * sway + .009 * weight;
    bones.root.rotation.y = -.018 * sway;
    for (let i = 0; i < 4; i++) {
        const { upper, lower } = a.legs[i];
        const front = i % 2 === 1;
        const side = i < 2 ? 1 : -1;
        const phase = (1 + a.stride - i * .25) % 1;
        const stance = .61;
        const swing = clamp((phase - stance) / (1 - stance), 0, 1);
        const travel = stance / 2 - phase + smoothstep(swing, 0, 1);
        const lift = Math.sin(Math.PI * swing) ** 2 * a.pace;
        const knee = (front ? .59 : -.51) * lift;
        const length = upper.position.y;
        const reach = (velocity - side * yawRate * .22) / cadence;
        const fore = travel * reach + (front ? side * (.038 + .095 * a.lowered) : -.035 * side);
        const across = travel * yawRate * upper.position.z / cadence;
        upper.rotation.x = -fore / length - knee * .49;
        upper.rotation.z = (across - bones.root.position.x) / length - bones.root.rotation.z;
        lower.rotation.x = knee;
        // Compensate for the shorter vertical projection as the leg swings.
        const pitch = upper.rotation.x + knee * .49;
        const delta = front ? -.122 : .209;
        upper.scale.y = 1 + (.5 * length * pitch * pitch - delta * pitch +
            bones.root.position.y - lift * .048) / length;
    }
    return beat;
}

function listen(a, t, beat, wind, dt) {
    if (t >= a.nextFlick) {
        a.flickStart = t;
        a.nextFlick = t + random(1.3, 4.5);
        a.earSide = Math.random() < .5 ? 1 : -1;
    }
    if (t >= a.nextSwish) {
        a.swishStart = t;
        a.nextSwish = t + random(2.7, 7.4);
        a.swishSide = Math.random() < .5 ? 1 : -1;
    }
    const { bones, alert, earSide, donkey } = a;
    const flick = Math.sin(clamp((t - a.flickStart) / .36, 0, 1) * Math.PI) ** 2;
    a.listen = damp(a.listen, (1 - alert) * a.look, 4, dt);
    for (const side of [-1, 1]) {
        const ear = side > 0 ? bones.ear_l : bones.ear_r;
        const twitch = side === earSide ? flick : 0;
        const swivel = Math.max(0, -side * a.listen) + .045 * Math.sin(wind * 1.8 + side);
        ear.rotation.x = -.68 * twitch - .45 * swivel - .19 * a.lowered + .12 * alert;
        ear.rotation.y = side * (.28 - .22 * alert + 1.13 * twitch + 1.65 * swivel);
        ear.rotation.z = side * ((donkey ? -.26 : .083) - .5 * twitch - .48 * swivel + .085 * alert);
    }
    const whip = delay => {
        const u = Math.max(0, t - a.swishStart - delay);
        return Math.sin(u * 6.95) * Math.exp(-2.02 * u) * a.swishSide;
    };
    const base = whip(0), tip = whip(.145);
    const swing = .14 * a.pace * Math.sin(beat + 1.9);
    bones.tail.rotation.z = .94 * base + swing + .037 * Math.sin(wind * 2);
    bones.tail.rotation.x = .07 * a.pace + .31 * Math.abs(base);
    bones.tail_tip.rotation.z = 1.12 * tip - .55 * base + swing * .55;
    bones.tail_tip.rotation.x = .17 * Math.abs(tip) - .058 * a.pace;
}

function expressions(a, t, dt) {
    if (t >= a.nextBlink) {
        a.blinkStart = t;
        a.nextBlink = t + (Math.random() < .12 ? .44 : random(2.45, 7.6));
    }
    if (t >= a.nextShift) {
        a.shift = random(-1, 1);
        a.nextShift = t + random(3.5, 7);
    }
    a.lean = damp(a.lean, a.shift, 1.6, dt);
    const lid = t - a.blinkStart;
    const blink = smoothstep(lid, 0, .065) * (1 - smoothstep(lid, .095, .24));
    if (a.lowered > .93 && t > a.nextBite) {
        a.biteAt = t;
        a.nextBite = t + random(1.5, 3.6);
        a.chew = t + random(2.2, 4.8);
    }
    const tug = t - a.biteAt;
    a.bite = smoothstep(tug, .06, .29) * (1 - smoothstep(tug, .29, .75));
    a.mouth = damp(a.mouth, t < a.chew ? 1 : 0, 5, dt);
    const chew = .5 + .5 * Math.cos(t * 7.26 + .6 * Math.sin(2.1 * t) + a.ph);
    a.breath += dt * (1.36 + .56 * a.pace);
    const inhale = .5 + .5 * Math.sin(a.breath);
    a.bones.root.scale.x = .996 + .012 * inhale;
    a.face(blink, chew * a.mouth, inhale);
}

export function animateHerd(herd, t, dt, now, calm, camera, dog) {
    for (const a of herd) {
        if (!a.bones) continue;
        const { g, bones, ph, tag } = a;
        const p = g.position;
        const watching = now < a.noticeUntil;
        if (!calm) range(a, herd, t, dt);
        else {
            // Let the raised feet settle before resting.
            a.speed = damp(a.speed, 0, 18, dt);
            a.yawRate = damp(a.yawRate, 0, 18, dt);
        }
        const wind = t + ph;
        const beat = walk(a, dt);
        if (t >= a.nextLook) {
            a.look = random(-.51, .51);
            a.nextLook = t + random(1.6, 5.6);
        }
        const curious = watching || a.atRail || (dog && p.z > -7.8 && !a.walk);
        a.alert = damp(a.alert, curious ? 1 : 0, 3.2, dt);
        a.lowered = damp(a.lowered, a.graze && !curious && !a.walk && Math.abs(a.yawRate) < .36 ? 1 : 0, 2.9, dt);
        const graze = a.lowered;
        const focus = dog && !watching ? dog : camera.position;
        const angle = turnTo(g.rotation.y, Math.atan2(focus.x - p.x, focus.z - p.z));
        const attention = clamp(angle, -.85, .85);
        const forage = Math.sin(wind * 1.28) * .16 + .13 * Math.sin(t * .69 + ph);
        const lead = clamp(a.yawRate * .32, -.39, .39);
        const glance = lerp(a.look * (a.walk ? .37 : 1) + lead, forage, graze);
        a.focus = damp(a.focus, lerp(glance, attention, a.alert), 3.75, dt);
        a.sniff = damp(a.sniff, a.atRail && !watching ? 1 : 0, 1.55, dt);
        const nod = now < a.nodUntil ? .12 * Math.sin((a.nodUntil - now) * 8) : 0;
        const bob = .03 * Math.sin(a.breath) + .067 * a.pace * Math.sin(beat * 2 - .9);
        // The neck sweeps sideways from bite to bite. Lift the muzzle to
        // pull a tuft, keep chewing for a few seconds after looking up.
        const reach = a.donkey ? .14 : .32;
        const neck = -.203 + bob - .14 * a.alert + a.sniff * (reach + .071 * Math.sin(wind * 2.4));
        bones.neck.rotation.order = 'YXZ';
        bones.neck.rotation.y = a.focus * .56;
        bones.neck.rotation.x = lerp(neck, 1.339 - a.bite * .081 + .013 * Math.sin(wind * 2.4), graze);
        bones.head.rotation.order = 'YXZ';
        bones.head.rotation.y = a.focus * .44;
        bones.head.rotation.z = .041 * Math.sin(wind * .9) + .046 * a.focus;
        bones.head.rotation.x = lerp(.166 + bob * .5 + nod + .065 * a.sniff,
            -.712 + Math.sin(wind * 3.1) * .033 - a.bite * .05, graze);
        listen(a, t, beat, wind, dt);
        expressions(a, t, dt);
        tag.visible = now < a.labelUntil;
        tag.material.opacity = smoothstep(a.labelUntil - now, 0, .4);
        const above = (2.66 - .74 * graze) * a.scale;
        tag.position.y = a.atRail && !a.donkey ? 1.04 : above;
    }
}
