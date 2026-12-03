import { expect, type ConsoleMessage, type Locator, type Page, type Response } from '@playwright/test';

export const EXPECTED_CURSOR_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#F97316',
  '#8B5CF6',
  '#06B6D4',
  '#EC4899',
] as const;

export const EXPECTED_CURSOR_ROLES = [
  'Typewriter',
  'Copy',
  'Typesetter',
  'Designer',
  'Architect',
  'Motion',
] as const;

export const SECTION_IDS = [
  'home',
  'work',
  'stack',
  'track-record',
  'about',
  'contact',
] as const;

export const LEGACY_FORBIDDEN_SELECTORS = [
  '#boot-screen',
  '[data-testid="boot-screen"]',
  '[data-testid="custom-cursor"]',
  '#custom-cursor',
  '#projects',
  '#draft-to-live',
  '#journey',
  '#tools',
  '#footer',
  'footer',
  '[data-testid="project-filter-tab"]',
  '[data-testid="project-modal"]',
  '[data-testid="built-live-play-btn"]',
  '[data-testid="build-blueprint"]',
  '[data-build-id]',
] as const;

export const STACK_LABELS = [
  'Flutter',
  'TypeScript',
  'React',
  'Node.js',
  'Express',
  'MongoDB',
  'Tailwind CSS',
  'Photoshop',
  'Illustrator',
  'GitHub',
] as const;

export const PLACEHOLDER_REGEX =
  /\[(?:your[-_ ]?(?:name|role|email)[^\]]*|email|placeholder[^\]]*|link:[^\]]*|todo[^\]]*|tbd[^\]]*)\]/i;

export interface ErrorCollector {
  consoleErrors: string[];
  pageErrors: string[];
  failedResponses: string[];
  assertClean: () => void;
}

export function attachErrorCollectors(page: Page): ErrorCollector {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on('console', (msg: ConsoleMessage) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err: Error) => {
    pageErrors.push(String(err));
  });
  page.on('response', (res: Response) => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    consoleErrors,
    pageErrors,
    failedResponses,
    assertClean: () => {
      expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([]);
      expect(failedResponses, `Failed HTTP responses: ${failedResponses.join('; ')}`).toEqual([]);
    },
  };
}

