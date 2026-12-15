# tools/rive: .riv files from code

Nobody draws in the Rive editor here, so the files are written by a tiny encoder.

- `riv.mjs`: the writer (no dependencies). `TYPES` is the table of the types we use; `Riv` / `artboard().add()` / `animation().key()` / `stateMachine().layer().go()` build a file; `write()` returns the bytes.
- `build.mjs`: makes `public/assets/rive/*.riv`. Run `node tools/rive/build.mjs` (deterministic output).
- `rays.mjs`: the CONTACT rays behind the card (artboard `Rays`, `Rays SM`: trigger `land`, fired when the card lands).
- `dagger.mjs`: the MISSIONS line-map dagger (artboard `Dagger`, `Dagger SM`: trigger `throw`; an embedded webp on a deforming mesh).
- `fuse.mjs`: the NEXT EPISODE fuse (artboard `Fuse`, `Fuse SM`: number `progress` 0-100, bool `cooling`, trigger `burst`).
- `meter.mjs`: the SKILLS meter (`meter.riv`, artboard `Meter`, `Meter SM` with `level` 0-10, `max`, `pop`). It copies the 1440px CSS meter (114.3 x 26, gap 4, heights 9 + 1.5k, skewX(-18deg), 2px border, 2px 2px shadow) with room for the star and shadow (6px left and below, 22px above, 142 x 54 in all), and pages.css sizes the canvas from those numbers. `pop` replays the entrance from empty with block k peaking on the skillUp sound's k-th tick (30 + 30k ms, src/audio/audio.js).
- `check-defs.mjs`: re-checks every key in `TYPES` against Rive's official defs: `node tools/rive/check-defs.mjs <rive-runtime>/dev/defs`.

