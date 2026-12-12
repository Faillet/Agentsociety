// Vérifie la carte (tout est atteignable) et fait tourner 3 jours avec le cerveau de secours.
import { buildWorld, findPath } from '../docs/engine/world.js';
import { Sim } from '../docs/engine/sim.js';
import { createBrain } from '../docs/engine/brain.js';

const w = buildWorld();
const start = w.places.plaza;
let bad = 0;
for (const p of Object.values(w.places)) {
  if (!w.walkable(p.x, p.y)) { console.log('NON MARCHABLE', p.id); bad++; }
  const path = findPath(w, start.x, start.y, p.x, p.y);
  if (!path) { console.log('INATTEIGNABLE', p.id); bad++; }
}
console.log(bad ? `${bad} problème(s) de carte` : 'Carte OK');

const sim = new Sim({ brain: createBrain({}), maxCalls: 1e9 });
for (let i = 0; i < 144 * 3; i++) { sim.step(); await new Promise((r) => setImmediate(r)); }
const kinds = {};
for (const e of sim.events) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
console.log('jour', sim.day, kinds);
for (const a of sim.agents) console.log(a.name.padEnd(14), `or ${a.gold}`.padEnd(7), `sat ${Math.round(a.sat)} en ${Math.round(a.energy)} hp ${Math.round(a.health)}`, JSON.stringify(a.inv), a.lastResult.slice(0, 60));
process.exit(bad ? 1 : 0);
