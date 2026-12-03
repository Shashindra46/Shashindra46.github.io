import { AGENTS, type AgentProfile, type AgentRole } from '../config/agents';

export interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/* M1 22-Agent Multiplayer Cursor Engine */
export type CursorMode = 'CLAIM' | 'TYPING' | 'IDLE_ORBIT';

const CLAIM_STAGGER_MS = 75;

interface EngineClockState {
  activeElapsedMs: number;
  lastClaimAtMs: number;
}

const engineClockMap = new WeakMap<MultiplayerCursorState[], EngineClockState>();

function getEngineClock(cursors: MultiplayerCursorState[]): EngineClockState {
  let clock = engineClockMap.get(cursors);
  if (!clock) {
    clock = {
      activeElapsedMs: 0,
      lastClaimAtMs: Number.NEGATIVE_INFINITY,
    };
    engineClockMap.set(cursors, clock);
  }
  return clock;
}

export interface Point {
  x: number;
  y: number;
}

export interface MultiplayerCursorState {
  id: number;
  color: string;
  textColor: string;
  role: AgentRole;
  mode: CursorMode;
  x: number;
  y: number;
  startX: number;
  startY: number;
  ctrl1X: number;
  ctrl1Y: number;
  ctrl2X: number;
  ctrl2Y: number;
  targetX: number;
  targetY: number;
  progress: number;
  durationMs: number;
  targetElementId: string | null;
  orbitAngle: number;
  orbitRadius: number;
  orbitSpeed: number;
}

export interface ClaimableElement {
  id: string;
  rect: RectBox;
  priority: number;
  preferredRole?: AgentRole;
}

export interface StepMultiplayerParams {
  nowMs: number;
  dtMs: number;
  viewport: { width: number; height: number };
  mouse: { x: number; y: number; active: boolean };
  claimQueue: ClaimableElement[];
  getElementRect: (id: string) => RectBox | null;
  getCaretPos: (id: string) => Point | null;
  isElementDone: (id: string) => boolean;
}

export interface StepMultiplayerEvents {
  claimed: Array<{ elementId: string; agent: AgentProfile }>;
  arrivedIds: string[];
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  if (max < min) return min;
  return val < min ? min : val > max ? max : val;
}

export function sanitize(val: number, fallback: number): number {
  return Number.isFinite(val) ? val : fallback;
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function evalCubicBezier(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  p3x: number,
  p3y: number,
  t: number,
): Point {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0x + 3 * uu * t * p1x + 3 * u * tt * p2x + ttt * p3x,
    y: uuu * p0y + 3 * uu * t * p1y + 3 * u * tt * p2y + ttt * p3y,
  };
}

function assignBezierFlight(
  cursor: MultiplayerCursorState,
  toX: number,
  toY: number,
  durationMs: number,
  jitterScale = 1,
): void {
  cursor.startX = cursor.x;
  cursor.startY = cursor.y;
  cursor.targetX = toX;
  cursor.targetY = toY;
  cursor.progress = 0;
  cursor.durationMs = Math.max(140, durationMs);

  const dx = toX - cursor.startX;
  const dy = toY - cursor.startY;
  const seed = ((cursor.id * 73 + Math.round(toX + toY)) % 100) / 100 - 0.5;
  const perpX = -dy * 0.24 * seed * jitterScale;
  const perpY = dx * 0.24 * seed * jitterScale;
  const jitterX = Math.sin(cursor.id * 1.9 + toY * 0.02) * 30 * jitterScale;
  const jitterY = Math.cos(cursor.id * 2.3 + toX * 0.02) * 30 * jitterScale;

  cursor.ctrl1X = cursor.startX + dx * 0.33 + perpX + jitterX;
  cursor.ctrl1Y = cursor.startY + dy * 0.33 + perpY + jitterY;
  cursor.ctrl2X = cursor.startX + dx * 0.66 - perpX * 0.7 - jitterX * 0.5;
  cursor.ctrl2Y = cursor.startY + dy * 0.66 - perpY * 0.7 - jitterY * 0.5;
}

