import { Riv, argb, JOIN } from './riv.mjs';

const RED = argb('#E5191C'), WHITE = argb('#F5F5F0'), DARK = argb('#9E0F12'), INK = argb('#0B0B0B'), YELLOW = argb('#FFE11A');
const W = 1000, H = 48, MID = 24, TOP = 16, BOT = 32;
const SLANT = Math.tan((12 * Math.PI) / 180);
const lean = ([x, y]) => [x + SLANT * (MID - y), y];

let seed = 7;
const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };
const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

export function fuse() {
  seed = 7;
  const riv = new Riv();
  const ab = riv.artboard({ name: 'Fuse', width: W, height: H, defaultStateMachineId: 0 });

  const head = ab.add('Node', { name: 'head', x: 0, y: MID, scaleX: 0, scaleY: 0 });
  const hot = ab.add('Node', { name: 'hot' }, head);
  const poses = [0, 1, 2].map((i) => ab.add('Node', { name: `flicker ${i + 1}`, opacity: i ? 0 : 1 }, hot));
  const ember = ab.add('Node', { name: 'ember', opacity: 0 }, head);
  const embers = [0, 1].map((i) => ab.add('Node', { name: `ember ${i + 1}`, opacity: i ? 0 : 1 }, ember));
  const flash = ab.add('Node', { name: 'burst', x: W, y: MID, opacity: 0 });
  const run = ab.add('Node', { name: 'burst run' }, flash);

  const shape = (parent, name, paths, paints) => {
    const s = ab.add('Shape', { name }, parent);
    for (const pts of paths) {
      const p = ab.add('PointsPath', { isClosed: true }, s);
      for (const [x, y] of pts) ab.add('StraightVertex', { x, y }, p);
    }
    const colors = paints.map(([kind, color, thickness]) => {
      const paint = kind === 'stroke' ? ab.add('Stroke', { thickness, join: JOIN.miter }, s) : ab.add('Fill', {}, s);
      return ab.add('SolidColor', { colorValue: color }, paint);
    });
    return { id: s, colors };
  };

  const bolt = (h, step, jag) => {
    const top = [], bot = [];
    for (let x = -W - 20, i = 0; x <= 24; x += step, i++) {
      top.push(lean([x, MID - h + (i % 2 ? jag : 0) + rnd(-1, 1)]));
      bot.push(lean([x + step / 2, MID + h - (i % 2 ? 0 : jag) + rnd(-1, 1)]));
    }
    return [...top, ...bot.reverse()].map(([x, y]) => [x, y - MID]);
  };
  const boltIn = shape(run, 'burst core', [bolt(10, 23, 4)], [['fill', WHITE]]);
  const boltOut = shape(flash, 'burst', [bolt(19, 31, 7)], [['stroke', INK, 3], ['fill', YELLOW]]);

  const starburst = (n, rIn, rOut, turn) => Array.from({ length: n * 2 }, (_, i) =>
    polar(turn + (i * Math.PI) / n + rnd(-0.12, 0.12), i % 2 ? rIn + rnd(-0.8, 0.8) : rOut + rnd(-2, 2)));
  const shard = (a, from, to, w) => {
    const [bx, by] = polar(a, from), [tx, ty] = polar(a + rnd(-0.08, 0.08), to), [nx, ny] = polar(a + Math.PI / 2, w / 2);
    return [[bx + nx, by + ny], [tx, ty], [bx - nx, by - ny]];
  };
  const speck = (a, r, s) => { const [x, y] = polar(a, r); return [[x, y - s], [x + s * 0.7, y], [x, y + s], [x - s * 0.7, y]]; };
  const FANS = [
    { turn: 0, gold: [-2.75, -1.95, -1.25, 1.35, 2.15, 2.85], white: [-2.3, 1.7, 3.1], specks: [[-1.6, 22], [2.5, 21]] },
    { turn: 0.33, gold: [-2.45, -1.6, -0.95, 1.1, 1.85, 2.6], white: [-1.95, 2.35, -2.95], specks: [[1.5, 22], [-2.2, 21], [3.0, 19]] },
    { turn: 0.66, gold: [-2.95, -2.1, -1.45, 1.6, 2.4, 0.85], white: [-1.15, 2.0, 2.9], specks: [[-2.7, 21], [1.1, 22]] },
  ];
  FANS.forEach((f, i) => {
    shape(poses[i], 'hot centre', [starburst(5, 4.2, 8.6, f.turn + 0.4)], [['fill', WHITE]]);
    shape(poses[i], 'spark', [starburst(9, 9.6, 19, f.turn)], [['stroke', INK, 2.8], ['fill', YELLOW]]);
    shape(poses[i], 'white shards', f.white.map((a) => shard(a, 12, rnd(21, 24), 3)), [['stroke', INK, 1.6], ['fill', WHITE]]);
    shape(poses[i], 'shards', [...f.gold.map((a) => shard(a, 11, rnd(20, 25), rnd(4, 5.2))), ...f.specks.map(([a, r]) => speck(a, r + 1, 2))],
      [['stroke', INK, 1.6], ['fill', YELLOW]]);
  });

  [[0.2, null], [0.9, [-2.4, 13]]].forEach(([turn, fleck], i) => {
    shape(embers[i], 'ember core', [starburst(5, 2.6, 4.6, turn + 0.5)], [['fill', RED]]);
    shape(embers[i], 'ember', [starburst(6, 5.8, 9.2, turn), ...(fleck ? [speck(...fleck, 1.8)] : [])], [['stroke', INK, 2.2], ['fill', DARK]]);
  });

  const rimPts = (pts) => pts.map(([x, y]) => lean([x, y + MID])).map(([x, y]) => [x, y - MID]);
  const rimIn = shape(head, 'rim glow', [rimPts([[-2, -6.2], [-14, -6.2], [-10, -3.8], [-26, -2.4], [-16, 0.2], [-29, 2.6], [-13, 4.2], [-17, 6.2], [-2, 6.2]])], [['fill', YELLOW]]);
  const rim = shape(head, 'rim', [rimPts([[-2, -8.2], [-18, -8.2], [-13, -6.2], [-31, -6.4], [-23, -3.4], [-44, -2.4], [-28, 0.6], [-41, 3.8], [-22, 5.4], [-33, 8.2], [-2, 8.2]])], [['fill', RED]]);

  const P = 22, TWIST = 9, CAP = 1.7;
  const whites = [], reds = [], shadows = [];
  const strand = (x0) => [[x0, BOT - CAP], [x0 + P / 4, BOT], [x0 + P / 2, BOT - CAP], [x0 + P / 2 + TWIST, TOP + CAP], [x0 + P / 4 + TWIST, TOP], [x0 + TWIST, TOP + CAP]].map(lean);
  const crescent = (x0, bulge) => [[x0 + 0.4, BOT - CAP], [x0 + TWIST / 2 + bulge, MID], [x0 + TWIST - 0.4, TOP + CAP], [x0 + TWIST / 2 + 0.7, MID]].map(lean);
  for (let x0 = -2 * P; x0 < W + P; x0 += P) {
    whites.push(strand(x0)); reds.push(strand(x0 + P / 2));
    shadows.push(crescent(x0, 3.6), crescent(x0 + P / 2, 3.2));
  }
  shape(0, 'twist shadows', shadows, [['fill', DARK]]);
  const ashEdge = [TOP - 0.4, BOT + 0.4];
  const ash = shape(0, 'ash', [[lean([-40, ashEdge[0]]), lean([-6, ashEdge[0]]), lean([-6, ashEdge[1]]), lean([-40, ashEdge[1]])]], [['fill', INK]]);
  const ashVerts = [ash.id + 3, ash.id + 4];
  shape(0, 'white strands', whites, [['stroke', INK, 1.2], ['fill', WHITE]]);
  shape(0, 'red strands', reds, [['stroke', INK, 1.2], ['fill', RED]]);

  const at = (progress) => {
    const a = ab.animation({ name: `progress ${progress}`, duration: 1 });
    const an = ab.anim(a), x = progress * 10;
    an.key(head, 'x', [[0, x]]);
    ashEdge.forEach((y, i) => an.key(ashVerts[i], 'x', [[0, lean([x - 6, y])[0]]]));
    return a;
  };
  const lit = (scale) => {
    const a = ab.animation({ name: scale ? 'lit' : 'unlit', duration: 1 });
    ab.anim(a).key(head, 'scaleX', [[0, scale]]); ab.anim(a).key(head, 'scaleY', [[0, scale]]);
    return a;
  };
  const p0 = at(0), p100 = at(100), unlit = lit(0), lit3 = lit(1);

  const look = (a, { hotScale, show, emberOn, emberShow, rimColors }) => {
    const an = ab.anim(a);
    an.key(hot, 'scaleX', hotScale); an.key(hot, 'scaleY', hotScale);
    poses.forEach((p, i) => an.key(p, 'opacity', show(i)));
    an.key(ember, 'opacity', emberOn);
    embers.forEach((e, i) => an.key(e, 'opacity', emberShow(i)));
    an.key(rim.colors[0], 'colorValue', rimColors.map(([f, c]) => [f, c[0]]));
    an.key(rimIn.colors[0], 'colorValue', rimColors.map(([f, c]) => [f, c[1]]));
  };
  const HOT = [RED, YELLOW], COLD = [DARK, DARK];
  const flicker = ab.animation({ name: 'flicker', duration: 12, loop: 'loop' });
  look(flicker, { hotScale: [[0, 1]], show: (i) => [0, 4, 8].map((f, j) => [f, i === j ? 1 : 0]), emberOn: [[0, 0]], emberShow: (i) => [[0, i ? 0 : 1]], rimColors: [[0, HOT]] });
  const shrink = ab.animation({ name: 'cool down', duration: 9 });
  look(shrink, { hotScale: [[0, 0.72], [3, 0.42], [6, 0]], show: (i) => [[0, i ? 0 : 1]], emberOn: [[0, 0], [6, 1]], emberShow: (i) => [[0, i ? 0 : 1]], rimColors: [[0, HOT], [3, [RED, RED]], [6, COLD]] });
  const smoulder = ab.animation({ name: 'ember', duration: 20, loop: 'loop' });
  look(smoulder, { hotScale: [[0, 0]], show: (i) => [[0, i ? 0 : 1]], emberOn: [[0, 1]], emberShow: (i) => [0, 10].map((f, j) => [f, i === j ? 1 : 0]), rimColors: [[0, COLD]] });

  const idle = ab.animation({ name: 'no burst', duration: 1 });
  ab.anim(idle).key(flash, 'opacity', [[0, 0]]); ab.anim(idle).key(run, 'scaleX', [[0, 1]]); ab.anim(idle).key(flash, 'scaleY', [[0, 1]]);
  const burst = ab.animation({ name: 'burst', duration: 18 });
  const bn = ab.anim(burst);
  bn.key(flash, 'opacity', [[0, 1], [17, 0]]);
  bn.key(run, 'scaleX', [[0, 0.34], [2, 0.67], [4, 1]]);
  bn.key(flash, 'scaleY', [[0, 1], [9, 0.62], [13, 0.26]]);
  bn.key(boltOut.colors[1], 'colorValue', [[0, YELLOW], [9, WHITE]]);
  bn.key(boltIn.colors[0], 'colorValue', [[0, WHITE], [9, YELLOW], [13, WHITE]]);

  const sm = ab.stateMachine('Fuse SM');
  const progress = sm.number('progress', 0), cooling = sm.bool('cooling'), fire = sm.trigger('burst');
  const L = sm.layer('progress');
  L.go(0, L.blend1D(progress, [[p0, 0], [p100, 100]]));
  const LT = sm.layer('light');
  LT.go(0, LT.blend1D(progress, [[unlit, 0], [lit3, 3]]));
  const C = sm.layer('cooling');
  const [F, S, E] = [flicker, shrink, smoulder].map((a) => C.animation(a));
  C.go(0, F);
  C.go(F, S, { when: [[cooling, true]] }); C.go(S, E, { exitAt: 100 });
  C.go(S, F, { when: [[cooling, false]] }); C.go(E, F, { when: [[cooling, false]] });
  const B = sm.layer('burst');
  const [I, X] = [idle, burst].map((a) => B.animation(a));
  B.go(0, I); B.go(I, X, { when: [[fire]] }); B.go(X, I, { exitAt: 100 });
  return riv.write();
}
