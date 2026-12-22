# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small Angular 18 sandbox ("Try it yourself - Change Detection") for experimenting with change detection and, later, Angular signals. It is a standalone-component app with no routing, services, or tests yet. The change detection demo lives in `src/app/app.component.*`. `src/app/landing/landing.component.*` is a static intro/hero section rendered above it. Shared design tokens (CSS variables) are in `src/styles.scss`.

## Commands

- `npm start` — dev server (`ng serve`), http://localhost:4200
- `npm run build` — production build to `dist/change-detaction`
- `npm run watch` — development build in watch mode
- `npm test` — Karma + Jasmine (`ng test`); single spec: `ng test --include='**/foo.component.spec.ts'`

No lint script or linter is configured. There are currently no spec files.

## Architecture notes

- Bootstrapped with `bootstrapApplication(AppComponent)` in `src/main.ts` (standalone, no NgModules, no `app.config.ts`).
- **Zone.js is still in use** (`polyfills: ["zone.js"]` in `angular.json`), so change detection is zone-driven. This is intentional for the experiments: `AppComponent` uses `ChangeDetectionStrategy.OnPush` and mutates a plain `counter` field from a `setInterval` in the constructor. The template re-renders only when a zone-triggered event marks the component dirty, such as the `(mousemove)` handler on the button. The timer alone doesn't refresh the view.
- The template calls `calculateValue()` directly and that method logs to the console. The log shows how often the template is re-evaluated, so keep the console logging if you want to observe change detection runs.
- Don't "fix" the plain-field counter or switch to signals/`markForCheck` unless asked; the demo exists to show the behavior.
