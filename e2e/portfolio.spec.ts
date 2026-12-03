import { expect, test } from '@playwright/test';
import {
  EXPECTED_CURSOR_COLORS,
  EXPECTED_CURSOR_ROLES,
  LEGACY_FORBIDDEN_SELECTORS,
  PLACEHOLDER_REGEX,
  SECTION_IDS,
  STACK_LABELS,
  attachErrorCollectors,
  captureActiveFigmaBox,
  computeCentroid,
  escapeRegExp,
  getCursorPositions,
  getNavbar,
  isRgbMatch,
  revealAllWithStop,
  scrollSectionIntoViewStepwise,
  scrollThroughAllSections,
  waitForSectionAgentTextsDone,
} from './helpers';

test.describe('Tier 1: Feature Coverage (F1–F8)', () => {
  test('T1.F1: Visual system, bundled fonts, clean 7-section shell, zero legacy IDs & floating pill navbar', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);

      // Clean shell: valid title without placeholders
      const title = await page.title();
      expect(title).toMatch(/Lochana/i);
      expect(title).not.toMatch(PLACEHOLDER_REGEX);

      // Exact 6 <section> elements in the entire document AND inside <main> in vertical order + navbar + dock
      const navbar = getNavbar(page);
      await expect(navbar).toBeVisible();
      await expect(page.getByTestId('agent-dock')).toBeVisible();

      const sectionAudit = await page.evaluate(() => ({
        allSections: Array.from(document.querySelectorAll('section')).map((s) => s.id),
        mainSections: Array.from(document.querySelectorAll('main > section')).map((s) => s.id),
      }));
      expect(sectionAudit.allSections).toHaveLength(6);
      expect(sectionAudit.allSections).toEqual([...SECTION_IDS]);
      expect(sectionAudit.mainSections).toEqual([...SECTION_IDS]);

      // Zero legacy selectors/elements
      for (const legacySel of LEGACY_FORBIDDEN_SELECTORS) {
        await expect(
          page.locator(legacySel),
          `Forbidden legacy selector present: ${legacySel}`,
        ).toHaveCount(0);
      }

      // Verify solid #E6321E STOP button color at rest before hovering/clicking it
      const stopBtnBg = await page
        .getByTestId('dock-stop-start')
        .evaluate((el) => window.getComputedStyle(el).backgroundColor);
      expect(isRgbMatch(stopBtnBg, 230, 50, 30)).toBe(true);

      // Reveal all content cleanly before checking fonts & card styles
      await revealAllWithStop(page);
      await scrollThroughAllSections(page);

      // Bundled fonts loaded (Anton, Inter, JetBrains Mono) + applied to body & mono elements
      const fontAudit = await page.evaluate(async () => {
        await document.fonts.ready;
        const loaded: string[] = [];
        document.fonts.forEach((face) => {
          if (face.status === 'loaded') {
            loaded.push(face.family.replace(/['"]/g, ''));
          }
        });
        const bodyFont = window.getComputedStyle(document.body).fontFamily.replace(/['"]/g, '');
        const dockStatus = document.querySelector('[data-testid="dock-status"]');
        const dockFont = dockStatus
          ? window.getComputedStyle(dockStatus).fontFamily.replace(/['"]/g, '')
          : '';
        return { loaded, bodyFont, dockFont };
      });
      expect(fontAudit.loaded.some((f) => /anton/i.test(f))).toBe(true);
      expect(fontAudit.loaded.some((f) => /inter/i.test(f))).toBe(true);
      expect(fontAudit.loaded.some((f) => /jetbrains\s*mono/i.test(f))).toBe(true);
      expect(fontAudit.bodyFont.toLowerCase()).toContain('inter');
      expect(fontAudit.dockFont.toLowerCase()).toMatch(/jetbrains\s*mono/);

      // Color tokens: #000000 canvas, #0A0A0C card + 1px #1C1C21 border
      const bodyBg = await page.evaluate(() => window.getComputedStyle(document.body).backgroundColor);
      expect(isRgbMatch(bodyBg, 0, 0, 0)).toBe(true);

      const workCardStyle = await page.evaluate(() => {
        const work = document.querySelector('#work');
        if (!work) return null;
        const candidates = Array.from(work.querySelectorAll('*')).filter((el) => {
          const cs = window.getComputedStyle(el);
          return cs.backgroundColor === 'rgb(10, 10, 12)';
        });
        if (candidates.length === 0) return null;
        const cs = window.getComputedStyle(candidates[0]);
        return {
          count: candidates.length,
          bg: cs.backgroundColor,
          borderColor: cs.borderTopColor,
          borderWidth: cs.borderTopWidth,
        };
      });
      expect(workCardStyle).not.toBeNull();
      expect(workCardStyle!.count).toBeGreaterThanOrEqual(4);
      expect(isRgbMatch(workCardStyle!.bg, 10, 10, 12)).toBe(true);
      expect(isRgbMatch(workCardStyle!.borderColor, 28, 28, 33)).toBe(true);
      expect(workCardStyle!.borderWidth).toBe('1px');

      // Floating pill navbar geometry, S badge, and 4 navigation links
      const navMetrics = await navbar.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const cs = window.getComputedStyle(el);
        const links = Array.from(el.querySelectorAll('a')).map((a) => ({
          text: a.querySelector('.sr-only')?.textContent?.trim() ?? (a.textContent ?? '').trim(),
          href: a.getAttribute('href') ?? '',
        }));
        return {
          position: cs.position,
          borderRadius: parseFloat(cs.borderTopLeftRadius),
          centerX: rect.left + rect.width / 2,
          top: rect.top,
          links,
        };
      });
      expect(navMetrics.position).toBe('fixed');
      expect(navMetrics.borderRadius).toBeGreaterThanOrEqual(999);
      expect(Math.abs(navMetrics.centerX - 720)).toBeLessThanOrEqual(24);
      expect(navMetrics.top).toBeLessThanOrEqual(40);

      await expect(navbar).toContainText('LP');
      const expectedNavLinks = [
        { label: 'Home', href: '#home' },
        { label: 'Work', href: '#work' },
        { label: 'About', href: '#about' },
        { label: 'Contact', href: '#contact' },
      ];
      for (const item of expectedNavLinks) {
        const found = navMetrics.links.find(
          (l) => l.text.toLowerCase() === item.label.toLowerCase() && l.href === item.href,
        );
        expect(found, `Missing navbar link ${item.label} -> ${item.href}`).toBeDefined();
      }

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F2: Hero (#home) PORTFOLIO backdrop, /me.png portrait, identity copy, HIRE ME CTA & stacked metrics', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const hero = page.locator('#home');
      await expect(hero).toBeVisible();

      // Backdrop PORTFOLIO in #E6321E spanning hero width & sitting behind/overlapping /me.png
      const backdropInfo = await hero.evaluate((section) => {
        const isVis = (el: Element) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            !el.classList.contains('sr-only') &&
            cs.display !== 'none' &&
            cs.visibility !== 'hidden' &&
            parseFloat(cs.opacity) > 0 &&
            r.width > 2 &&
            r.height > 2
          );
        };
        const els = Array.from(section.querySelectorAll('*')).filter(
          (el) =>
            (el.textContent ?? '').trim().toUpperCase() === 'PORTFOLIO' &&
            el.children.length === 0 &&
            isVis(el),
        );
        const portrait = section.querySelector('img[src*="portrait"]');
        if (els.length === 0 || !portrait) return null;
        const target = els[0];
        const cs = window.getComputedStyle(target);
        const rect = target.getBoundingClientRect();
        const pRect = portrait.getBoundingClientRect();

        const overlapX = Math.min(rect.right, pRect.right) - Math.max(rect.left, pRect.left);
        const overlapY = Math.min(rect.bottom, pRect.bottom) - Math.max(rect.top, pRect.top);
        let backdropInFront = false;
        if (overlapX > 0 && overlapY > 0) {
          const cx = (Math.max(rect.left, pRect.left) + Math.min(rect.right, pRect.right)) / 2;
          const cy = (Math.max(rect.top, pRect.top) + Math.min(rect.bottom, pRect.bottom)) / 2;
          const stack = document.elementsFromPoint(cx, cy);
          const idxB = stack.indexOf(target);
          const idxP = stack.indexOf(portrait);
          if (idxB !== -1 && idxP !== -1 && idxB < idxP) {
            backdropInFront = true;
          }
        }
        return {
          color: cs.color,
          fontFamily: cs.fontFamily,
          fontSize: parseFloat(cs.fontSize),
          width: rect.width,
          textTransform: cs.textTransform,
          innerText: (target as HTMLElement).innerText.trim(),
          overlapsPortrait: overlapX > 0 && overlapY > 0,
          backdropInFront,
        };
      });
      expect(backdropInfo).not.toBeNull();
      expect(isRgbMatch(backdropInfo!.color, 230, 50, 30)).toBe(true);
      expect(backdropInfo!.fontFamily.toLowerCase()).toContain('anton');
      expect(backdropInfo!.fontSize).toBeGreaterThanOrEqual(96);
      expect(backdropInfo!.width).toBeGreaterThanOrEqual(600);
      expect(backdropInfo!.overlapsPortrait).toBe(true);
      expect(backdropInfo!.backdropInFront).toBe(false);
      expect(
        backdropInfo!.innerText === 'PORTFOLIO' || backdropInfo!.textTransform === 'uppercase',
      ).toBe(true);

      // Cutout portrait loaded cleanly, no legacy CUTOUT // or blue wireframe border
      const portrait = hero.locator('img[src*="portrait"]').first();
      await expect(portrait).toBeVisible();
      const imgMeta = await portrait.evaluate((img: HTMLImageElement) => ({
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      }));
      expect(imgMeta.complete).toBe(true);
      expect(imgMeta.naturalWidth).toBeGreaterThan(0);
      expect(imgMeta.naturalHeight).toBeGreaterThan(0);

      const heroText = await hero.innerText();
      expect(heroText).not.toMatch(/CUTOUT\s*\/\//i);
      const hasLegacyBlueBorder = await hero.evaluate((section) =>
        Array.from(section.querySelectorAll('*')).some((el) => {
          const cs = window.getComputedStyle(el);
          return cs.borderTopColor === 'rgb(59, 130, 246)' && parseFloat(cs.borderTopWidth) >= 1;
        }),
      );
      expect(hasLegacyBlueBorder).toBe(false);

      // Left column identity copy, multi-line bio & status bar (case-insensitive for CSS uppercase)
      await expect(hero).toContainText(/Hello, I'm/i);
      await expect(hero).toContainText(/LOCHANA SHASHINDRA PUNCHIHEWA\./i);
      await expect(hero).toContainText(/FULL-STACK & MOBILE DEVELOPER/i);
      await expect(hero).toContainText(/GALLE, SRI LANKA/i);
      await expect(hero).toContainText(/SEEKING SE INTERNSHIP/i);

      const bioText = await hero.evaluate((section) => {
        const isVis = (el: Element) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            !el.classList.contains('sr-only') &&
            cs.display !== 'none' &&
            cs.visibility !== 'hidden' &&
            parseFloat(cs.opacity) > 0 &&
            r.width > 2 &&
            r.height > 2
          );
        };
        const known = new Set([
          'PORTFOLIO',
          "HELLO, I'M",
          'LOCHANA SHASHINDRA PUNCHIHEWA.',
          'FULL-STACK & MOBILE DEVELOPER • GRAPHIC DESIGNER',
          'HIRE ME',
          'HIRE ME →',
          'DOWNLOAD CV ↓',
          '2ND',
          '06',
          '04',
          'INNOVISION 2026',
          'CODE LANGUAGES',
          'SHIPPED SYSTEMS',
        ]);
        const candidates = Array.from(section.querySelectorAll('p, [data-agent-text="true"]'))
          .filter((el) => isVis(el))
          .map((el) => (el as HTMLElement).innerText.trim())
          .filter(
            (t) =>
              t.length >= 20 &&
              !known.has(t.toUpperCase()) &&
              !/GALLE, SRI LANKA/i.test(t) &&
              !/SEEKING SE INTERNSHIP/i.test(t),
          );
        return candidates[0] ?? '';
      });
      expect(bioText.length).toBeGreaterThanOrEqual(20);
      expect(bioText).not.toMatch(PLACEHOLDER_REGEX);

      // Right column stacked crimson metrics: 2ND, 06, 04
      await expect(hero).toContainText(/INNOVISION 2026/i);
      await expect(hero).toContainText(/CODE LANGUAGES/i);
      await expect(hero).toContainText(/SHIPPED SYSTEMS/i);

      const metricOrder = await hero.evaluate((section) => {
        const isVis = (el: Element) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            !el.classList.contains('sr-only') &&
            cs.display !== 'none' &&
            cs.visibility !== 'hidden' &&
            parseFloat(cs.opacity) > 0 &&
            r.width > 2 &&
            r.height > 2
          );
        };
        const findLeaf = (txt: string) =>
          Array.from(section.querySelectorAll('*')).find(
            (el) =>
              (el.textContent ?? '').trim().toUpperCase() === txt.toUpperCase() &&
              el.children.length === 0 &&
              isVis(el),
          );
        const m1 = findLeaf('2ND');
        const m2 = findLeaf('06');
        const m3 = findLeaf('04');
        if (!m1 || !m2 || !m3) return null;
        return {
          y1: m1.getBoundingClientRect().top,
          c1: window.getComputedStyle(m1).color,
          y2: m2.getBoundingClientRect().top,
          c2: window.getComputedStyle(m2).color,
          y3: m3.getBoundingClientRect().top,
          c3: window.getComputedStyle(m3).color,
        };
      });
      expect(metricOrder).not.toBeNull();
      expect(metricOrder!.y1).toBeLessThan(metricOrder!.y2);
      expect(metricOrder!.y2).toBeLessThan(metricOrder!.y3);
      expect(isRgbMatch(metricOrder!.c1, 230, 50, 30)).toBe(true);
      expect(isRgbMatch(metricOrder!.c2, 230, 50, 30)).toBe(true);
      expect(isRgbMatch(metricOrder!.c3, 230, 50, 30)).toBe(true);

      // HIRE ME CTA styling & click navigation to #contact
      const hireBtn = hero.locator('a, button').filter({ hasText: /HIRE ME/i }).first();
      await expect(hireBtn).toBeVisible();
      const hireStyle = await hireBtn.evaluate((el) => {
        const cs = window.getComputedStyle(el);
        return {
          bg: cs.backgroundColor,
          radius: parseFloat(cs.borderTopLeftRadius),
        };
      });
      expect(isRgbMatch(hireStyle.bg, 230, 50, 30)).toBe(true);
      expect(hireStyle.radius).toBeLessThan(24);

      await hireBtn.click();
      await expect(page.locator('#contact')).toBeInViewport({ timeout: 5000 });

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F3: Selected Work (#work) header, counters, 2x2 grid & 4 project cards', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const work = page.locator('#work');
      await work.scrollIntoViewIfNeeded();

      await expect(work).toContainText(/SELECTED WORK/i);
      await expect(work).toContainText(/WORK THAT/i);
      await expect(work).toContainText(/SHIPS\./i);
      await expect(work).toContainText('04.');
      await expect(work).toContainText('02.');
      await expect(work).toContainText('2ND.');

      // Inspect the 4 #0A0A0C project cards in 2x2 grid
      const cardsInfo = await work.evaluate(() => {
        const isVis = (el: Element) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            !el.classList.contains('sr-only') &&
            cs.display !== 'none' &&
            cs.visibility !== 'hidden' &&
            parseFloat(cs.opacity) > 0 &&
            r.width > 2 &&
            r.height > 2
          );
        };
        const specs = [
          { idx: '01', title: 'TAXIGO' },
          { idx: '02', title: 'STUDENT-LMS' },
          { idx: '03', title: 'AERONEXUS' },
          { idx: '04', title: 'GRAPHIC & BRAND DESIGN' },
        ];
        const cards = specs.map(({ idx, title }) => {
          const all = Array.from(document.querySelectorAll('#work *'));
          const cardEl = all.find((el) => {
            const cs = window.getComputedStyle(el);
            return (
              cs.backgroundColor === 'rgb(10, 10, 12)' &&
              (el.textContent ?? '').toUpperCase().includes(title)
            );
          });
          if (!cardEl) return null;
          const rect = cardEl.getBoundingClientRect();
          const cs = window.getComputedStyle(cardEl);
          const bullets = cardEl.querySelectorAll('li').length;
          const links = Array.from(cardEl.querySelectorAll('a')).map((a) => ({
            text: (a.textContent ?? '').trim(),
            href: a.getAttribute('href') ?? '',
          }));
          const indexEl = Array.from(cardEl.querySelectorAll('*')).find(
            (el) => (el.textContent ?? '').trim() === idx && el.children.length === 0 && isVis(el),
          );
          const indexColor = indexEl ? window.getComputedStyle(indexEl).color : '';
          const metaMono = Array.from(cardEl.querySelectorAll('*')).some((el) => {
            if (el.children.length > 0 || !isVis(el)) return false;
            const txt = (el.textContent ?? '').trim();
            if (!/\b20\d{2}\b/.test(txt)) return false;
            const ff = window.getComputedStyle(el).fontFamily.replace(/['"]/g, '').toLowerCase();
            return /jetbrains\s*mono|mono/.test(ff);
          });
          return {
            title,
            top: rect.top,
            left: rect.left,
            borderColor: cs.borderTopColor,
            borderWidth: cs.borderTopWidth,
            bullets,
            links,
            indexColor,
            metaMono,
            text: (cardEl.textContent ?? '').trim(),
          };
        });
        return cards;
      });

      expect(cardsInfo.every((c) => c !== null)).toBe(true);
      const [c1, c2, c3, c4] = cardsInfo as NonNullable<(typeof cardsInfo)[number]>[];

      // 2x2 grid geometry on desktop 1440x900
      expect(Math.abs(c1.top - c2.top)).toBeLessThanOrEqual(12);
      expect(Math.abs(c3.top - c4.top)).toBeLessThanOrEqual(12);
      expect(c3.top).toBeGreaterThan(c1.top + 80);
      expect(c2.left).toBeGreaterThan(c1.left + 100);
      expect(c4.left).toBeGreaterThan(c3.left + 100);

      // Card styling, indices, domain keywords, bullets >= 3, and non-placeholder links
      expect(c1.text).toMatch(/01/);
      expect(c1.text).toMatch(/Flutter/i);
      expect(c1.text).toMatch(/Supabase/i);
      expect(c1.text).toMatch(/Google Maps/i);

      expect(c2.text).toMatch(/02/);
      expect(c2.text).toMatch(/Node\.?js/i);
      expect(c2.text).toMatch(/Express/i);
      expect(c2.text).toMatch(/MongoDB/i);
      expect(c2.text).toMatch(/JWT/i);

      expect(c3.text).toMatch(/03/);
      expect(c3.text).toMatch(/Leaflet/i);
      expect(c3.text).toMatch(/OpenSky/i);
      expect(c3.text).toMatch(/PNR/i);

      expect(c4.text).toMatch(/04/);
      expect(c4.text).toMatch(/Photoshop/i);
      expect(c4.text).toMatch(/Illustrator/i);
      expect(c4.text).toMatch(/Canva/i);
      expect(c4.text).toMatch(/Brand Identity/i);

      for (const card of [c1, c2, c3, c4]) {
        expect(isRgbMatch(card.borderColor, 28, 28, 33)).toBe(true);
        expect(card.borderWidth).toBe('1px');
        expect(isRgbMatch(card.indexColor, 230, 50, 30)).toBe(true);
        expect(card.metaMono).toBe(true);
        expect(card.bullets).toBeGreaterThanOrEqual(3);
        expect(card.links.length).toBeGreaterThanOrEqual(1);
        for (const link of card.links) {
          expect(link.href).not.toBe('');
          expect(link.href).not.toBe('#');
          expect(link.href).not.toMatch(PLACEHOLDER_REGEX);
          expect(link.href).toMatch(/^https?:\/\//i);
        }
        expect(card.links.some((l) => /CODE|PORTFOLIO/i.test(l.text))).toBe(true);
      }

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F4: Tech Stack Marquee (#stack) eyebrow, 10 labels, crimson dots, animation & overflow clip', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const stack = page.locator('#stack');
      await stack.scrollIntoViewIfNeeded();

      await expect(stack).toContainText(/STACK I SHIP WITH/i);
      for (const label of STACK_LABELS) {
        await expect(stack).toContainText(new RegExp(escapeRegExp(label), 'i'));
      }

      // Crimson dot separator + active marquee CSS animation + horizontal translation
      const marqueeAnim = await stack.evaluate((section) => {
        const els = Array.from(section.querySelectorAll('*'));
        const animatedEl = els.find((el) => {
          const cs = window.getComputedStyle(el);
          return cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.01;
        });
        const hasCrimsonDot = els.some((el) => {
          const cs = window.getComputedStyle(el);
          const txt = (el.textContent ?? '').trim();
          const isTextDot = (txt === '•' || txt === '·') && cs.color === 'rgb(230, 50, 30)';
          const isShapeDot =
            cs.backgroundColor === 'rgb(230, 50, 30)' &&
            parseFloat(cs.width) > 0 &&
            parseFloat(cs.width) <= 16;
          return isTextDot || isShapeDot;
        });
        return {
          hasAnimatedTrack: Boolean(animatedEl),
          animationName: animatedEl ? window.getComputedStyle(animatedEl).animationName : 'none',
          hasCrimsonDot,
          x1: animatedEl ? animatedEl.getBoundingClientRect().left : 0,
        };
      });

      expect(marqueeAnim.hasCrimsonDot).toBe(true);
      expect(marqueeAnim.hasAnimatedTrack).toBe(true);
      expect(marqueeAnim.animationName).not.toBe('none');

      // Intentional motion-sampling window to verify real horizontal marquee movement
      await page.waitForTimeout(300);
      const x2 = await stack.evaluate((section) => {
        const animatedEl = Array.from(section.querySelectorAll('*')).find((el) => {
          const cs = window.getComputedStyle(el);
          return cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.01;
        });
        return animatedEl ? animatedEl.getBoundingClientRect().left : 0;
      });
      expect(Math.abs(x2 - marqueeAnim.x1)).toBeGreaterThan(0.5);

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow).toBe(true);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F5: Track Record (#track-record) headline, 15+. stat & 4 #1C1C21 divider rows with crimson badges', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const tr = page.locator('#track-record');
      await tr.scrollIntoViewIfNeeded();

      await expect(tr).toContainText(/TRACK RECORD/i);
      await expect(tr).toContainText(/BUILT FAST\./i);
      await expect(tr).toContainText(/SHIPPED REAL\./i);
      await expect(tr).toContainText('2ND.');

      const expectedRows = [
        { role: 'SLIATE Innovision 2026 Winner', badge: '2ND PLACE' },
        { role: 'HND in Information Technology', badge: '2024–PRESENT' },
        { role: 'Full-Stack & Mobile Builder', badge: 'FLUTTER & JS' },
        { role: 'Graphic & Brand Design', badge: 'DESIGN SUITE' },
        { role: 'School Prefect & Open-Source', badge: 'GITHUB' },
      ];

      // Verify 2-line caption under 2ND. and all 4 divider rows with visible subtitles
      const trAudit = await tr.evaluate((section, rows) => {
        const isVis = (el: Element) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            !el.classList.contains('sr-only') &&
            cs.display !== 'none' &&
            cs.visibility !== 'hidden' &&
            parseFloat(cs.opacity) > 0 &&
            r.width > 2 &&
            r.height > 2
          );
        };

        const statEl = Array.from(section.querySelectorAll('*')).find(
          (el) => (el.textContent ?? '').trim() === '2ND.' && el.children.length === 0 && isVis(el),
        );
        const statY = statEl ? statEl.getBoundingClientRect().top : 0;
        const captionLeaf = Array.from(section.querySelectorAll('*'))
          .filter((el) => el.children.length === 0 && isVis(el))
          .map((el) => ({
            text: (el as HTMLElement).innerText.trim(),
            top: el.getBoundingClientRect().top,
            left: el.getBoundingClientRect().left,
          }))
          .find(
            (item) =>
              item.top > statY &&
              item.left < 720 &&
              item.text.length >= 15 &&
              !/^(TRACK RECORD|BUILT FAST\.|SHIPPED REAL\.|2ND\.)$/i.test(item.text),
          );

        const rowResults = rows.map((r) => {
          const roleEl = Array.from(section.querySelectorAll('*')).find(
            (el) =>
              (el.textContent ?? '').trim().toUpperCase() === r.role.toUpperCase() &&
              el.children.length === 0 &&
              isVis(el),
          );
          const badgeEl = Array.from(section.querySelectorAll('*')).find(
            (el) =>
              (el.textContent ?? '').trim().toUpperCase() === r.badge.toUpperCase() &&
              el.children.length === 0 &&
              isVis(el),
          );
          if (!roleEl || !badgeEl) return null;

          // Walk up from roleEl to find the row container containing both role & badge
          let rowContainer: Element | null = roleEl.parentElement;
          while (rowContainer && rowContainer !== section) {
            if ((rowContainer.textContent ?? '').toUpperCase().includes(r.badge.toUpperCase())) {
              break;
            }
            rowContainer = rowContainer.parentElement;
          }

          // Accept border-b on rowContainer OR its immediate wrapper/parent (if rowContainer is inner flex content)
          let borderBottomColor = '';
          let borderBottomWidth = '';
          const borderCandidates = [rowContainer, rowContainer?.parentElement].filter(
            (n): n is Element => Boolean(n && n !== section),
          );
          for (const candidate of borderCandidates) {
            const cs = window.getComputedStyle(candidate);
            if (cs.borderBottomWidth === '1px' && cs.borderBottomColor === 'rgb(28, 28, 33)') {
              borderBottomColor = cs.borderBottomColor;
              borderBottomWidth = cs.borderBottomWidth;
              break;
            }
          }

          // Collect visible leaf text inside rowContainer excluding role & badge (avoids sizer duplication)
          const visibleLeaves = Array.from(rowContainer ? rowContainer.querySelectorAll('*') : [])
            .filter((el) => el.children.length === 0 && isVis(el))
            .map((el) => (el as HTMLElement).innerText.trim())
            .filter(Boolean);
          const subtitleText = visibleLeaves
            .filter(
              (t) =>
                t.toUpperCase() !== r.role.toUpperCase() &&
                t.toUpperCase() !== r.badge.toUpperCase(),
            )
            .join(' ')
            .trim();

          const badgeCs = window.getComputedStyle(badgeEl);
          return {
            role: r.role,
            badge: r.badge,
            roleX: roleEl.getBoundingClientRect().left,
            badgeX: badgeEl.getBoundingClientRect().left,
            badgeColor: badgeCs.color,
            badgeUpper:
              (badgeEl as HTMLElement).innerText.trim() === r.badge ||
              badgeCs.textTransform === 'uppercase',
            borderBottomColor,
            borderBottomWidth,
            subtitleText,
          };
        });

        return {
          captionText: captionLeaf?.text ?? '',
          rowResults,
        };
      }, expectedRows);

      expect(trAudit.captionText.length).toBeGreaterThanOrEqual(15);
      expect(trAudit.captionText).not.toMatch(PLACEHOLDER_REGEX);

      expect(trAudit.rowResults.every((r) => r !== null)).toBe(true);
      for (const row of trAudit.rowResults as NonNullable<(typeof trAudit.rowResults)[number]>[]) {
        expect(row.badgeX).toBeGreaterThan(row.roleX);
        expect(isRgbMatch(row.badgeColor, 230, 50, 30)).toBe(true);
        expect(row.badgeUpper).toBe(true);
        expect(isRgbMatch(row.borderBottomColor, 28, 28, 33)).toBe(true);
        expect(row.borderBottomWidth).toBe('1px');
        expect(row.subtitleText.length).toBeGreaterThanOrEqual(10);
        expect(row.subtitleText).not.toMatch(PLACEHOLDER_REGEX);
      }

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F6: About (#about) header, side-by-side bio & 3-column Bento grid', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const about = page.locator('#about');
      await about.scrollIntoViewIfNeeded();

      await expect(about).toContainText(/ABOUT/i);
      await expect(about).toContainText(/NOT JUST CODE\./i);
      await expect(about).toContainText(/CODE THAT SHIPS\./i);

      // 3-Column Bento content checks (case-insensitive for CSS uppercase)
      await expect(about).toContainText(/EDUCATION & SKILLS/i);
      const skillKeys = ['LANGUAGES', 'FRONTEND', 'BACKEND', 'MOBILE', 'DESIGN & CREATIVE', 'CLOUD & TOOLS'] as const;
      for (const key of skillKeys) {
        await expect(about).toContainText(new RegExp(key, 'i'));
      }

      await expect(about).toContainText(/HOW I BUILD/i);
      for (const item of [
        '01',
        'Ship fast, test cleanly',
        '02',
        'Architecture first',
        '03',
        'Pixel-accurate UI',
        '04',
        'End-to-end ownership',
      ]) {
        await expect(about).toContainText(new RegExp(escapeRegExp(item), 'i'));
      }

      await expect(about).toContainText(
        /SHIP THE FEATURE, THEN WRITE THE TEST THAT PROVES IT CAN['’]T SILENTLY BREAK\./i,
      );
      await expect(about).toContainText(/[—-]\s*Lochana Shashindra/i);

      // Verify 2 bio paragraphs are side-by-side, 3 Bento columns sit left-to-right, and card styles/contents match spec
      const layoutInfo = await about.evaluate((section, keys) => {
        const isVis = (el: Element) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            !el.classList.contains('sr-only') &&
            cs.display !== 'none' &&
            cs.visibility !== 'hidden' &&
            parseFloat(cs.opacity) > 0 &&
            r.width > 2 &&
            r.height > 2
          );
        };

        const card1Title = Array.from(section.querySelectorAll('*')).find(
          (el) =>
            (el.textContent ?? '').trim().toUpperCase() === 'EDUCATION & SKILLS' &&
            el.children.length === 0 &&
            isVis(el),
        );
        const card2Title = Array.from(section.querySelectorAll('*')).find(
          (el) =>
            (el.textContent ?? '').trim().toUpperCase() === 'HOW I BUILD' &&
            el.children.length === 0 &&
            isVis(el),
        );

        const darkCards = Array.from(section.querySelectorAll('*')).filter((el) => {
          const cs = window.getComputedStyle(el);
          return cs.backgroundColor === 'rgb(10, 10, 12)' && isVis(el);
        });
        const col1Card = darkCards.find(
          (c) =>
            (c.textContent ?? '').toUpperCase().includes('EDUCATION & SKILLS') &&
            !(c.textContent ?? '').toUpperCase().includes('HOW I BUILD'),
        );
        const col2Card = darkCards.find(
          (c) =>
            (c.textContent ?? '').toUpperCase().includes('HOW I BUILD') &&
            !(c.textContent ?? '').toUpperCase().includes('EDUCATION & SKILLS'),
        );

        const quoteCard = Array.from(section.querySelectorAll('*')).find((el) => {
          const cs = window.getComputedStyle(el);
          return (
            cs.backgroundColor === 'rgb(230, 50, 30)' &&
            (el.textContent ?? '').toUpperCase().includes('SHIP THE FEATURE') &&
            isVis(el)
          );
        });

        const bioParagraphs = Array.from(section.querySelectorAll('p')).filter((p) => {
          const t = (p as HTMLElement).innerText.trim();
          return isVis(p) && t.length > 60 && !t.toUpperCase().includes('SHIP THE FEATURE');
        });

        // Col 1: check card style, degree/track header, and key-value rows
        const col1Cs = col1Card ? window.getComputedStyle(col1Card) : null;
        const col2Cs = col2Card ? window.getComputedStyle(col2Card) : null;

        const skillValues = keys.map((k) => {
          if (!col1Card) return { key: k, upper: false, value: '' };
          const keyEl = Array.from(col1Card.querySelectorAll('*')).find(
            (el) =>
              (el.textContent ?? '').trim().toUpperCase() === k &&
              el.children.length === 0 &&
              isVis(el),
          );
          if (!keyEl) return { key: k, upper: false, value: '' };
          const kcs = window.getComputedStyle(keyEl);
          const upper =
            (keyEl as HTMLElement).innerText.trim() === k || kcs.textTransform === 'uppercase';
          let row: Element | null = keyEl.parentElement;
          let valueText = '';
          while (row && row !== col1Card) {
            const leaves = Array.from(row.querySelectorAll('*'))
              .filter((el) => el.children.length === 0 && isVis(el))
              .map((el) => (el as HTMLElement).innerText.trim())
              .filter((t) => t.length > 0 && t.toUpperCase() !== k);
            if (leaves.length > 0) {
              valueText = leaves.join(' ');
              break;
            }
            row = row.parentElement;
          }
          return { key: k, upper, value: valueText };
        });

        const col1Leaves = col1Card
          ? Array.from(col1Card.querySelectorAll('*'))
              .filter((el) => el.children.length === 0 && isVis(el))
              .map((el) => (el as HTMLElement).innerText.trim())
              .filter(Boolean)
          : [];
        const skillTextsUpper = new Set<string>([
          'EDUCATION & SKILLS',
          ...keys,
          ...skillValues.map((s) => s.value.toUpperCase()),
        ]);
        const degreeLines = col1Leaves.filter(
          (t) =>
            !skillTextsUpper.has(t.toUpperCase()) &&
            !skillValues.some((s) => s.value.toUpperCase().includes(t.toUpperCase())) &&
            t.length >= 6,
        );

        // Col 2: check 01-04 tags are #E6321E
        const buildTagColors = ['01', '02', '03', '04'].map((num) => {
          if (!col2Card) return '';
          const tagEl = Array.from(col2Card.querySelectorAll('*')).find(
            (el) => (el.textContent ?? '').trim() === num && el.children.length === 0 && isVis(el),
          );
          return tagEl ? window.getComputedStyle(tagEl).color : '';
        });

        return {
          bioCount: bioParagraphs.length,
          bioX: bioParagraphs.map((p) => p.getBoundingClientRect().left),
          bioY: bioParagraphs.map((p) => p.getBoundingClientRect().top),
          c1X: card1Title ? card1Title.getBoundingClientRect().left : -1,
          c2X: card2Title ? card2Title.getBoundingClientRect().left : -1,
          c3X: quoteCard ? quoteCard.getBoundingClientRect().left : -1,
          col1Bg: col1Cs?.backgroundColor ?? '',
          col1BorderColor: col1Cs?.borderTopColor ?? '',
          col1BorderWidth: col1Cs?.borderTopWidth ?? '',
          col2Bg: col2Cs?.backgroundColor ?? '',
          col2BorderColor: col2Cs?.borderTopColor ?? '',
          col2BorderWidth: col2Cs?.borderTopWidth ?? '',
          degreeHeader: degreeLines.join(' '),
          skillValues,
          buildTagColors,
          quoteCardBg: quoteCard ? window.getComputedStyle(quoteCard).backgroundColor : '',
          hasEducationHeader: Boolean(card1Title),
        };
      }, [...skillKeys]);

      expect(layoutInfo.hasEducationHeader).toBe(true);
      expect(layoutInfo.bioCount).toBeGreaterThanOrEqual(2);
      expect(layoutInfo.bioX[1]).toBeGreaterThan(layoutInfo.bioX[0] + 100);
      expect(Math.abs(layoutInfo.bioY[1] - layoutInfo.bioY[0])).toBeLessThanOrEqual(30);
      expect(layoutInfo.c1X).toBeGreaterThanOrEqual(0);
      expect(layoutInfo.c2X).toBeGreaterThan(layoutInfo.c1X + 100);
      expect(layoutInfo.c3X).toBeGreaterThan(layoutInfo.c2X + 100);

      expect(isRgbMatch(layoutInfo.col1Bg, 10, 10, 12)).toBe(true);
      expect(isRgbMatch(layoutInfo.col1BorderColor, 28, 28, 33)).toBe(true);
      expect(layoutInfo.col1BorderWidth).toBe('1px');
      expect(isRgbMatch(layoutInfo.col2Bg, 10, 10, 12)).toBe(true);
      expect(isRgbMatch(layoutInfo.col2BorderColor, 28, 28, 33)).toBe(true);
      expect(layoutInfo.col2BorderWidth).toBe('1px');

      expect(layoutInfo.degreeHeader.length).toBeGreaterThanOrEqual(6);
      expect(layoutInfo.degreeHeader).not.toMatch(PLACEHOLDER_REGEX);
      for (const s of layoutInfo.skillValues) {
        expect(s.upper, `Skill key ${s.key} not uppercase`).toBe(true);
        expect(s.value.length, `Skill ${s.key} missing value`).toBeGreaterThanOrEqual(2);
        expect(s.value).not.toMatch(PLACEHOLDER_REGEX);
      }
      for (const color of layoutInfo.buildTagColors) {
        expect(isRgbMatch(color, 230, 50, 30)).toBe(true);
      }

      expect(isRgbMatch(layoutInfo.quoteCardBg, 230, 50, 30)).toBe(true);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F7: Contact (#contact) 3-col layout, one-click email copy & social links', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const contact = page.locator('#contact');
      await contact.scrollIntoViewIfNeeded();

      await expect(contact).toContainText(/CONTACT/i);
      await expect(contact).toContainText(/LET'S WORK/i);
      await expect(contact).toContainText(/TOGETHER\./i);
      await expect(contact).toContainText(/SHIP IT/i);
      await expect(contact).toContainText(/FOR REAL\./i);

      // 4 interactive rows: Email, GitHub (@Shashindra46), LinkedIn, Download CV with 1px #1C1C21 dividers
      const dividerAudit = await contact.evaluate((section) => {
        const patterns = [
          /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
          /GitHub/i,
          /LinkedIn/i,
          /Download CV/i,
        ];
        const controls = Array.from(section.querySelectorAll('button, a, [role="button"]'));
        return patterns.map((re) => {
          const el = controls.find((c) => re.test(c.textContent ?? ''));
          if (!el) return { found: false, hasBottom: false, hasTop: false };
          const candidates: Element[] = [el];
          const parent = el.parentElement;
          if (
            parent &&
            parent !== section &&
            patterns.filter((p) => p.test(parent.textContent ?? '')).length === 1
          ) {
            candidates.push(parent);
          }
          let hasBottom = false;
          let hasTop = false;
          for (const node of candidates) {
            const cs = window.getComputedStyle(node);
            if (cs.borderBottomWidth === '1px' && cs.borderBottomColor === 'rgb(28, 28, 33)') {
              hasBottom = true;
            }
            if (cs.borderTopWidth === '1px' && cs.borderTopColor === 'rgb(28, 28, 33)') {
              hasTop = true;
            }
          }
          return { found: true, hasBottom, hasTop };
        });
      });
      for (const row of dividerAudit) {
        expect(row.found).toBe(true);
      }
      // Accept both per-row border-b (all 4 or rows 1-3) and Tailwind divide-y (border-top on rows 2-4)
      const dividerRowCount = dividerAudit.filter((r) => r.hasBottom || r.hasTop).length;
      expect(dividerRowCount).toBeGreaterThanOrEqual(3);
      const hasPerRowBottom = dividerAudit.slice(0, 3).every((r) => r.hasBottom);
      const hasDivideYTop = dividerAudit.slice(1, 4).every((r) => r.hasTop);
      expect(hasPerRowBottom || hasDivideYTop).toBe(true);

      const emailTrigger = contact
        .locator('button, a, [role="button"]')
        .filter({ hasText: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i })
        .first();
      await expect(emailTrigger).toBeVisible();
      const emailMatch = (await emailTrigger.innerText()).match(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
      );
      expect(emailMatch).not.toBeNull();
      const displayedEmail = emailMatch![0];

      await emailTrigger.click();
      await expect(contact).toContainText(/Copied!/i);
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied.trim()).toBe(displayedEmail);

      // Repeat click must show a single Copied! confirmation (never stacking multiple badges)
      await emailTrigger.click();
      await expect(contact).toContainText(/Copied!/i);
      const copiedCount = await contact.evaluate((section) => {
        const text = (section as HTMLElement).innerText;
        return (text.match(/Copied!/gi) ?? []).length;
      });
      expect(copiedCount).toBe(1);

      const githubLink = contact.locator('a').filter({ hasText: /GitHub/i }).first();
      await expect(githubLink).toContainText(/Shashindra46/i);
      await expect(githubLink).toHaveAttribute('href', /github\.com\/Shashindra46/i);
      await expect(githubLink).toHaveAttribute('target', '_blank');
      await expect(githubLink).toHaveAttribute('rel', /noopener/i);

      const linkedinLink = contact.locator('a').filter({ hasText: /LinkedIn/i }).first();
      await expect(linkedinLink).toHaveAttribute('href', /^https:\/\/.*linkedin\.com/i);
      await expect(linkedinLink).toHaveAttribute('target', '_blank');
      await expect(linkedinLink).toHaveAttribute('rel', /noopener/i);

      const cvLink = contact.locator('a').filter({ hasText: /Download CV/i }).first();
      await expect(cvLink).toHaveAttribute('href', /\.\/Lochana_Punchihewa_CV\.pdf/);
      await expect(cvLink).toHaveAttribute('download', 'Lochana_Punchihewa_CV.pdf');

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T1.F8: 22 colored SVG cursors, <AgentText>, 1px Figma box w/ 4 white 5x5px handles & bottom dock contract', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      // 22 cursors spanning all 7 hex colors and all 6 role names + matching SVG color
      const cursors = page.locator('[data-agent-cursor="true"]');
      await expect(cursors).toHaveCount(22);

      const cursorAudit = await page.evaluate(() => {
        const hexToRgbStr = (hex: string): string => {
          const clean = hex.replace('#', '').trim();
          if (clean.length !== 6) return '';
          const r = parseInt(clean.slice(0, 2), 16);
          const g = parseInt(clean.slice(2, 4), 16);
          const b = parseInt(clean.slice(4, 6), 16);
          return `rgb(${r}, ${g}, ${b})`;
        };

        const list = Array.from(document.querySelectorAll('[data-agent-cursor="true"]'));
        return list.map((el) => {
          const cs = window.getComputedStyle(el);
          const parentCs = el.parentElement ? window.getComputedStyle(el.parentElement) : null;
          const colorAttr = (el.getAttribute('data-agent-color') ?? '').toUpperCase();
          const expectedRgb = hexToRgbStr(colorAttr);
          const svg = el.querySelector('svg');
          const vectorNodes = svg
            ? [svg, ...Array.from(svg.querySelectorAll('path, polygon, polyline, rect, circle, line'))]
            : [];
          const svgMatchesColor =
            expectedRgb !== '' &&
            vectorNodes.some((node) => {
              const ncs = window.getComputedStyle(node);
              return (
                ncs.fill === expectedRgb ||
                ncs.stroke === expectedRgb ||
                ncs.color === expectedRgb
              );
            });
          return {
            color: colorAttr,
            role: el.getAttribute('data-agent-role') ?? '',
            hasSvg: svg !== null,
            svgMatchesColor,
            pointerEvents: cs.pointerEvents === 'none' || parentCs?.pointerEvents === 'none',
          };
        });
      });

      const validColors = new Set(EXPECTED_CURSOR_COLORS.map((c) => c.toUpperCase()));
      const validRoles = new Set<string>(EXPECTED_CURSOR_ROLES);
      const colorsSeen = new Set(cursorAudit.map((c) => c.color));
      const rolesSeen = new Set(cursorAudit.map((c) => c.role));

      for (const c of EXPECTED_CURSOR_COLORS) {
        expect(colorsSeen.has(c.toUpperCase()), `Missing agent color ${c}`).toBe(true);
      }
      for (const r of EXPECTED_CURSOR_ROLES) {
        expect(rolesSeen.has(r), `Missing agent role ${r}`).toBe(true);
      }
      for (const item of cursorAudit) {
        expect(validColors.has(item.color), `Unexpected agent color ${item.color}`).toBe(true);
        expect(validRoles.has(item.role), `Unexpected agent role ${item.role}`).toBe(true);
        expect(item.hasSvg).toBe(true);
        expect(item.svgMatchesColor, `Cursor SVG color mismatch for ${item.color}`).toBe(true);
        expect(item.pointerEvents).toBe(true);
      }

      // <AgentText> wraps headings, stats, paragraphs, bullets; below-fold #contact starts pending
      const totalAgentText = await page.locator('[data-agent-text="true"]').count();
      expect(totalAgentText).toBeGreaterThanOrEqual(40);
      const pendingContactCount = await page
        .locator('#contact [data-agent-text="true"][data-agent-status="pending"]')
        .count();
      expect(pendingContactCount).toBeGreaterThan(0);

      // Atomically capture active 1px Figma selection box with 4 white 5x5px corner handles & role pill
      const boxAudit = await captureActiveFigmaBox(page);
      expect(boxAudit.boxWidth).toBeGreaterThan(0);
      expect(boxAudit.boxHeight).toBeGreaterThan(0);
      expect(boxAudit.borderTopWidth).toBe('1px');
      expect(boxAudit.borderLeftWidth).toBe('1px');
      expect(boxAudit.handles).toHaveLength(4);
      for (const h of boxAudit.handles) {
        expect(h.width).toBe(5);
        expect(h.height).toBe(5);
        expect(isRgbMatch(h.bg, 255, 255, 255)).toBe(true);
      }
      expect(boxAudit.pillWidth).toBeGreaterThan(0);
      expect(boxAudit.pillHeight).toBeGreaterThan(0);
      expect(
        EXPECTED_CURSOR_ROLES.some((r) => boxAudit.pillText.toLowerCase().includes(r.toLowerCase())),
      ).toBe(true);

      // Bottom Floating Dock Contract
      const dock = page.getByTestId('agent-dock');
      await expect(dock).toBeVisible();
      const dockMetrics = await dock.evaluate((el) => {
        const cs = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
          position: cs.position,
          borderRadius: parseFloat(cs.borderTopLeftRadius),
          centerX: rect.left + rect.width / 2,
          bottom: rect.bottom,
        };
      });
      expect(dockMetrics.position).toBe('fixed');
      expect(dockMetrics.borderRadius).toBeGreaterThanOrEqual(999);
      expect(Math.abs(dockMetrics.centerX - 720)).toBeLessThanOrEqual(24);
      expect(dockMetrics.bottom).toBeLessThanOrEqual(900);

      await expect(page.getByTestId('dock-status')).toContainText(/22 AGENTS LIVE/i);
      await expect(page.getByTestId('dock-pause')).toBeVisible();
      await expect(page.getByTestId('dock-replay')).toBeVisible();
      await expect(page.getByTestId('dock-agents-toggle')).toContainText(/AGENTS ON/i);
      await expect(page.getByTestId('dock-stop-start')).toContainText(/STOP/i);

      // STOP reveals all & hides cursors, START restores
      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/START/i);
      await expect(page.locator('[data-agent-text="true"]:not([data-agent-status="done"])')).toHaveCount(0);
      await expect(page.locator('[data-agent-box="true"]')).toHaveCount(0);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);

      // Hero portrait wrapper participates in Swarm Rebuild (revealed immediately on STOP, resets & rebuilds on Replay)
      const portraitBox = page.locator('[data-swarm-box="true"][data-swarm-label="Portrait"]');
      await expect(portraitBox).toHaveAttribute('data-agent-status', 'done');
      await expect(portraitBox.locator('img[src*="portrait"]')).toHaveCSS('opacity', '1');

      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/STOP/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      await expect
        .poll(
          async () => portraitBox.getAttribute('data-agent-status'),
          { timeout: 10_000 },
        )
        .toBe('done');
      await expect(portraitBox.locator('img[src*="portrait"]')).toHaveCSS('opacity', '1');

      errors.assertClean();
    } finally {
      await context.close();
    }
  });
});

