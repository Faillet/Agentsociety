// Simule N jours de colonie avec le cerveau de secours et affiche un rapport.
import { Sim, TICKS_PER_DAY } from '../docs/engine/sim.js';
import { createBrain } from '../docs/engine/brain.js';
const days = Number(process.argv[2] || 3);
const sim = new Sim({ brain: createBrain({}), maxConcurrent: 99 });
const origRandom = Math.random; let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const acts = {}, stuck = {};
for (let i = 0; i < days * TICKS_PER_DAY; i++) {
  sim.step();
  await new Promise((r) => setImmediate(r));
  for (const a of sim.agents) { const k = a.act?.type || a.state; acts[k] = (acts[k] || 0) + 1; }
  if (i % TICKS_PER_DAY === TICKS_PER_DAY - 1) {
    const d = sim.day - 1;
    console.log(`\n=== Fin du jour ${d} === habitants ${sim.agents.length} | bât. ${sim.buildings.filter((b) => b.done && b.type !== 'camp').length} finis, ${sim.buildings.filter((b) => !b.done).length} chantiers | niveau ${sim.level}`);
    console.log('stock', JSON.stringify(sim.stock), '| objectifs', sim.goalsDone.length + '/12', '| prochain:', sim.goal?.text);
    console.log('humeur moy', Math.round(sim.agents.reduce((s, a) => s + a.mood, 0) / sim.agents.length), 'faim min', Math.min(...sim.agents.map((a) => Math.round(a.sat))), 'santé min', Math.min(...sim.agents.map((a) => Math.round(a.health))), '| lits', sim.beds(), 'sans lit', sim.agents.filter((a) => !a.home).length);
  }
}
Math.random = origRandom;
console.log('\nActivités (ticks-agent):', JSON.stringify(acts));
console.log('\nBâtiments:', sim.buildings.map((b) => `${b.type}#${b.id}${b.done ? '' : ' ' + Math.round(b.progress / b.labor * 100) + '%'}(${b.x},${b.y})`).join(' '));
console.log('\nJournal (extraits):'); for (const e of sim.events.filter((e) => e.hl).slice(-45)) console.log(' ', e.stamp, e.text);
const fails = sim.agents.map((a) => a.memory.filter((m) => /^Échec/.test(m.text)).length);
console.log('\nÉchecs par agent:', sim.agents.map((a, i) => `${a.name}:${fails[i]}`).join(' '));
for (const a of sim.agents) console.log(`${a.name.padEnd(14)} ${String(a.state).padEnd(8)} sat${String(Math.round(a.sat)).padStart(3)} én${String(Math.round(a.energy)).padStart(3)} santé${String(Math.round(a.health)).padStart(4)} humeur${String(Math.round(a.mood)).padStart(3)} pos(${a.x},${a.y}) ${a.act?.label || ''} | ${JSON.stringify(a.inv)}`);
const fm = {}; for (const a of sim.agents) for (const m of a.memory) if (/^Échec/.test(m.text)) fm[m.text] = (fm[m.text] || 0) + 1; console.log('\nÉchecs (texte):', JSON.stringify(fm, null, 1));
console.log('erreurs', sim.stats.errors, sim.lastError || '');
