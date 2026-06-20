# Online Solar Pack — Productionisation Plan

**Date:** 20 June 2026 · **Author:** Product & Technical Lead (dev team) · **Status:** approved to build (increment 1 delivered)
**One line:** turn the single-file prototype into a real web application **without re-deriving the reconciled engine** — by serving the existing, gate-tested JS packages over an API and building a thin React client and a server-side report pipeline on top.

---

## 1. Decision & justification (the stack)

**Recommendation — Node/TypeScript API (Fastify) that imports the existing JS packages as the single engine authority; React + Vite SPA; Postgres for projects; the Python engine kept only as the CI parity oracle.**

| Layer | Choice | Why (vs runner-up) |
|---|---|---|
| Engine authority | **Reuse `packages/core-engine` + `models-physical` (JS) behind a Node API** | All six physical models are calibrated and gated *in JS*. Porting them into the Python FastAPI (the runner-up) means re-deriving against the golden master — pure downside risk. Importing the JS is zero re-derivation. |
| API | **Fastify (Node)** | Lightweight, fast, same language as the engine → no cross-process marshalling. Runner-up NestJS adds structure we don't need yet. |
| Web client | **React + Vite SPA** | The prototype is already React-like vanilla JS + Leaflet; Vite is the lowest-friction migration. Next.js (runner-up) adds SSR we don't need for an authenticated tool. |
| Persistence | **Postgres + PostGIS** | Projects, assumptions, drawn geometry, results. PostGIS handles site polygons natively. SQLite (runner-up) won't scale to multi-user/geo. |
| Auth | **Keycloak (self-hosted OIDC) + RBAC** | Decision: managed OIDC, but on-prem. Auth0/Cognito are SaaS and conflict with the private-hosting call — Keycloak is a managed, standards-compliant OIDC product run on your own infrastructure (MFA, audit, RBAC) with no SaaS dependency and no hand-rolled auth. |
| Reports | **Server-side `docx`/PDF pipeline** | Reuse the report builders already written (`reportkit.js`); generate Board/Technical/Financial/Banker's on demand from live results. |
| Hosting | **On-premise / private — containers (Docker Compose → k8s if needed)** | Decision: on-prem for full PDPA / bank-data control. API + Postgres/PostGIS + Keycloak + object store all run in your private environment; DevOps provisions backups, TLS, and monitoring on-prem. |

**Critical note:** the Python engine is *not* discarded — it stays as the cross-language oracle in CI (`test/test_parity.py`). Two engines in production would be a liability; one engine in production + one oracle in CI is the right split.

## 2. What is already done (increment 1 — delivered this session)

- **`apps/server` (Fastify)** imports the reconciled JS engine + the six models and exposes:
  `/health`, `/v1/finance/run`, `/v1/finance/solve-tariff`, `/v1/yield/run`, `/v1/grid/recommend`, `/v1/string/size`, `/v1/structural/check`, `/v1/cost/detailed`, `/v1/site/geo`.
- **`apps/server/test_api_golden.js`** — an API-level gate proving the service reproduces the reconciled KPIs (realistic equity IRR 7.26%, Mode-1 10.02%, capex RM186.8M), the **EC-capped tariff RM0.3286/kWh**, and min DSCR 1.40×, **over HTTP**. Green.
- This makes the reconciled engine callable by web, mobile and the report pipeline from one place.

## 3. MVP scope (thin, valuable slice)

The MVP is the funnel the prototype already demonstrates, made multi-user and persistent:

1. **Auth + projects** — sign in; create/list projects; store assumptions & drawn geometry.
2. **Site capture** — the Leaflet draw screen (`ui/site_draw.html`) ported to the React client, posting geometry to `/v1/site/geo`.
3. **Free screening → plant sizing → financials** — all served by the API (engine authority), persisted per project.
4. **Reports** — generate the four documents server-side from the live project results, with the FINAL/DRAFT watermark gate.

Explicitly **out of MVP** (sequence later): mobile app, live SCADA/BESS telemetry, ML forecasting, multi-tenant billing.

## 4. Architecture sketch

