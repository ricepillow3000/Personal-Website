import { Riv, argb, JOIN } from './riv.mjs';

const RED = argb('#E5191C'), INK = argb('#0B0B0B'), WHITE = argb('#F5F5F0');
const METER_W = 114.3, METER_H = 26, GAP = 4, COUNT = 10, LEAN = Math.tan((18 * Math.PI) / 180);
const BLOCK_W = (METER_W - GAP * (COUNT - 1)) / COUNT;
const ROOM_LEFT = 6, ROOM_TOP = 22, ROOM_BOTTOM = 6, ARTBOARD_W = 142;
const TICK_MS = 30;
const deg = (d) => (d * Math.PI) / 180;
const blockH = (k) => 9 + 1.5 * k;
const blockX = (k) => k * (BLOCK_W + GAP) + BLOCK_W / 2;
const slant = ([x, y]) => [x - y * LEAN, y];
const rect = (x0, x1, y0, y1) => [[x0, y1], [x1, y1], [x1, y0], [x0, y0]];
const starAt = (k, sx = 1, sy = 1) => [blockX(k) + sx * (BLOCK_W / 2 + blockH(k) * LEAN) - 1.5 + 2.5 * LEAN, -sy * blockH(k) - 2.5];
const STAR_POINTS = [[50, 0], [61, 35], [98, 35], [68, 57], [79, 91], [50, 70], [21, 91], [32, 57], [2, 35], [39, 35]];

const POP_SQUASH = [[0, 1.35, 0.15], [TICK_MS, 0.78, 1.4], [70, 1.16, 0.84], [105, 0.97, 1.06], [140, 1, 1]];
const RISE_SQUASH = [[0, 1.35, 0.15], [25, 0.8, 1.35], [55, 1.14, 0.86], [80, 0.98, 1.04], [100, 1, 1]];
const DROP_SQUASH = [[0, 1, 1], [20, 0.84, 1.2], [45, 1.3, 0.45], [65, 1.45, 0.08]];
const LAND_JIGGLE = [[0, 1, 1], [30, 1.38, 0.7], [80, 0.84, 1.22], [130, 1.1, 0.93], [180, 0.97, 1.03], [230, 1, 1]];
const LAND_SPIN = [[0, -15], [150, 154], [230, 144]];

