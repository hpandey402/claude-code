# Comprehensive Code Review — Change Detection Sandbox

**Project:** `01. change-detaction` (Angular 18 standalone sandbox)
**Review date:** 2026-12-16
**Scope:** Entire project — 10 source files (212 lines), all config files, dependencies, build/test tooling, repo hygiene.
**Method:** Manual review of every file, plus `npm run build`, `npm test`, `npm audit`, `npm ls`, `npm outdated`, and WCAG contrast calculation on the stylesheet palette.

---

## Executive Summary

This is a small, deliberately minimal Angular 18 teaching sandbox illustrating zone-driven change detection with `OnPush`. The code is clean and readable, boots with a standalone `bootstrapApplication`, enables strict TypeScript and strict templates, and builds without warnings. Several "suspicious" patterns (`counter++` on a plain field under `OnPush`, `setInterval`, template-called `calculateValue()`) are intentional per `CLAUDE.md` and are judged as demo features, not defects.

That said, a full-project review surfaces real issues beyond the app code itself:

1. **`npm test` fails immediately** (`TS18003: No inputs were found`) because no spec files exist — the configured test command is broken.
2. **Security/dependency debt:** Angular 18.1.4 is EOL and `npm audit` reports **8 vulnerabilities (4 high, 4 moderate)** in production dependencies, including multiple XSS advisories against `@angular/core`/`@angular/compiler`.
3. **Lifecycle leak:** `setInterval` in the constructor is never cleared.
4. **Accessibility:** a 2.50:1 color contrast failure, two `<h1>`s, and a demo control that is unreachable by keyboard.
5. **Project-wide naming typo:** "detaction" in `package.json`, `angular.json` targets, folder name, and browser title.
6. **No quality gates:** no linter/formatter, no tests, no CI, no git repository, and a one-line README.

### Health Snapshot

| Area | Status | Notes |
|---|---|---|
| Production build | ✅ Pass | 101.83 kB main (30.34 kB gzip), 34.52 kB polyfills, 0 B global styles; no warnings |
| Unit tests (`npm test`) | ❌ Fail | `TS18003: No inputs were found` in `tsconfig.spec.json` (no `*.spec.ts`) |
| Lint | ⚠️ Not configured | No ESLint/Prettier scripts or configs |
| Dependency security | ❌ 8 vulns | 4 high / 4 moderate (`npm audit`), incl. Angular XSS advisories |
| Dependency currency | ❌ Outdated | Angular 18.1.4 (latest 22.3.3; 18.x is EOL); lockfile behind even `^18.1.0` range |
| Type safety | ✅ Strong | `strict`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `strictTemplates` |
| Accessibility | ⚠️ Issues | Contrast failure, heading hierarchy, keyboard/touch gap |
| Documentation | ⚠️ Minimal/stale | README is 1 line; `CLAUDE.md` out of date re: `LandingComponent` |
| Repo hygiene | ⚠️ No git repo | `dist/` and `.angular/` present locally; `.claude/settings.local.json` not gitignored |

---

## Severity Legend

- **Critical** — data loss, security breach, or app unusable.
- **High** — broken functionality, vulnerability, or serious production risk.
- **Medium** — real defect/risk likely to bite during evolution or copy-paste.
- **Low** — maintainability, accessibility, consistency, or tooling improvements.
- **Info / Intentional** — deliberate for the demo or purely stylistic; recorded for completeness.

---

## 1. Correctness & Lifecycle

### F-01 — `setInterval` never cleared (resource leak)
**Severity:** Medium (High if copied into production)
**Location:** `src/app/app.component.ts:23-30`

```ts
constructor() {
  setInterval(() => {
    this.counter++;
    console.log('Counter:', this.counter);
  }, 1000);
}
```

The interval ID is discarded and there is no `ngOnDestroy`/`DestroyRef` cleanup. The timer survives component destruction, retaining the component instance and continuing to log every second. `CLAUDE.md` intentionally preserves the plain-field/OnPush behavior, but does not require the leak.

**Recommendation:** Preserve demo behavior while cleaning up:

