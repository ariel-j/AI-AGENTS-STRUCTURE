---
name: accessibility
description: 'WCAG 2.2 AA essentials for web UI: semantic HTML first, first rule of ARIA, keyboard navigation and focus management, visible focus, input labels, alt text, color contrast, reduced motion, announced form errors, dialog focus trap, landmarks and heading order, automated axe checks with @axe-core/playwright, and a manual keyboard/screen reader checklist. Use when: a11y, accessibility, WCAG, ARIA, screen reader, keyboard navigation, focus trap, color contrast, axe, accessible form, reviewing UI before handoff.'
---

# Accessibility

WCAG 2.2 AA baseline so every user can perceive, operate, and understand the UI.

## Baseline

- Applies to `react` and `angular` work; E2E setup in `playwright`.
- If some users cannot use it, it is not done.

## Semantic HTML First

| Need | Use | Not |
|---|---|---|
| Action | `<button type="button">` | `<div onclick>` |
| Navigation | `<a href>` | `<span onclick>` |
| List | `<ul>` / `<ol>` | stacked `<div>`s |
| Tabular data | `<table>` + `<th scope>` | CSS grid of `<div>`s |
| Toggle/choice | `<input type="checkbox">` / `radio` | custom div widget |
| Disclosure | `<details>` / `<summary>` | hand-rolled accordion |
| Modal | `<dialog>` + `showModal()` | `<div class="modal">` |

## ARIA Only When Needed

- First rule of ARIA: if a native element or attribute does it, use that instead.
- No ARIA is better than wrong ARIA.
- Never put `role="button"` on a `<div>` when `<button>` works.
- Custom widgets follow the WAI-ARIA Authoring Practices pattern (roles, states, keys).
- Icon-only controls need an accessible name: `aria-label="Close dialog"`.
- Keep states in sync: `aria-expanded`, `aria-selected`, `aria-current="page"`.

## Keyboard and Focus

- Everything clickable is reachable and operable by keyboard (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Esc`, arrows in composite widgets).
- DOM order = visual order. No positive `tabindex`.
- `tabindex="0"` only for custom focusable widgets; `tabindex="-1"` for programmatic focus targets.
- Visible focus indicator on every interactive element; never `outline: none` without a replacement.

```css
:focus-visible {
  outline: 3px solid var(--color-focus);
  outline-offset: 2px;
}
```

- Focus not obscured by sticky headers/footers (WCAG 2.2, 2.4.11).
- After route change, move focus to the main heading. After delete, focus the next logical item.
- Targets at least 24x24 CSS px (WCAG 2.2, 2.5.8).

## Labels and Text Alternatives

- Every input has a programmatic label: `<label for>`, wrapping `<label>`, or `aria-labelledby`.
- Placeholder is not a label.
- Hints and errors linked via `aria-describedby`.
- Informative images: `alt` describes purpose. Decorative: `alt=""`.
- Icons beside visible text: `aria-hidden="true"`.

## Color and Contrast

| Content | Minimum ratio |
|---|---|
| Body text | 4.5:1 |
| Large text (24px, or 18.66px bold) | 3:1 |
| UI components, focus rings, icons | 3:1 |

- Never use color alone to convey meaning; pair with text or icon.

## Motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- No auto-playing motion over 5s without pause control. No flashing over 3 times/second.

## Form Errors

```html
<label for="email">Email</label>
<input id="email" type="email" aria-invalid="true" aria-describedby="email-error" />
<p id="email-error">Enter an email like name@example.com.</p>

<div role="status" aria-live="polite">2 errors. Fix the highlighted fields.</div>
```

- Error text is plain language and says how to fix it.
- On submit with errors: summary in a live region, or focus the first invalid field.
- Live region element exists in the DOM before its content changes.

## Dialogs

- Prefer native `<dialog>` with `showModal()`: traps focus, handles `Esc`, inerts background.
- Custom modal: trap focus, `role="dialog"`, `aria-modal="true"`, `aria-labelledby` -> title, background `inert`.
- On open: focus first meaningful control. On close: return focus to the trigger.

## Landmarks and Headings

- One `<main>`; use `<header>`, `<nav>`, `<footer>`, `<aside>`; label duplicates (`aria-label="Primary"`).
- One `<h1>` per page; no skipped levels (`h2` -> `h4`).
- "Skip to main content" link as first focusable element.
- `<html lang="en">` and a unique `<title>` per page/route.

## Automated Checks (@axe-core/playwright)

```ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('shouldHaveNoAxeViolationsOnOrdersPage', async ({ page }) => {
  await page.goto('/orders');

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(results.violations).toEqual([]);
});
```

- Run per key page and per state (loading, error, empty, open dialog).
- Add `eslint-plugin-jsx-a11y` (React) or `@angular-eslint/template` a11y rules — see `linting`.
- Automation catches roughly a third of issues; manual checks still required. Test strategy in `writing-tests` / `e2e-testing`.

## Manual Checks

- Keyboard only: complete the main flow with no mouse; focus always visible and logical.
- Screen reader smoke test (NVDA or VoiceOver): page title, landmarks, headings list, form labels, error announcements, dialog open/close.
- Zoom to 200% and 400% width reflow (320 CSS px): no lost content or horizontal scroll.
- Reduced motion enabled: animations stop.
- Contrast spot-check with browser devtools.

## Checklist

- [ ] Native elements used; ARIA only where no native option exists
- [ ] Full flow works keyboard-only with visible, unobscured focus
- [ ] Every input labeled; errors linked and announced
- [ ] Images have correct `alt`; icon buttons have accessible names
- [ ] Contrast meets 4.5:1 text, 3:1 large text and UI
- [ ] Color never the only signal
- [ ] `prefers-reduced-motion` respected
- [ ] Dialogs trap focus and restore it on close
- [ ] Landmarks present; heading levels in order
- [ ] axe Playwright check passes with zero violations
- [ ] Screen reader smoke test done
