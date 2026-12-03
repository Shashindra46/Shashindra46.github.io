import { describe, expect, it } from 'vitest';
import * as agentsModule from '../src/config/agents';
import {
  AGENT_COLORS,
  AGENT_COUNT,
  AGENT_ROLES,
  AGENTS,
} from '../src/config/agents';
import { createAgentStore } from '../src/context/AgentContext';
import { siteContent } from '../src/data/content';
import * as agentEngineModule from '../src/lib/agentEngine';
import {
  createMultiplayerCursors,
  resetMultiplayerCursors,
  stepMultiplayerEngine,
  type RectBox,
} from '../src/lib/agentEngine';
import { copyTextWithFallback } from '../src/lib/clipboard';

describe('22-agent configuration (src/config/agents.ts)', () => {
  it('defines 22 frozen agent profiles across 7 palette colors and 6 role badges', () => {
    expect(AGENT_COUNT).toBe(22);
    expect(AGENTS).toHaveLength(22);
    expect(Object.isFrozen(AGENTS)).toBe(true);
    expect('AGENT_CONFIG' in agentsModule).toBe(false);

    expect(AGENT_COLORS).toEqual([
      '#3B82F6',
      '#10B981',
      '#F59E0B',
      '#F97316',
      '#8B5CF6',
      '#06B6D4',
      '#EC4899',
    ]);
    expect(AGENT_ROLES).toEqual([
      'Typewriter',
      'Copy',
      'Typesetter',
      'Designer',
      'Architect',
      'Motion',
    ]);

    const seenIds = new Set<number>();
    const seenColors = new Set<string>();
    const seenRoles = new Set<string>();

    for (const agent of AGENTS) {
      seenIds.add(agent.id);
      seenColors.add(agent.color);
      seenRoles.add(agent.role);
      expect(Number.isFinite(agent.orbitRadius)).toBe(true);
      expect(Number.isFinite(agent.orbitSpeed)).toBe(true);
      expect(Number.isFinite(agent.orbitPhase)).toBe(true);
      expect(Number.isFinite(agent.speedFactor)).toBe(true);
    }

    expect(seenIds.size).toBe(22);
    expect(seenColors.size).toBe(7);
    expect(seenRoles.size).toBe(6);
  });
});

