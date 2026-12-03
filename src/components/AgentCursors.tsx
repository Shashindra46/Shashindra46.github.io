import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AGENTS } from '../config/agents';
import {
  useOptionalAgentStore,
  type AgentStoreSnapshot,
} from '../context/AgentContext';
import {
  createMultiplayerCursors,
  resetMultiplayerCursors,
  stepMultiplayerEngine,
  type MultiplayerCursorState,
} from '../lib/agentEngine';

const noopSubscribe = () => () => {};
const getNullSnapshot = (): AgentStoreSnapshot | null => null;

export function AgentCursors() {
  const store = useOptionalAgentStore();
  const snap = useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.getSnapshot : getNullSnapshot,
    store ? store.getSnapshot : getNullSnapshot,
  );

  const cursorElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const cursorsRef = useRef<MultiplayerCursorState[] | null>(null);
  const prevReplayRef = useRef<number>(snap?.replayNonce ?? 0);

  if (cursorsRef.current === null) {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const h = typeof window !== 'undefined' ? window.innerHeight : 900;
    cursorsRef.current = createMultiplayerCursors(w, h);
  }

  const active =
    Boolean(store) &&
    Boolean(snap) &&
    !snap?.prefersReducedMotion &&
    Boolean(snap?.agentsEnabled) &&
    !snap?.stopped;

  useEffect(() => {
    if (!store || !active) return;

    const cursors = cursorsRef.current!;
    const mouse = { x: -9999, y: -9999, active: false };

    const onPointerMove = (event: PointerEvent) => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.active = true;
    };

    const onMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave, { passive: true });

    let rafId = 0;
    let lastNow = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const tick = (now: number) => {
      const dtMs = Math.max(0, Math.min(50, now - lastNow));
      lastNow = now;

      const curSnap = store.getSnapshot();
      if (curSnap.prefersReducedMotion || !curSnap.agentsEnabled || curSnap.stopped) {
        return;
      }

      if (curSnap.replayNonce !== prevReplayRef.current) {
        prevReplayRef.current = curSnap.replayNonce;
        resetMultiplayerCursors(cursors, window.innerWidth, window.innerHeight);
      }

      if (!curSnap.paused) {
        const events = stepMultiplayerEngine(cursors, {
          nowMs: now,
          dtMs,
          viewport: {
            width: window.innerWidth,
            height: window.innerHeight,
          },
          mouse,
          claimQueue: store.getClaimQueue(),
          getElementRect: store.getElementRect,
          getCaretPos: store.getCaretPos,
          isElementDone: store.isElementDone,
        });

        for (let i = 0; i < events.claimed.length; i++) {
          const item = events.claimed[i];
          store.claimElement(item.elementId, item.agent);
        }
        for (let i = 0; i < events.arrivedIds.length; i++) {
          store.arriveElement(events.arrivedIds[i]);
        }
      }

      for (let i = 0; i < cursors.length; i++) {
        const el = cursorElsRef.current[i];
        if (!el) continue;
        const c = cursors[i];
        el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [store, active]);

  if (!active) {
    return null;
  }

  return (
    <div
      data-testid="agent-cursors-overlay"
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-[45]"
    >
      {AGENTS.map((agent, idx) => {
        const initial = cursorsRef.current?.[idx];
        const initialTransform = initial
          ? `translate3d(${initial.x.toFixed(1)}px, ${initial.y.toFixed(1)}px, 0)`
          : 'translate3d(0px, 0px, 0)';

        return (
          <div
            key={agent.id}
            ref={(el) => {
              cursorElsRef.current[idx] = el;
            }}
            data-testid="agent-cursor"
            data-agent-cursor="true"
            data-agent-color={agent.color}
            data-agent-role={agent.role}
            className="pointer-events-none absolute top-0 left-0 will-change-transform"
            style={{ transform: initialTransform }}
          >
            <div className="relative">
              <svg
                width="17"
                height="17"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{ filter: `drop-shadow(0 0 4px ${agent.color}55)` }}
              >
                <path
                  d="M1.5 1.2L2.4 13.4L5.6 10.1L8.3 14.3L10.1 13.2L7.5 9.1L12.1 8.5L1.5 1.2Z"
                  fill={agent.color}
                  stroke="#0A0A0C"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </svg>

              <span
                className="hidden sm:inline-block absolute left-[14px] top-[14px] rounded-[3px] px-1.5 py-[2px] font-mono text-[9px] font-semibold leading-none whitespace-nowrap shadow-sm"
                style={{
                  backgroundColor: agent.color,
                  color: agent.textColor,
                }}
              >
                {agent.role}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
