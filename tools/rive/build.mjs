import fs from 'node:fs';
import { Riv, argb, JOIN } from './riv.mjs';
import { rays } from './rays.mjs';
import { fuse } from './fuse.mjs';
import { dagger } from './dagger.mjs';
import { meter } from './meter.mjs';

const OUT = new URL('../../public/assets/rive/', import.meta.url);
const INK = argb('#0B0B0B'), YELLOW = argb('#FFE11A');
const deg = (d) => (d * Math.PI) / 180;

const STAR = [[50, 0], [61, 35], [98, 35], [68, 57], [79, 91], [50, 70], [21, 91], [32, 57], [2, 35], [39, 35]];
const BOX = 42;
const base = STAR.map(([px, py]) => [((px - 50) / 100) * BOX, ((py - 50) / 100) * BOX]);
const BOIL = [
  { at: 0, tilt: 0, ink: 4, d: base.map(() => [0, 0]) },
  { at: 18, tilt: 8, ink: 4.8, d: [[0.4, -0.9], [0.7, 0.3], [0.9, 0.5], [-0.3, 0.8], [0.6, 0.9], [0, 1], [-0.8, 0.5], [0.4, -0.4], [-0.9, -0.3], [-0.6, 0.2]] },
  { at: 36, tilt: -6, ink: 3.4, d: [[-0.5, -0.6], [-0.4, 0.6], [0.8, -0.7], [0.5, -0.4], [-0.7, 0.6], [0.3, -0.8], [0.9, 0.7], [-0.5, 0.3], [-0.6, 0.8], [0.5, -0.5]] },
];

function star() {
  const riv = new Riv();
  const ab = riv.artboard({ name: 'Star', width: 64, height: 64, defaultStateMachineId: 0 });
  const pose = ab.add('Node', { name: 'pose', x: 32, y: 32, scaleX: 0, scaleY: 0 });
  const boil = ab.add('Node', { name: 'boil' }, pose);
  const shape = (name, xy, paints) => {
    const s = ab.add('Shape', { name, ...xy }, boil);
    const path = ab.add('PointsPath', { name: `${name} path`, isClosed: true }, s);
    const verts = base.map(([x, y]) => ab.add('StraightVertex', { x, y }, path));
    const strokes = [], colors = [];
    for (const p of paints) {
      const id = p === 'stroke' ? ab.add('Stroke', { thickness: 4, join: JOIN.round }, s) : ab.add('Fill', {}, s);
      colors.push(ab.add('SolidColor', { colorValue: p === 'fill' ? YELLOW : INK }, id));
      if (p === 'stroke') strokes.push(id);
    }
    return { id: s, verts, strokes, colors };
  };
  const body = shape('star', {}, ['stroke', 'fill']);
  const shadow = shape('shadow', { x: 3, y: 3 }, ['ink', 'stroke']);
  const verts = [...body.verts, ...shadow.verts], strokes = [...body.strokes, ...shadow.strokes];

  const popEase = ab.ease(0.2, 1.5, 0.4, 1);
  const outEase = ab.ease(0.25, 0.8, 0.5, 1), settle = ab.ease(0.4, 0, 0.6, 1);
  const poseKeys = (a, scale, rot, opacity, ink = 1) => {
    const an = ab.anim(a);
    if (scale !== null) { an.key(pose, 'scaleX', [[0, scale]]); an.key(pose, 'scaleY', [[0, scale]]); an.key(pose, 'rotation', [[0, rot]]); }
    an.key(pose, 'opacity', [[0, opacity]]);
    an.key(shadow.id, 'opacity', [[0, ink]]);
    an.key(body.colors[0], 'colorValue', [[0, argb('#0B0B0B', ink)]]);
  };
  const hidden = ab.animation({ name: 'hidden', duration: 6 }); poseKeys(hidden, 0, deg(-90), 1);
  const shown = ab.animation({ name: 'shown', duration: 6 }); poseKeys(shown, 1, 0, 1);
  const read = ab.animation({ name: 'read', duration: 6 }); poseKeys(read, 0.6, 0, 0.66, 0);
  const pop = ab.animation({ name: 'pop', duration: 15 });
  poseKeys(pop, null, 0, 1);
  for (const p of ['scaleX', 'scaleY']) ab.anim(pop).key(pose, p, [[0, 0, outEase], [9, 1.2, settle], [15, 1]]);
  ab.anim(pop).key(pose, 'rotation', [[0, deg(-90), popEase], [15, 0]]);
  const drawFrames = (a, frames) => {
    const an = ab.anim(a);
    an.key(boil, 'rotation', frames.map((f) => [f.at, deg(f.tilt)]));
    for (const s of strokes) an.key(s, 'thickness', frames.map((f) => [f.at, f.ink]));
    verts.forEach((v, i) => {
      const k = i % base.length;
      an.key(v, 'x', frames.map((f) => [f.at, base[k][0] + f.d[k][0]]));
      an.key(v, 'y', frames.map((f) => [f.at, base[k][1] + f.d[k][1]]));
    });
  };
  const still = ab.animation({ name: 'still', duration: 6 }); drawFrames(still, BOIL.slice(0, 1));
  const boiling = ab.animation({ name: 'boil', duration: 54, loop: 'loop' }); drawFrames(boiling, BOIL);

  const sm = ab.stateMachine('Star SM');
  const picked = sm.bool('picked'), popT = sm.trigger('pop'), isRead = sm.bool('read');
  const unpick = { when: [[picked, false], [isRead, false]], duration: 100 };
  const toRead = { when: [[picked, false], [isRead, true]] };
  const L = sm.layer('pose');
  const [H, P, S, R] = [hidden, pop, shown, read].map((a) => L.animation(a));
  L.go(0, H);
  L.go(H, P, { when: [[picked, true]] }); L.go(H, R, toRead);
  L.go(P, H, unpick); L.go(P, R, toRead); L.go(P, S, { exitAt: 100 });
  L.go(S, H, unpick); L.go(S, R, toRead); L.go(S, P, { when: [[popT]] });
  L.go(R, P, { when: [[picked, true]] }); L.go(R, H, unpick);
  const D = sm.layer('boil');
  const [ST, BO] = [still, boiling].map((a) => D.animation(a));
  D.go(0, ST);
  D.go(ST, BO, { when: [[picked, true]] }); D.go(BO, ST, { when: [[picked, false]] });
  return riv.write();
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, build] of Object.entries({ star, rays, fuse, dagger, meter })) {
  const bytes = build();
  fs.writeFileSync(new URL(`${name}.riv`, OUT), bytes);
  console.log(`${name}.riv ${bytes.length} bytes`);
}