test.describe('Tier 2: Boundary & Corner Cases', () => {
  test('T2.1: Desktop 1440x900 zero overflow, zero bracketed placeholders & zero runtime/asset errors', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);
      await scrollThroughAllSections(page);

      const audit = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const bodyText = document.body.innerText;
        const title = document.title;
        const hrefs = Array.from(document.querySelectorAll('a')).map(
          (a) => a.getAttribute('href') ?? '',
        );
        return { overflow, bodyText, title, hrefs };
      });

      expect(audit.overflow).toBe(false);
      expect(audit.title).not.toMatch(PLACEHOLDER_REGEX);
      expect(audit.bodyText).not.toMatch(PLACEHOLDER_REGEX);
      for (const href of audit.hrefs) {
        expect(href).not.toMatch(PLACEHOLDER_REGEX);
      }

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T2.2: Mobile 375x812 zero overflow, navbar & dock fit within 375px, and contact bottom clearance', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      // Navbar fits inside 375px
      const navBox = await getNavbar(page).boundingBox();
      expect(navBox).not.toBeNull();
      expect(navBox!.x).toBeGreaterThanOrEqual(0);
      expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(375);

      // Dock fits inside 375px with all 5 dock items clickable/visible & non-overlapping
      const dock = page.getByTestId('agent-dock');
      const dockBox = await dock.boundingBox();
      expect(dockBox).not.toBeNull();
      expect(dockBox!.x).toBeGreaterThanOrEqual(0);
      expect(dockBox!.x + dockBox!.width).toBeLessThanOrEqual(375);
      expect(dockBox!.height).toBeLessThanOrEqual(72);

      const dockItemRects: Array<{ id: string; x: number; y: number; right: number; bottom: number }> =
        [];
      for (const id of [
        'dock-status',
        'dock-pause',
        'dock-replay',
        'dock-agents-toggle',
        'dock-stop-start',
      ]) {
        const itemBox = await page.getByTestId(id).boundingBox();
        expect(itemBox, `Missing dock item ${id}`).not.toBeNull();
        expect(itemBox!.width).toBeGreaterThan(10);
        expect(itemBox!.height).toBeGreaterThan(10);
        dockItemRects.push({
          id,
          x: itemBox!.x,
          y: itemBox!.y,
          right: itemBox!.x + itemBox!.width,
          bottom: itemBox!.y + itemBox!.height,
        });
      }

      for (let i = 0; i < dockItemRects.length; i++) {
        for (let j = i + 1; j < dockItemRects.length; j++) {
          const a = dockItemRects[i];
          const b = dockItemRects[j];
          const overlaps = !(
            a.right <= b.x + 1 ||
            b.right <= a.x + 1 ||
            a.bottom <= b.y + 1 ||
            b.bottom <= a.y + 1
          );
          expect(overlaps, `Dock items ${a.id} and ${b.id} overlap on 375px mobile`).toBe(false);
        }
      }

      // Portrait loaded on mobile
      const imgLoaded = await page
        .locator('#home img[src*="portrait"]')
        .first()
        .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
      expect(imgLoaded).toBe(true);

      // Scroll to absolute bottom and verify zero overflow + dock does not cover last contact row OR SHIP IT / FOR REAL.
      await scrollThroughAllSections(page);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
              return Math.abs(window.scrollY - maxScroll) <= 2;
            }),
          { timeout: 3000 },
        )
        .toBe(true);

      const mobileBottom = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const dockEl = document.querySelector('[data-testid="agent-dock"]');
        const xRow = Array.from(document.querySelectorAll('#contact a')).find((a) =>
          (a.textContent ?? '').match(/Download CV/i),
        );
        const shipItNodes = Array.from(document.querySelectorAll('#contact *')).filter((el) => {
          const cs = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            el.children.length === 0 &&
            !el.classList.contains('sr-only') &&
            cs.visibility !== 'hidden' &&
            r.width > 2 &&
            r.height > 2 &&
            /(SHIP IT|FOR REAL\.)/i.test((el.textContent ?? '').trim())
          );
        });
        const shipItBottom = shipItNodes.reduce(
          (max, el) => Math.max(max, el.getBoundingClientRect().bottom),
          0,
        );
        return {
          overflow,
          dockTop: dockEl ? dockEl.getBoundingClientRect().top : 9999,
          xRowBottom: xRow ? xRow.getBoundingClientRect().bottom : 0,
          shipItBottom,
        };
      });
      expect(mobileBottom.overflow).toBe(false);
      expect(mobileBottom.xRowBottom).toBeGreaterThan(0);
      expect(mobileBottom.xRowBottom).toBeLessThanOrEqual(mobileBottom.dockTop);
      expect(mobileBottom.shipItBottom).toBeGreaterThan(0);
      expect(mobileBottom.shipItBottom).toBeLessThanOrEqual(mobileBottom.dockTop);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T2.3: prefers-reduced-motion: reduce reveals all <AgentText> immediately & pauses marquee/cursors', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      // All <AgentText> elements immediately resolve to done
      await expect(
        page.locator('[data-agent-text="true"]:not([data-agent-status="done"])'),
      ).toHaveCount(0);
      expect(await page.locator('[data-agent-text="true"]').count()).toBeGreaterThanOrEqual(40);

      // Zero selection boxes and zero visible cursors
      await expect(page.locator('[data-agent-box="true"]')).toHaveCount(0);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);

      // Marquee animation disabled/paused under reduced motion (treating <= 0.01s reset as disabled + verifying 0px movement)
      const stack = page.locator('#stack');
      await stack.scrollIntoViewIfNeeded();
      const marqueeCheckBefore = await stack.evaluate((section) => {
        const els = Array.from(section.querySelectorAll('*'));
        const marqueeMoving = els.some((el) => {
          const cs = window.getComputedStyle(el);
          return (
            cs.animationName !== 'none' &&
            cs.animationPlayState !== 'paused' &&
            parseFloat(cs.animationDuration) > 0.01
          );
        });
        const labelEl = els.find(
          (el) => el.children.length === 0 && /Flutter/i.test((el.textContent ?? '').trim()),
        );
        return {
          marqueeMoving,
          left1: labelEl ? labelEl.getBoundingClientRect().left : 0,
        };
      });
      expect(marqueeCheckBefore.marqueeMoving).toBe(false);

      // Intentional 250ms motion sample to confirm zero marquee translation under reduced motion
      await page.waitForTimeout(250);
      const left2 = await stack.evaluate((section) => {
        const labelEl = Array.from(section.querySelectorAll('*')).find(
          (el) => el.children.length === 0 && /Flutter/i.test((el.textContent ?? '').trim()),
        );
        return labelEl ? labelEl.getBoundingClientRect().left : 0;
      });
      expect(Math.abs(left2 - marqueeCheckBefore.left1)).toBeLessThanOrEqual(0.5);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T2.4: Clipboard fallback without permissions, repeat email clicks & external link integrity', async ({
    browser,
  }) => {
    // Explicitly omit clipboard-read / clipboard-write permissions
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const contact = page.locator('#contact');
      await contact.scrollIntoViewIfNeeded();

      const emailTrigger = contact
        .locator('button, a, [role="button"]')
        .filter({ hasText: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i })
        .first();
      await emailTrigger.click();
      await expect(contact).toContainText(/Copied!/i);
      await emailTrigger.click();
      await expect(contact).toContainText(/Copied!/i);
      const copiedCount = await contact.evaluate(
        (section) => ((section as HTMLElement).innerText.match(/Copied!/gi) ?? []).length,
      );
      expect(copiedCount).toBe(1);

      // External links in #work and #contact must be valid, non-#, target="_blank", rel~="noopener"
      const linksAudit = await page.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll('#work a, #contact a'));
        return anchors.map((a) => ({
          href: a.getAttribute('href') ?? '',
          target: a.getAttribute('target') ?? '',
          rel: a.getAttribute('rel') ?? '',
          text: (a.textContent ?? '').trim(),
        }));
      });
      expect(linksAudit.length).toBeGreaterThanOrEqual(7);
      for (const link of linksAudit) {
        expect(link.href).not.toBe('');
        expect(link.href).not.toBe('#');
        expect(link.href).not.toMatch(PLACEHOLDER_REGEX);
        if (/^https?:\/\//i.test(link.href)) {
          expect(link.target, `Link "${link.text}" missing target="_blank"`).toBe('_blank');
          expect(link.rel, `Link "${link.text}" missing rel="noopener"`).toMatch(/noopener/i);
        }
      }

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T2.5: Rapid dock button stress test & unclipped Figma box/pill geometry', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      // Atomically ensure an active Figma box + pill is unclipped (positive non-zero bounding box)
      const boxAudit = await captureActiveFigmaBox(page);
      expect(boxAudit.boxWidth).toBeGreaterThan(0);
      expect(boxAudit.boxHeight).toBeGreaterThan(0);
      expect(boxAudit.pillWidth).toBeGreaterThan(0);
      expect(boxAudit.pillHeight).toBeGreaterThan(0);

      // Rapid dock clicks (toggle AGENTS OFF back to AGENTS ON before next pause click, as AGENTS OFF disables dock-pause)
      for (let i = 0; i < 4; i++) {
        await page.getByTestId('dock-pause').click();
        await page.getByTestId('dock-agents-toggle').click();
        await expect(page.getByTestId('dock-pause')).toBeDisabled();
        await page.getByTestId('dock-agents-toggle').click();
        await expect(page.getByTestId('dock-pause')).toBeEnabled();
      }
      await page.getByTestId('dock-replay').click();
      await page.getByTestId('dock-stop-start').click();

      await expect(page.getByTestId('dock-stop-start')).toContainText(/START/i);
      await expect(page.locator('[data-agent-text="true"]:not([data-agent-status="done"])')).toHaveCount(0);
      await expect(page.locator('[data-agent-box="true"]')).toHaveCount(0);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);

      // Hero portrait wrapper participates in Swarm Rebuild (revealed immediately on STOP, resets & rebuilds on Replay)
      const portraitBox = page.locator('[data-swarm-box="true"][data-swarm-label="Portrait"]');
      await expect(portraitBox).toHaveAttribute('data-agent-status', 'done');
      await expect(portraitBox.locator('img[src*="portrait"]')).toHaveCSS('opacity', '1');

      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/STOP/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      await expect
        .poll(
          async () => portraitBox.getAttribute('data-agent-status'),
          { timeout: 10_000 },
        )
        .toBe('done');
      await expect(portraitBox.locator('img[src*="portrait"]')).toHaveCSS('opacity', '1');

      errors.assertClean();
    } finally {
      await context.close();
    }
  });
});

