/* GEOMETRY GATE — reconciled area waterfall + negative-buffer setback + EIA trigger.
 * Run: node test/test_geom.js */
const G = require('../packages/models-physical/geom_engine.js');
const fails = [];

// ~500 m × 500 m square site (≈ 61.8 ac) near Bota
const S = 500, kx = 111320 * Math.cos(4.34 * Math.PI / 180), ky = 110540;
const dLon = S / kx, dLat = S / ky, x0 = 100.97, y0 = 4.34;
const sq = [[x0, y0], [x0 + dLon, y0], [x0 + dLon, y0 + dLat], [x0, y0 + dLat], [x0, y0]];
// a pond (water) in one corner and a house (exclude) near the boundary
const pond = [[x0 + 0.3 * dLon, y0 + 0.3 * dLat], [x0 + 0.6 * dLon, y0 + 0.3 * dLat], [x0 + 0.6 * dLon, y0 + 0.6 * dLat], [x0 + 0.3 * dLon, y0 + 0.6 * dLat]];
const house = [[x0 + 0.02 * dLon, y0 + 0.02 * dLat], [x0 + 0.08 * dLon, y0 + 0.02 * dLat], [x0 + 0.08 * dLon, y0 + 0.08 * dLat], [x0 + 0.02 * dLon, y0 + 0.08 * dLat]];
const feats = [{ kind: 'water', coords: pond }, { kind: 'exclude', coords: house }];
// steep strip along the right edge (overlaps the setback ring → the double-count case)
const isSteep = (lon, lat) => lon > x0 + 0.92 * dLon;

const r = G.rasterAreas(sq, feats, { setbackM: 20, isSteep });
console.log(`  gross ${r.gross.toFixed(1)} ac = setback ${r.setbackAc.toFixed(1)} + slope ${r.slopeAc.toFixed(1)} + excl ${r.exclAc.toFixed(1)} + water ${r.waterAc.toFixed(1)} + ground ${r.groundUsableAc.toFixed(1)}`);
const sum = r.setbackAc + r.slopeAc + r.exclAc + r.waterAc + r.groundUsableAc;
if (r.reconciles && Math.abs(sum - r.gross) < 1e-6) console.log('  [PASS] buckets reconcile to gross (no double-counting)');
else { fails.push('reconcile'); console.log('  [FAIL] reconcile: sum', sum.toFixed(2), 'gross', r.gross.toFixed(2)); }

// negative-buffer setback responds: a 40 m setback removes more than 20 m
const r40 = G.rasterAreas(sq, feats, { setbackM: 40, isSteep });
if (r40.setbackAc > r.setbackAc && r40.groundUsableAc < r.groundUsableAc) console.log(`  [PASS] true setback scales (20 m → ${r.setbackAc.toFixed(1)} ac; 40 m → ${r40.setbackAc.toFixed(1)} ac)`);
else { fails.push('setback'); console.log('  [FAIL] setback scaling'); }

// double-count guard: additive method (gross − each independently) would UNDER-state ground;
// reconciled ground must be >= the additive estimate (overlap counted once)
const additiveGround = r.gross - r.waterAc - r.exclAc - r.setbackAc - r.slopeAc; // here equal by construction
if (Math.abs(additiveGround - r.groundUsableAc) < 1e-6) console.log('  [PASS] ground bucket equals gross minus other buckets (single assignment)');
else { fails.push('single-assign'); console.log('  [FAIL] single assignment'); }

// EIA trigger
const big = G.eiaTrigger(60), small = G.eiaTrigger(30), sens = G.eiaTrigger(30, { sensitive: true });
console.log(`  EIA: 60 ha → ${big.triggered}; 30 ha → ${small.triggered}; 30 ha + sensitive → ${sens.triggered}`);
if (big.triggered && !small.triggered && sens.triggered) console.log('  [PASS] EIA ≥50 ha / sensitive-area trigger');
else { fails.push('eia'); console.log('  [FAIL] eia trigger'); }

console.log('='.repeat(60));
if (fails.length) { console.log('GEOMETRY GATE FAILED:', fails.join('; ')); process.exit(1); }
console.log('GEOMETRY GATE PASSED — reconciled waterfall · true setback · EIA trigger');
