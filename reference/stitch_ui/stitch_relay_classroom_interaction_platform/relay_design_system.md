---
name: "Relay Design System"
description: "Modern educational SaaS design system for Relay, a real-time classroom interaction platform built for clarity, warmth, and live presentation."
---

## Overview

Relay is a real-time classroom interaction platform ("Connect. Ask. Interact.") designed for university lectures, seminars, and workshops. The interface balances two distinct moments: a confident, presentation-ready host control experience on desktop and an effortless, distraction-free participation experience on mobile.

The visual direction is **Modern Educational SaaS**: spacious layouts, crisp typographic hierarchy, rounded cards with subtle elevation, and high-contrast, accessible surfaces. It avoids heavy gradients, glassmorphism, neon glows, and decorative clutter so live polls, Q&A threads, and real-time results remain the clear focal point.

## Colors

Relay uses a crisp light-mode palette anchored by **Primary Blue** (`#4059AD`) for primary actions, active navigation, and key headings, paired with **Secondary Blue** (`#6B9AC4`) for supporting controls and secondary data series. **Mint Green** (`#97D8C4`) signals live status, positive feedback, and completed states; **Warm Yellow** (`#F4B942`) highlights pinned questions, notifications, and high-priority callouts; and **Light Background** (`#EFF2F1`) grounds application surfaces beneath pure **White** (`#FFFFFF`) cards.

- **Primary Blue (`#4059AD`)**: Main CTAs, active sidebar items, selected poll options, and primary chart bars. Paired with `#FFFFFF` text.
- **Secondary Blue (`#6B9AC4`)**: Secondary buttons, chart accents, and supporting badges. Paired with `#001D32` dark text or used on `#E7F2FF` tint containers.
- **Mint Green (`#97D8C4`)**: Live indicators, verified/correct answers, and positive metrics. Paired with `#002019` dark text or `#276959` for high-contrast text on light backgrounds.
- **Warm Yellow (`#F4B942`)**: Pinned Q&A badges, attention banners, and timer warnings. Paired with `#271900` dark text.
- **Error (`#CA4C4C`)**: Destructive actions, closed/error states, and validation alerts (adjusted from `#DC5353` to `#CA4C4C` to meet 4.5:1 WCAG AA contrast on white surfaces). Use `error-dark` (`#AD3034`) when placing white text on a solid red fill, and `error-tint` (`#FFEDEB`) with `error-text` (`#8B171F`) for alert banners.

```yaml
colors:
  primary: "#4059AD"
  on-primary: "#FFFFFF"
  primary-blue: "#4059AD"
  on-primary-blue: "#FFFFFF"
  primary-tint: "#EFF0FF"
  primary-container: "#DCE1FF"
  on-primary-container: "#03287C"
  primary-hover: "#254094"
  secondary-blue: "#6B9AC4"
  on-secondary-blue: "#001D32"
  secondary-tint: "#E7F2FF"
  secondary-container: "#CDE5FF"
  on-secondary-container: "#114A70"
  mint-green: "#97D8C4"
  on-mint-green: "#002019"
  mint-tint: "#F3FFF9"
  mint-container: "#AEF0DB"
  on-mint-container: "#035142"
  mint-text: "#276959"
  warm-yellow: "#F4B942"
  on-warm-yellow: "#271900"
  yellow-tint: "#FFEED8"
  yellow-container: "#FFDEA7"
  on-yellow-container: "#5E4200"
  light-background: "#EFF2F1"
  white: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#202534"
  surface-subtle: "#FAFDFC"
  surface-muted: "#EEF1F0"
  dark-text: "#202534"
  muted-text: "#5B5F5F"
  subtle-text: "#737B8C"
  borders: "#E3E7EC"
  border-strong: "#C4C7C6"
  error: "#CA4C4C"
  error-dark: "#AD3034"
  on-error-dark: "#FFFFFF"
  error-tint: "#FFEDEB"
  error-text: "#8B171F"
```

## Typography

Relay pairs **Plus Jakarta Sans** for geometric, friendly, and authoritative headlines with **Instrument Sans** for clean, highly legible UI labels and body copy, and **Spline Sans Mono** for session join codes, timers, and tabular metrics. Every metric, percentage, and timestamp uses `tabular-nums` so live updates never cause layout jitter.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.5px
```

## Layout & Spacing

Relay follows a **Fixed-Max-Width Grid** (max `1280px`) on the marketing landing page, a **Persistent Sidebar + Fluid Workspace Grid** on desktop host views (`256px` sidebar + fluid `12-column` main area with `24px` gutters), and a **Single-Column Mobile-First Layout** (`max-w-md` centered on larger viewports) for student join, live polling, and Q&A screens.

A strict `4px` / `8px` spacing scale keeps card padding, form stacks, and section rhythm consistent across all 8 pages.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through surface contrast (`light-background` `#EFF2F1` canvas behind `white` `#FFFFFF` cards) and crisp `1px` borders (`#E3E7EC`), reinforced by subtle, diffused ambient shadows (`shadow-sm` and `shadow-md`) on elevated cards, dropdowns, and sticky action bars. Heavy drop shadows, inner glows, backdrop blurs, and glassmorphism are explicitly avoided.

## Shapes

Relay uses friendly, approachable rounded corners that feel modern and structured without looking toy-like. Cards and panels use `lg` (`16px`) or `md` (`12px`), buttons and form inputs use `DEFAULT` (`8px`), small badges and status pills use `full` (`9999px`) or `sm` (`6px`), and nested inner elements step their radius down proportionally.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate so live classroom controls feel responsive under pressure. Button hovers, option selections, and tab switches complete within `150ms`, while poll result bars and modal surfaces ease in smoothly over `250ms`. Only `transform`, `opacity`, and color properties are animated, respecting `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  bar-update:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Relay speaks in a **clear, encouraging, and direct** academic SaaS voice. Copy is concise and scannable—avoiding buzzwords or overly casual slang.

- **Capitalisation**: Sentence case for body copy, form labels, and descriptions; Title Case for primary navigation items, page titles, and key action buttons (`Create New Session`, `Publish Poll`, `Export CSV`).
- **Terminology**: Use `Session` (not room or event), `Host` (for teacher/instructor), `Participant` (for student), `Poll` (for MCQ), and `Q&A` (for open-ended audience questions).
- **Empty & Loading States**: Always pair an empty state with a clear next action (e.g., "No questions submitted yet. Students can ask questions once the session is live.").
- **Numbers & Dates**: Use `tabular-nums` on all counts, percentages, timers (`01:45`), and join codes (`CS-4029`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