export function createMultiplayerCursors(
  vpW: number,
  vpH: number,
): MultiplayerCursorState[] {
  const safeW = clamp(sanitize(vpW, 1440), 240, 8000);
  const safeH = clamp(sanitize(vpH, 900), 240, 8000);
  const cx = safeW / 2;
  const cy = safeH / 2;

  const cursors = AGENTS.map((agent) => {
    const x = clamp(cx + Math.cos(agent.orbitPhase) * agent.orbitRadius, 12, safeW - 28);
    const y = clamp(cy + Math.sin(agent.orbitPhase) * agent.orbitRadius, 12, safeH - 28);

    return {
      id: agent.id,
      color: agent.color,
      textColor: agent.textColor,
      role: agent.role,
      mode: 'IDLE_ORBIT' as CursorMode,
      x,
      y,
      startX: x,
      startY: y,
      ctrl1X: x,
      ctrl1Y: y,
      ctrl2X: x,
      ctrl2Y: y,
      targetX: x,
      targetY: y,
      progress: 0,
      durationMs: 240,
      targetElementId: null,
      orbitAngle: agent.orbitPhase,
      orbitRadius: agent.orbitRadius,
      orbitSpeed: agent.orbitSpeed,
    };
  });

  engineClockMap.set(cursors, {
    activeElapsedMs: 0,
    lastClaimAtMs: Number.NEGATIVE_INFINITY,
  });

  return cursors;
}

export function resetMultiplayerCursors(
  cursors: MultiplayerCursorState[],
  vpW: number,
  vpH: number,
): void {
  const safeW = clamp(sanitize(vpW, 1440), 240, 8000);
  const safeH = clamp(sanitize(vpH, 900), 240, 8000);
  const cx = safeW / 2;
  const cy = safeH / 2;

  const clock = getEngineClock(cursors);
  clock.activeElapsedMs = 0;
  clock.lastClaimAtMs = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < cursors.length; i++) {
    const c = cursors[i];
    const agent = AGENTS[c.id] ?? AGENTS[i % AGENTS.length];
    c.mode = 'IDLE_ORBIT';
    c.targetElementId = null;
    c.progress = 0;
    c.orbitAngle = agent.orbitPhase;
    c.x = clamp(cx + Math.cos(c.orbitAngle) * c.orbitRadius, 12, safeW - 28);
    c.y = clamp(cy + Math.sin(c.orbitAngle) * c.orbitRadius, 12, safeH - 28);
    c.startX = c.x;
    c.startY = c.y;
    c.targetX = c.x;
    c.targetY = c.y;
  }
}