```ts
import { DestroyRef, inject } from '@angular/core';

private readonly destroyRef = inject(DestroyRef);

constructor() {
  const id = setInterval(() => {
    this.counter++;
    console.log('Counter:', this.counter);
  }, 1000);
  this.destroyRef.onDestroy(() => clearInterval(id));
}
```

---

### F-02 — `npm test` fails out of the box
**Severity:** High (broken tooling) / Medium in context of a sandbox
**Location:** `angular.json:78-98`, `tsconfig.spec.json:11-14`

Running `npm test -- --watch=false --browsers=ChromeHeadless` aborts with:

```
error TS18003: No inputs were found in config file 'tsconfig.spec.json'.
Specified 'include' paths were '["src/**/*.spec.ts","src/**/*.d.ts"]'...
```

Karma/Jasmine are fully wired in `package.json` and `angular.json`, but because zero `*.spec.ts` files exist the test target cannot even start. `CLAUDE.md` documents the command as working.

**Recommendation:** Add the minimal spec set (see §3, F-08) so the target boots and guards the demo's documented behavior.

---

### F-03 — Empty `onMouseMove()` handler with no explanation
**Severity:** Low (Intentional trigger, unfinished presentation)
**Location:** `src/app/app.component.ts:19-21`, `src/app/app.component.html:6`

```ts
onMouseMove() {

}
```

The handler is intentionally empty — it exists so a zone event marks the `OnPush` component dirty. However, an empty body with a blank line reads like unfinished code, and binding high-frequency `(mousemove)` to a `<button>` fires many change-detection cycles per second while the pointer crosses it.

**Recommendation:** Add an explanatory comment and tidy the body:

```ts
// Intentionally empty: (mousemove) marks this OnPush component dirty.
onMouseMove(): void {}
```

Consider `(click)` for a calmer demo unless high-frequency zone events are the lesson. This finding is otherwise **Intentional**.

---

### F-04 — Template calls impure `calculateValue()` on every CD cycle
**Severity:** Info / Intentional
**Location:** `src/app/app.component.ts:14-17`, `src/app/app.component.html:5`

`{{ calculateValue() }}` logs and returns `42` on every check. Per `CLAUDE.md` this is deliberate instrumentation. Only risks: someone later "optimizes" it, or the pattern is copied. Also violates quote style (`"Calculating value"` → single quotes per `.editorconfig`).

**Recommendation:** Add a comment stating the impurity/logging is intentional for observability; keep it out of production-style code or replace with a `computed`/constant there.

---

### F-05 — `counter++` on plain field under `OnPush` (no refresh from timer alone)
**Severity:** Info / Intentional
**Location:** `src/app/app.component.ts:13,24-27`

This is the core lesson of the sandbox and correctly documented in `CLAUDE.md`. No change recommended. For the eventual signals chapter, a `signal` + `computed` version could be added as a separate comparison component rather than modifying this one.

---

## 2. Security & Dependencies

### F-06 — Angular 18.1.4 is EOL with 8 known vulnerabilities (4 high)
**Severity:** High
**Location:** `package.json:13-23`, `package-lock.json`

`npm audit --omit=dev` reports **8 vulnerabilities (4 moderate, 4 high)** in production dependencies. High-severity advisories include multiple Angular XSS issues (i18n, SVG script attributes, namespace sanitization bypass, host-binding sanitization) affecting `@angular/core`/`@angular/compiler` `<=19.2.25` (GHSA-prjf-86w9-mfqv, GHSA-g93w-mfhg-p222, GHSA-jrmj-c5cx-3cw6, GHSA-f3m7-gqxr-g87x, GHSA-692r-grfm-v8x7, GHSA-jj27-h5hq-8x99, GHSA-hh8m-fm6v-7cvg, GHSA-rgjc-h3x7-9mwg). Dev-time dependencies also carry advisories (e.g. esbuild, cross-spawn, body-parser, http-proxy-middleware) via the Angular CLI/build toolchain.

Angular 18 LTS ended in November 2025; current latest is Angular 22.3.x, and even the latest 18.x patch is within the vulnerable range.

**Impact:** Although this sandbox renders only static/interpolated content with no untrusted input today, the lockfile is the template for anything built from it, and `npm audit` fails any security gate.

