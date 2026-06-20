/* STRUCTURAL GATE — wind (MS 1553) + FPV mooring (IEC TS 63265). Run: node test/test_structural.js */
const S = require('../packages/models-physical/structural_engine.js');
const core = require('../packages/core-engine/engine.core.js');
const fails = [];

// 1) wind: sane pressure & uplift; higher cpnet/edge & rougher terrain change it; high wind flags
const w = S.windDesign({});
console.log(`  wind: Vdes ${w.Vdes} m/s · q ${w.q} Pa · net uplift ${w.pNetKPa} kPa · ${w.upliftPerPileKN} kN/pile ${w.flag ? '⚠' : ''}`);
const wEdge = S.windDesign({ cpnet: 2.0 }), wOpen = S.windDesign({ terrain: 'TC1' });
if (w.pNetKPa > 0.3 && w.pNetKPa < 3 && wEdge.pNetKPa > w.pNetKPa && wOpen.Vdes > w.Vdes) console.log('  [PASS] wind pressure sane & responds to edge/terrain');
else { fails.push('wind'); console.log('  [FAIL] wind'); }

// 2) FPV: Hs + freeboard + mooring/line sane; responds to fetch AND depth; wind+wave decomposed
const f = S.fpvMooring({});
console.log(`  fpv: Hs ${f.Hs} m · freeboard ${f.freeboardMinM} m · wind ${f.FwindKN} kN + wave ${f.FwaveKN} kN → ${f.perLineKN} kN/line (${f.nLines} lines) · ${f.anchor} ${f.flag ? '⚠' : ''}`);
const fBig = S.fpvMooring({ fetchM: 1500 }), fDeep = S.fpvMooring({ depthM: 25 });
if (f.Hs > 0.1 && f.freeboardMinM > 0.5 && f.perLineKN > 0 && fBig.Hs > f.Hs && f.FwindKN > 0 && f.FwaveKN >= 0)
  console.log('  [PASS] FPV Hs/freeboard/mooring sane; wind+wave decomposed; responds to fetch');
else { fails.push('fpv'); console.log('  [FAIL] fpv'); }
if (fDeep.perLineKN > f.perLineKN) console.log('  [PASS] mooring load responds to water depth (catenary)');
else { fails.push('fpv-depth'); console.log('  [FAIL] fpv depth sensitivity'); }
const fStorm = S.fpvMooring({ fetchM: 3000, windAt10: 40 });
if (fStorm.flag) console.log('  [PASS] high fetch/wind → overwash flag'); else { fails.push('flag'); console.log('  [FAIL] overwash flag'); }

// 3) golden-master safety: structural cost defaults to 0 (no flags) → capex unchanged
const d0 = S.structuralCostDelta(S.windDesign({}), S.fpvMooring({}), 37, 38);
console.log(`  structural cost delta (benign site): RM${d0.toFixed(2)}M`);
const base = core.run({ sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' }, { capacityMWp: 75 });
const baseCost = core.providers.baselineCostProvider;
const cp = (ctx) => { const b = baseCost(ctx); return { capex: b.capex + d0, lines: null, _provider: 'struct' }; };
const same = core.run({ sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' }, { capacityMWp: 75, providers: { cost: cp } });
if (Math.abs(same.kpi.eq - base.kpi.eq) < 1e-9) console.log('  [PASS] benign structural → capex/IRR unchanged (golden master safe)');
else { fails.push('gm'); console.log('  [FAIL] gm'); }
// severe site adds cost
const dSevere = S.structuralCostDelta(S.windDesign({ basicWind: 45, cpnet: 2.0 }), S.fpvMooring({ fetchM: 3000, windAt10: 45 }), 37, 38);
console.log(`  structural cost delta (severe site): RM${dSevere.toFixed(2)}M`);
if (dSevere > 0) console.log('  [PASS] severe wind/wave adds structural cost'); else { fails.push('severe'); console.log('  [FAIL] severe'); }

console.log('='.repeat(60));
if (fails.length) { console.log('STRUCTURAL GATE FAILED:', fails.join('; ')); process.exit(1); }
console.log('STRUCTURAL GATE PASSED — wind + FPV mooring sane; golden master intact');
