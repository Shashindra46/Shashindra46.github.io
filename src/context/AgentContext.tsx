import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { AGENT_COUNT, type AgentProfile, type AgentRole } from '../config/agents';
import {
  clamp,
  sanitize,
  type ClaimableElement,
  type Point,
  type RectBox,
} from '../lib/agentEngine';

export type AgentElementStatus = 'pending' | 'claiming' | 'typing' | 'done';

export interface AgentElementSnapshot {
  status: AgentElementStatus;
  visibleChars: number;
  agentId: number | null;
  agentColor: string | null;
  agentRole: AgentRole | null;
  agentTextColor: string | null;
}

export interface AgentStoreSnapshot {
  agentCount: number;
  agentsEnabled: boolean;
  paused: boolean;
  stopped: boolean;
  prefersReducedMotion: boolean;
  totalCount: number;
  completedCount: number;
  allDone: boolean;
  replayNonce: number;
}

export interface RegisterElementOptions {
  id: string;
  textLength: number;
  priority?: number;
  speed?: number;
  preferredRole?: AgentRole;
  el: HTMLElement | null;
  getCaretPos: () => Point | null;
}

interface InternalRecord {
  id: string;
  textLength: number;
  priority: number;
  preferredRole?: AgentRole;
  speedMsPerChar: number;
  speedFactor: number;
  el: HTMLElement | null;
  getCaretPos: () => Point | null;
  mounted: boolean;
  inViewport: boolean;
  hasBeenSeen: boolean;
  regOrder: number;
  charAccumulator: number;
  claimStartedAt: number;
  snapshot: AgentElementSnapshot;
}

const PENDING_SNAPSHOT: AgentElementSnapshot = Object.freeze({
  status: 'pending',
  visibleChars: 0,
  agentId: null,
  agentColor: null,
  agentRole: null,
  agentTextColor: null,
});

const DONE_SNAPSHOT: AgentElementSnapshot = Object.freeze({
  status: 'done',
  visibleChars: Number.MAX_SAFE_INTEGER,
  agentId: null,
  agentColor: null,
  agentRole: null,
  agentTextColor: null,
});

function measureElementRect(el: HTMLElement | null): RectBox | null {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}

function isRectInViewport(rect: RectBox | null): boolean {
  if (!rect || typeof window === 'undefined') return false;
  return rect.top < window.innerHeight + 40 && rect.bottom > -40;
}

function computeSpeedMsPerChar(textLength: number, explicitSpeed?: number): number {
  if (explicitSpeed !== undefined && Number.isFinite(explicitSpeed)) {
    return clamp(explicitSpeed, 4, 80);
  }
  const safeLen = Math.max(1, sanitize(textLength, 1));
  return clamp(650 / safeLen, 5.5, 22);
}