export function stepMultiplayerEngine(
  cursors: MultiplayerCursorState[],
  params: StepMultiplayerParams,
): StepMultiplayerEvents {
  const events: StepMultiplayerEvents = {
    claimed: [],
    arrivedIds: [],
  };

  if (cursors.length === 0) return events;

  const vpW = clamp(sanitize(params.viewport.width, 1440), 240, 8000);
  const vpH = clamp(sanitize(params.viewport.height, 900), 240, 8000);
  const dtMs = clamp(sanitize(params.dtMs, 16.67), 0, 50);
  const nowMs = sanitize(params.nowMs, 0);
  const clock = getEngineClock(cursors);
  clock.activeElapsedMs += dtMs;

  // Step A: Release cursors whose target element is complete or gone
  for (let i = 0; i < cursors.length; i++) {
    const c = cursors[i];
    if (c.mode === 'CLAIM' || c.mode === 'TYPING') {
      if (!c.targetElementId || params.isElementDone(c.targetElementId)) {
        c.targetElementId = null;
        c.mode = 'IDLE_ORBIT';
        c.progress = 0;
      }
    }
  }

  // Step B: Assign idle cursors to highest-priority queued elements with cascade stagger
  const activeIds = new Set<string>();
  const freeCursors: MultiplayerCursorState[] = [];

  for (let i = 0; i < cursors.length; i++) {
    const c = cursors[i];
    if (c.targetElementId !== null && (c.mode === 'CLAIM' || c.mode === 'TYPING')) {
      activeIds.add(c.targetElementId);
    } else {
      freeCursors.push(c);
    }
  }

  if (clock.activeElapsedMs - clock.lastClaimAtMs >= CLAIM_STAGGER_MS) {
    for (let q = 0; q < params.claimQueue.length; q++) {
      if (freeCursors.length === 0) break;
      const item = params.claimQueue[q];
      if (activeIds.has(item.id)) continue;

      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      let bestMatchingIdx = -1;
      let bestMatchingDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < freeCursors.length; i++) {
        const dist = Math.hypot(
          freeCursors[i].x - item.rect.left,
          freeCursors[i].y - item.rect.top,
        );
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
        if (
          item.preferredRole &&
          freeCursors[i].role === item.preferredRole &&
          dist < bestMatchingDist
        ) {
          bestMatchingDist = dist;
          bestMatchingIdx = i;
        }
      }

      if (bestMatchingIdx !== -1) {
        bestIdx = bestMatchingIdx;
        bestDist = bestMatchingDist;
      }

      const [chosen] = freeCursors.splice(bestIdx, 1);
      const destX = clamp(item.rect.left + 4, 4, vpW - 24);
      const destY = clamp(item.rect.top + 4, 4, vpH - 24);
      chosen.mode = 'CLAIM';
      chosen.targetElementId = item.id;
      assignBezierFlight(chosen, destX, destY, clamp(bestDist * 0.48, 220, 260), 0.9);
      activeIds.add(item.id);
      clock.lastClaimAtMs = clock.activeElapsedMs;
      events.claimed.push({
        elementId: item.id,
        agent: AGENTS[chosen.id] ?? AGENTS[0],
      });
      break;
    }
  }

  // Step C: Advance every cursor according to its mode
  const idleCenterX = params.mouse.active ? sanitize(params.mouse.x, vpW / 2) : vpW / 2;
  const idleCenterY = params.mouse.active ? sanitize(params.mouse.y, vpH / 2) : vpH / 2;

  for (let i = 0; i < cursors.length; i++) {
    const c = cursors[i];

    if (c.mode === 'CLAIM') {
      const targetId = c.targetElementId;
      const liveRect = targetId ? params.getElementRect(targetId) : null;
      if (!targetId || !liveRect) {
        c.targetElementId = null;
        c.mode = 'IDLE_ORBIT';
      } else {
        c.targetX = clamp(liveRect.left + 4, 4, vpW - 24);
        c.targetY = clamp(liveRect.top + 4, 4, vpH - 24);
        c.progress = clamp(c.progress + dtMs / c.durationMs, 0, 1);
        const pos = evalCubicBezier(
          c.startX,
          c.startY,
          c.ctrl1X,
          c.ctrl1Y,
          c.ctrl2X,
          c.ctrl2Y,
          c.targetX,
          c.targetY,
          easeOutCubic(c.progress),
        );
        c.x = pos.x;
        c.y = pos.y;

        if (c.progress >= 1) {
          c.mode = 'TYPING';
          events.arrivedIds.push(targetId);
        }
      }
    } else if (c.mode === 'TYPING') {
      const targetId = c.targetElementId;
      const caret = targetId ? params.getCaretPos(targetId) : null;

      if (caret) {
        const tx = clamp(caret.x + 2, 4, vpW - 24);
        const ty = clamp(caret.y, 4, vpH - 24);
        const k = 1 - Math.exp(-(dtMs / 1000) * 22);
        c.x += (tx - c.x) * k;
        c.y += (ty - c.y) * k;
      } else {
        const rect = targetId ? params.getElementRect(targetId) : null;
        if (!rect) {
          c.targetElementId = null;
          c.mode = 'IDLE_ORBIT';
        } else {
          const tx = clamp(rect.left + 6, 4, vpW - 24);
          const ty = clamp(rect.top + Math.min(rect.height * 0.55, 16), 4, vpH - 24);
          const k = 1 - Math.exp(-(dtMs / 1000) * 18);
          c.x += (tx - c.x) * k;
          c.y += (ty - c.y) * k;
        }
      }
    } else {
      c.orbitAngle += (dtMs / 1000) * c.orbitSpeed;
      const r = c.orbitRadius + Math.sin(nowMs * 0.0014 + c.id * 1.3) * 6;
      const tx = clamp(idleCenterX + Math.cos(c.orbitAngle) * r, 12, vpW - 28);
      const ty = clamp(idleCenterY + Math.sin(c.orbitAngle) * r, 12, vpH - 28);
      const k = 1 - Math.exp(-(dtMs / 1000) * 6.0);
      c.x += (tx - c.x) * k;
      c.y += (ty - c.y) * k;
    }

    const minPad = c.mode === 'IDLE_ORBIT' ? 12 : 4;
    const maxPad = c.mode === 'IDLE_ORBIT' ? 28 : 24;
    c.x = clamp(sanitize(c.x, vpW / 2), minPad, vpW - maxPad);
    c.y = clamp(sanitize(c.y, vpH / 2), minPad, vpH - maxPad);
  }

  return events;
}
