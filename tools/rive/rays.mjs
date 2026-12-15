import { Riv, argb } from './riv.mjs';

const W = 1180, H = 400;
const RED = argb('#E5191C', 0.55), DEEP = argb('#9E0F12', 0.85);
const RED_HIT = argb('#E5191C', 0.85), DEEP_HIT = argb('#9E0F12', 1);
const BOIL_MAX = 1.04, PUNCH = [[0, 0.9], [3, 1.1], [7, 1.07], [11, 1.04], [15, 1.02], [19, 1], [22, 1]];
const deg = (d) => (d * Math.PI) / 180;

const WEDGES = [
  [0, 9, 482, 0.14, 0], [17, 5, 419, 0.07, 1], [31, 10, 503, 0.1, 0], [49, 6, 391, -0.08, 0], [64, 8, 454, 0.12, 1],
  [80, 11, 510, 0.08, 0], [97, 5, 405, -0.1, 0], [111, 9, 482, 0.13, 1], [128, 7, 426, -0.06, 0], [143, 10, 468, 0.1, 0],
  [161, 6, 370, -0.12, 1], [176, 11, 496, 0.12, 0], [194, 7, 419, -0.07, 0], [209, 9, 503, 0.1, 1], [226, 5, 384, -0.1, 0],
  [240, 10, 482, 0.14, 0], [258, 7, 440, -0.05, 1], [273, 9, 510, 0.1, 0], [290, 6, 398, -0.1, 0], [305, 10, 489, 0.12, 1],
  [322, 7, 412, -0.08, 0], [338, 11, 461, 0.1, 0],
];

const POSES = [
  WEDGES.map(() => [0, 1, 0, 1]),
  WEDGES.map((_, i) => [[0.9, -0.7, 0.6, -0.8][i % 4], [1.04, 0.96, 1.03, 0.97][i % 4], [-0.8, 0.7, -0.5, 0.9][i % 4], [0.96, 1.04, 0.97, 1.03][i % 4]]),
  WEDGES.map((_, i) => [[-0.7, 0.8, -0.9, 0.5][i % 4], [0.96, 1.04, 0.97, 1.03][i % 4], [0.6, -0.9, 0.8, -0.6][i % 4], [1.04, 0.96, 1.03, 0.97][i % 4]]),
];
const corner = (w, side, [da, dl]) => {
  const [, width, length, cut] = w;
  const a = deg(side * (width / 2 + da)), l = length * (1 - Math.max(0, side * cut)) * dl;
  return [Math.cos(a) * l, Math.sin(a) * l];
};

export function rays() {
  const reach = Math.max(...WEDGES.map((w) => w[2])) * BOIL_MAX * Math.max(...PUNCH.map(([, k]) => k));
  if (reach > W / 2) throw new Error(`rays.riv: a punched ray reaches ${reach.toFixed(0)}px, past the window's side at ${W / 2}px, and would be cut off flat`);
  const riv = new Riv();
  const ab = riv.artboard({ name: 'Rays', width: W, height: H, defaultStateMachineId: 0 });
  const burst = ab.add('Node', { name: 'burst', x: W / 2, y: H / 2 });
  const punch = ab.add('Node', { name: 'punch' }, burst);
  const spin = ab.add('Node', { name: 'spin' }, punch);
  const wedges = WEDGES.map((w, i) => {
    const s = ab.add('Shape', { name: `ray ${i + 1}`, rotation: deg(w[0]) }, spin);
    const path = ab.add('PointsPath', { isClosed: true }, s);
    ab.add('StraightVertex', { x: 0, y: 0 }, path);
    const [ax, ay] = corner(w, -1, [0, 1]), [bx, by] = corner(w, 1, [0, 1]);
    const a = ab.add('StraightVertex', { x: ax, y: ay }, path), b = ab.add('StraightVertex', { x: bx, y: by }, path);
    const color = ab.add('SolidColor', { colorValue: w[4] ? DEEP : RED }, ab.add('Fill', {}, s));
    return { w, a, b, color };
  });
  const paint = (an, frames) => wedges.forEach(({ w, color }) => an.key(color, 'colorValue', frames.map(([f, hit]) => [f, w[4] ? (hit ? DEEP_HIT : DEEP) : hit ? RED_HIT : RED])));
  const scale = (an, node, frames) => ['scaleX', 'scaleY'].forEach((p) => an.key(node, p, frames));

  const turn = ab.animation({ name: 'turn', duration: 24 * 60, loop: 'loop' });
  ab.anim(turn).key(spin, 'rotation', [[0, 0, 'linear'], [24 * 60, 2 * Math.PI]]);
  const step = 18;
  const boil = ab.animation({ name: 'boil', duration: step * 3, loop: 'loop' });
  wedges.forEach(({ w, a, b }, i) => {
    for (const [v, side, k] of [[a, -1, 0], [b, 1, 2]]) {
      const xy = POSES.map((p) => corner(w, side, [p[i][k], p[i][k + 1]]));
      ab.anim(boil).key(v, 'x', xy.map(([x], n) => [n * step, x]));
      ab.anim(boil).key(v, 'y', xy.map(([, y], n) => [n * step, y]));
    }
  });

  const rest = ab.animation({ name: 'rest', duration: 6 });
  scale(ab.anim(rest), punch, [[0, 1]]); paint(ab.anim(rest), [[0, false]]);
  const hit = ab.animation({ name: 'land', duration: 22 });
  scale(ab.anim(hit), punch, PUNCH);
  paint(ab.anim(hit), [[0, false], [3, true], [11, false]]);

  const sm = ab.stateMachine('Rays SM');
  const land = sm.trigger('land');
  const T = sm.layer('turn');
  T.go(0, T.animation(turn));
  const B = sm.layer('boil');
  B.go(0, B.animation(boil));
  const L = sm.layer('land');
  const [R, P] = [rest, hit].map((a) => L.animation(a));
  L.go(0, R); L.go(R, P, { when: [[land]] }); L.go(P, R, { exitAt: 100 });
  return riv.write();
}