export function createAgentStore() {
  const records = new Map<string, InternalRecord>();
  const storeListeners = new Set<() => void>();
  const elementListeners = new Map<string, Set<() => void>>();

  let agentsEnabled = true;
  let paused = false;
  let stopped = false;
  let prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let replayNonce = 0;
  let regCounter = 0;
  let rafId = 0;
  let lastTickMs = 0;

  let cachedStoreSnapshot: AgentStoreSnapshot = {
    agentCount: AGENT_COUNT,
    agentsEnabled,
    paused,
    stopped,
    prefersReducedMotion,
    totalCount: 0,
    completedCount: 0,
    allDone: false,
    replayNonce,
  };

  function isImmediateMode(): boolean {
    return stopped || !agentsEnabled || prefersReducedMotion;
  }

  function refreshStoreSnapshot(): void {
    let totalCount = 0;
    let completedCount = 0;
    for (const rec of records.values()) {
      if (!rec.mounted) continue;
      totalCount += 1;
      if (rec.snapshot.status === 'done') {
        completedCount += 1;
      }
    }

    const allDone = totalCount > 0 && completedCount === totalCount;
    if (
      cachedStoreSnapshot.agentsEnabled === agentsEnabled &&
      cachedStoreSnapshot.paused === paused &&
      cachedStoreSnapshot.stopped === stopped &&
      cachedStoreSnapshot.prefersReducedMotion === prefersReducedMotion &&
      cachedStoreSnapshot.totalCount === totalCount &&
      cachedStoreSnapshot.completedCount === completedCount &&
      cachedStoreSnapshot.allDone === allDone &&
      cachedStoreSnapshot.replayNonce === replayNonce
    ) {
      return;
    }

    cachedStoreSnapshot = {
      agentCount: AGENT_COUNT,
      agentsEnabled,
      paused,
      stopped,
      prefersReducedMotion,
      totalCount,
      completedCount,
      allDone,
      replayNonce,
    };
  }

  function emitStore(): void {
    refreshStoreSnapshot();
    for (const listener of storeListeners) {
      listener();
    }
  }

  function emitElement(id: string): void {
    const listeners = elementListeners.get(id);
    if (!listeners) return;
    for (const listener of listeners) {
      listener();
    }
  }

  function cancelTypingLoop(): void {
    if (rafId !== 0 && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function hasActiveTypingOrClaiming(): boolean {
    for (const rec of records.values()) {
      if (
        rec.mounted &&
        (rec.snapshot.status === 'typing' || rec.snapshot.status === 'claiming')
      ) {
        return true;
      }
    }
    return false;
  }

  function revealAllImmediately(): void {
    cancelTypingLoop();
    const changedIds: string[] = [];

    for (const rec of records.values()) {
      if (
        rec.snapshot.status !== 'done' ||
        rec.snapshot.visibleChars !== rec.textLength ||
        rec.snapshot.agentId !== null
      ) {
        rec.charAccumulator = rec.textLength * rec.speedMsPerChar;
        rec.snapshot = {
          status: 'done',
          visibleChars: rec.textLength,
          agentId: null,
          agentColor: null,
          agentRole: null,
          agentTextColor: null,
        };
        changedIds.push(rec.id);
      }
    }

    for (const id of changedIds) {
      emitElement(id);
    }
    emitStore();
  }

  function stepTypingLoop(now: number): void {
    rafId = 0;
    if (paused || isImmediateMode()) {
      lastTickMs = now;
      return;
    }

    const dtMs = lastTickMs > 0 ? clamp(now - lastTickMs, 0, 50) : 16.67;
    lastTickMs = now;

    const changedElements: string[] = [];
    let completedAny = false;
    let stillActive = false;

    for (const rec of records.values()) {
      if (!rec.mounted) continue;

      if (rec.snapshot.status === 'claiming') {
        stillActive = true;
        // Safety fallback if cursors overlay is absent (e.g. unit tests)
        if (now - rec.claimStartedAt > 700) {
          if (rec.textLength === 0) {
            rec.snapshot = {
              status: 'done',
              visibleChars: 0,
              agentId: null,
              agentColor: null,
              agentRole: null,
              agentTextColor: null,
            };
            completedAny = true;
          } else {
            rec.snapshot = {
              ...rec.snapshot,
              status: 'typing',
            };
            rec.charAccumulator = 0;
          }
          changedElements.push(rec.id);
        }
        continue;
      }

      if (rec.snapshot.status !== 'typing') continue;

      if (rec.textLength === 0) {
        rec.snapshot = {
          status: 'done',
          visibleChars: 0,
          agentId: null,
          agentColor: null,
          agentRole: null,
          agentTextColor: null,
        };
        changedElements.push(rec.id);
        completedAny = true;
        continue;
      }

      rec.charAccumulator += dtMs * rec.speedFactor;
      const nextChars = Math.min(
        rec.textLength,
        Math.floor(rec.charAccumulator / rec.speedMsPerChar),
      );

      if (nextChars >= rec.textLength) {
        rec.snapshot = {
          status: 'done',
          visibleChars: rec.textLength,
          agentId: null,
          agentColor: null,
          agentRole: null,
          agentTextColor: null,
        };
        changedElements.push(rec.id);
        completedAny = true;
      } else {
        stillActive = true;
        if (nextChars !== rec.snapshot.visibleChars) {
          rec.snapshot = {
            ...rec.snapshot,
            visibleChars: nextChars,
          };
          changedElements.push(rec.id);
        }
      }
    }

    for (const id of changedElements) {
      emitElement(id);
    }

    if (completedAny) {
      emitStore();
    }

    if (stillActive && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(stepTypingLoop);
    }
  }

  function ensureTypingLoop(): void {
    if (rafId !== 0 || paused || isImmediateMode()) return;
    if (!hasActiveTypingOrClaiming()) return;
    if (typeof requestAnimationFrame !== 'function') return;

    lastTickMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    rafId = requestAnimationFrame(stepTypingLoop);
  }

  function resetAllForLiveBuild(): void {
    cancelTypingLoop();
    const changedIds: string[] = [];

    for (const rec of records.values()) {
      const rect = measureElementRect(rec.el);
      const visible = isRectInViewport(rect);
      rec.inViewport = visible;
      rec.hasBeenSeen = visible;
      rec.charAccumulator = 0;
      rec.claimStartedAt = 0;

      if (prefersReducedMotion || rec.textLength === 0) {
        rec.snapshot = {
          status: 'done',
          visibleChars: rec.textLength,
          agentId: null,
          agentColor: null,
          agentRole: null,
          agentTextColor: null,
        };
      } else {
        rec.snapshot = {
          status: 'pending',
          visibleChars: 0,
          agentId: null,
          agentColor: null,
          agentRole: null,
          agentTextColor: null,
        };
      }
      changedIds.push(rec.id);
    }

    for (const id of changedIds) {
      emitElement(id);
    }
    emitStore();
  }

  return {
    subscribe(listener: () => void): () => void {
      storeListeners.add(listener);
      return () => {
        storeListeners.delete(listener);
      };
    },

    getSnapshot(): AgentStoreSnapshot {
      return cachedStoreSnapshot;
    },

    subscribeElement(id: string, listener: () => void): () => void {
      let set = elementListeners.get(id);
      if (!set) {
        set = new Set();
        elementListeners.set(id, set);
      }
      set.add(listener);
      return () => {
        const current = elementListeners.get(id);
        if (!current) return;
        current.delete(listener);
        if (current.size === 0) {
          elementListeners.delete(id);
        }
      };
    },

    getElementSnapshot(id: string): AgentElementSnapshot {
      const rec = records.get(id);
      if (rec) return rec.snapshot;
      return isImmediateMode() ? DONE_SNAPSHOT : PENDING_SNAPSHOT;
    },

    registerElement(opts: RegisterElementOptions): void {
      const textLength = Math.max(0, Math.floor(sanitize(opts.textLength, 0)));
      const speedMsPerChar = computeSpeedMsPerChar(textLength, opts.speed);
      const priority = sanitize(opts.priority ?? 0, 0);
      const rect = measureElementRect(opts.el);
      const visible = isRectInViewport(rect);
      const immediate = isImmediateMode() || textLength === 0;

      const existing = records.get(opts.id);
      if (existing) {
        existing.textLength = textLength;
        existing.priority = priority;
        existing.preferredRole = opts.preferredRole;
        existing.speedMsPerChar = speedMsPerChar;
        existing.el = opts.el;
        existing.getCaretPos = opts.getCaretPos;
        existing.mounted = true;
        if (visible) {
          existing.inViewport = true;
          existing.hasBeenSeen = true;
        }
        if (immediate) {
          existing.snapshot = {
            status: 'done',
            visibleChars: textLength,
            agentId: null,
            agentColor: null,
            agentRole: null,
            agentTextColor: null,
          };
        } else if (existing.snapshot.status === 'done') {
          existing.snapshot = {
            ...existing.snapshot,
            visibleChars: textLength,
          };
        }
        emitElement(opts.id);
        emitStore();
        return;
      }

      const snapshot: AgentElementSnapshot = immediate
        ? {
            status: 'done',
            visibleChars: textLength,
            agentId: null,
            agentColor: null,
            agentRole: null,
            agentTextColor: null,
          }
        : {
            status: 'pending',
            visibleChars: 0,
            agentId: null,
            agentColor: null,
            agentRole: null,
            agentTextColor: null,
          };

      records.set(opts.id, {
        id: opts.id,
        textLength,
        priority,
        preferredRole: opts.preferredRole,
        speedMsPerChar,
        speedFactor: 1,
        el: opts.el,
        getCaretPos: opts.getCaretPos,
        mounted: true,
        inViewport: visible,
        hasBeenSeen: visible,
        regOrder: regCounter++,
        charAccumulator: immediate ? textLength * speedMsPerChar : 0,
        claimStartedAt: 0,
        snapshot,
      });

      emitElement(opts.id);
      emitStore();
    },

    unregisterElement(id: string): void {
      if (records.delete(id)) {
        if (!hasActiveTypingOrClaiming()) {
          cancelTypingLoop();
        }
        emitStore();
      }
    },

    setElementInViewport(id: string, visible: boolean): void {
      const rec = records.get(id);
      if (!rec) return;
      rec.inViewport = visible;
      if (visible) {
        rec.hasBeenSeen = true;
      }
    },

    getClaimQueue(): ClaimableElement[] {
      if (paused || isImmediateMode()) return [];

      const candidates: Array<{
        item: ClaimableElement;
        inViewport: boolean;
        regOrder: number;
      }> = [];

      for (const rec of records.values()) {
        if (!rec.mounted) continue;
        if (rec.snapshot.status !== 'pending') continue;
        if (!rec.inViewport && !rec.hasBeenSeen) continue;

        const rect = measureElementRect(rec.el);
        if (!rect) continue;

        candidates.push({
          item: {
            id: rec.id,
            rect,
            priority: rec.priority,
            preferredRole: rec.preferredRole,
          },
          inViewport: rec.inViewport,
          regOrder: rec.regOrder,
        });
      }

      candidates.sort((a, b) => {
        if (a.inViewport !== b.inViewport) {
          return a.inViewport ? -1 : 1;
        }
        if (a.item.priority !== b.item.priority) {
          return b.item.priority - a.item.priority;
        }
        if (Math.abs(a.item.rect.top - b.item.rect.top) > 4) {
          return a.item.rect.top - b.item.rect.top;
        }
        return a.regOrder - b.regOrder;
      });

      return candidates.map((entry) => entry.item);
    },

    claimElement(id: string, agent: AgentProfile): void {
      if (paused || isImmediateMode()) return;
      const rec = records.get(id);
      if (!rec || !rec.mounted || rec.snapshot.status !== 'pending') return;

      rec.speedFactor = agent.speedFactor;
      rec.claimStartedAt =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      rec.snapshot = {
        status: 'claiming',
        visibleChars: 0,
        agentId: agent.id,
        agentColor: agent.color,
        agentRole: agent.role,
        agentTextColor: agent.textColor,
      };
      emitElement(id);
      ensureTypingLoop();
    },

    arriveElement(id: string): void {
      if (isImmediateMode()) return;
      const rec = records.get(id);
      if (!rec || !rec.mounted || rec.snapshot.status !== 'claiming') return;

      if (rec.textLength === 0) {
        rec.snapshot = {
          status: 'done',
          visibleChars: 0,
          agentId: null,
          agentColor: null,
          agentRole: null,
          agentTextColor: null,
        };
        emitElement(id);
        emitStore();
        return;
      }

      rec.charAccumulator = 0;
      rec.snapshot = {
        ...rec.snapshot,
        status: 'typing',
      };
      emitElement(id);
      ensureTypingLoop();
    },

    isElementDone(id: string): boolean {
      const rec = records.get(id);
      return !rec || rec.snapshot.status === 'done';
    },

    getElementRect(id: string): RectBox | null {
      const rec = records.get(id);
      return rec ? measureElementRect(rec.el) : null;
    },

    getCaretPos(id: string): Point | null {
      const rec = records.get(id);
      return rec ? rec.getCaretPos() : null;
    },

    pause(): void {
      if (paused || isImmediateMode()) return;
      paused = true;
      cancelTypingLoop();
      emitStore();
    },

    resume(): void {
      if (!paused) return;
      paused = false;
      emitStore();
      ensureTypingLoop();
    },

    togglePause(): void {
      if (isImmediateMode()) return;
      if (paused) {
        this.resume();
      } else {
        this.pause();
      }
    },

    stop(): void {
      if (stopped) return;
      stopped = true;
      paused = false;
      revealAllImmediately();
    },

    start(): void {
      stopped = false;
      paused = false;
      agentsEnabled = true;
      replayNonce += 1;
      resetAllForLiveBuild();
    },

    replay(): void {
      stopped = false;
      paused = false;
      agentsEnabled = true;
      replayNonce += 1;
      resetAllForLiveBuild();
    },

    toggleAgents(): void {
      agentsEnabled = !agentsEnabled;
      if (!agentsEnabled) {
        paused = false;
        revealAllImmediately();
      } else {
        emitStore();
        ensureTypingLoop();
      }
    },

    setPrefersReducedMotion(reduced: boolean): void {
      if (prefersReducedMotion === reduced) return;
      prefersReducedMotion = reduced;
      if (reduced) {
        paused = false;
        revealAllImmediately();
      } else {
        emitStore();
      }
    },

    dispose(): void {
      cancelTypingLoop();
      storeListeners.clear();
      elementListeners.clear();
      records.clear();
    },
  };
}

export type AgentStore = ReturnType<typeof createAgentStore>;

export const AgentContext = createContext<AgentStore | null>(null);

export function AgentProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<AgentStore | null>(null);
  if (storeRef.current === null) {
    storeRef.current = createAgentStore();
  }
  const store = storeRef.current;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    store.setPrefersReducedMotion(mq.matches);

    const onChange = (event: MediaQueryListEvent) => {
      store.setPrefersReducedMotion(event.matches);
    };

    mq.addEventListener('change', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
    };
  }, [store]);

  useEffect(() => {
    return () => {
      store.dispose();
    };
  }, [store]);

  return <AgentContext.Provider value={store}>{children}</AgentContext.Provider>;
}

export function useOptionalAgentStore(): AgentStore | null {
  return useContext(AgentContext);
}

export function useAgentStore(): AgentStore {
  const store = useContext(AgentContext);
  if (!store) {
    throw new Error('useAgentStore must be used inside AgentProvider');
  }
  return store;
}

export function useAgentSnapshot(): AgentStoreSnapshot {
  const store = useAgentStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function useAgentElement(id: string): AgentElementSnapshot {
  const store = useAgentStore();
  return useSyncExternalStore(
    (listener) => store.subscribeElement(id, listener),
    () => store.getElementSnapshot(id),
    () => store.getElementSnapshot(id),
  );
}
