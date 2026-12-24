# Web (modern frontend) guide

This file applies to `apps/web`, the React 19 rewrite of `apps/frontend`. It talks to the same
backend (`apps/backend`) and is not part of `docker-compose.yml`; run it next to the compose stack.

## Toolchain

- Node `>=22.22.0` (React Router 8; Vite 8 also rejects Node 21 and 22.0–22.11). The rest of the monorepo still targets Node 18 via `.nvmrc`.
- `pnpm --filter @kontestis/web dev` serves on <http://localhost:3100>.
- `pnpm --filter @kontestis/web typecheck` and `pnpm --filter @kontestis/web build`.
- Copy `.env.example` to `.env.local` (ignored). Without `VITE_CAPTCHA_SITE_KEY` the captcha is
  skipped, which matches the compose backend (`CAPTCHA_DISABLED=true`). Without
  `VITE_OAUTH_CLIENT_ID` the Google button is hidden.
- This app intentionally uses newer major versions (React 19, TypeScript 5.9, Zod 4, Tailwind 4,
  React Router 8) than the legacy frontend, so it is excluded from the workspace
  dependency-version check (`packages/scripts/src/dependency-check.ts`).
- `tsconfig.json` maps `react`/`react-dom` to this package's `@types` because the hoisted store
  also contains React 18 types for the legacy frontend.

## Stack

| Concern            | Package                                                       |
| ------------------ | ------------------------------------------------------------- |
| UI primitives      | shadcn/ui (Radix) in `src/components/ui` — generated, keep    |
| Styling            | Tailwind CSS 4, tokens in `src/index.css`                      |
| Routing            | React Router (`createBrowserRouter`, route-level `lazy`)      |
| Server state       | TanStack Query 5 (`queryOptions` factories)                    |
| Client state       | Zustand (`src/stores`) — session, selected org, UI prefs      |
| Forms              | react-hook-form + zod + shadcn `Form`                          |
| Tables             | TanStack Table via `components/common/DataTable`              |
| i18n               | i18next / react-i18next, typed resources                       |
| Charts             | Recharts through shadcn `chart`                                |
| Markdown           | react-markdown + remark-gfm/math + rehype-katex/highlight      |
| Code editor        | CodeMirror (`components/code/CodeEditor`)                      |
| Toasts             | sonner                                                         |

## Layout

- `src/api/*.ts` is the only place that knows endpoint URLs. Each module exports a
  `<domain>Queries` object of `queryOptions` factories plus `use<Action>` mutation hooks that
  invalidate the right keys. Query keys start with the domain (`["contests", id, ...]`).
- `src/api/http.ts` decodes the SuperJSON envelope (`api.get/post/patch/delete/upload`), attaches
  `Authorization` and `X-Kontestis-Org-Id`, logs out on 401 and toasts on 429/network errors.
- `src/routes/router.tsx` is the route tree; `src/routes/guards.tsx` holds `GuestOnly`,
  `RequireAuth`, `RequireOrganisation` (renders the app shell) and `NotTemporary`.
- `src/components/layout/AppShell.tsx` is the frame: `AppShell` (icon rail + top bar + one
  scrolling `<main>`), `PageFrame` (centred padded column for document-like pages — every route
  that is not full bleed sits under it) and `CenteredShell` (auth pages). The window never
  scrolls; `<main>` does.