export function getNavbar(page: Page): Locator {
  return page.locator('#navbar, [data-testid="navbar"]').first();
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function revealAllWithStop(page: Page): Promise<void> {
  const stopBtn = page.getByTestId('dock-stop-start');
  await expect(stopBtn).toBeVisible();
  const label = (await stopBtn.innerText()).trim();
  if (/^stop$/i.test(label)) {
    await stopBtn.click();
    await page.mouse.move(0, 0);
  }
  await expect(
    page.locator('[data-agent-text="true"]:not([data-agent-status="done"])'),
  ).toHaveCount(0);
}

export async function scrollSectionIntoViewStepwise(
  page: Page,
  sectionSelector: string,
): Promise<void> {
  const bounds = await page.evaluate((selector) => {
    const el = document.querySelector(selector);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const docTop = rect.top + window.scrollY;
    const docBottom = rect.bottom + window.scrollY;
    return { docTop, docBottom, vh, maxScroll };
  }, sectionSelector);

  if (!bounds) {
    throw new Error(`Section not found: ${sectionSelector}`);
  }

  const startY = Math.min(Math.max(0, Math.floor(bounds.docTop)), bounds.maxScroll);
  const endY = Math.min(
    Math.max(startY, Math.ceil(bounds.docBottom - bounds.vh)),
    bounds.maxScroll,
  );
  const step = Math.max(200, Math.floor(bounds.vh * 0.65));

  const positions: number[] = [];
  for (let y = startY; y < endY; y += step) {
    positions.push(y);
  }
  positions.push(endY);

  for (const y of positions) {
    await page.evaluate(
      (targetY) =>
        new Promise<void>((resolve) => {
          window.scrollTo({ top: targetY, behavior: 'instant' });
          window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
        }),
      y,
    );
  }
}

export async function scrollThroughAllSections(page: Page): Promise<void> {
  for (const id of SECTION_IDS) {
    await scrollSectionIntoViewStepwise(page, `#${id}`);
  }
}

export async function waitForSectionAgentTextsDone(
  page: Page,
  sectionSelector: string,
  timeout = 25_000,
): Promise<void> {
  await expect
    .poll(
      async () =>
        page
          .locator(`${sectionSelector} [data-agent-text="true"]:not([data-agent-status="done"])`)
          .count(),
      { timeout },
    )
    .toBe(0);
}

export interface FigmaBoxAudit {
  boxWidth: number;
  boxHeight: number;
  borderTopWidth: string;
  borderLeftWidth: string;
  handles: Array<{ width: number; height: number; bg: string }>;
  pillText: string;
  pillWidth: number;
  pillHeight: number;
}

export async function captureActiveFigmaBox(page: Page): Promise<FigmaBoxAudit> {
  const readAtomic = () =>
    page.evaluate((): FigmaBoxAudit | null => {
      const boxes = Array.from(document.querySelectorAll('[data-agent-box="true"]'));
      for (const box of boxes) {
        const rect = box.getBoundingClientRect();
        const cs = window.getComputedStyle(box);
        const handles = Array.from(box.querySelectorAll('[data-agent-handle="true"]')).map((h) => {
          const hcs = window.getComputedStyle(h);
          const hr = h.getBoundingClientRect();
          return {
            width: Math.round(hr.width),
            height: Math.round(hr.height),
            bg: hcs.backgroundColor,
          };
        });
        const pill = box.querySelector('[data-agent-pill="true"]');
        const pillRect = pill ? pill.getBoundingClientRect() : null;
        if (rect.width > 0 && rect.height > 0 && handles.length === 4 && pill && pillRect) {
          return {
            boxWidth: rect.width,
            boxHeight: rect.height,
            borderTopWidth: cs.borderTopWidth,
            borderLeftWidth: cs.borderLeftWidth,
            handles,
            pillText: (pill.textContent ?? '').trim(),
            pillWidth: pillRect.width,
            pillHeight: pillRect.height,
          };
        }
      }
      return null;
    });

  let captured = await readAtomic();
  if (captured) {
    return captured;
  }

  const replayBtn = page.getByTestId('dock-replay');
  const pauseBtn = page.getByTestId('dock-pause');

  // If Hero finished before inspection, replay and atomically capture (pausing briefly if needed)
  await expect
    .poll(
      async () => {
        captured = await readAtomic();
        if (captured) return true;

        const pauseLabel = (await pauseBtn.innerText()).trim();
        if (/▶/.test(pauseLabel)) {
          await pauseBtn.click();
        }
        await replayBtn.click();
        captured = await readAtomic();
        if (captured) return true;

        // Wait briefly for a box to attach, then pause to prevent instant unmount
        await page
          .locator('[data-agent-box="true"]')
          .first()
          .waitFor({ state: 'attached', timeout: 1500 })
          .catch(() => {});
        const curLabel = (await pauseBtn.innerText()).trim();
        if (!/▶/.test(curLabel)) {
          await pauseBtn.click();
        }
        captured = await readAtomic();
        return captured !== null;
      },
      { timeout: 8000 },
    )
    .toBe(true);

  const finalLabel = (await pauseBtn.innerText()).trim();
  if (/▶/.test(finalLabel)) {
    await pauseBtn.click();
  }

  return captured!;
}

export interface CursorPoint {
  x: number;
  y: number;
  visible: boolean;
}

export async function getCursorPositions(page: Page): Promise<CursorPoint[]> {
  return page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('[data-agent-cursor="true"]'));
    return nodes.map((el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      const visible =
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        parseFloat(style.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0;
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        visible,
      };
    });
  });
}

export function computeCentroid(points: CursorPoint[]): { x: number; y: number } {
  const visible = points.filter((p) => p.visible);
  const source = visible.length > 0 ? visible : points;
  if (source.length === 0) return { x: 0, y: 0 };
  const sum = source.reduce(
    (acc, pt) => ({ x: acc.x + pt.x, y: acc.y + pt.y }),
    { x: 0, y: 0 },
  );
  return { x: sum.x / source.length, y: sum.y / source.length };
}

export function isRgbMatch(actual: string, r: number, g: number, b: number): boolean {
  const normalized = actual.replace(/\s+/g, '').toLowerCase();
  return normalized === `rgb(${r},${g},${b})` || normalized === `rgba(${r},${g},${b},1)`;
}
