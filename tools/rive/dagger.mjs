import fs from 'node:fs';
import { Riv } from './riv.mjs';

const deg = (d) => (d * Math.PI) / 180;
const W = 432, H = 948, E = [72, 824], TILT = deg(20);
const PX = 330 / 153;
const ENTRY = 0.68 * 330 - 165;
const ROWS = [0, 172, 186, 200, 212, 224.4, 238, 252, 266, 280, 296, 312, 330];
const LAG = 28, GAIN = 0.5;
const flex = (y) => Math.max(0, (y - 172) / (330 - 172));
const lagOf = (y) => (y <= 224.4 ? 10 * flex(y) / flex(224.4) : 10 + (LAG - 10) * (y - 224.4) / (330 - 224.4));
const SWINGS = [[20, -3], [62, 8.4], [104, -7.03], [148, 5.85], [193, -4.85], [240, 3.99], [287, -3.27], [336, 2.66],
  [387, -2.16], [439, 1.73], [493, -1.39], [548, 1.1], [606, -0.86], [666, 0.67], [727, -0.52]];
const RATTLE = 840;

export function dagger() {
  const riv = new Riv();
  const bytes = fs.readFileSync(new URL('../../public/assets/film/dagger.webp', import.meta.url));
  const img = riv.imageAsset({ name: 'dagger.webp', bytes, width: 120, height: 330 });
  const ab = riv.artboard({ name: 'Dagger', width: W, height: H, defaultStateMachineId: 0 });
  const fly = ab.add('Node', { name: 'fly', x: E[0], y: E[1], rotation: TILT, opacity: 0 });
  const pic = ab.add('Image', { name: 'dagger', assetId: img, y: -ENTRY }, fly);
  const tris = [];
  for (let r = 0; r < ROWS.length - 1; r++) tris.push(2 * r, 2 * r + 1, 2 * r + 3, 2 * r, 2 * r + 3, 2 * r + 2);
  const mesh = ab.add('Mesh', { triangleIndexBytes: Uint8Array.from(tris) }, pic);
  const verts = ROWS.flatMap((y) => [0, 1].map((u) => ({ y, x0: u ? 60 : -60, y0: y - 165,
    id: ab.add('MeshVertex', { x: u ? 60 : -60, y: y - 165, u, v: y / 330 }, mesh) })));
  const turn = (v, a) => { const dx = v.x0, dy = v.y0 - ENTRY, r = deg(a); return [dx * Math.cos(r) - dy * Math.sin(r), ENTRY + dx * Math.sin(r) + dy * Math.cos(r)]; };

  const flyIn = ab.ease(0.5, 0, 1, 0.6);
  const out = ab.ease(0, 0, 0.58, 1), inOut = ab.ease(0.42, 0, 0.58, 1);
  const start = [E[0] + 64 * PX, E[1] - 150 * PX];
  const still = (a) => {
    for (const v of verts) { a.key(v.id, 'x', [[0, v.x0]]); a.key(v.id, 'y', [[0, v.y0]]); }
  };
  const pose = (a, [x, y], scale, opacity) => {
    a.key(fly, 'x', [[0, x]]); a.key(fly, 'y', [[0, y]]);
    a.key(fly, 'scaleX', [[0, scale]]); a.key(fly, 'scaleY', [[0, scale]]); a.key(fly, 'opacity', [[0, opacity]]);
  };

  const idle = ab.animation({ name: 'Idle', duration: 1 }); pose(ab.anim(idle), E, 1, 0);
  const wait = ab.animation({ name: 'Wait', fps: 1000, duration: 650 });
  pose(ab.anim(wait), start, 2.3, 0); still(ab.anim(wait));
  const flight = ab.animation({ name: 'Flight', fps: 1000, duration: 160 });
  const f = ab.anim(flight);
  f.key(fly, 'x', [[0, start[0], flyIn], [160, E[0]]]); f.key(fly, 'y', [[0, start[1], flyIn], [160, E[1]]]);
  for (const p of ['scaleX', 'scaleY']) f.key(fly, p, [[0, 2.3, flyIn], [160, 1]]);
  f.key(fly, 'opacity', [[0, 1]]);
  const rattle = ab.animation({ name: 'Rattle', fps: 1000, duration: RATTLE });
  const r = ab.anim(rattle);
  pose(r, E, 1, 1);
  r.key(fly, 'x', [[0, E[0], out], [20, E[0] - 1.4 * PX, inOut], [62, E[0]]]);
  r.key(fly, 'y', [[0, E[1], out], [20, E[1] + 3.8 * PX, inOut], [62, E[1]]]);
  for (const v of verts) {
    const lag = Math.round(lagOf(v.y)), gain = 1 + GAIN * flex(v.y) ** 2;
    const keys = [[0, turn(v, 0), lag ? 'hold' : out]];
    if (lag) keys.push([lag, turn(v, 0), out]);
    SWINGS.forEach(([t, a]) => keys.push([t + lag, turn(v, a * gain), inOut]));
    keys.push([RATTLE, turn(v, 0)]);
    r.key(v.id, 'x', keys.map(([t, p, e]) => [t, p[0], e]));
    r.key(v.id, 'y', keys.map(([t, p, e]) => [t, p[1], e]));
  }
  const rest = ab.animation({ name: 'Rest', duration: 1 }); pose(ab.anim(rest), E, 1, 1); still(ab.anim(rest));

  const sm = ab.stateMachine('Dagger SM');
  const toss = sm.trigger('throw');
  const L = sm.layer('throw');
  const [I, Wt, F, R, S] = [idle, wait, flight, rattle, rest].map((a) => L.animation(a));
  L.go(0, I);
  L.go(1, Wt, { when: [[toss]] });
  L.go(Wt, F, { exitAt: 100 }); L.go(F, R, { exitAt: 100 }); L.go(R, S, { exitAt: 100 });
  return riv.write();
}
