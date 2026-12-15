import { reducedMotion } from '../core/util.js';

const FIRE = Symbol('fire');
const files = new Map();
let runtime = null;

const trigger = new Promise((go) => {
  ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach((t) => window.addEventListener(t, go, { capture: true, once: true, passive: true }));
});

function loadRuntime() {
  runtime ||= Promise.all([import('@rive-app/canvas-lite'), import('@rive-app/canvas-lite/rive.wasm?url')]).then(([rive, wasm]) => {
    rive.RuntimeLoader.setWasmUrl(wasm.default);
    rive.RuntimeLoader.setWasmFallbackUrl(null);
    rive.Rive.suppressDeprecationWarnings = ['state-machine-inputs', 'state-change-events'];
    return rive;
  });
  return runtime;
}

function loadFile(src) {
  if (!files.has(src)) {
    files.set(src, fetch(src).then(async (r) => {
      const bytes = await r.arrayBuffer();
      if (!r.ok || new TextDecoder().decode(bytes.slice(0, 4)) !== 'RIVE') throw new Error(src);
      return bytes;
    }));
  }
  return files.get(src);
}

export function mountRive(host, { src, artboard, stateMachine, onState, onStop, fit = 'Contain' }) {
  if (reducedMotion()) {
    host.dataset.rive = 'off';
    return { set() {}, fire() {}, stop() {} };
  }
  const pending = new Map();
  let inputs = null;
  let rive = null;
  let canvas = null;
  let dead = false;
  let visible = false;
  let seen;
  let ro = null;
  const firstSeen = new Promise((r) => { seen = r; });

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let size = null;
  const resize = () => {
    if (!rive || !size) return;
    const w = Math.trunc(size.width * devicePixelRatio);
    const h = Math.trunc(size.height * devicePixelRatio);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    rive.resizeToCanvas();
    rive.drawFrame();
  };
  const sync = () => {
    if (!rive) return;
    if (visible && !document.hidden) {
      resize();
      rive.play();
    } else rive.pause();
  };
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) seen();
    sync();
  });
  const onMotion = () => reducedMotion() && stop();
  const mo = new MutationObserver(onMotion);
  io.observe(host);
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  motion.addEventListener('change', onMotion);
  document.addEventListener('visibilitychange', sync);

  function stop() {
    dead = true;
    io.disconnect();
    mo.disconnect();
    motion.removeEventListener('change', onMotion);
    document.removeEventListener('visibilitychange', sync);
    ro?.disconnect();
    rive?.cleanup();
    rive = null;
    canvas?.remove();
    host.dataset.rive = 'off';
    onStop?.();
  }

  const apply = (name, value) => {
    const input = inputs.find((i) => i.name === name);
    if (!input) return;
    window.__riveLog?.push({ src, input: name, value: value === FIRE ? undefined : value });
    if (value === FIRE) input.fire();
    else input.value = value;
  };
  const send = (name, value) => {
    window.__riveSent?.push({ src, input: name });
    if (dead) return;
    if (inputs) apply(name, value);
    else if (value !== FIRE) pending.set(name, value);
  };

  (async () => {
    await trigger;
    await firstSeen;
    const [lib, buffer] = await Promise.all([loadRuntime(), loadFile(src)]);
    if (dead) return;
    canvas = document.createElement('canvas');
    host.append(canvas);
    if (canvas.offsetWidth && canvas.offsetHeight) {
      const box = getComputedStyle(canvas);
      size = { width: parseFloat(box.width), height: parseFloat(box.height) };
      canvas.width = Math.trunc(size.width * devicePixelRatio);
      canvas.height = Math.trunc(size.height * devicePixelRatio);
    }
    await new Promise((onLoad, onLoadError) => {
      rive = new lib.Rive({ buffer, canvas, artboard, stateMachine, layout: new lib.Layout({ fit: lib.Fit[fit] }), autoplay: true, onStateChange: onState && ((e) => e.data.forEach(onState)), onLoad, onLoadError });
    });
    if (dead) return;
    inputs = rive.stateMachineInputs(stateMachine);
    pending.forEach((value, name) => apply(name, value));
    ro = new ResizeObserver((entries) => {
      size = entries[entries.length - 1].contentRect;
      resize();
    });
    ro.observe(canvas);
    host.dataset.rive = 'on';
    sync();
  })().catch(stop);

  return { set: send, fire: (name) => send(name, FIRE), stop };
}

export function mountStar() {
  const host = document.createElement('span');
  host.className = 'rive-star';
  host.setAttribute('aria-hidden', 'true');
  const star = mountRive(host, { src: 'assets/rive/star.riv', artboard: 'Star', stateMachine: 'Star SM' });
  let first = true;
  return (item) => {
    item.append(host);
    if (first) star.set('picked', true);
    else star.fire('pop');
    first = false;
  };
}
