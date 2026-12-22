# Code Review — Change Detection Sandbox

**Project:** `01. change-detaction` (Angular 18, standalone, zone.js + OnPush)
**Review date:** 2026-12-23
**Scope:** `src/app/app.component.*`, `src/app/landing/landing.component.*`, `src/main.ts`, `src/index.html`, config files, dependencies.
**Verified by running:** `npm run build`, `ng test --watch=false`, `npm audit --omit=dev`.
**Related:** `docs/code_review.md` (2026-12-16, full-project review). Nothing has changed since it was written, so its findings still apply. This file is the short version.

---

## Summary

The code is small, clean and does what the demo is meant to do. The plain-field `counter`, the `setInterval`, the empty `(mousemove)` handler and the logging `calculateValue()` are all intentional per `CLAUDE.md`. They are **not** treated as defects here.

The real problems are around the code, not in it:

| Area | Status | Detail |
|---|---|---|
| Build | ✅ Pass | main 101.83 kB, polyfills 34.52 kB, no warnings |
| Tests | ❌ Fail | `TS18003: No inputs were found` — no `*.spec.ts` files |
| Dependencies | ❌ 8 vulns | 4 high, 4 moderate (`npm audit --omit=dev`), Angular 18 is EOL |
| Lint | ⚠️ None | No ESLint or Prettier |
| Accessibility | ⚠️ Issues | Contrast, two `<h1>`, button not keyboard-operable |
| Repo | ⚠️ No git | Not a git repository |

---

## Findings

### High

**1. `npm test` fails out of the box**
- `angular.json` (test target), `tsconfig.spec.json`
- Karma and Jasmine are configured, but with zero spec files the test target cannot start. `CLAUDE.md` lists `npm test` as a working command.
- Fix: add `app.component.spec.ts` and `landing.component.spec.ts`. Worth asserting that:
  - the timer alone does not re-render the view under OnPush;
  - a `mousemove` does re-render it;
  - `calculateValue()` is called again on a re-render;
  - the landing page renders all three feature cards.

**2. Angular 18 is end-of-life, with known XSS advisories**
- `package.json`, `package-lock.json`
- `npm audit --omit=dev` reports 8 vulnerabilities in `@angular/core`, `@angular/compiler` and the packages that depend on them. Installed version is 18.1.4; latest is 22.3.4.
- The app renders no untrusted input today, so the practical risk is low. But anything copied from this sandbox inherits the exposure.
- Fix: upgrade with `ng update` one major at a time. If it must stay on 18 for teaching, say so in the README.

### Medium

**3. `setInterval` is never cleared**
- `src/app/app.component.ts:23-30` (the interval is at 24-27)
- The timer outlives the component. It keeps the instance alive and keeps logging.
- Fix that keeps the demo behavior (the counter stays a plain field):
  ```ts
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const id = setInterval(() => {
      this.counter++;
      console.log('Counter:', this.counter);
    }, 1000);
    this.destroyRef.onDestroy(() => clearInterval(id));
  }
  ```

**4. The demo button can't be used by keyboard or touch**
- `src/app/app.component.html:6`
- It only listens to `(mousemove)`. Keyboard, touch and screen-reader users can't trigger the OnPush refresh.
- It also has no `type="button"`, and its label ("on mouse move") says nothing about the effect.
- Fix: add `type="button"`, add `(click)` alongside `(mousemove)`, and use a clearer label.

**5. Two `<h1>` elements**
- `app.component.html:4` and `landing.component.html:3`
- The hero and the counter demo each have an `<h1>`. "The calculated value" is an `<h2>` but is styled as plain text.
- Fix: keep the hero `<h1>`, make the demo title an `<h2>`, and make the calculated value a `<p>`.

**6. `.hint` text fails WCAG AA contrast**
- `landing.component.scss:55-59` (`.hint`, color `#9aa5b1` on white = 2.50:1; AA needs 4.5:1)
- Fix: use `#616e7c` (5.21:1) or darker.

### Low

**7. Code style in `app.component.ts`**
- Double quotes, a missing semicolon after `console.log("Calculating value")`, missing space in `calculateValue(){`, and blank lines inside the empty method and constructor. `.editorconfig` asks for single quotes.
- The empty `onMouseMove()` has no comment, so it reads as unfinished. Suggested: `// Intentionally empty: the (mousemove) event marks this OnPush component dirty.`

**8. No lint or format tooling**
- No `lint` script, no ESLint, no Prettier. Style drift (finding 7) is the result.
- Consider `angular-eslint` and Prettier, plus `noUnusedLocals` and `noUnusedParameters` in `tsconfig.json`.

**9. Unused default dependencies**
- Nothing in `src/` imports `@angular/animations`, `@angular/forms`, `@angular/router`, `@angular/platform-browser-dynamic` or `rxjs`.
- Safe to remove if you want a leaner install. Keep `zone.js`.

**10. `CLAUDE.md` and `README.md` are out of date**
- `CLAUDE.md` says the whole app lives in `app.component.*`, but `LandingComponent` now exists.
- `README.md` is a single title line. It doesn't explain the setup or that the non-refreshing counter is deliberate.

**11. Repo hygiene**
- Not a git repository, so there's no history and no CI.
- `.claude/settings.local.json` should be gitignored once git is set up.
- No `engines` field or `.nvmrc`.

**12. Minor polish**
- Type the `features` array in `landing.component.ts` (`readonly Feature[]`).
- `styles.scss` is empty, and the two component stylesheets repeat the same width, font stack and grays. Move shared values to CSS variables.
- Add a `<main>` landmark and a `<meta name="description">`.

---

## What's good

- Standalone components, `bootstrapApplication` with error handling, and OnPush on both components.
- `@for` with a stable `track feature.name`.
- Strict TypeScript and `strictTemplates` are on.
- No `innerHTML`, no `bypassSecurityTrust*`, no network calls or secrets in app code.
- Small bundle: 136 kB raw, 41.6 kB transfer.

---

## Suggested order

1. Add the two spec files so `npm test` works (finding 1).
2. Clear the interval on destroy (3).
3. Fix button, headings and `.hint` contrast (4, 5, 6).
4. Plan the Angular upgrade or document the risk (2).
5. Add lint/format tooling, then update README and `CLAUDE.md` (7, 8, 10).

Findings 3 to 6 each need only a few lines. None of them changes the OnPush demo behavior.