test.describe('Tier 3: Cross-Feature Combinations', () => {
  test('T3.1: Scroll-triggered <AgentText> IntersectionObserver progression across all 6 sections', async ({
    browser,
  }) => {
    test.slow();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      // At y=0, offscreen sections (#about, #contact) must start in pending state
      const initialPendingAbout = await page
        .locator('#about [data-agent-text="true"][data-agent-status="pending"]')
        .count();
      const initialPendingContact = await page
        .locator('#contact [data-agent-text="true"][data-agent-status="pending"]')
        .count();
      expect(initialPendingAbout).toBeGreaterThan(0);
      expect(initialPendingContact).toBeGreaterThan(0);

      // Scroll section by section and verify IntersectionObserver builds each to done
      for (const id of SECTION_IDS) {
        await scrollSectionIntoViewStepwise(page, `#${id}`);
        await waitForSectionAgentTextsDone(page, `#${id}`, 25_000);
      }

      await expect(
        page.locator('[data-agent-text="true"]:not([data-agent-status="done"])'),
      ).toHaveCount(0);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T3.2: Zero-CLS stability during live <AgentText> typing', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);

      // Measure multi-line #about bio & quote heights while pending before scrolling down
      const beforeHeights = await page.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll('#about [data-agent-text="true"]'));
        return nodes.map((el) => el.getBoundingClientRect().height);
      });
      expect(beforeHeights.length).toBeGreaterThan(0);

      await page.locator('#about').scrollIntoViewIfNeeded();
      await waitForSectionAgentTextsDone(page, '#about', 25_000);

      const afterHeights = await page.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll('#about [data-agent-text="true"]'));
        return nodes.map((el) => el.getBoundingClientRect().height);
      });

      expect(afterHeights.length).toBe(beforeHeights.length);
      for (let i = 0; i < beforeHeights.length; i++) {
        expect(Math.abs(afterHeights[i] - beforeHeights[i])).toBeLessThanOrEqual(2);
      }

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T3.3: Idle mouse-orbit behavior — cursors orbit pointer & shift centroid toward mouse', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      // Wait for above-fold #home elements to complete so all 22 cursors enter IDLE_ORBIT
      await waitForSectionAgentTextsDone(page, '#home', 25_000);

      await page.mouse.move(300, 320);
      await expect
        .poll(
          async () => {
            const pts = await getCursorPositions(page);
            return computeCentroid(pts).x;
          },
          { timeout: 5000 },
        )
        .toBeLessThan(700);

      const sampleA = await getCursorPositions(page);
      // Intentional 250ms sampling window to verify continuous orbital motion
      await page.waitForTimeout(250);
      const sampleB = await getCursorPositions(page);

      // Confirm continuous orbital movement (not frozen)
      let movedCount = 0;
      for (let i = 0; i < Math.min(sampleA.length, sampleB.length); i++) {
        const dist = Math.hypot(sampleB[i].x - sampleA[i].x, sampleB[i].y - sampleA[i].y);
        if (dist > 0.5) movedCount++;
      }
      expect(movedCount).toBeGreaterThanOrEqual(10);

      const centroidLeft = computeCentroid(sampleB);

      // Move pointer to the right side of the viewport and confirm cursors follow/orbit around new pointer
      await page.mouse.move(1120, 520);
      await expect
        .poll(
          async () => {
            const pts = await getCursorPositions(page);
            return computeCentroid(pts).x;
          },
          { timeout: 5000 },
        )
        .toBeGreaterThan(centroidLeft.x + 200);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T3.4: Dock state machine (Replay -> Pause freeze -> STOP override -> START -> AGENTS OFF/ON)', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      // 1. Replay restarts typing
      await page.getByTestId('dock-replay').click();
      await expect(
        page.locator('[data-agent-text="true"]:not([data-agent-status="done"])').first(),
      ).toBeAttached({ timeout: 5000 });

      // 2. Pause freezes typing statuses and cursor coordinates
      const pauseBtn = page.getByTestId('dock-pause');
      await pauseBtn.click();
      const pauseLabel = (await pauseBtn.innerText()).trim();
      expect(pauseLabel).toMatch(/▶/);

      const snap1 = {
        statuses: await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-agent-text="true"]')).map((el) =>
            el.getAttribute('data-agent-status'),
          ),
        ),
        cursors: await getCursorPositions(page),
      };
      // Intentional 350ms stability check while paused
      await page.waitForTimeout(350);
      const snap2 = {
        statuses: await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-agent-text="true"]')).map((el) =>
            el.getAttribute('data-agent-status'),
          ),
        ),
        cursors: await getCursorPositions(page),
      };
      expect(snap2.statuses).toEqual(snap1.statuses);
      for (let i = 0; i < snap1.cursors.length; i++) {
        expect(Math.abs(snap2.cursors[i].x - snap1.cursors[i].x)).toBeLessThanOrEqual(1);
        expect(Math.abs(snap2.cursors[i].y - snap1.cursors[i].y)).toBeLessThanOrEqual(1);
      }

      // 3. Clicking STOP while paused immediately reveals everything & hides cursors
      const stopStartBtn = page.getByTestId('dock-stop-start');
      await stopStartBtn.click();
      await expect(stopStartBtn).toContainText(/START/i);
      await expect(
        page.locator('[data-agent-text="true"]:not([data-agent-status="done"])'),
      ).toHaveCount(0);
      await expect(page.locator('[data-agent-box="true"]')).toHaveCount(0);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);

      // 4. Clicking START restarts 22 agents & active typing/cursor movement
      await stopStartBtn.click();
      await expect(stopStartBtn).toContainText(/STOP/i);
      await expect(page.getByTestId('dock-status')).toContainText(/22 AGENTS LIVE/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      const startTypingCount = await page
        .locator('[data-agent-text="true"]:not([data-agent-status="done"])')
        .count();
      const startCursors1 = await getCursorPositions(page);
      await page.waitForTimeout(250);
      const startCursors2 = await getCursorPositions(page);
      const cursorsMoved = startCursors1.some(
        (p, idx) =>
          idx < startCursors2.length && Math.hypot(startCursors2[idx].x - p.x, startCursors2[idx].y - p.y) > 0.5,
      );
      expect(startTypingCount > 0 || cursorsMoved).toBe(true);

      // 5. AGENTS ON <-> AGENTS OFF hides/restores cursors cleanly without blanking visible typed text (not sizer)
      const agentsToggle = page.getByTestId('dock-agents-toggle');
      await agentsToggle.click();
      await expect(agentsToggle).toContainText(/AGENTS OFF/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);

      await expect
        .poll(
          async () =>
            page.locator('#home').evaluate((section) => {
              const visibleLeafText = Array.from(section.querySelectorAll('*'))
                .filter((el) => {
                  const cs = window.getComputedStyle(el);
                  const r = el.getBoundingClientRect();
                  return (
                    el.children.length === 0 &&
                    !el.classList.contains('sr-only') &&
                    cs.display !== 'none' &&
                    cs.visibility !== 'hidden' &&
                    parseFloat(cs.opacity) > 0 &&
                    r.width > 2 &&
                    r.height > 2
                  );
                })
                .map((el) => (el as HTMLElement).innerText.trim())
                .join(' ');
              return /LOCHANA SHASHINDRA PUNCHIHEWA\./i.test(visibleLeafText);
            }),
          { timeout: 5000 },
        )
        .toBe(true);

      await agentsToggle.click();
      await expect(agentsToggle).toContainText(/AGENTS ON/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T3.5: Fast scroll down to #contact and back up to #work/#home resilience', async ({
    browser,
  }) => {
    test.slow();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      await scrollSectionIntoViewStepwise(page, '#contact');
      await waitForSectionAgentTextsDone(page, '#contact', 25_000);

      await scrollSectionIntoViewStepwise(page, '#work');
      await waitForSectionAgentTextsDone(page, '#work', 25_000);

      await scrollSectionIntoViewStepwise(page, '#stack');
      await waitForSectionAgentTextsDone(page, '#stack', 25_000);

      await scrollSectionIntoViewStepwise(page, '#track-record');
      await waitForSectionAgentTextsDone(page, '#track-record', 25_000);

      await scrollSectionIntoViewStepwise(page, '#about');
      await waitForSectionAgentTextsDone(page, '#about', 25_000);

      await scrollSectionIntoViewStepwise(page, '#home');
      await waitForSectionAgentTextsDone(page, '#home', 25_000);

      await expect(
        page.locator('[data-agent-text="true"]:not([data-agent-status="done"])'),
      ).toHaveCount(0);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });
});

