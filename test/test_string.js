/* STRING GATE — DC string sizing / 1500 V check across the module DB. Run: node test/test_string.js */
const fs = require('fs'), path = require('path');
const S = require('../packages/models-physical/string_engine.js');
const DB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'modules.json'), 'utf8'));
const fails = [];

// 1) every module yields a valid window and respects 1500 V at cold
let okCount = 0;
for (const m of DB.modules) {
  const r = S.stringSizing(m);
  const within = r.stringVocCold <= r.Vsys && r.maxPerString >= r.minPerString && r.maxPerString > 10;
  if (within) okCount++; else fails.push(m.id + ' window');
  if (m.id === 'trina_vertexn_720') console.log(`  ${m.brand} ${m.wp}Wp: Voc(cold) ${r.VocCold} V → max ${r.maxPerString}/string · Vmp-coeff ${r.vmpCoef}%/°C · ${r.stringsPerMppt} string/MPPT · ${r.fuseA} A fuse · ${r.ok ? 'OK' : 'FAIL'}`);
}
// current side present: fuse ≥ 1.5×Isc, strings/MPPT ≥ 1, Vmp coeff is a real (not Voc-proxy) value
const rc = S.stringSizing(DB.modules[0]);
if (rc.fuseA >= rc.isc * 1.5 && rc.stringsPerMppt >= 1 && rc.vmpCoef < -0.30) console.log(`  [PASS] current side: ${rc.fuseA} A fuse ≥ 1.5×Isc · ${rc.stringsPerMppt} string/MPPT · Vmp coeff ${rc.vmpCoef} (sourced, not Voc-proxy)`);
else { fails.push('current-side'); console.log('  [FAIL] current side', rc.fuseA, rc.stringsPerMppt, rc.vmpCoef); }
console.log(`  [${okCount === DB.modules.length ? 'PASS' : 'FAIL'}] all ${DB.modules.length} modules give a valid 1500 V string window (${okCount}/${DB.modules.length})`);

// 2) colder design temp REDUCES max modules/string (higher cold Voc)
const m0 = DB.modules[0];
const warm = S.stringSizing(m0, { cellTmin: 20 }), cold = S.stringSizing(m0, { cellTmin: -10 });
console.log(`  Tmin 20°C → ${warm.maxPerString}/string · Tmin −10°C → ${cold.maxPerString}/string`);
if (cold.maxPerString < warm.maxPerString) console.log('  [PASS] colder min-temp reduces string length (Voc rises)');
else { fails.push('temp'); console.log('  [FAIL] temp sensitivity'); }

// 3) Malaysia mild climate → healthy headroom (string Voc comfortably under 1500 V)
const my = S.stringSizing(m0, { cellTmin: 15 });
if (my.headroomV > 0 && my.headroomV < my.VocCold) console.log(`  [PASS] Malaysia (15°C) headroom ${my.headroomV} V (< one extra module) — efficient packing`);
else { fails.push('headroom'); console.log('  [FAIL] headroom'); }

// 4) a too-narrow inverter MPPT flags no valid window
const bad = S.stringSizing(m0, { mpptMin: 1490 });
if (!bad.ok) console.log('  [PASS] impossible MPPT floor → flagged not OK');
else { fails.push('mppt flag'); console.log('  [FAIL] mppt flag'); }

console.log('='.repeat(60));
if (fails.length) { console.log('STRING GATE FAILED:', fails.join('; ')); process.exit(1); }
console.log('STRING GATE PASSED — 1500 V string sizing valid across the module DB');
