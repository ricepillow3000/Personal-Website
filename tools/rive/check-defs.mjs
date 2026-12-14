import fs from 'node:fs';
import path from 'node:path';
import { TYPES } from './riv.mjs';

const root = process.argv[2];
if (!root) { console.error('usage: node tools/rive/check-defs.mjs <rive-runtime/dev/defs>'); process.exit(2); }
const byFile = {}, byName = {};
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.json')) { const j = JSON.parse(fs.readFileSync(p, 'utf8')); byFile[path.relative(root, p).replace(/\\/g, '/')] = j; byName[j.name] = j; }
  }
})(root);

const FIELD = { uint: 0, uint8: 0, uint16: 0, Id: 0, String: 1, double: 2, Color: 3, bool: 4, Bytes: 5 };
let bad = 0;
const fail = (msg) => { bad++; console.log('FAIL', msg); };
for (const [name, [key, props]] of Object.entries(TYPES)) {
  const def = byName[name];
  if (!def) { fail(`${name}: not in defs`); continue; }
  if (def.key.int !== key) fail(`${name}: type key ${key}, defs say ${def.key.int}`);
  if (def.abstract) fail(`${name}: abstract in defs`);
  const all = {};
  for (let d = def; d; d = d.extends && byFile[d.extends]) for (const [n, p] of Object.entries(d.properties || {})) all[n] ??= p;
  for (const [prop, [pk, field]] of Object.entries(props)) {
    const p = all[prop];
    if (!p) { fail(`${name}.${prop}: not in defs`); continue; }
    if (p.key.int !== pk) fail(`${name}.${prop}: key ${pk}, defs say ${p.key.int}`);
    if (FIELD[p.type] !== field) fail(`${name}.${prop}: field ${field}, defs type ${p.type}`);
    if (p.runtime === false) fail(`${name}.${prop}: editor-only (runtime: false)`);
  }
}
console.log(bad ? `${bad} mismatches` : `OK: ${Object.keys(TYPES).length} types match the defs`);
process.exit(bad ? 1 : 0);