describe('multiplayer cursor engine (src/lib/agentEngine.ts)', () => {
  it('initializes 22 IDLE_ORBIT cursors and stays finite under NaN/Infinity inputs', () => {
    const cursors = createMultiplayerCursors(1440, 900);
    expect(cursors).toHaveLength(22);
    for (const cursor of cursors) {
      expect(cursor.mode).toBe('IDLE_ORBIT');
      expect(cursor.x).toBeGreaterThanOrEqual(12);
      expect(cursor.x).toBeLessThanOrEqual(1440 - 28);
      expect(cursor.y).toBeGreaterThanOrEqual(12);
      expect(cursor.y).toBeLessThanOrEqual(900 - 28);
    }

    const nanCursors = createMultiplayerCursors(
      Number.NaN,
      Number.POSITIVE_INFINITY,
    );
    expect(nanCursors).toHaveLength(22);
    stepMultiplayerEngine(nanCursors, {
      nowMs: Number.NaN,
      dtMs: Number.POSITIVE_INFINITY,
      viewport: { width: Number.NaN, height: Number.NaN },
      mouse: { x: Number.NaN, y: Number.POSITIVE_INFINITY, active: true },
      claimQueue: [],
      getElementRect: () => null,
      getCaretPos: () => null,
      isElementDone: () => true,
    });

    for (const cursor of nanCursors) {
      expect(Number.isFinite(cursor.x)).toBe(true);
      expect(Number.isFinite(cursor.y)).toBe(true);
    }
  });

  it('claims queued elements via cubic Bezier, tracks caret while TYPING, and falls back/releases cleanly', () => {
    const cursors = createMultiplayerCursors(1440, 900);
    const rect: RectBox = {
      left: 200,
      top: 180,
      right: 520,
      bottom: 220,
      width: 320,
      height: 40,
    };
    let done = false;
    let caret: { x: number; y: number } | null = { x: 240, y: 196 };

    const firstStep = stepMultiplayerEngine(cursors, {
      nowMs: 16,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: 0, y: 0, active: false },
      claimQueue: [{ id: 'hero-name', rect, priority: 10 }],
      getElementRect: (id) => (id === 'hero-name' ? rect : null),
      getCaretPos: (id) => (id === 'hero-name' ? caret : null),
      isElementDone: (id) => (id === 'hero-name' ? done : true),
    });

    expect(firstStep.claimed).toHaveLength(1);
    expect(firstStep.claimed[0].elementId).toBe('hero-name');
    const claimedAgentId = firstStep.claimed[0].agent.id;
    expect(cursors[claimedAgentId].mode).toBe('CLAIM');

    let arrived = false;
    for (let i = 0; i < 40; i++) {
      const ev = stepMultiplayerEngine(cursors, {
        nowMs: 32 + i * 16.67,
        dtMs: 16.67,
        viewport: { width: 1440, height: 900 },
        mouse: { x: 0, y: 0, active: false },
        claimQueue: [],
        getElementRect: (id) => (id === 'hero-name' ? rect : null),
        getCaretPos: (id) => (id === 'hero-name' ? caret : null),
        isElementDone: (id) => (id === 'hero-name' ? done : true),
      });
      if (ev.arrivedIds.includes('hero-name')) {
        arrived = true;
        break;
      }
    }

    expect(arrived).toBe(true);
    expect(cursors[claimedAgentId].mode).toBe('TYPING');

    // Caret moves right as typing advances
    caret = { x: 380, y: 196 };
    const beforeX = cursors[claimedAgentId].x;
    for (let i = 0; i < 12; i++) {
      stepMultiplayerEngine(cursors, {
        nowMs: 800 + i * 16.67,
        dtMs: 16.67,
        viewport: { width: 1440, height: 900 },
        mouse: { x: 0, y: 0, active: false },
        claimQueue: [],
        getElementRect: (id) => (id === 'hero-name' ? rect : null),
        getCaretPos: (id) => (id === 'hero-name' ? caret : null),
        isElementDone: (id) => (id === 'hero-name' ? done : true),
      });
    }
    expect(cursors[claimedAgentId].x).toBeGreaterThan(beforeX);

    // Null caret falls back cleanly to element rect while still TYPING
    caret = null;
    stepMultiplayerEngine(cursors, {
      nowMs: 1100,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: 0, y: 0, active: false },
      claimQueue: [],
      getElementRect: (id) => (id === 'hero-name' ? rect : null),
      getCaretPos: () => null,
      isElementDone: (id) => (id === 'hero-name' ? done : true),
    });
    expect(cursors[claimedAgentId].mode).toBe('TYPING');

    // Marking element done releases cursor back to IDLE_ORBIT
    done = true;
    stepMultiplayerEngine(cursors, {
      nowMs: 1120,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: 0, y: 0, active: false },
      claimQueue: [],
      getElementRect: () => rect,
      getCaretPos: () => null,
      isElementDone: () => true,
    });
    expect(cursors[claimedAgentId].mode).toBe('IDLE_ORBIT');
    expect(cursors[claimedAgentId].targetElementId).toBeNull();
  });

  it('orbits around active mouse coordinates vs viewport center fallback and resets cleanly', () => {
    const cursors = createMultiplayerCursors(1440, 900);

    for (let i = 0; i < 60; i++) {
      stepMultiplayerEngine(cursors, {
        nowMs: i * 16.67,
        dtMs: 16.67,
        viewport: { width: 1440, height: 900 },
        mouse: { x: 1100, y: 240, active: true },
        claimQueue: [],
        getElementRect: () => null,
        getCaretPos: () => null,
        isElementDone: () => true,
      });
    }

    const avgXActive = cursors.reduce((acc, c) => acc + c.x, 0) / cursors.length;
    const avgYActive = cursors.reduce((acc, c) => acc + c.y, 0) / cursors.length;
    expect(avgXActive).toBeGreaterThan(950);
    expect(avgYActive).toBeLessThan(360);

    for (let i = 0; i < 80; i++) {
      stepMultiplayerEngine(cursors, {
        nowMs: 1200 + i * 16.67,
        dtMs: 16.67,
        viewport: { width: 1440, height: 900 },
        mouse: { x: 1100, y: 240, active: false },
        claimQueue: [],
        getElementRect: () => null,
        getCaretPos: () => null,
        isElementDone: () => true,
      });
    }

    const avgXFallback = cursors.reduce((acc, c) => acc + c.x, 0) / cursors.length;
    const avgYFallback = cursors.reduce((acc, c) => acc + c.y, 0) / cursors.length;
    expect(Math.abs(avgXFallback - 720)).toBeLessThan(120);
    expect(Math.abs(avgYFallback - 450)).toBeLessThan(120);

    cursors[0].mode = 'TYPING';
    cursors[0].targetElementId = 'temp';
    resetMultiplayerCursors(cursors, 1440, 900);
    expect(cursors[0].mode).toBe('IDLE_ORBIT');
    expect(cursors[0].targetElementId).toBeNull();
  });

  it('prefers matching agent role (Designer) when claiming a tagged box target', () => {
    const cursors = createMultiplayerCursors(1440, 900);
    const rect: RectBox = {
      left: 520,
      top: 180,
      right: 920,
      bottom: 660,
      width: 400,
      height: 480,
    };

    const step = stepMultiplayerEngine(cursors, {
      nowMs: 16,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: 0, y: 0, active: false },
      claimQueue: [{ id: 'hero-portrait', rect, priority: 9, preferredRole: 'Designer' }],
      getElementRect: () => rect,
      getCaretPos: () => null,
      isElementDone: () => false,
    });

    expect(step.claimed).toHaveLength(1);
    expect(step.claimed[0].elementId).toBe('hero-portrait');
    expect(step.claimed[0].agent.role).toBe('Designer');
  });
});

