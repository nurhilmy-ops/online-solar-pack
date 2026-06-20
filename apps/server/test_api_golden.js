/* API GATE — the production API must reproduce the reconciled golden master and
 * the EC-capped tariff, and the HTTP layer must round-trip. Run: node test_api_golden.js */
'use strict';
const assert = require('assert');
const { Handlers, buildServer } = require('./server.js');
const fails = [];
const near = (a, b, t, label) => { if (!(Math.abs(a - b) <= t)) { fails.push(`${label}: ${a} vs ${b} (±${t})`); console.log(`  [FAIL] ${label}: ${a} vs ${b}`); } else console.log(`  [PASS] ${label}: ${a}`); };

(async () => {
  console.log('API golden-master gate');
  // 1) reconciled baseline (default tariff 0.28) — realistic structure
  const real = Handlers.financeRun({ sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' });
  near(real.kpi.equityIRR, 7.26, 0.05, 'realistic equity IRR == 7.26');
  near(real.capex, 186.8, 0.1, 'capex == 186.8');
  // 2) optimistic / Mode-1 structure
  const opt = Handlers.financeRun({ sukuk: 'flat', fin: 'annuity', tax: 'simpl' });
  near(opt.kpi.equityIRR, 10.02, 0.05, 'mode-1 equity IRR == 10.02');
  // 3) EC-capped tariff solves to 0.3286 and reproduces 10% equity
  const t = Handlers.solveTariff({ targetEquityIRR: 0.10 });
  near(t.tariff, 0.3286, 0.001, 'solved tariff == RM0.3286');
  const capped = Handlers.financeRun({ tariff: t.tariff });
  near(capped.kpi.equityIRR, 10.0, 0.05, 'equity IRR at solved tariff == 10.0%');
  near(capped.kpi.minDSCR, 1.40, 0.01, 'min DSCR == 1.40');
  // 4) physical models respond
  const y = Handlers.yieldRun({});
  near(y.specYield, 1280, 60, 'yield specYield ~1280 kWh/kWp');
  const s = Handlers.string({});
  assert(s.fuseA >= s.isc * 1.5 && s.stringsPerMppt >= 1, 'string current side present'); console.log('  [PASS] string current side:', s.fuseA, 'A fuse,', s.stringsPerMppt, 'string/MPPT');
  const g = Handlers.grid({ mwAC: 50, distanceKm: 0.8, route: 'OHL' });
  assert(g.voltage.kV >= 132, 'grid >=132kV for 50 MWac'); console.log('  [PASS] grid voltage', g.voltage.kV, 'kV');

  // 5) HTTP round-trip
  const app = buildServer();
  const h = await app.inject({ method: 'GET', url: '/health' });
  assert(JSON.parse(h.body).ok, 'health ok');
  const fr = await app.inject({ method: 'POST', url: '/v1/finance/solve-tariff', payload: { targetEquityIRR: 0.10 } });
  near(JSON.parse(fr.body).tariff, 0.3286, 0.001, 'HTTP solve-tariff == RM0.3286');
  await app.close();

  console.log('='.repeat(60));
  if (fails.length) { console.log('API GATE FAILED:', fails.join('; ')); process.exit(1); }
  console.log('API GATE PASSED — production API reproduces the golden master & EC-capped tariff over HTTP');
})();
