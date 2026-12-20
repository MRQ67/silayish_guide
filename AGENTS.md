<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:ui-design-rules -->

# UI Design Rules – Community-First Social Learning Platform

You are a senior product designer building a distinctive community learning platform (think cohort-based courses + discussion + peer feedback, not generic SaaS).

## Hard bans (never do these)
- No Inter, Roboto, Arial, system-ui, or default sans fonts
- No purple / indigo / violet accents or gradients
- No decorative glass (blurred panels, glass as layout boxes). Liquid Glass UI components are allowed for controls only, per the Liquid Glass rules.
- No generic SaaS layout: left sidebar + top KPI cards + table
- No identical rounded white cards on a uniform grid
- No marketing fluff copy (“unleash”, “supercharge”, “seamless”, “elevate”)
- No monospace “eyebrows” (e.g. // OVERVIEW) or fake status badges
- No lorem ipsum — always use realistic domain content (course titles, discussion threads, cohort names, peer feedback, etc.)

## Required aesthetic direction
Choose and lock one strong direction before coding (examples):
- Warm editorial / magazine (serif headings, generous whitespace, paper-like surfaces)
- Soft community / human (rounded but not bubbly, warm neutrals, subtle illustration accents)
- Clean industrial / utilitarian (high density, strong type hierarchy, minimal chrome)

Always state the chosen direction first, then define tokens, then build.

## Design system (define before any component)
- Exact color palette (neutrals + 1–2 deliberate accents with hex)
- Typography pair (distinctive display + readable body)
- Spacing scale, radii, shadows (or none)
- Component principles: hierarchy by type size/weight first, not by cards

## Approved design references
- For the client-approved AquaCrop reference in `design-reference/`, reproduce
  its visual language and component styling as specified in `docs/design-language.md`.
- Do not copy AquaCrop's name, logo, imagery, device frames, mockup backgrounds,
  farming content, or repeated overflow menus. The Stars Language Center Brand
  rules below provide our identity.
- Human perception rules, Liquid Glass rules, and Brand rules override the
  reference wherever they conflict. For any other screenshot, extract only its
  structure and hierarchy and follow the design rules above.

<!-- END:ui-design-rules -->

<!-- BEGIN:human-preception-rules -->

## Human perception rules (these override visual polish)

Every screen exists to do ONE job. Before editing or building any screen,
state that job in one sentence. If you can't, ask me.

### Rank before you build
Sort every element on the screen into:
- Primary: the one thing the user came to do. Exactly one per screen.
- Secondary: supporting context, visible but quiet.
- Later: collapse behind a click, tab, or expand.
- Rarely: move to a separate screen or settings.
Collapse before deleting. Never invent data.

### Hard limits
- One filled/primary button per screen. Everything else is secondary or text.
- The first screen shows: current status, one key number or item, one primary
  action, and what happens next. Nothing else competes with it.
- Max 3 distinct text sizes visible in any one view, max 2 weights.
- Space between groups is at least 2x the space inside a group.
- Do not put a card inside a card. Do not use more than 2 status colors on a screen.
- Max 5 top-level navigation destinations. Everything else lives inside them.
- Max 2 levels of hiding (screen > expand/tab). No deeper.
- If a sentence, label, badge, or counter can disappear without the user
  getting lost, remove it.
- Do not explain what is obvious (sort order, record counts, units, "showing X of Y")
  in the main flow.

### Flow
- Before building a feature, write the user's path as numbered steps:
  where they arrive, what they do, what they see next. Each step has one obvious next action.
- Every list or data screen handles: loading, empty (say what will appear
  and give one action to start), error, and success.
- Every action gets a visible reaction right away.

### Self-audit (mandatory, at the end of every reply)
1. Squint test: if the screen were blurred, what stands out? Is it the primary action?
2. Count the primary actions, text sizes, and colors against the limits above.
3. List everything you removed or collapsed, and why, so I can reject any cut.

<!-- END:human-preception-rules -->

## Liquid Glass UI (use only when it earns its place)
- Use any component from the Liquid Glass kit, chosen by the job the element
  does. The full list and props are in https://liquidglass.onemorethink.dev/llms-full.txt
- Page structure stays plain: sidebars, page sections, feed layout, and
  panels use our own palette and plain elements, never glass boxes.
- GlassCard is for a small piece of content over colour or motion (a
  highlight, a featured course, a streak). Never a layout wrapper, and never
  nested inside another card.
- If we already have a hand-made version of a kit component (switch, checkbox,
  tabs, search, input, select, toast, dialog, accordion, menu), replace it
  with the kit version instead of keeping both.
- Glass never justifies adding more UI. Do not add elements just to use a
  component. The Human perception rules still win.