describe('agent store lifecycle (src/context/AgentContext.tsx)', () => {
  it('handles register, claim/arrive, pause/resume, stop/start, replay, toggleAgents, reduced motion, and dispose', () => {
    const store = createAgentStore();

    store.registerElement({
      id: 'el-1',
      textLength: 12,
      priority: 5,
      el: null,
      getCaretPos: () => null,
    });
    store.registerElement({
      id: 'el-2',
      textLength: 8,
      priority: 10,
      el: null,
      getCaretPos: () => null,
    });

    expect(store.getElementSnapshot('el-1').status).toBe('pending');
    expect(store.isElementDone('el-1')).toBe(false);

    store.claimElement('el-1', AGENTS[0]);
    expect(store.getElementSnapshot('el-1').status).toBe('claiming');
    expect(store.getElementSnapshot('el-1').agentColor).toBe(AGENTS[0].color);

    store.arriveElement('el-1');
    expect(store.getElementSnapshot('el-1').status).toBe('typing');

    // Pause and resume
    store.togglePause();
    expect(store.getSnapshot().paused).toBe(true);
    store.togglePause();
    expect(store.getSnapshot().paused).toBe(false);
    store.pause();
    expect(store.getSnapshot().paused).toBe(true);
    store.resume();
    expect(store.getSnapshot().paused).toBe(false);

    // Stop immediately reveals all elements
    store.stop();
    expect(store.getSnapshot().stopped).toBe(true);
    expect(store.getElementSnapshot('el-1').status).toBe('done');
    expect(store.getElementSnapshot('el-1').visibleChars).toBe(12);
    expect(store.getElementSnapshot('el-2').status).toBe('done');
    expect(store.getElementSnapshot('el-2').visibleChars).toBe(8);
    expect(store.isElementDone('el-1')).toBe(true);

    // Start resets stopped and replays from pending
    const nonceBeforeStart = store.getSnapshot().replayNonce;
    store.start();
    expect(store.getSnapshot().stopped).toBe(false);
    expect(store.getSnapshot().replayNonce).toBe(nonceBeforeStart + 1);
    expect(store.getElementSnapshot('el-1').status).toBe('pending');
    expect(store.getElementSnapshot('el-1').visibleChars).toBe(0);

    // Toggle agents off reveals all; toggling back on enables agents
    store.toggleAgents();
    expect(store.getSnapshot().agentsEnabled).toBe(false);
    expect(store.getElementSnapshot('el-2').status).toBe('done');
    store.toggleAgents();
    expect(store.getSnapshot().agentsEnabled).toBe(true);

    // Replay resets to pending
    const nonceBeforeReplay = store.getSnapshot().replayNonce;
    store.replay();
    expect(store.getSnapshot().replayNonce).toBe(nonceBeforeReplay + 1);
    expect(store.getElementSnapshot('el-2').status).toBe('pending');

    // Reduced motion reveals all immediately
    store.setPrefersReducedMotion(true);
    expect(store.getSnapshot().prefersReducedMotion).toBe(true);
    expect(store.getElementSnapshot('el-1').status).toBe('done');

    store.unregisterElement('el-2');
    expect(store.getSnapshot().totalCount).toBe(1);

    store.dispose();
    expect(store.isElementDone('el-1')).toBe(true);
    expect(store.getClaimQueue()).toEqual([]);
  });
});

