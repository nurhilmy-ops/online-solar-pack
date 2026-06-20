/* AssumptionStore — every default carries a source + review date (BR-4).
   The QAQC "final" gate refuses to issue a report if any load-bearing
   assumption feeding it is unsourced. Runs in Node and the browser. */
(function (global) {
  const STALE_DAYS = 365; // review window

  function make(value, opts = {}) {
    return {
      value,
      unit: opts.unit || "",
      source: opts.source || null,
      lastReviewed: opts.lastReviewed || null,
      editable: opts.editable !== false,
      modelOrigin: opts.modelOrigin || "default",
    };
  }
  const val = a => (a && typeof a === "object" && "value" in a) ? a.value : a;
  const isSourced = a => !!(a && a.source && String(a.source).trim());
  function isStale(a, now = new Date()) {
    if (!a || !a.lastReviewed) return true;
    const days = (now - new Date(a.lastReviewed)) / 86400000;
    return days > STALE_DAYS;
  }

  /** Returns { ok, unsourced[], stale[] } over a flat or nested object of assumptions. */
  function audit(obj, path = "") {
    const unsourced = [], stale = [];
    (function walk(o, p) {
      if (!o || typeof o !== "object") return;
      if ("value" in o) { // it's an assumption
        if (!isSourced(o)) unsourced.push(p);
        else if (isStale(o)) stale.push(p);
        return;
      }
      for (const k of Object.keys(o)) walk(o[k], p ? `${p}.${k}` : k);
    })(obj, path);
    return { ok: unsourced.length === 0, unsourced, stale };
  }

  /** Hard gate used before a 'final' report. Throws with the offending keys. */
  function assertSourcedForFinal(obj) {
    const r = audit(obj);
    if (!r.ok) throw new Error("QAQC gate: unsourced assumptions block 'final' report: " + r.unsourced.join(", "));
    return true;
  }

  const API = { make, val, isSourced, isStale, audit, assertSourcedForFinal, STALE_DAYS };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else global.AssumptionStore = API;
})(typeof window !== "undefined" ? window : globalThis);