export function meter() {
  const riv = new Riv();
  const ab = riv.artboard({ name: 'Meter', width: ARTBOARD_W, height: ROOM_TOP + METER_H + ROOM_BOTTOM, defaultStateMachineId: 0 });
  const out = ab.ease(0.1, 0.75, 0.3, 1), inout = ab.ease(0.45, 0, 0.55, 1), snap = ab.ease(0, 1, 0, 1);
  const root = ab.add('Node', { name: 'meter', x: ROOM_LEFT, y: ROOM_TOP + METER_H });
  const fills = Array.from({ length: COUNT }, (_, k) => ab.add('Node', { name: `fill ${k}`, x: blockX(k), opacity: 0 }, root));
  const bounce = fills.map((f, k) => ab.add('Node', { name: `bounce ${k}` }, f));
  const starPos = ab.add('Node', { name: 'star', x: starAt(0)[0], y: starAt(0)[1] }, root);
  const starLand = ab.add('Node', { name: 'star land', scaleX: 0, scaleY: 0 }, starPos);
  const starTick = ab.add('Node', { name: 'star tick' }, starLand);
  const shape = (name, parent, paths, paints, props = {}) => {
    const s = ab.add('Shape', { name, ...props }, parent);
    for (const pts of paths) {
      const p = ab.add('PointsPath', { isClosed: true }, s);
      for (const [x, y] of pts) ab.add('StraightVertex', { x, y }, p);
    }
    for (const [color, thickness] of paints) {
      const paint = thickness ? ab.add('Stroke', { thickness, join: JOIN.round, transformAffectsStroke: false }, s) : ab.add('Fill', {}, s);
      ab.add('SolidColor', { colorValue: color }, paint);
    }
    return s;
  };
  shape('sticker', starTick, [STAR_POINTS.map(([px, py]) => [((px - 50) / 100) * 16, ((py - 50) / 100) * 16])], [[WHITE], [INK, 2]], { rotation: deg(14) });
  const stripes = bounce.map((b, k) => {
    const [x0, x1, y0, y1] = [-BLOCK_W / 2 + 2, BLOCK_W / 2 - 2, -blockH(k) + 2, -2];
    const bands = [];
    for (let i = 0; 7 * i < x1 - x0 + y1 - y0; i++) {
      let poly = rect(x0, x1, y0, y1);
      for (const [edge, sign] of [[4 + 7 * i, 1], [7 + 7 * i, -1]]) {
        const inside = ([x, y]) => sign * ((x1 - x + (y1 - y)) / Math.SQRT2 - edge);
        poly = poly.flatMap((a, j) => {
          const next = poly[(j + 1) % poly.length], da = inside(a), dn = inside(next);
          const cut = da * dn < 0 ? [[a[0] + ((next[0] - a[0]) * da) / (da - dn), a[1] + ((next[1] - a[1]) * da) / (da - dn)]] : [];
          return da >= 0 ? [a, ...cut] : cut;
        });
      }
      if (poly.length > 2) bands.push(poly.map(slant));
    }
    return shape(`stripes ${k}`, b, bands, [[INK]], { opacity: 0 });
  });
  const blockPath = (k, grow) => [rect(-BLOCK_W / 2 + grow, BLOCK_W / 2 - grow, -blockH(k) + grow, -grow).map(slant)];
  bounce.forEach((b, k) => shape(`block ${k}`, b, blockPath(k, 1), [[RED], [INK, 2]]));
  bounce.forEach((b, k) => shape(`shadow ${k}`, b, [rect(-BLOCK_W / 2 + 2, BLOCK_W / 2 + 2, -blockH(k) + 2, 2).map(slant)], [[INK]]));
  fills.forEach((_, k) => shape(`slot ${k}`, root, blockPath(k, 1), [[INK, 2]], { x: blockX(k) }));

  const anim = (name, duration, loop) => { const id = ab.animation({ name, fps: 1000, duration, loop }); return [id, ab.anim(id)]; };
  const squash = (a, k, curve, at = 0) => {
    a.key(bounce[k], 'scaleX', curve.map(([t, sx], i) => [at + t, sx, i ? inout : out]));
    a.key(bounce[k], 'scaleY', curve.map(([t, , sy], i) => [at + t, sy, i ? inout : out]));
  };
  const filled = (a, k, on) => a.key(fills[k], 'opacity', [[0, on ? 1 : 0]]);
  const starPath = (a, frames) => {
    a.key(starPos, 'x', frames.map(([t, [x]]) => [t, x, 'linear']));
    a.key(starPos, 'y', frames.map(([t, [, y]]) => [t, y, 'linear']));
  };
  const starLook = (a, scale, spin) => {
    a.key(starLand, 'scaleX', scale.map(([t, sx]) => [t, sx, inout]));
    a.key(starLand, 'scaleY', scale.map(([t, , sy]) => [t, sy, inout]));
    a.key(starLand, 'rotation', spin.map(([t, d], i) => [t, deg(d), i ? inout : out]));
  };
  const onTop = (k, curve, i) => starAt(k, curve[i][1], curve[i][2]);
  const hidden = (a) => { starPath(a, [[0, starAt(0)]]); starLook(a, [[0, 0, 0]], [[0, 0]]); };

  const rest = [];
  for (let n = 0; n <= COUNT; n++) {
    const [id, a] = anim(`level ${n}`, 240);
    fills.forEach((_, k) => filled(a, k, k < n));
    if (n) {
      starPath(a, [[0, onTop(n - 1, POP_SQUASH, 1)], [30, starAt(n - 1)]]);
      starLook(a, LAND_JIGGLE, LAND_SPIN);
    } else hidden(a);
    rest.push(id);
  }
  const entrance = [];
  for (let n = 0; n <= COUNT; n++) {
    const [id, a] = anim(`pop ${n}`, TICK_MS * Math.max(n, 1));
    fills.forEach((_, k) => filled(a, k, k < n));
    if (n) {
      starPath(a, [[0, onTop(0, POP_SQUASH, 0)], [TICK_MS, onTop(0, POP_SQUASH, 1)], ...(n > 1 ? [[TICK_MS * n, onTop(n - 1, POP_SQUASH, 1)]] : [])]);
      starLook(a, [[0, 0, 0], [30, 0, 0], [50, 1.2, 1.2], [70, 1, 1]], [[0, -15]]);
    } else hidden(a);
    entrance.push(id);
  }
  const up = [];
  for (let k = 0; k < COUNT; k++) {
    const [id, a] = anim(`up ${k}`, 100);
    for (let j = k; j < COUNT; j++) filled(a, j, j === k);
    squash(a, k, RISE_SQUASH);
    starPath(a, [[0, k ? starAt(k - 1) : onTop(0, RISE_SQUASH, 0)], ...RISE_SQUASH.slice(1).map(([t], i) => [t, onTop(k, RISE_SQUASH, i + 1)])]);
    starLook(a, k ? [[0, 1, 1]] : [[0, 0, 0], [25, 1.2, 1.2], [50, 1, 1]], [[0, -15]]);
    up.push(id);
  }
  const down = [null];
  for (let k = 1; k <= COUNT; k++) {
    const [id, a] = anim(`down ${k}`, 100);
    for (let j = 0; j < k - 1; j++) filled(a, j, true);
    a.key(fills[k - 1], 'opacity', [[0, 1], [65, 0]]);
    squash(a, k - 1, DROP_SQUASH);
    starPath(a, [[0, starAt(k - 1)], [20, onTop(k - 1, DROP_SQUASH, 1)], [50, starAt(Math.max(k - 2, 0))]]);
    starLook(a, k > 1 ? [[0, 1, 1]] : [[0, 1, 1], [20, 1.15, 1.15], [45, 0, 0]], [[0, 15]]);
    down.push(id);
  }
  const [bounceIn, b] = anim('bounce in', TICK_MS * (COUNT - 1) + POP_SQUASH.at(-1)[0]);
  bounce.forEach((_, k) => { b.key(bounce[k], 'opacity', k ? [[0, 0], [TICK_MS * k, 1]] : [[0, 1]]); squash(b, k, POP_SQUASH, TICK_MS * k); });
  const [calm] = anim('calm', 100);
  const stripeAnim = (name, show) => { const [id, a] = anim(name, 100); stripes.forEach((s) => a.key(s, 'opacity', [[0, show ? 1 : 0]])); return id; };
  const plain = stripeAnim('plain', false), striped = stripeAnim('striped', true);
  const [tick, t] = anim('tick', 900, 'loop');
  t.key(starTick, 'rotation', [0, 1, 2, 3, 4, 5].map((i) => [150 * i, deg(60 * i)]));

  const sm = ab.stateMachine('Meter SM');
  const level = sm.number('level', 0), max = sm.bool('max', false), pop = sm.trigger('pop');
  const L = sm.layer('level');
  const is = (n) => [[level, '>=', n - 0.5], [level, '<', n + 0.5]];
  const atRest = rest.map((id) => L.animation(id));
  const stepUp = up.map((id) => L.animation(id));
  const stepDown = down.map((id) => (id === null ? null : L.animation(id)));
  atRest.forEach((s, n) => L.go(0, s, { when: is(n) }));
  entrance.forEach((id, n) => {
    for (const again of [L.animation(id), L.animation(id)]) {
      L.go(1, again, { when: [[pop], ...is(n)] });
      L.go(again, atRest[n], { exitAt: 100 });
    }
  });
  atRest.forEach((s, k) => {
    if (k < COUNT) L.go(s, stepUp[k], { when: [[level, '>=', k + 0.5]] });
    if (k > 0) L.go(s, stepDown[k], { when: [[level, '<', k - 0.5]] });
  });
  const step = { exitAt: 50, duration: 50, ease: snap };
  stepUp.forEach((s, k) => {
    L.go(s, stepDown[k + 1], { when: [[level, '<', k + 0.5]], ...step });
    if (k + 1 < COUNT) L.go(s, stepUp[k + 1], { when: [[level, '>=', k + 1.5]], ...step });
    L.go(s, atRest[k + 1], step);
  });
  stepDown.forEach((s, k) => {
    if (!s) return;
    L.go(s, stepUp[k - 1], { when: [[level, '>=', k - 0.5]], ...step });
    if (k - 1 > 0) L.go(s, stepDown[k - 1], { when: [[level, '<', k - 1.5]], ...step });
    L.go(s, atRest[k - 1], step);
  });
  const P = sm.layer('pop');
  const [still, pop1, pop2] = [calm, bounceIn, bounceIn].map((id) => P.animation(id));
  P.go(0, still);
  P.go(still, pop1, { when: [[pop]] }); P.go(pop1, pop2, { when: [[pop]] }); P.go(pop2, pop1, { when: [[pop]] });
  P.go(pop1, still, { exitAt: 100 }); P.go(pop2, still, { exitAt: 100 });
  const M = sm.layer('max');
  const [plainState, stripedState] = [plain, striped].map((id) => M.animation(id));
  M.go(0, plainState);
  M.go(plainState, stripedState, { when: [[max, true]] });
  M.go(stripedState, plainState, { when: [[max, false]] });
  const T = sm.layer('tick');
  T.go(0, T.animation(tick));
  return riv.write();
}