**Recommendation:**
- Upgrade through supported Angular majors (18 → 20/21 → 22) using the official `ng update` flow; if the sandbox must stay on v18 for pedagogical reasons, isolate it clearly and pin/document the risk.
- Run `npm audit fix` for non-breaking dev-tool advisories after upgrading.
- Refresh the lockfile (`18.1.4` is behind the declared `^18.1.0` range — `npm outdated` shows `18.2.x` wanted).

---

### F-07 — Unused scaffold dependencies
**Severity:** Low
**Location:** `package.json:12-24`

Never imported anywhere in `src/`: `@angular/animations`, `@angular/forms`, `@angular/router`, `@angular/platform-browser-dynamic`, `rxjs`. They are harmless CLI defaults but inflate installs and obscure what the sandbox actually uses.

**Recommendation:** Remove unused packages (keep `@angular/compiler` while Karma/JIT tests exist; keep `zone.js` intentionally). If keeping as scaffolding defaults, note why.

---

### F-08 — Dependency currency / lockfile drift
**Severity:** Low
**Location:** `package-lock.json`

`npm outdated` shows almost every package is behind: Angular 18.1.4 vs 18.2.14 wanted / 22.3.3 latest; `typescript` 5.5.4 vs 5.5.4 wanted (7.x latest); `zone.js` 0.14.10 vs 0.16.4; `tslib` 2.6.3 vs 2.9.1; `rxjs` 7.8.1 vs 7.8.2. No `engines` field or `.nvmrc` pins a Node version.

**Recommendation:** Add `"engines": { "node": ">=18.19" }` (or appropriate) and `.nvmrc`; plan the Angular upgrade in F-06; run `npm update` within-range as a baseline.

---

### F-09 — Local Claude MCP settings not gitignored
**Severity:** Low (hygiene)
**Location:** `.claude/settings.local.json`, `.gitignore`

`.claude/settings.local.json` enables local MCP servers (`playwright`, `chrome-devtools`, `context7`) and is machine-specific. `.gitignore` does not exclude `.claude/` or `settings.local.json`. There are no secrets today, but personal tooling config is noise/leak risk if a repo is initialized.

**Recommendation:** Add `.claude/settings.local.json` to `.gitignore` (keep shared settings if any).

---

### F-10 — Security posture of application code
**Severity:** Info (no issues found)

No user-controlled input, no `innerHTML`/`bypassSecurityTrust*`, no network calls, no secrets, no eval. Production builds omit source maps (`development` only sets `sourceMap: true`). The only real security exposure is the outdated Angular version (F-06).

---

## 3. Testing & Quality Gates

### F-11 — Zero tests; no coverage configuration
**Severity:** Medium
**Location:** project-wide; `angular.json:78-98`; `package.json:9`

No `*.spec.ts` files exist (so `npm test` fails, F-02). `karma-coverage` is installed but `codeCoverage` is not configured in the test target. For a teaching repo, tests are especially valuable because they can assert the exact documented behavior:

- Counter increments once per interval tick (fake timers).
- Template does **not** re-render after a timer tick under `OnPush`.
- Template **does** re-render after a `mousemove` (or click) event marks the component dirty.
- `calculateValue()` is re-invoked during a dirty check (spy on `console.log`).
- `LandingComponent` renders title, subtitle, and all three feature cards.

**Recommendation:** Add `app.component.spec.ts` and `landing.component.spec.ts`; enable `codeCoverage` in `angular.json` test options; verify `npm test -- --watch=false --browsers=ChromeHeadless` passes in CI.

---

### F-12 — No lint or formatting gate
**Severity:** Low
**Location:** project-wide; `CLAUDE.md:16`

No ESLint (`angular-eslint`) and no Prettier. Style drift is already visible in `app.component.ts` (double quotes vs `.editorconfig` single-quote rule, missing spaces before `{`, blank lines inside empty method/constructor). TypeScript has useful strictness off: `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`.

**Recommendation:** Add `angular-eslint` + Prettier with `lint` and `format:check` scripts; enable `noUnusedLocals`/`noUnusedParameters` in `tsconfig.json`. Keep rule exceptions minimal for intentional demo patterns.

---

### F-13 — No CI/CD or automation
**Severity:** Low
**Location:** repo root

