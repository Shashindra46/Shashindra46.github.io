# Shashindra — Personal Portfolio

A single-page, pitch-black (`#000000`) personal developer portfolio featuring a 7-section layout (`Navbar`, `Hero`, `Selected Work`, `Stack Marquee`, `Track Record`, `About`, `Contact`) and a live 22-agent Figma multiplayer typewriter & selection-box engine with a floating bottom control dock.

## Architecture & Project Structure

- `src/data/content.ts` — Strongly typed portfolio content for all sections (`nav`, `hero`, `selectedWork`, `marquee`, `trackRecord`, `about`, `contact`).
- `src/config/agents.ts` — Configuration for 22 frozen agent profiles across 7 palette colors and 6 role badges (`Typewriter`, `Copy`, `Typesetter`, `Designer`, `Architect`, `Motion`).
- `src/lib/agentEngine.ts` — Pure physics & state machine (`CLAIM`, `TYPING`, `IDLE_ORBIT`) with cubic Bézier flights, caret tracking, and gentle mouse-orbit idle dynamics.
- `src/lib/clipboard.ts` — `copyTextWithFallback` helper (`navigator.clipboard.writeText` with `document.execCommand('copy')` fallback).
- `src/context/AgentContext.tsx` — `useSyncExternalStore` external store managing element registration, `IntersectionObserver` visibility queue, `pause`/`resume`/`replay`/`toggleAgents`/`stop`/`start`, and `prefers-reduced-motion`.
- `src/components/` — `Navbar.tsx`, `AgentText.tsx` (zero-CLS CSS Grid sizer + zero-height inline caret + `1px` Figma selection box with 4 white `5×5px` handles), `AgentCursors.tsx`, `AgentDock.tsx`.
- `src/sections/` — `HeroSection.tsx`, `SelectedWorkSection.tsx`, `MarqueeSection.tsx`, `TrackRecordSection.tsx`, `AboutSection.tsx`, `ContactSection.tsx`.
- `public/me.png` — Transparent cutout portrait displayed in `#home`.
- `tests/portfolio.test.ts` — Vitest unit test suite.
- `e2e/portfolio.spec.ts` — Playwright E2E test suite (Tiers 1–5).

## Local Development

```bash
npm install
npm run dev        # Vite dev server
npm run typecheck  # TypeScript check
npm run build      # TypeScript build + Vite bundle in dist/
npm test           # Vitest unit tests
npm run test:e2e   # Playwright E2E suite (serves dist/ on 127.0.0.1:5300)
```

## Deploy to Vercel or Netlify

- **Vercel**: Connect the repository, set Framework Preset to `Vite`, Build Command `npm run build`, Output Directory `dist`.
- **Netlify**: Connect the repository, set Build Command `npm run build`, Publish Directory `dist`.