function collectStringValues(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStringValues);
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(collectStringValues);
  }
  return [];
}

describe('portfolio content integrity (src/data/content.ts)', () => {
  it('contains zero bracketed placeholders and satisfies all R1-R7 contracts', () => {
    const allStrings = collectStringValues(siteContent);
    expect(allStrings.length).toBeGreaterThan(20);
    for (const str of allStrings) {
      expect(str).not.toMatch(/\[(?:YOUR|EMAIL|LINK|Placeholder|YEAR)[^\]]*\]/i);
      expect(str).not.toMatch(/\[[^\]]+\]/);
    }

    // R1: Nav
    expect(siteContent.nav.brandMark).toBe('LP');
    expect(siteContent.nav.links).toEqual([
      { id: 'home', label: 'Home', href: '#home' },
      { id: 'work', label: 'Work', href: '#work' },
      { id: 'about', label: 'About', href: '#about' },
      { id: 'contact', label: 'Contact', href: '#contact' },
    ]);

    // R2: Hero
    expect(siteContent.hero.backdrop).toBe('PORTFOLIO');
    expect(siteContent.hero.name).toBe('LOCHANA SHASHINDRA PUNCHIHEWA.');
    expect(siteContent.hero.role).toBe('FULL-STACK & MOBILE DEVELOPER • GRAPHIC DESIGNER');
    expect(siteContent.hero.cvHref).toBe('./Lochana_Punchihewa_CV.pdf');
    expect(siteContent.hero.metrics.map((m) => m.value)).toEqual([
      '2ND',
      '06',
      '04',
    ]);

    // R3: Selected Work
    expect(siteContent.selectedWork.counters.map((c) => c.value)).toEqual([
      '04.',
      '02.',
      '2ND.',
    ]);
    expect(siteContent.selectedWork.projects.map((p) => `${p.number} ${p.title}`)).toEqual([
      '01 TAXIGO',
      '02 STUDENT-LMS',
      '03 AERONEXUS',
      '04 GRAPHIC & BRAND DESIGN',
    ]);
    for (const project of siteContent.selectedWork.projects) {
      expect(project.bullets.length).toBeGreaterThanOrEqual(3);
      expect(project.stack.length).toBeGreaterThanOrEqual(3);
      expect(project.codeUrl).toMatch(/^https:\/\/(github\.com\/Shashindra46|www\.linkedin\.com\/in\/lochana-shashindra)/);
      expect(project.codeUrl).not.toBe('#');
    }

    // R4: Marquee
    expect(siteContent.marquee.eyebrow).toBe('STACK I SHIP WITH');
    for (const reqTech of ['Flutter', 'TypeScript', 'React.js', 'Node.js', 'Express.js', 'MongoDB', 'Tailwind CSS', 'Adobe Photoshop', 'Adobe Illustrator', 'Canva', 'GitHub']) {
      expect(siteContent.marquee.items).toContain(reqTech);
    }

    // R5: Track Record
    expect(siteContent.trackRecord.stat).toBe('2ND.');
    expect(siteContent.trackRecord.rows.map((r) => `${r.title} — ${r.badge}`)).toEqual([
      'SLIATE Innovision 2026 Winner — 2ND PLACE',
      'HND in Information Technology — 2024–PRESENT',
      'Full-Stack & Mobile Builder — FLUTTER & JS',
      'Graphic & Brand Design — DESIGN SUITE',
      'School Prefect & Open-Source — GITHUB',
    ]);

    // R6: About
    expect(siteContent.about.bioParagraphs).toHaveLength(2);
    expect(siteContent.about.educationAndSkills.rows.map((r) => r.label)).toEqual([
      'LANGUAGES',
      'FRONTEND',
      'BACKEND',
      'MOBILE',
      'DESIGN & CREATIVE',
      'CLOUD & TOOLS',
    ]);
    expect(siteContent.about.howIBuild.items.map((i) => i.number)).toEqual([
      '01',
      '02',
      '03',
      '04',
    ]);
    expect(siteContent.about.quoteCard.quote).toBe(
      '"SHIP THE FEATURE, THEN WRITE THE TEST THAT PROVES IT CAN\'T SILENTLY BREAK."',
    );
    expect(siteContent.about.quoteCard.author).toBe('— Lochana Shashindra');

    // R7: Contact
    expect(siteContent.contact.email).toBe('shashindralochana@gmail.com');
    expect(siteContent.contact.socials.map((s) => s.label)).toEqual([
      'GitHub (@Shashindra46)',
      'LinkedIn (Lochana Shashindra)',
      'Download CV (PDF)',
    ]);
    expect(siteContent.contact.calloutTop).toBe('SHIP IT');
    expect(siteContent.contact.calloutAccent).toBe('FOR REAL.');
  });
});