No `.github/workflows`, no pre-commit hooks, no git repository at all (so no history/branching/backup).

**Recommendation:** Initialize git, commit baseline, add a CI workflow running `npm ci`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`, `npm run lint`.

---

## 4. Architecture & Angular Practices

### F-14 — Stale `CLAUDE.md` architecture description
**Severity:** Low
**Location:** `CLAUDE.md:7`

States "The whole app lives in `src/app/app.component.*`", but `src/app/landing/landing.component.*` now exists and renders the main hero/feature content. Also claims tests don't exist yet (true, but `npm test` currently fails — worth noting).

**Recommendation:** Update overview to include `LandingComponent`, the `@for` feature list, and the intentional-behavior notes (keep the "don't fix the counter" warning).

### F-15 — Component structure and input/style patterns are sound
**Severity:** Info (positive)

- Standalone components with explicit `imports`; no NgModules.
- `bootstrapApplication` with `.catch` error handling in `main.ts`.
- `ChangeDetectionStrategy.OnPush` on both components.
- Modern control flow `@for` with `track feature.name` (names unique, so stable).
- Angular 18 `styleUrl` (singular) used correctly.
- Reasonable separation of static landing content from the demo component.

### F-16 — Static feature data lacks a type and immutability
**Severity:** Info
**Location:** `src/app/landing/landing.component.ts:14-27`

`features` is a mutable, untyped array literal. It works, but a named interface and `readonly Feature[]` (or `as const`) document intent and prevent accidental mutation.

**Recommendation:**

```ts
interface Feature {
  readonly name: string;
  readonly description: string;
}

readonly features: readonly Feature[] = [ ... ];
```

### F-17 — No `app.config.ts` / providers file
**Severity:** Info
**Location:** `src/main.ts`

Fine for the current zero-provider app, but as soon as routing, HTTP, or zoneless change detection (`provideExperimentalZonelessChangeDetection` in v18 / stable later) is introduced, a dedicated `app.config.ts` keeps `main.ts` clean. Not needed today.

### F-18 — Zoneless migration path not represented
**Severity:** Info
**Location:** `angular.json:23-25`, `package.json:23`

Zone.js is intentionally present. Since the folder is `Angular-signals/01. change-detaction` and the landing text mentions signals, consider adding a follow-up exercise (or comment) contrasting zone.js with `provideExperimentalZonelessChangeDetection` + signals. No action required now.

---

## 5. Performance

### F-19 — Bundle is appropriately tiny; budgets are loose
**Severity:** Info / Low
**Location:** `dist/change-detaction/browser/`, `angular.json:41-52`

Production output: `main` 101.83 kB raw (30.34 kB estimated transfer), `polyfills` 34.52 kB (11.29 kB transfer, mostly zone.js — intentional), global `styles` 0 B. Total 136.35 kB raw / 41.63 kB transfer. Well within budgets (500 kB warning / 1 MB error). `outputHashing: "all"` and default production optimization are correct.

**Recommendation:** Optionally tighten budgets (e.g. initial warning 200 kB) to catch regressions, and remove the empty `src/styles.scss` entry or populate it (see F-22).

### F-20 — High-frequency `(mousemove)` triggers many CD cycles
**Severity:** Info / Intentional
**Location:** `src/app/app.component.html:6`

Moving the pointer over the button fires `mousemove` dozens of times/sec, each marking the component dirty and re-running `calculateValue()` (console spam). This may be the intended visual demonstration of zone-triggered checks; if so, keep and annotate. Otherwise prefer `(click)`.

### F-21 — Memory growth from uncleaned interval
**Severity:** Medium
Location: see F-01.

In addition to retained instance, the console log grows browser console history indefinitely while the tab is open.

---

## 6. Accessibility & UX

### F-22 — Color contrast failure on `.hint` text
**Severity:** Medium (WCAG 2.1 AA failure)
**Location:** `src/app/landing/landing.component.scss:55-59`

Computed contrast ratios against `#fff`:

