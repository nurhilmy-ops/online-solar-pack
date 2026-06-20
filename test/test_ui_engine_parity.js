/* UI ⇄ PACKAGE PARITY GATE — the running app must equal the gated engine.
 * Extracts the prototype's inlined engine (window.ENGINE) from solar_pack_prototype.html,
 * and asserts it matches packages/core-engine across the 8-toggle matrix × capacities ×
 * energyScale × capexDelta × bessCapex. Kills UI↔package drift (REV-ENG-02 P0-2).
 * Run: node test/test_ui_engine_parity.js */
const fs = require('fs'), path = require('path');
const core = require('../packages/core-engine/engine.core.js');

// pull the ENGINE IIFE out of the HTML and eval it in a window stub
const html = fs.readFileSync(path.join(__dirname, '..', 'ui', 'solar_pack_prototype.html'), 'utf8');
const m = html.match(/\/\* ============ ENGINE \(browser port[\s\S]*?\}\)\(window\);/);
if (!m) { console.log('FAIL: could not locate inline ENGINE in prototype'); process.exit(1); }
const sandbox = { window: {} };
new Function('window', m[0])(sandbox.window);
const UI = sandbox.window.ENGINE;

let max = 0, n = 0;
for (const t of core.TOGGLES)
  for (const cap of [50, 75, 100, 150])
    for (const bz of [0, 58.8, 88.2])
      for (const es of [1, 0.93, 1.05])
        for (const cd of [0, 13, -5]) {
          const o = { capacityMWp: cap, bessCapex: bz, energyScale: es, capexDelta: cd };
          const a = UI.run(t, o).kpi, b = core.run(t, o).kpi;
          for (const k of ['eq', 'pr', 'dscr', 'npv', 'moic', 'tax']) { max = Math.max(max, Math.abs((a[k] || 0) - (b[k] || 0))); n++; }
        }
// solver parity too
let sMax = 0; for (const cap of [50, 75, 100]) sMax = Math.max(sMax, Math.abs(UI.solveTariff(0.10, { capacityMWp: cap }) - core.solveTariff(0.10, { capacityMWp: cap })));

console.log(`  UI vs core: ${n} KPI checks · max diff ${max.toExponential(2)} · solver diff ${sMax.toExponential(2)}`);
if (max < 1e-9 && sMax < 1e-9) { console.log('UI⇄PACKAGE PARITY PASSED — running app == gated engine'); process.exit(0); }
console.log('UI⇄PACKAGE PARITY FAILED — prototype engine has drifted from core'); process.exit(1);