describe('Tier 5: Adversarial Unit Hardening', () => {
  it('T5.U1: copyTextWithFallback handles Clipboard API success, execCommand fallback, double-failure, and absent globals honestly', async () => {
    const origNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const origDocDesc = Object.getOwnPropertyDescriptor(globalThis, 'document');

    const restoreGlobals = () => {
      if (origNavDesc) {
        Object.defineProperty(globalThis, 'navigator', origNavDesc);
      } else {
        Reflect.deleteProperty(globalThis, 'navigator');
      }
      if (origDocDesc) {
        Object.defineProperty(globalThis, 'document', origDocDesc);
      } else {
        Reflect.deleteProperty(globalThis, 'document');
      }
    };

    const makeMockDocument = (execImpl: () => boolean) => {
      const appended: unknown[] = [];
      return {
        body: {
          appendChild: (node: unknown) => appended.push(node),
          removeChild: (node: unknown) => {
            const idx = appended.indexOf(node);
            if (idx >= 0) appended.splice(idx, 1);
          },
        },
        createElement: () => ({
          value: '',
          style: {} as Record<string, string>,
          setAttribute: () => {},
          select: () => {},
        }),
        execCommand: execImpl,
      };
    };

    try {
      // Case A: navigator.clipboard.writeText resolves -> true
      let written = '';
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          clipboard: {
            writeText: async (txt: string) => {
              written = txt;
            },
          },
        },
      });
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: makeMockDocument(() => false),
      });
      expect(await copyTextWithFallback('shashindra.dev@gmail.com')).toBe(true);
      expect(written).toBe('shashindra.dev@gmail.com');

      // Case B: writeText rejects, execCommand('copy') returns true -> true
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          clipboard: {
            writeText: async () => {
              throw new Error('NotAllowedError');
            },
          },
        },
      });
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: makeMockDocument(() => true),
      });
      expect(await copyTextWithFallback('shashindra.dev@gmail.com')).toBe(true);

      // Case C1: writeText rejects AND execCommand('copy') returns false -> false
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: makeMockDocument(() => false),
      });
      expect(await copyTextWithFallback('shashindra.dev@gmail.com')).toBe(false);

      // Case C2: writeText rejects AND execCommand('copy') throws -> false
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: makeMockDocument(() => {
          throw new Error('execCommand blocked');
        }),
      });
      expect(await copyTextWithFallback('shashindra.dev@gmail.com')).toBe(false);

      // Case D: Both navigator and document absent -> false
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: undefined,
      });
      expect(await copyTextWithFallback('shashindra.dev@gmail.com')).toBe(false);
    } finally {
      restoreGlobals();
    }
  });

  it('T5.U2: stepMultiplayerEngine keeps all 22 cursors finite and clamped across mid-flight viewport resize and NaN caret', () => {
    const cursors = createMultiplayerCursors(1440, 900);
    const desktopRect: RectBox = {
      left: 1100,
      top: 700,
      right: 1380,
      bottom: 750,
      width: 280,
      height: 50,
    };
    const mobileRect: RectBox = {
      left: 24,
      top: 120,
      right: 340,
      bottom: 170,
      width: 316,
      height: 50,
    };

    let activeRect = desktopRect;
    let caret: { x: number; y: number } | null = { x: 1150, y: 720 };

    const claimEv = stepMultiplayerEngine(cursors, {
      nowMs: 16,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: 1350, y: 820, active: true },
      claimQueue: [{ id: 't5-el', rect: activeRect, priority: 10 }],
      getElementRect: (id) => (id === 't5-el' ? activeRect : null),
      getCaretPos: (id) => (id === 't5-el' ? caret : null),
      isElementDone: () => false,
    });
    expect(claimEv.claimed).toHaveLength(1);
    const agentId = claimEv.claimed[0].agent.id;

    // Step partway through CLAIM, then shrink viewport to 375x812 mid-flight
    stepMultiplayerEngine(cursors, {
      nowMs: 80,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: 1350, y: 820, active: true },
      claimQueue: [],
      getElementRect: (id) => (id === 't5-el' ? activeRect : null),
      getCaretPos: (id) => (id === 't5-el' ? caret : null),
      isElementDone: () => false,
    });

    activeRect = mobileRect;
    for (let i = 0; i < 30; i++) {
      stepMultiplayerEngine(cursors, {
        nowMs: 100 + i * 16.67,
        dtMs: 16.67,
        viewport: { width: 375, height: 812 },
        mouse: { x: 360, y: 800, active: true },
        claimQueue: [],
        getElementRect: (id) => (id === 't5-el' ? activeRect : null),
        getCaretPos: (id) => (id === 't5-el' ? caret : null),
        isElementDone: () => false,
      });

      for (const c of cursors) {
        expect(Number.isFinite(c.x)).toBe(true);
        expect(Number.isFinite(c.y)).toBe(true);
        const minPad = c.mode === 'IDLE_ORBIT' ? 12 : 4;
        const maxPad = c.mode === 'IDLE_ORBIT' ? 28 : 24;
        expect(c.x).toBeGreaterThanOrEqual(minPad);
        expect(c.x).toBeLessThanOrEqual(375 - maxPad);
        expect(c.y).toBeGreaterThanOrEqual(minPad);
        expect(c.y).toBeLessThanOrEqual(812 - maxPad);
      }
    }

    expect(cursors[agentId].mode).toBe('TYPING');

    // Feed NaN caret while expanding back to 1440x900
    caret = { x: Number.NaN, y: Number.NaN };
    activeRect = desktopRect;
    stepMultiplayerEngine(cursors, {
      nowMs: 700,
      dtMs: 16.67,
      viewport: { width: 1440, height: 900 },
      mouse: { x: Number.NaN, y: Number.NaN, active: true },
      claimQueue: [],
      getElementRect: (id) => (id === 't5-el' ? activeRect : null),
      getCaretPos: (id) => (id === 't5-el' ? caret : null),
      isElementDone: () => false,
    });

    for (const c of cursors) {
      expect(Number.isFinite(c.x)).toBe(true);
      expect(Number.isFinite(c.y)).toBe(true);
      const minPad = c.mode === 'IDLE_ORBIT' ? 12 : 4;
      const maxPad = c.mode === 'IDLE_ORBIT' ? 28 : 24;
      expect(c.x).toBeGreaterThanOrEqual(minPad);
      expect(c.x).toBeLessThanOrEqual(1440 - maxPad);
      expect(c.y).toBeGreaterThanOrEqual(minPad);
      expect(c.y).toBeLessThanOrEqual(900 - maxPad);
    }
  });

  it('T5.U3: createAgentStore handles adversarial dock, reduced-motion, and mid-typing unregister interleaving', () => {
    const store = createAgentStore();
    store.registerElement({
      id: 'adv-1',
      textLength: 14,
      priority: 5,
      el: null,
      getCaretPos: () => null,
    });
    store.registerElement({
      id: 'adv-2',
      textLength: 10,
      priority: 3,
      el: null,
      getCaretPos: () => null,
    });

    store.claimElement('adv-1', AGENTS[0]);
    expect(store.getElementSnapshot('adv-1').status).toBe('claiming');
    store.arriveElement('adv-1');
    expect(store.getElementSnapshot('adv-1').status).toBe('typing');

    store.pause();
    expect(store.getSnapshot().paused).toBe(true);

    // Stop clears paused and reveals all
    store.stop();
    expect(store.getSnapshot().stopped).toBe(true);
    expect(store.getSnapshot().paused).toBe(false);
    expect(store.getElementSnapshot('adv-1').status).toBe('done');
    expect(store.getElementSnapshot('adv-2').status).toBe('done');

    // toggleAgents while stopped -> agentsEnabled=false
    store.toggleAgents();
    expect(store.getSnapshot().agentsEnabled).toBe(false);
    expect(store.getSnapshot().stopped).toBe(true);

    // start restores agentsEnabled=true, stopped=false, replayNonce++
    const prevNonce = store.getSnapshot().replayNonce;
    store.start();
    expect(store.getSnapshot().agentsEnabled).toBe(true);
    expect(store.getSnapshot().stopped).toBe(false);
    expect(store.getSnapshot().replayNonce).toBe(prevNonce + 1);
    expect(store.getElementSnapshot('adv-1').status).toBe('pending');

    // Reduced motion reveals all immediately
    store.setPrefersReducedMotion(true);
    expect(store.getSnapshot().prefersReducedMotion).toBe(true);
    expect(store.getElementSnapshot('adv-1').status).toBe('done');
    expect(store.getElementSnapshot('adv-2').status).toBe('done');

    // Restore reduced motion, replay, claim & arrive, then unregister mid-typing
    store.setPrefersReducedMotion(false);
    store.replay();
    store.claimElement('adv-1', AGENTS[1]);
    store.arriveElement('adv-1');
    expect(store.getElementSnapshot('adv-1').status).toBe('typing');

    store.unregisterElement('adv-1');
    expect(store.getSnapshot().totalCount).toBe(1);
    expect(store.isElementDone('adv-1')).toBe(true);

    store.dispose();
  });

  it('T5.U4: dead export easeInOutCubic is removed from src/lib/agentEngine.ts', () => {
    expect('easeInOutCubic' in agentEngineModule).toBe(false);
  });
});