```
React+Vite SPA ──HTTPS──> Fastify API ──> JS engine authority (core-engine + models-physical)
   (Leaflet)                  │                 │
                              ├─> Postgres+PostGIS (projects, assumptions, geometry, results)
                              ├─> Object store (KML/DTM uploads, generated docx/PDF)
                              └─> Report pipeline (reportkit.js → docx/PDF)
CI: test/*.js + test_parity.py (JS⇄Python oracle) + apps/server/test_api_golden.js  → release gate
```

## 5. Team routing

| Discipline | Owns |
|---|---|
| **Tech lead** | API contract, engine-authority rule, release gates, this plan |
| **Backend** (`dev-backend`) | Fastify services, Postgres/PostGIS schema (from `packages/schema`), auth/RBAC, report pipeline, external-data adapters |
| **Frontend** (`dev-frontend-web`) | React+Vite migration of the prototype + Leaflet capture; charts; results views |
| **DevOps** (`dev-devops`) | CI/CD, containerisation, managed Postgres, secrets, observability, the API gate in the pipeline |
| **QA** (`dev-qa-test`) | Extend gates to the API & E2E; device/browser matrix; keep golden master green |
| **UX/UI** (`dev-ux-ui-designer`) | Flows, design system, WCAG 2.2 AA (now the legal accessibility benchmark) |
| **Data/ML** (`dev-data-ml`) | Later: live data adapters (GSA/SRTM/JMG/MET, Solargis P90), forecasting |

Domain truth stays with the other plugins: yield/SCADA from **engineering** (`pv-*`), DSCR/bankability from **finance** (`fin-model-engineer`), document/privacy obligations from **legal** (`legal-*`).

## 6. Milestones

- **M0 (done):** engine-as-a-service + API golden-master gate.
- **M1 — Backbone (2–3 wk):** Postgres/PostGIS schema, auth, project CRUD, persist assumptions/geometry; API gate in CI.
- **M2 — Client MVP (3–4 wk):** React+Vite shell, Leaflet capture, screening→sizing→financials wired to the API.
- **M3 — Reports (2 wk):** server-side docx/PDF from live results, watermark gate.
- **M4 — Hardening (2 wk):** E2E tests, observability, security review, deploy.
- **Later:** mobile, live data adapters + P90, ML analytics.

## 7. Key risks

1. **Golden-master drift in production** — *mitigant:* the API gate (`test_api_golden.js`) runs in CI; the engine stays a single imported package, never re-implemented.
2. **External data productionisation** (GSA/SRTM/JMG/MET/Solargis) — these are the REV-ENG open items; they need licensed feeds and a server, not just code. Sequence after MVP; keep the screening-grade labels until firmed.
3. **Scope creep into mobile/ML too early** — *mitigant:* MVP is web-only; mobile and analytics are explicitly deferred.
4. **Document liability** — bankable outputs must carry the DRAFT/FINAL gate and an audit trail; never emit an un-watermarked screening number as final.

## 8. Business benefit & the product fork for you

**Benefit:** a multi-user, persistent, auditable site-to-bankable tool whose every number traces to one reconciled engine — defensible to a bank's credit committee and cheap to evolve, because the engine is reused, not rewritten.

**Decisions made (20 June 2026):**
- **Hosting / data residency — on-premise / private.** Full control of PDPA and bank-data; DevOps provisions private infra (containers, Postgres/PostGIS, object store, TLS, backups, monitoring).
- **Auth — managed OIDC, self-hosted via Keycloak.** Satisfies "managed, not hand-rolled" *and* the on-prem posture; provides MFA, RBAC and an audit trail for bankable documents.
- **External data — after MVP.** Build on the current screening-grade inputs; license Solargis P90 / LiDAR DTM / JMG / MET feeds once the funnel works. Keep the DRAFT/FINAL watermark and "screening-grade" labels until those land — outputs are not "bankable" until the data is firmed.

**Implication for M1:** backend + DevOps can start the backbone now — Postgres/PostGIS schema (from `packages/schema`), Keycloak realm + RBAC, project CRUD, and the API gate wired into an on-prem CI pipeline — with the engine API (increment 1) already live as the foundation.

---
*Increment 1 code: `apps/server/` (Fastify API + `test_api_golden.js`). Companions: `01_Architecture_Specification`, `09_Development_Implementation_Plan`, `14_Status_Summary`, `20_REV_ENG_02_Closure`.*