test.describe('Tier 4: Real-World Visitor Scenarios', () => {
  test('T4.1: Recruiter / Client desktop journey (navbar nav, HIRE ME CTA, email copy & external links)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      const navbar = getNavbar(page);
      await expect(page.locator('#home')).toContainText(/LOCHANA SHASHINDRA PUNCHIHEWA\./i);
      await expect(page.locator('#home img[src*="portrait"]').first()).toBeVisible();

      // Navigate via floating pill links
      await navbar.getByRole('link', { name: 'Work', exact: true }).click();
      await expect(page.locator('#work')).toBeInViewport({ timeout: 5000 });
      await expect(page.locator('#work')).toContainText(/TAXIGO/i);

      await navbar.getByRole('link', { name: 'About', exact: true }).click();
      await expect(page.locator('#about')).toBeInViewport({ timeout: 5000 });
      await expect(page.locator('#about')).toContainText(/HOW I BUILD/i);

      await navbar.getByRole('link', { name: 'Contact', exact: true }).click();
      await expect(page.locator('#contact')).toBeInViewport({ timeout: 5000 });

      await navbar.getByRole('link', { name: 'Home', exact: true }).click();
      await expect(page.locator('#home')).toBeInViewport({ timeout: 5000 });

      // Click HIRE ME -> lands cleanly in #contact
      await page.locator('#home').locator('a, button').filter({ hasText: /HIRE ME/i }).first().click();
      await expect(page.locator('#contact')).toBeInViewport({ timeout: 5000 });

      // Wait for #contact <AgentText> completion before reading emailTrigger.innerText()
      const contact = page.locator('#contact');
      await waitForSectionAgentTextsDone(page, '#contact', 25_000);

      const emailTrigger = contact
        .locator('button, a, [role="button"]')
        .filter({ hasText: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i })
        .first();
      let displayedEmail = '';
      await expect
        .poll(
          async () => {
            const text = await emailTrigger.innerText();
            const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
            if (match) displayedEmail = match[0];
            return displayedEmail;
          },
          { timeout: 10_000 },
        )
        .toMatch(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);

      await emailTrigger.click();
      await expect(contact).toContainText(/Copied!/i);
      const clipboardVal = await page.evaluate(() => navigator.clipboard.readText());
      expect(clipboardVal.trim()).toBe(displayedEmail);

      // Verify GitHub & project CODE links
      const github = contact.locator('a').filter({ hasText: /GitHub/i }).first();
      await expect(github).toHaveAttribute('href', /github\.com\/Shashindra46/i);
      await expect(github).toHaveAttribute('target', '_blank');

      const codeLinks = page.locator('#work a').filter({ hasText: /CODE/i });
      expect(await codeLinks.count()).toBeGreaterThanOrEqual(3);
      await expect(codeLinks.first()).toHaveAttribute('href', /^https?:\/\//i);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T4.2: Interactive agent showcase & control journey across all sections', async ({
    browser,
  }) => {
    test.slow();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      // Watch cursors build Hero & deterministically freeze a Figma box via Replay + Pause
      const pauseBtn = page.getByTestId('dock-pause');
      const replayBtn = page.getByTestId('dock-replay');

      await expect
        .poll(
          async () => {
            const pauseLabel = (await pauseBtn.innerText()).trim();
            if (/▶/.test(pauseLabel)) {
              await pauseBtn.click();
            }
            await replayBtn.click();
            await page
              .locator('[data-agent-box="true"]')
              .first()
              .waitFor({ state: 'attached', timeout: 2000 })
              .catch(() => {});
            const currentLabel = (await pauseBtn.innerText()).trim();
            if (!/▶/.test(currentLabel)) {
              await pauseBtn.click();
            }
            return page.locator('[data-agent-box="true"]').count();
          },
          { timeout: 10_000 },
        )
        .toBeGreaterThan(0);

      await expect(pauseBtn).toContainText(/▶/);
      const activeBox = page.locator('[data-agent-box="true"]').first();
      await expect(activeBox).toBeVisible();
      await expect(activeBox.locator('[data-agent-handle="true"]')).toHaveCount(4);
      await expect(activeBox.locator('[data-agent-pill="true"]')).toBeVisible();

      // Resume & scroll through sections
      await pauseBtn.click();
      for (const id of SECTION_IDS) {
        await scrollSectionIntoViewStepwise(page, `#${id}`);
        await waitForSectionAgentTextsDone(page, `#${id}`, 25_000);
      }

      // Idle mouse orbit check
      await page.mouse.move(720, 450);
      await expect
        .poll(
          async () => (await getCursorPositions(page)).filter((p) => p.visible).length,
          { timeout: 3000 },
        )
        .toBe(22);
      const pts1 = await getCursorPositions(page);
      // Intentional 250ms motion-sampling window
      await page.waitForTimeout(250);
      const pts2 = await getCursorPositions(page);
      const moved = pts1.some(
        (p, idx) => idx < pts2.length && Math.hypot(pts2[idx].x - p.x, pts2[idx].y - p.y) > 0.5,
      );
      expect(moved).toBe(true);

      // Click STOP to inspect clean static page, then START to re-enable
      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/START/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);

      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/STOP/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T4.3: Mobile 375x812 visitor journey (navbar, HIRE ME CTA, dock fit & one-click email copy)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(page);

      const navbar = getNavbar(page);
      await navbar.getByRole('link', { name: 'Work', exact: true }).click();
      await expect(page.locator('#work')).toBeInViewport({ timeout: 5000 });

      await navbar.getByRole('link', { name: 'Home', exact: true }).click();
      await expect(page.locator('#home')).toBeInViewport({ timeout: 5000 });

      await page.locator('#home').locator('a, button').filter({ hasText: /HIRE ME/i }).first().click();
      await expect(page.locator('#contact')).toBeInViewport({ timeout: 5000 });

      // Ensure bottom dock fits cleanly and does not obstruct email row
      const dockBox = await page.getByTestId('agent-dock').boundingBox();
      expect(dockBox).not.toBeNull();
      expect(dockBox!.x).toBeGreaterThanOrEqual(0);
      expect(dockBox!.x + dockBox!.width).toBeLessThanOrEqual(375);

      const contact = page.locator('#contact');
      const emailTrigger = contact
        .locator('button, a, [role="button"]')
        .filter({ hasText: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i })
        .first();
      await emailTrigger.scrollIntoViewIfNeeded();
      await emailTrigger.click();
      await expect(contact).toContainText(/Copied!/i);

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow).toBe(true);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });
});