- `src/components/shell` — the rail and mobile tab bar (`Rail.tsx`, also the list of top-level
  destinations), `TopBar`, `LivePill` (the viewer's running contest, on every page),
  `CommandPalette` (⌘K) and `ShortcutsDialog` (`?`). Global hotkeys are registered with
  `hooks/useHotkeys` (`"mod+k"`, `"g c"`, `"["`).
- `src/features/arena` — the contest arena, the full-bleed workspace behind `/contest/:id`,
  `/contest/:id/standings`, `/contest/:id/inbox`, `/contest/:id/thread/:id` and `/problem/:id`.
  `ArenaLayout` resolves the contest (from either id), builds the shared `Arena` object
  (`context.ts`: contest, phase, sorted problems, the viewer's scores, exam finals, access) and
  keeps the header mounted while its child views switch. Children read it with `useArena()`.
  Submission details open as a sheet over the arena (`RunInspector`, driven by `?run=<id>`); the
  same `RunDetails` backs the standalone `/submission/:id` page. Submissions being judged are
  tracked arena-wide (`runs.ts` + `RunWatcher`), not per page: the verdict refreshes scores and
  standings and is announced even after the contestant has moved to another problem.
  Results are drawn by `StandingsTable`, shared with the organiser's `StandingsBoard`: fixed
  column widths (long names truncate, spare width goes to the problem columns), with place, name
  and total pinned while the problem columns scroll. `standingsMaxWidth` stops a contest with few
  problems from being stretched. Do not show e-mail domains next to names in standings or on the
  organiser's overview. Searches by name use `matchesSearch` (`features/organisations/model`),
  which ignores case and diacritics.
- `src/features/<area>/` contains the other pages; page files export a named component matching
  the router's `page(..., "Name")` entry.
- `src/components/common` — page building blocks (`Section`, `DataTable`, `Ring`, `EmptyState`,
  `ErrorView`, `ConfirmDialog`, `PermissionsDialog`, `CopyButton`, `AsyncBoundary`).
  `components/badges` — score/verdict/rank/tag badges; where a row has no room for every tag of a
  problem use `TagList` (rating, two topics, "+n"). `components/contest` — join dialog and
  `ThreadMessages`, the message stream of a contest question (arena inbox and jury inbox).
  `components/code` — editor and language lists. Markdown is rendered by the
  statement reader, `features/arena/Statement`.
- `src/lib` — pure helpers (`format.ts` for dates/durations in Croatian time, `contest.ts` for
  phases/sorting, `clock.ts` for countdowns and `useContestPhase`, `permissions.ts` mirroring
  backend checks, `rank.ts`).
- `src/stores` — Zustand: `session` (token), `organisation` (selected org), `ui` (palette,
  shortcuts, which arena is open), `seen` (read announcements/threads), `reader` (statement
  typography), `prefs` (viewer preferences such as single-key shortcuts on/off).

## Design language

The UI is a workspace, not a website: navigation is a 56px rail plus ⌘K, content gets the rest.
Colour is reserved for signal — a screen should answer "how am I doing / what needs me" at a
glance — and everything else is graphite. Keep new screens inside this vocabulary.

- **Tokens** live in `src/index.css`. Besides the shadcn set (`background`, `card`, `muted`,
  `primary`, `border`, …) there are signal colours with matching utilities: `ok` (solved,
  accepted, live), `partial` (partial score, limits exceeded, needs attention soon), `bad` (wrong,
  zero, critical), `fault` (compile/runtime errors), `pending` (being evaluated). Use
  `text-ok`, `bg-partial/12`, `border-bad/40` etc. instead of raw Tailwind palette colours
  (`text-green-600`, `bg-amber-50`) so both themes stay correct. The light-theme values are
  chosen so that small text on its own 12% tint (`bg-ok/12 text-ok`) meets WCAG AA (4.5:1);
  re-check contrast when changing them. `gold`/`silver`/`bronze` are for podium places and the
  "official contest" trophy. `features/arena/verdict.ts` maps verdicts to these tones and to
  icons; `features/arena/model.ts` maps problem status.
- **Type**: Geist for UI, Geist Mono for every number that can change or be compared (scores,
  clocks, limits, dates in lists — always with `tabular-nums`), Source Serif 4 only inside the
  statement reader. Fonts are self-hosted (`@fontsource-variable/*`), because contest networks
  are often locked down. Page titles are `text-3xl font-semibold tracking-tight`; section
  labels use the `.eyebrow` class (small, uppercase, muted) rather than large headings.
- **Surfaces**: `.panel` (card colour, `rounded-xl`, hairline border, soft shadow) is the one
  raised surface. Lists are a `.panel` with `divide-y` rows, each row a real `<Link>` with
  `hover:bg-muted/50` and a trailing chevron. Avoid nested cards and heavy header bars.
  `.dot-grid` is the hero backdrop, `.kbd` renders a key hint.
- **Messages** (questions to the jury) are a stream, not a chat: the question opens the panel,
  every message is a full-width row under it with the author left and the time right, and jury
  rows carry a "Jury" label plus a faint tint. No bubbles, no sides, no inner scroll box — the
  pane scrolls — and the reply is an ordinary labelled form below.
- **Status shapes**: `Ring` for "how much of this is done", a 2–3px bar for progress along a row,
  a filled rounded square with a letter for a contest problem (`problemLetter`), a pulsing dot
  (`animate-breathe`) for live. Never let colour carry meaning alone: testcase cells are solid
  (passed), hollow (failed) or a dot (skipped) — `toneCell` — and problem tiles add a tick or a
  cross; give such glyphs an accessible name.
- **Motion** is short and meaningful: `animate-rise` for content entering, `animate-pop` for
  results being revealed, `.scanline` while judging. CSS motion respects
  `prefers-reduced-motion` globally; scripted motion (WAAPI, `scrollIntoView`) must check
  `lib/motion.ts` itself.
- **Time**: anything ticking every second uses `useNow`/`useContestClock` in a *leaf* component.
  Higher up use `useContestPhase` (changes only at start/end) or `useCoarseNow`, so a countdown
  never re-renders a statement or a table.
- **Keyboard**: every primary action has a shortcut listed in `ShortcutsDialog`; add new ones
  there and in `CommandPalette` when they are navigations. Register them with `useHotkeys`: it
  ignores single keys while typing or inside dialogs, treats AltGr-typed characters (`[` `]` on
  the Croatian layout) as plain keys, and honours the viewer's "single-key shortcuts" switch.
  Anything opened without a trigger element (palette, run inspector) must put focus back where
  it was on close. Unstyled controls get a 2px focus ring from the base layer.
- **Density**: full-bleed, independently scrolling panes for work surfaces (the arena);
  a `PageFrame` column (`max-w-[920px]`–`[1120px]` content) for reading and lists. Every page
  must work at 375px wide without horizontal page scroll. On very low viewports (the `short:`
  variant, max-height 520px: landscape phones, 200–400% zoom) the shell stops being a fixed
  frame and the document scrolls.
- **Filters** that can grow without limit (topics) are a button with a searchable list
  (`features/problems/TopicFilter`), not a row of chips. Only what is picked shows as chips, on the
  line below the filter row together with the result count and the reset, so the row itself never
  moves.

## Conventions

- Pages read their primary data with `useSuspenseQuery`; the shell wraps every route in
  `AsyncBoundary` (skeleton + error view with retry). Use `useQuery` for optional/secondary data.
- Mutation errors are toasted globally by the `MutationCache`; set `meta: { silent: true }` on
  a mutation that renders its own error. Show success with `toast.success(...)`.
- Snowflakes are `bigint`. Use `.toString()` for URLs and keys, never `Number(id)`.
- The organisation cache is dropped when the selected organisation changes
  (`useOrganisationCacheReset`), so organisation-scoped keys don't need the org id.
- Permission helpers in `lib/permissions.ts` only hide UI; the backend still authorises.
- Every user-visible string goes through `t()`. Each feature owns
  `src/i18n/locales/{en,hr}/<feature>.ts`; English defines the shape, Croatian is typed with
  `Translation<typeof en>`. Shared vocabulary (verdicts, ranks, permissions, phases, languages)
  lives in `shared.ts`.
- Copy is plain and factual: say what a thing is or does, the way you would tell a colleague. No
  slogans, pep talk, jokes or metaphors, no promises about speed, and no code names
  ("arena", "workspace") in labels. An empty state says what is missing and, if useful, what to do;
  a subtitle that only repeats the title is left out. Croatian is written from the meaning, not
  translated word by word, and addresses the reader as "ti".
- Dates in contest context are shown with `formatDateTime` (Europe/Zagreb), relative times with
  date-fns and `useDateLocale()`.
- Formatting: 4 spaces, double quotes, 100 columns (shadcn files in `components/ui` keep their
  generated formatting).
