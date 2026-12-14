# 0004. Build the frontend on Mantine

- Status: Accepted
- Decided: 2026-12-14

## Context

The first frontend was about a thousand lines of hand-written CSS plus hand-styled Recharts charts. It worked, but each screen solved spacing, focus states, dark mode, form inputs and chart tooltips on its own, and the result looked like a prototype. Adding a screen meant writing more one-off CSS. Accessibility details such as labelled inputs, focus rings and the drawer's focus trap were easy to get wrong by hand.

We wanted an established component library that:

- covers the whole app: layout shell, forms, tables, alerts, drawers, notifications and charts;
- has a real theming system, so the app keeps its own look rather than the library's default;
- supports dark and light color schemes without duplicate styles;
- works with plain React and Vite, with no Tailwind or CSS-in-JS runtime to add.

## Options considered

| Option | Why not (or why) |
|---|---|
| **Mantine 9** | Components, hooks, charts (on the Recharts we already used) and notifications from one project, themed through `createTheme` and CSS variables. Plain CSS modules for anything custom. |
| MUI | Mature, but Emotion adds a runtime styling layer, and the Material look takes a lot of overriding to get away from. Charts are a separate commercial-tier package. |
| shadcn/ui | Good looking, but it is Tailwind plus copied component source. Adopting it means Tailwind across the app and owning every component's code. |
| Chakra UI | Similar scope to Mantine, but no first-party charts, so we'd keep hand-styling Recharts. |

## Decision

Use Mantine (`@mantine/core`, `hooks`, `charts`, `notifications`) with a SmartLift theme in `frontend/src/theme.js`:

- a custom orange `signal` palette as the primary color, and warm grays in place of Mantine's blue-tinted dark palette;
- Inter (self-hosted through Fontsource, so no request to Google Fonts);
- larger card radius and bordered surfaces by default;
- dark by default, with a toggle that Mantine stores in local storage.

App-specific styles live in CSS modules (`App.module.css`). The old global stylesheet is gone except for one utility class.

## Consequences

- The bundle grows, so three things keep the first load close to what it was before Mantine. Charts (Recharts) load in their own chunk after the first paint. Only the component styles the app uses are imported (`src/mantine.css`), which brings the CSS to about 21 kB gzipped. React and Mantine sit in their own chunks, so they stay cached across app releases. JavaScript needed for the first paint is about 174 kB gzipped; the charts chunk adds about 120 kB once it loads. A new Mantine component needs its stylesheet added to `src/mantine.css`.
- Components come with labelled inputs, keyboard support and focus management, and the tests query by role and label to keep it that way.
- Mantine's major versions have needed migration work before. Upgrades should be their own pull requests.
- jsdom lacks `matchMedia` and `ResizeObserver`, which Mantine uses, so the test setup stubs them (`src/test/setup.js`).