| Color | Usage | Ratio | WCAG AA (normal text 4.5:1) |
|---|---|---|---|
| `#9aa5b1` | `.hint` text (0.9rem) | **2.50:1** | ❌ Fails |
| `#616e7c` | subtitles/paragraphs | 5.21:1 | ✅ Pass (AA); only 5.2 — borderline for AAA |
| `#3e4c59` | feature headings | 8.81:1 | ✅ Pass |
| `#1f2933` | body/hero | 14.76:1 | ✅ Pass |
| `#e4e7eb` | borders (decorative) | 1.24:1 | N/A (non-text) |

`#9aa5b1` is also used as the button border in `app.component.scss:21` — acceptable for UI component boundaries only if sufficiently distinguishable; as text it clearly fails.

**Recommendation:** Darken `.hint` to at least `#616e7c` (or `#5c6b7a` ≈ 5.6:1) to meet AA.

---

### F-23 — Heading hierarchy: two `<h1>` elements
**Severity:** Medium
**Location:** `src/app/app.component.html:4`, `src/app/landing/landing.component.html:3`

`LandingComponent` renders `<h1>{{ title }}</h1>` and `AppComponent` renders another `<h1>Counter = ...</h1>`. Multiple `h1`s aren't an automatic WCAG failure but harm document outline and screen-reader navigation.