test.describe('Tier 5: Adversarial Hardening', () => {
  test('T5.1: Zero mid-typing caret CLS across all <AgentText> elements (1440x900 & 375x812)', async ({
    browser,
  }) => {
    test.slow();
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'mobile', width: 375, height: 812 },
    ] as const;

    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const errors = attachErrorCollectors(page);

      try {
        await page.goto('/', { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);

        // Install ResizeObserver + PerformanceObserver('layout-shift') after fonts are ready
        await page.evaluate(() => {
          type LayoutShiftEntry = PerformanceEntry & {
            value?: number;
            hadRecentInput?: boolean;
          };
          interface TrackerState {
            records: Array<{
              section: string;
              text: string;
              minH: number;
              maxH: number;
            }>;
            totalCls: number;
            disconnect: () => void;
          }

          const nodes = Array.from(document.querySelectorAll('[data-agent-text="true"]'));
          const records = nodes.map((el) => {
            const h = el.getBoundingClientRect().height;
            const sec = el.closest('section')?.id ?? 'nav';
            return {
              section: sec,
              text: (el.textContent ?? '').trim().slice(0, 32),
              minH: h,
              maxH: h,
            };
          });

          const ro = new ResizeObserver((entries) => {
            for (const entry of entries) {
              const idx = nodes.indexOf(entry.target);
              if (idx === -1) continue;
              const h = entry.target.getBoundingClientRect().height;
              if (h < records[idx].minH) records[idx].minH = h;
              if (h > records[idx].maxH) records[idx].maxH = h;
            }
          });
          for (const el of nodes) {
            ro.observe(el);
          }

          const state: TrackerState = {
            records,
            totalCls: 0,
            disconnect: () => {
              ro.disconnect();
              po.disconnect();
            },
          };

          const po = new PerformanceObserver((list) => {
            for (const raw of list.getEntries()) {
              const entry = raw as LayoutShiftEntry;
              if (!entry.hadRecentInput && typeof entry.value === 'number') {
                state.totalCls += entry.value;
              }
            }
          });
          po.observe({ type: 'layout-shift', buffered: false });

          (window as unknown as { __t5ClsTracker?: TrackerState }).__t5ClsTracker = state;
        });

        await page.getByTestId('dock-replay').click();
        await scrollThroughAllSections(page);
        await expect
          .poll(
            async () =>
              page
                .locator('[data-agent-text="true"]:not([data-agent-status="done"])')
                .count(),
            { timeout: 30_000 },
          )
          .toBe(0);

        const report = await page.evaluate(() => {
          interface TrackerState {
            records: Array<{
              section: string;
              text: string;
              minH: number;
              maxH: number;
            }>;
            totalCls: number;
            disconnect: () => void;
          }
          const tracker = (window as unknown as { __t5ClsTracker?: TrackerState })
            .__t5ClsTracker;
          if (!tracker) return null;
          tracker.disconnect();
          const deltas = tracker.records.map((r) => ({
            section: r.section,
            text: r.text,
            delta: Number((r.maxH - r.minH).toFixed(3)),
          }));
          const worstDelta = deltas.reduce((acc, d) => Math.max(acc, d.delta), 0);
          const shifted = deltas.filter((d) => d.delta > 1);
          return {
            count: deltas.length,
            worstDelta,
            shifted,
            totalCls: Number(tracker.totalCls.toFixed(6)),
          };
        });

        expect(report, `${vp.name}: CLS tracker missing`).not.toBeNull();
        expect(report!.count).toBeGreaterThanOrEqual(100);
        expect(
          report!.shifted,
          `${vp.name}: unexpected mid-typing height shifts: ${JSON.stringify(report!.shifted)}`,
        ).toEqual([]);
        expect(report!.worstDelta, `${vp.name}: worstDelta=${report!.worstDelta}`).toBeLessThanOrEqual(1);
        expect(report!.totalCls, `${vp.name}: totalCls=${report!.totalCls}`).toBeLessThan(0.01);

        errors.assertClean();
      } finally {
        await context.close();
      }
    }
  });

  test('T5.2: Clipboard failure prevents false-positive Copied! & updates aria-live status', async ({
    browser,
  }) => {
    // Part A: Forced double-failure (Clipboard API rejects + execCommand returns false)
    const failContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const failPage = await failContext.newPage();
    const failErrors = attachErrorCollectors(failPage);

    try {
      await failPage.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: () => Promise.reject(new Error('Clipboard blocked')),
          },
        });
        document.execCommand = () => false;
      });

      await failPage.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(failPage);

      const contact = failPage.locator('#contact');
      await contact.scrollIntoViewIfNeeded();

      const emailBtn = contact
        .locator('button')
        .filter({ hasText: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i })
        .first();
      await emailBtn.click();

      await expect(contact).not.toContainText(/Copied!/i);
      await expect(contact).toContainText(/Copy failed/i);
      await expect(contact.locator('[role="status"][aria-live="polite"]')).toContainText(
        /Unable to copy email automatically/i,
      );

      failErrors.assertClean();
    } finally {
      await failContext.close();
    }

    // Part B: Normal context with clipboard permissions -> Copied! once + aria-live success
    const okContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const okPage = await okContext.newPage();
    const okErrors = attachErrorCollectors(okPage);

    try {
      await okPage.goto('/', { waitUntil: 'domcontentloaded' });
      await revealAllWithStop(okPage);

      const contact = okPage.locator('#contact');
      await contact.scrollIntoViewIfNeeded();

      const emailBtn = contact
        .locator('button')
        .filter({ hasText: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i })
        .first();
      const emailText = (await emailBtn.innerText()).match(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
      )?.[0];
      expect(emailText).toBeTruthy();

      await emailBtn.click();
      await expect(contact.getByText('Copied!', { exact: true })).toHaveCount(1);
      await expect(contact.locator('[role="status"][aria-live="polite"]')).toContainText(
        /Email copied to clipboard/i,
      );
      const copiedText = await okPage.evaluate(() => navigator.clipboard.readText());
      expect(copiedText.trim()).toBe(emailText);

      okErrors.assertClean();
    } finally {
      await okContext.close();
    }
  });

  test('T5.3: Mid-typing desktop<->mobile resize, rapid dock+scroll interleaving & dynamic reduced-motion toggle', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.getByTestId('dock-replay').click();

      await page
        .locator('[data-agent-box="true"]')
        .first()
        .waitFor({ state: 'attached', timeout: 5000 });

      // Shrink viewport mid-typing to 375x812
      await page.setViewportSize({ width: 375, height: 812 });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())),
          ),
      );

      const resizeAudit = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const cursorsOut = Array.from(document.querySelectorAll('[data-agent-cursor="true"]')).filter(
          (el) => {
            const cs = window.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            const r = el.getBoundingClientRect();
            return r.left < -2 || r.right > 375 + 2;
          },
        ).length;
        const pillsBeyond375 = Array.from(document.querySelectorAll('[data-agent-pill="true"]'))
          .filter((el) => el.getBoundingClientRect().right > 375 + 1)
          .map((el) => el.textContent?.trim() ?? '');
        return { overflow, cursorsOut, pillsBeyond375 };
      });
      expect(resizeAudit.overflow).toBe(false);
      expect(resizeAudit.cursorsOut).toBe(0);
      expect(resizeAudit.pillsBeyond375).toEqual([]);

      // Restore desktop & interleave rapid dock + scroll commands
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByTestId('dock-replay').click();
      await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
      await page.getByTestId('dock-pause').click();
      await page.evaluate(() => window.scrollTo({ top: 1800, behavior: 'instant' }));
      await page.getByTestId('dock-agents-toggle').click();
      await expect(page.getByTestId('dock-pause')).toBeDisabled();
      await page.getByTestId('dock-agents-toggle').click();
      await expect(page.getByTestId('dock-pause')).toBeEnabled();
      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/START/i);

      // Restart live typing, then dynamically toggle prefers-reduced-motion mid-typing
      await page.getByTestId('dock-stop-start').click();
      await expect(page.getByTestId('dock-stop-start')).toContainText(/STOP/i);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(
        page.locator('[data-agent-text="true"]:not([data-agent-status="done"])'),
      ).toHaveCount(0);
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(0);
      await expect(page.locator('[data-agent-box="true"]')).toHaveCount(0);

      // Restore no-preference & replay cleanly
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.getByTestId('dock-replay').click();
      await expect(page.locator('[data-agent-cursor="true"]:visible')).toHaveCount(22);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });

  test('T5.4: WCAG AA contrast on muted labels, :focus-visible rings, landmarks, headings & mobile touch targets', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);

    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      await revealAllWithStop(page);
      await scrollThroughAllSections(page);

      const a11yAudit = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const ctx = canvas.getContext('2d');
        const resolveRgb = (cssColor: string): [number, number, number, number] => {
          if (!ctx) return [0, 0, 0, 255];
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = '#000000';
          ctx.fillStyle = cssColor;
          ctx.fillRect(0, 0, 1, 1);
          const d = ctx.getImageData(0, 0, 1, 1).data;
          return [d[0], d[1], d[2], d[3]];
        };
        const lum = (rgb: [number, number, number]): number => {
          const toLin = (c: number) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
        };
        const ratio = (fg: [number, number, number], bg: [number, number, number]): number => {
          const l1 = lum(fg);
          const l2 = lum(bg);
          const hi = Math.max(l1, l2);
          const lo = Math.min(l1, l2);
          return (hi + 0.05) / (lo + 0.05);
        };
        const effectiveBg = (el: Element): [number, number, number] => {
          let cur: Element | null = el;
          while (cur) {
            const bg = window.getComputedStyle(cur).backgroundColor;
            const [r, g, b, a] = resolveRgb(bg);
            if (a > 240 && !(r === 0 && g === 0 && b === 0 && bg === 'rgba(0, 0, 0, 0)')) {
              return [r, g, b];
            }
            cur = cur.parentElement;
          }
          return [0, 0, 0];
        };

        // Check muted text-zinc-* labels (specifically #work counters & #about skill keys)
        const mutedTargets = Array.from(document.querySelectorAll('[class*="text-zinc-"]')).filter(
          (el) => !el.classList.contains('sr-only') && (el.textContent ?? '').trim().length > 0,
        );
        const lowContrastMuted = mutedTargets
          .map((el) => {
            const cs = window.getComputedStyle(el);
            const [r, g, b] = resolveRgb(cs.color);
            const bg = effectiveBg(el);
            const cr = ratio([r, g, b], bg);
            return {
              text: (el.textContent ?? '').trim().slice(0, 40),
              ratio: Number(cr.toFixed(2)),
              color: cs.color,
            };
          })
          .filter((item) => item.ratio < 4.5);

        // Landmarks & single h1 + monotonic heading levels
        const landmarks = Array.from(document.querySelectorAll('nav, main, aside')).map(
          (el) => el.tagName,
        );
        const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(
          (el) => Number(el.tagName.slice(1)),
        );
        let skippedHeading = false;
        for (let i = 1; i < headings.length; i++) {
          if (headings[i] > headings[i - 1] + 1) {
            skippedHeading = true;
          }
        }

        return {
          mutedCount: mutedTargets.length,
          lowContrastMuted,
          landmarks,
          h1Count: document.querySelectorAll('h1').length,
          skippedHeading,
        };
      });

      expect(a11yAudit.mutedCount).toBeGreaterThan(0);
      expect(a11yAudit.lowContrastMuted).toEqual([]);
      expect(a11yAudit.landmarks).toContain('NAV');
      expect(a11yAudit.landmarks).toContain('MAIN');
      expect(a11yAudit.landmarks).toContain('ASIDE');
      expect(a11yAudit.h1Count).toBe(1);
      expect(a11yAudit.skippedHeading).toBe(false);

      // Keyboard :focus-visible ring across interactive controls
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      });
      const focusStyles: Array<{ tag: string; outlineStyle: string; outlineWidth: number }> = [];
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || (el.tagName !== 'A' && el.tagName !== 'BUTTON')) return null;
          if (!el.matches(':focus-visible')) return null;
          const cs = window.getComputedStyle(el);
          return {
            tag: el.tagName,
            outlineStyle: cs.outlineStyle,
            outlineWidth: parseFloat(cs.outlineWidth),
          };
        });
        if (info) {
          focusStyles.push(info);
        }
      }
      expect(focusStyles.length).toBeGreaterThanOrEqual(5);
      for (const f of focusStyles) {
        expect(f.outlineStyle).not.toBe('none');
        expect(f.outlineWidth).toBeGreaterThanOrEqual(2);
      }

      // Mobile 375x812 dock touch targets & geometry
      await page.setViewportSize({ width: 375, height: 812 });
      const dockBox = await page.getByTestId('agent-dock').boundingBox();
      expect(dockBox).not.toBeNull();
      expect(dockBox!.x).toBeGreaterThanOrEqual(0);
      expect(dockBox!.width).toBeLessThanOrEqual(375);
      expect(dockBox!.height).toBeLessThanOrEqual(72);

      const dockBtns = page.locator('[data-testid="agent-dock"] button');
      const btnCount = await dockBtns.count();
      expect(btnCount).toBe(4);
      for (let i = 0; i < btnCount; i++) {
        const box = await dockBtns.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(24);
        expect(box!.width).toBeGreaterThanOrEqual(24);
      }

      const stopBtnBg = await page
        .getByTestId('dock-stop-start')
        .evaluate((el) => window.getComputedStyle(el).backgroundColor);
      expect(isRgbMatch(stopBtnBg, 230, 50, 30)).toBe(true);

      errors.assertClean();
    } finally {
      await context.close();
    }
  });
});
