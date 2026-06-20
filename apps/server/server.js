/* ============================================================================
 * Online Solar Pack — PRODUCTION API (Node / Fastify)
 * ----------------------------------------------------------------------------
 * The single engine authority: imports the already-reconciled JS packages
 * directly (core-engine + the six physical models), so the golden master and
 * all gate-tested behaviour carry over with ZERO re-derivation. The Python
 * engine (engine/solar_engine.py) is retained only as the CI parity oracle.
 *
 * Run:  node server.js           (PORT env, default 8080)
 * Test: node test_api_golden.js  (asserts the API reproduces the golden master)
 * ==========================================================================*/
'use strict';
const path = require('path');
const P = (...p) => path.join(__dirname, '..', '..', 'packages', ...p);

const ENGINE = require(P('core-engine', 'engine.core.js'));
const YIELD = require(P('models-physical', 'yield_engine.js'));
const CIVIL = require(P('models-physical', 'civil_engine.js'));
const GRID = require(P('models-physical', 'grid_engine.js'));
const STRING = require(P('models-physical', 'string_engine.js'));
const STRUCT = require(P('models-physical', 'structural_engine.js'));
const GEOM = require(P('models-physical', 'geom_engine.js'));

const ENGINE_VERSION = 'core-1.0 / api-0.1.0';
const REALISTIC = { sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' };

/* ---- pure handlers (testable without HTTP) ---- */
const Handlers = {
  health: () => ({ ok: true, engine: ENGINE_VERSION, models: ['yield', 'civil', 'grid', 'string', 'structural', 'geom'] }),

  financeRun: (b = {}) => {
    const tog = { sukuk: b.sukuk || 'tranch', fin: b.fin || 'sculpt', tax: b.tax || 'wfall' };
    const r = ENGINE.run(tog, {
      capacityMWp: b.capacityMWp, tariff: b.tariff, bessCapex: b.bessCapex,
      energyScale: b.energyScale, capexDelta: b.capexDelta,
    });
    return {
      engineVersion: ENGINE_VERSION, toggleState: tog,
      bankable: tog.sukuk === 'tranch' && tog.fin === 'sculpt' && tog.tax === 'wfall',
      capex: r.capex, equity: r.equity,
      kpi: {
        equityIRR: r.kpi.eq, projectIRR: r.kpi.pr, minDSCR: r.kpi.dscr,
        equityNPV: r.kpi.npv, moic: r.kpi.moic, lifetimeTax: r.kpi.tax, payback: r.kpi.payback,
      },
      provenance: r.provenance,
    };
  },

  solveTariff: (b = {}) => {
    const target = b.targetEquityIRR != null ? b.targetEquityIRR : 0.10;
    const t = ENGINE.solveTariff(target, {
      tog: REALISTIC, capacityMWp: b.capacityMWp, bessCapex: b.bessCapex,
    });
    return { tariff: +t.toFixed(4), targetEquityIRR: target, structure: REALISTIC };
  },

  yieldRun: (b = {}) => YIELD.computeYield(b),

  grid: (b = {}) => {
    const mwAC = b.mwAC != null ? b.mwAC : 50;
    const v = GRID.recommendVoltage(mwAC);
    const cost = GRID.connectionCost({ kV: v.kV, distanceKm: b.distanceKm, route: b.route });
    return { voltage: v, connectionCost: cost, gridCode: GRID.gridCodeChecklist(v.kV, b.bess !== false) };
  },

  string: (b = {}) => {
    const DB = require(path.join(__dirname, '..', '..', 'data', 'modules.json'));
    const m = (b.module) || DB.modules[0];
    return STRING.stringSizing(m, b.opts || {});
  },

  structural: (b = {}) => ({
    wind: STRUCT.windDesign(b.wind || {}),
    fpv: STRUCT.fpvMooring(b.fpv || {}),
  }),

  costDetailed: (b = {}) => {
    const f = CIVIL.recommendFoundation(b.si || {});
    const vol = b.cutFillVol != null ? b.cutFillVol : 294000;
    return { foundation: f, earthworksCostM: +CIVIL.earthworksCost(vol).toFixed(3), cutFillVol: vol };
  },

  geo: (b = {}) => {
    if (!b.boundary) return { error: 'boundary (ring of [lon,lat]) required' };
    return GEOM.rasterAreas(b.boundary, b.features || [], b.opts || {});
  },
};

/* ---- HTTP wiring (only when run as a server) ---- */
function buildServer() {
  const fastify = require('fastify')({ logger: false });
  const fs = require('fs');
  const UI = path.join(__dirname, '..', '..', 'ui');
  const serveHtml = (file) => async (req, reply) => {
    try { reply.type('text/html').send(fs.readFileSync(path.join(UI, file), 'utf8')); }
    catch (e) { reply.code(404).send({ error: `${file} not found` }); }
  };
  // serve the prototype + map-capture page so `node server.js` → open in Chrome
  fastify.get('/', serveHtml('solar_pack_prototype.html'));
  fastify.get('/app', serveHtml('solar_pack_prototype.html'));
  fastify.get('/draw', serveHtml('site_draw.html'));

  fastify.get('/health', async () => Handlers.health());
  fastify.post('/v1/finance/run', async (req) => Handlers.financeRun(req.body || {}));
  fastify.post('/v1/finance/solve-tariff', async (req) => Handlers.solveTariff(req.body || {}));
  fastify.post('/v1/yield/run', async (req) => Handlers.yieldRun(req.body || {}));
  fastify.post('/v1/grid/recommend', async (req) => Handlers.grid(req.body || {}));
  fastify.post('/v1/string/size', async (req) => Handlers.string(req.body || {}));
  fastify.post('/v1/structural/check', async (req) => Handlers.structural(req.body || {}));
  fastify.post('/v1/cost/detailed', async (req) => Handlers.costDetailed(req.body || {}));
  fastify.post('/v1/site/geo', async (req) => Handlers.geo(req.body || {}));
  return fastify;
}

module.exports = { Handlers, buildServer, ENGINE_VERSION };

if (require.main === module) {
  const port = process.env.PORT || 8080;
  buildServer().listen({ port, host: '0.0.0.0' })
    .then(() => console.log(`Online Solar Pack API on :${port} (${ENGINE_VERSION})`))
    .catch((e) => { console.error(e); process.exit(1); });
}