**Recommendation:** Keep one `h1` (the landing hero), demote the demo to `<h2>`, and change "The calculated value is: …" from `<h2>` to `<p>` with a class (it's styled as secondary text, not a heading).

---

### F-24 — Demo button unusable via keyboard/touch and semantically inert
**Severity:** Medium
**Location:** `src/app/app.component.html:6`

```html
<button (mousemove)="onMouseMove()">on mouse move</button>
```

- No `type="button"` (defaults to `submit` inside forms).
- Does nothing on click, Enter, Space, or touch — keyboard and mobile/assistive-tech users cannot trigger the demo.
- Label "on mouse move" is imperative but click does nothing, misleading.

**Recommendation:** Add `type="button"`, bind `(click)="onMouseMove()"` alongside or instead of `(mousemove)`, and use a descriptive label (e.g. "Trigger change detection"). Auto focus outline remains intact (no CSS removing it), which is good; consider explicit `:focus-visible` styling when design is revisited.

---

### F-25 — Missing landmark / semantics polish
**Severity:** Low
**Location:** `src/app/app.component.html`, `src/app/landing/landing.component.html`

- No `<main>` landmark wrapping primary content.
- `<section>` elements lack accessible names (`aria-labelledby` or `aria-label`).
- `index.html` lacks `<meta name="description">`.
- Language set correctly (`<html lang="en">`), viewport present, charset first — good.

---

## 7. Styling & Maintainability

### F-26 — Duplicated layout/font/color values across component styles
**Severity:** Low
**Location:** `src/app/app.component.scss:1-15`, `src/app/landing/landing.component.scss:1-6,9,21,34,50`

Both files repeat `max-width: 960px; margin: 0 auto;` and the system font stack; the gray palette (`#616e7c`, `#9aa5b1`, `#e4e7eb`) is repeated ad hoc. Global `src/styles.scss` is an empty placeholder (produces a 0-byte stylesheet).

**Recommendation:** Introduce SCSS variables or CSS custom properties for palette/spacing/font stack, move shared container rules to `styles.scss`, and use `:host` where appropriate. This also centralizes the contrast fix from F-22.

### F-27 — Responsive layout is fine; no reduced-motion concerns
**Severity:** Info

Grid uses `repeat(auto-fit, minmax(240px, 1fr))` — adapts cleanly. No animations, so `prefers-reduced-motion` is not applicable. No dark-mode support, acceptable for a demo.

### F-28 — `styles.scss` placeholder left in template
**Severity:** Info
**Location:** `src/styles.scss:1`

Default comment only. Either populate with global resets/design tokens (see F-26) or remove from `angular.json` styles array to avoid an empty CSS file in builds (cosmetic).

---

## 8. Tooling, Config & Repository Hygiene

### F-29 — README is a single title line
**Severity:** Low
**Location:** `README.md:1`

No description of the demo's purpose, setup (`npm install`, `npm start`), scripts, or the intentional non-refreshing counter behavior. A newcomer could mistake the demo for a bug.

**Recommendation:** Expand with purpose, prerequisites (Node version), commands, and "what to observe" steps (timer logs vs view updates on mousemove).

### F-30 — No git repository / no commit history
**Severity:** Low
**Location:** repo root (`.git` absent)

No version control means no diff tracking, rollback, or PR workflow. `dist/` (172 KB), `.angular/cache` (4.2 MB), and `node_modules/` (317 MB) sit alongside sources. `.gitignore` itself is well-formed (covers `/dist`, `/node_modules`, `/.angular/cache`, coverage, logs, `.vscode/*` except shared files).

**Recommendation:** `git init`, verify `git status` excludes generated dirs, make baseline commit; consider removing stale `dist/` and `.angular/cache` if not needed locally (they regenerate).

### F-31 — VS Code configs are functional and minimal
**Severity:** Info (positive)
**Location:** `.vscode/extensions.json`, `launch.json`, `tasks.json`

Extension recommendation (`angular.ng-template`), Chrome launch configs for `ng serve` and `ng test`, and background npm tasks are coherent. One nit: VS Code `tasks.json`/`launch.json` reference the default port 4200; fine. No `.vscode/settings.json` — consider sharing editor settings (format on save, TypeScript SDK) for consistency.

### F-32 — `angular.json` review
**Severity:** Info (minor)

Correct modern `@angular-devkit/build-angular:application` builder; assets from `public/`; SCSS inline style language set; `analytics: false`; test target uses correct polyfills (`zone.js`, `zone.js/testing`). Gaps: no `codeCoverage`, no `stylePreprocessorOptions`, budgets loose (F-19), test target has no `include`/browsers defaults (fine). Project key typo noted in F-34.

### F-33 — TypeScript config review
**Severity:** Info (positive with nits)

Strong baseline: `strict`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `skipLibCheck`, `esModuleInterop`, `strictInjectionParameters`, `strictInputAccessModifiers`, `strictTemplates`, ES2022 target, bundler resolution. Nits: add `noUnusedLocals`, `noUnusedParameters`; optionally `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` (evaluate friction first). `tsconfig.app.json`/`tsconfig.spec.json` follow CLI defaults correctly.

---

## 9. Code-Level Nitpicks (`src/app/app.component.ts`)

**Severity:** Low (style/consistency)
**Location:** `src/app/app.component.ts` (whole file)

1. **Quote style:** line 15 uses double quotes `"Calculating value"`, violating `.editorconfig` `quote_type = single` for `*.ts`.
2. **Formatting:** no space before `{` on `calculateValue(){` (14) and `onMouseMove(){` (19); blank line inside empty `onMouseMove` body (20); double blank line in constructor (28-29).
3. **Return types:** `calculateValue()` and `onMouseMove()` lack explicit return types (`: number`, `: void`). With analytics/strictness conventions these add clarity.
4. **Encapsulation:** `counter`, `calculateValue`, `onMouseMove` are implicitly public; mark template-only members `protected` if team convention prefers.
5. **Missing trailing newline / spacing consistency:** verify files end with a single newline per `.editorconfig`.

`landing.component.ts` is tidy; only F-16 applies. HTML/S CSS files are consistently indented (2 spaces) and end cleanly.

---

## 10. Naming & Typos

### F-34 — "detaction" typo across the project
**Severity:** Low
**Location:**

| File | Current | Should be |
|---|---|---|
| Folder | `01. change-detaction` | `01. change-detection` |
| `package.json:2` | `"change-detaction"` | `"change-detection"` |
| `angular.json:6` | project key `change-detaction` | `change-detection` |
| `angular.json:67,70` | build targets `change-detaction:build:*` | `change-detection:build:*` |
| `src/index.html:5` | `<title>ChangeDetaction</title>` | `<title>Change Detection</title>` |
| `package-lock.json` | root name mirrors typo | regenerate after rename |

**Recommendation:** Rename consistently; run `npm install --package-lock-only` to refresh lockfile root name; rebuild to confirm target references.

---

## Positives Worth Keeping

- Minimal, focused file footprint (212 lines total) — ideal for a teaching repo.
- Standalone bootstrap with no NgModule boilerplate; `main.ts` includes `.catch` error handling.
- Intentional demo semantics are documented in `CLAUDE.md`, including an explicit "don't fix unless asked" warning that protects the lesson.
- `OnPush` on both components; modern `@for` + `track`; strict TS + strict templates enabled from the start.
- CSP-friendly simple templates with no unsafe DOM sinks.
- Clean production build, sensible hashing, correct test polyfill setup, coherent VS Code tasks/launch config.
- Clear separation: static explainer (`LandingComponent`) vs interactive experiment (`AppComponent`).

---

## Prioritized Action Plan

### P0 — Fix now (security / broken tooling)
1. **F-06:** Plan/execute Angular upgrade off EOL 18.x; refresh lockfile; re-run `npm audit`. (If sandbox must remain on 18, document the exception and keep it offline from untrusted content.)
2. **F-02 / F-11:** Add minimal specs so `npm test` passes; enable coverage.

### P1 — High value, low effort
3. **F-01:** Clear interval via `DestroyRef`.
4. **F-34:** Fix "detaction" naming everywhere (folder, package, angular.json, title).
5. **F-22 / F-23 / F-24:** Accessibility fixes — darken `.hint`, single `h1`, keyboard/touch-accessible demo trigger with `type="button"`.
6. **F-03 / F-14 / F-29:** Comment empty handler, update stale `CLAUDE.md`, expand README.

### P2 — Engineering hygiene
7. **F-12 / F-13:** Add ESLint + Prettier scripts, `noUnusedLocals`/`noUnusedParameters`, CI workflow.
8. **F-30 / F-09:** Initialize git; ensure generated dirs and `.claude/settings.local.json` are ignored.
9. **F-07 / F-08:** Remove unused deps; add `engines`/`.nvmrc`; update within-range packages.

### P3 — Polish (optional)
10. **F-26 / F-28:** Shared styles/tokens; resolve empty `styles.scss`.
11. **F-16:** Type `Feature` interface with readonly.
12. **F-25:** `<main>` landmark, section labels, meta description.
13. **F-19:** Tighten build budgets.
14. **§9 nitpicks:** Fix quoting/formatting/return types; align with `.editorconfig`.

---

## Appendix A — File Inventory Reviewed

| File | Lines | Notes |
|---|---|---|
| `src/app/app.component.ts` | 32 | Demo component, OnPush, interval, intentional patterns |
| `src/app/app.component.html` | 7 | Landing host + counter demo markup |
| `src/app/app.component.scss` | 30 | Demo styles, hardcoded palette |
| `src/app/landing/landing.component.ts` | 28 | Static hero/features, OnPush |
| `src/app/landing/landing.component.html` | 17 | Hero + `@for` feature list |
| `src/app/landing/landing.component.scss` | 60 | Landing styles, contrast issue `.hint` |
| `src/main.ts` | 5 | Standalone bootstrap |
| `src/styles.scss` | 1 | Placeholder only |
| `src/index.html` | 13 | Title typo, missing meta description |
| `public/favicon.ico` | — | Default Angular favicon |
| `package.json` / `package-lock.json` | — | Angular 18.1.4 pinned, unused deps |
| `angular.json` | 105 | Modern builder, test target, budgets |
| `tsconfig*.json` | 3 files | Strict baseline |
| `.editorconfig`, `.gitignore`, `.vscode/*`, `.claude/settings.local.json` | — | Configs reviewed |
| `CLAUDE.md`, `README.md` | 23 / 1 | Stale overview; minimal README |

## Appendix B — Commands Run & Results

| Command | Result |
|---|---|
| `npm run build` | ✅ Success: main 101.83 kB, polyfills 34.52 kB, styles 0 B, no warnings |
| `npm test -- --watch=false --browsers=ChromeHeadless` | ❌ `TS18003: No inputs were found` |
| `npm audit --omit=dev` | ❌ 8 vulnerabilities (4 moderate, 4 high) |
| `npm outdated` | Angular 18.1.4 vs 22.3.3 latest; all majors outdated |
| Contrast calc (`node`) | `#9aa5b1` on white = 2.50:1 (fails AA) |
| Filesystem check | No `.git`; `dist/` 172K; `.angular/` 4.2M; `node_modules/` 317M |