## Where the keys come from
`rive-app/rive-runtime` `dev/defs` at `9b3319623a210449145097e9f7c7447cf2e50f3b` (2026-08-25), the last commit with the defs (removed after that; keys are never reused, and they also match the generated C++ in today's runtime). Sparse clone, outside the repo:
`git clone --filter=blob:none --no-checkout https://github.com/rive-app/rive-runtime X && cd X && git sparse-checkout set --no-cone /dev/defs/ && git checkout 9b33196`.
To add a type: open its JSON, follow `extends` to collect the props, add `Name: [typeKey, { prop: [key, field] }]`, run `check-defs.mjs`.

## Proven in @rive-app/canvas-lite 2.59.0
Backboard, Artboard, Node, Shape, PointsPath, Straight/CubicDetached/CubicMirrored/CubicAsymmetric vertices, Fill, Stroke, SolidColor, LinearAnimation, KeyedObject, KeyedProperty, KeyFrameDouble, KeyFrameColor, hold/linear/CubicEaseInterpolator, StateMachine, Bool/Number/Trigger inputs, StateMachineLayer, Entry/Any/Exit/AnimationState, StateTransition with bool/number/trigger conditions, BlendState1DInput + BlendAnimation1D, ImageAsset + FileAssetContents (embedded webp), Image + Mesh + MeshVertex (keyed deform). (Mirrored/Asymmetric vertices: keys checked, not yet drawn.)

## Gotchas (learned from the C++ reader and the runtime)
- Ids are indexes: parentId/objectId/interpolatorId = index in the artboard's objects (artboard = 0), animationId = index in its animations, inputId = index in the SM inputs, stateToId = index in the layer's states (entry 0, any 1, exit 2), Image.assetId = index in the file's assets.
- The first drawable in the file draws on top; a shape's paints draw in order (stroke then fill = outline under the fill).
- Rotation is radians; doubles are float32; colors are `0xAARRGGBB` (`argb('#FFE11A', alpha)`).
- Opacity is applied per paint, not per group: a dimmed group shows its overlaps (that is why star's `read` mark drops its ink).
- A state can't transition to itself: to replay a one-shot on a trigger, exit it into a holding state first (star: pop -> shown -> pop).
- A transition with a mix duration blocks further state changes until the mix ends; a state change applies the new animation at t=0 on that advance. Test with real frame ticks (1/60 s), not one big step.
- BlendState1D needs `flags: reset` (writer default), or the mixes compound frame over frame.
- A BlendState1D over 3+ animations mixes each one onto the first, so its middle stretches are off (fuse: 0/3/100 put 25 at 244.7). Use two-point blends, one per layer.
- Any-state transitions are tried before the current state's, so a trigger and a new number set in the same frame take the any-state path (meter: a pick sets `level` and fires `pop`, and the entrance wins over the one-block steps).
- Entry transitions can carry conditions: inputs set before the first frame pick the start state (meter starts at rest on its level, so the CSS look hands over without a jump).
- A chain of short steps (exit at 50%, a 50 ms mix into the next) reads as one smooth climb: each step's tail keeps playing under the next one (meter.mjs `up`/`down`).

## Images, and what is not in the table yet
- How dagger.riv was made (deformable webp): `const img = riv.imageAsset({ name, bytes, width, height })`, `ab.add('Image', { assetId: img, x, y })`, a `Mesh` child with `triangleIndexBytes` (varuint indexes, 3 per triangle), `MeshVertex` children with `x, y` in the image's local space (corners at +-w/2, +-h/2) and `u, v` in 0..1; animate MeshVertex `x`/`y` to deform. Images are sampled bilinear; the sampler keys (ImageAsset 1073-1075, Image 1076-1078) are not in the table yet.
- Not in the table yet: bones/skin (Bone, RootBone, Skin, Tendon, Weight) for skinned meshes, ClippingShape, Ellipse/Rectangle, events/listeners, nested artboards, data binding. Note: the 2.59 runtime logs that state machine inputs are deprecated in favour of data binding; they still work in 2.x.

## File layout and API notes (from the old code comments)
- Layout (`src/file.cpp`, `include/rive/runtime_header.hpp` in rive-runtime): "RIVE", varuint major (7), minor, fileId; then the ToC (varuint property keys, 0, then 2-bit field types, 4 per little-endian uint32); then objects: varuint typeKey, (varuint propertyKey, value)*, 0. Values: uint/Id = varuint, double = float32 LE, color = uint32 LE, string/bytes = varuint length + bytes, bool = one byte (a valid varuint in the ToC).
- Field types in `riv.mjs`: U uint, S string, D double, C color, B bool, BY bytes. `LAYER_STATE` holds the runtime's `LayerState.flags` (random 1, reset 2). `BlendState1DInput` is key 76 (527 is the abstract BlendState1D).
- `ab.add(type, props, parent)` returns the new component's id (parent defaults to the artboard, 0). `ab.ease(x1, y1, x2, y2)` returns a cubic easing id for keyframes and transitions. Keyframes are `[[frame, value, ease]]` with ease `'hold'` (default), `'linear'` or an ease id, and the ease of a keyframe shapes the segment that leaves it.
- State machine layers need exactly one entry, any and exit state. `go(from, to, opts)`: `opts.when` is `[[input, value]]` for bools, `[[input]]` for triggers and `[[input, op, value]]` for numbers (`==` `!=` `<=` `>=` `<` `>`), all must hold; `opts.duration` is the mix in ms and `opts.exitAt` the exit time in % of the from-animation. `flags: reset` re-bases keyed values on the first animation every frame, without it the mixes compound frame over frame (50% of 1 then 0.25 lands on 0.5, not 0.625).
- The `TYPES` table copies Rive's own core definitions at the defs commit above; keys are never reused, so newer runtimes read them too.

## The star (`star.riv`, artboard `Star`, `Star SM`)
- Redraws the CSS star (`board.css` `.pl-star`, `saves.css` `.sv-star`): the clip-path polygon, yellow (`--yellow`), a 2px ink outline (`--black`) and a hard 3px black offset shadow. It boils like `cmd-boil` (0 / 8 / -6 deg, steps(3), 0.9s) and pops in on `--ease-pop` (cubic 0.2, 1.5, 0.4, 1) from scale(0) rotate(-90deg): 0.25s, 0 to 1.2 to 1.
- The boil is three hand-drawn frames (`drawFrames`, hold keys so they are hard cuts): each frame nudges every vertex and the ink weight, plus the CSS tilt.
- The artboard is 64px with the star box at 42px: room for the 1.2 overshoot and the shadow. The `pose` node starts at scale 0 (hidden until picked or read).
- A shape is one closed star path plus paints; paints draw in order and the first drawable in the file draws on top (stroke then fill, so the ink sits under the yellow).
- `read` (the CSS `.seen`) is smaller and dimmer. Rive applies opacity per paint, not per group, so a dimmed star would show its shadow and outline through the yellow: the read mark drops its ink and is a flat yellow star at 0.66. `unpick` is a quick 100 ms shrink-out.
