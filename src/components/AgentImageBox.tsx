import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AgentRole } from '../config/agents';
import {
  useAgentElement,
  useAgentSnapshot,
  useAgentStore,
} from '../context/AgentContext';
import type { Point } from '../lib/agentEngine';

const BOX_STEPS = 100;
const BOX_REVEAL_SPEED = 6.5;

export interface AgentImageBoxProps {
  children: ReactNode;
  label?: string;
  roleTag?: string;
  preferredRole?: AgentRole;
  priority?: number;
  className?: string;
  id?: string;
}

export function AgentImageBox({
  children,
  label = 'Media',
  roleTag = 'Designer • img',
  preferredRole = 'Designer',
  priority = 9,
  className = '',
  id,
}: AgentImageBoxProps) {
  const store = useAgentStore();
  const storeSnap = useAgentSnapshot();
  const autoId = useId();
  const elementId = id ?? autoId;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);
  const prevStatusRef = useRef<string>('pending');
  const [pillAtBottom, setPillAtBottom] = useState(false);
  const [fadingBoxColor, setFadingBoxColor] = useState<string | null>(null);

  const snap = useAgentElement(elementId);

  const progress =
    snap.status === 'done'
      ? 1
      : snap.status === 'typing'
        ? Math.min(1, Math.max(0, snap.visibleChars / BOX_STEPS))
        : 0;
  progressRef.current = progress;

  const getCaretPos = useCallback((): Point | null => {
    const el = rootRef.current;
    if (!el || !el.isConnected) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    const p = progressRef.current;
    return {
      x: rect.left + rect.width * p,
      y: rect.top + rect.height * p,
    };
  }, []);

  useLayoutEffect(() => {
    store.registerElement({
      id: elementId,
      textLength: BOX_STEPS,
      priority,
      speed: BOX_REVEAL_SPEED,
      preferredRole,
      el: rootRef.current,
      getCaretPos,
    });

    return () => {
      store.unregisterElement(elementId);
    };
  }, [store, elementId, priority, preferredRole, getCaretPos]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      store.setElementInViewport(elementId, true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          store.setElementInViewport(elementId, entry.isIntersecting);
        }
      },
      {
        threshold: 0.05,
        rootMargin: '40px 0px',
      },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [store, elementId]);

  const showBox = snap.status === 'claiming' || snap.status === 'typing';

  // Keep a short non-blocking visual fade when the cursor finishes naturally;
  // clear immediately when STOP / AGENTS OFF / reduced-motion is active.
  useEffect(() => {
    const immediate =
      storeSnap.stopped ||
      !storeSnap.agentsEnabled ||
      storeSnap.prefersReducedMotion;

    if (immediate) {
      setFadingBoxColor(null);
      prevStatusRef.current = snap.status;
      return;
    }

    if (prevStatusRef.current === 'typing' && snap.status === 'done') {
      const color = snap.agentColor ?? '#F97316';
      setFadingBoxColor(color);
      prevStatusRef.current = snap.status;
      const timer = window.setTimeout(() => {
        setFadingBoxColor(null);
      }, 280);
      return () => {
        window.clearTimeout(timer);
      };
    }

    if (snap.status !== 'done') {
      setFadingBoxColor(null);
    }
    prevStatusRef.current = snap.status;
  }, [
    snap.status,
    snap.agentColor,
    storeSnap.stopped,
    storeSnap.agentsEnabled,
    storeSnap.prefersReducedMotion,
  ]);

  useLayoutEffect(() => {
    if (!showBox || !rootRef.current) {
      setPillAtBottom(false);
      return;
    }
    const updatePillPos = () => {
      if (!rootRef.current) return;
      const rect = rootRef.current.getBoundingClientRect();
      setPillAtBottom(rect.top < 36);
    };
    updatePillPos();
    window.addEventListener('scroll', updatePillPos, { passive: true });
    return () => {
      window.removeEventListener('scroll', updatePillPos);
    };
  }, [showBox]);

  const boxColor = snap.agentColor ?? fadingBoxColor ?? '#F97316';
  const pillTextColor = snap.agentTextColor ?? '#050507';
  const boxPct =
    snap.status === 'claiming'
      ? 14
      : snap.status === 'typing'
        ? Math.min(100, Math.max(14, Math.round(14 + progress * 86)))
        : 100;

  const contentOpacity =
    snap.status === 'done'
      ? 1
      : snap.status === 'typing'
        ? Math.min(1, Math.max(0.12, progress))
        : 0;
  const clipBottomPct =
    snap.status === 'done'
      ? 0
      : snap.status === 'typing'
        ? Math.max(0, Math.round((1 - progress) * 100))
        : 100;

  return (
    <div
      ref={rootRef}
      data-swarm-box="true"
      data-swarm-label={label}
      data-agent-status={snap.status}
      className={`relative ${className}`.trim()}
    >
      {/* Revealed image + editorial rim glow clipped without moving the container layout box */}
      <div
        className="relative w-full h-full flex justify-center"
        style={{
          opacity: contentOpacity,
          clipPath: `inset(0 0 ${clipBottomPct}% 0)`,
        }}
      >
        {children}
      </div>

      {/* Bottom fade into #000000 remains intact at the base */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 bottom-0 z-20 h-32 bg-gradient-to-t from-[#000000] via-[#000000]/85 to-transparent"
      />

      {showBox && (
        <span
          aria-hidden="true"
          data-agent-box="true"
          className="pointer-events-none absolute top-0 left-0 z-30 border"
          style={{
            width: `${boxPct}%`,
            height: `${boxPct}%`,
            borderColor: boxColor,
          }}
        >
          <span
            data-agent-handle="true"
            className="absolute -top-[3px] -left-[3px] h-[5px] w-[5px] bg-white border"
            style={{ borderColor: boxColor }}
          />
          <span
            data-agent-handle="true"
            className="absolute -top-[3px] -right-[3px] h-[5px] w-[5px] bg-white border"
            style={{ borderColor: boxColor }}
          />
          <span
            data-agent-handle="true"
            className="absolute -bottom-[3px] -left-[3px] h-[5px] w-[5px] bg-white border"
            style={{ borderColor: boxColor }}
          />
          <span
            data-agent-handle="true"
            className="absolute -bottom-[3px] -right-[3px] h-[5px] w-[5px] bg-white border"
            style={{ borderColor: boxColor }}
          />
          <span
            data-agent-pill="true"
            className={`absolute ${pillAtBottom ? '-bottom-5' : '-top-5'} left-0 rounded-[3px] px-1.5 py-[2px] font-mono text-[9px] font-semibold leading-none whitespace-nowrap shadow-sm`}
            style={{
              backgroundColor: boxColor,
              color: pillTextColor,
            }}
          >
            {roleTag}
          </span>
        </span>
      )}

      {!showBox && fadingBoxColor && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 border opacity-0 transition-opacity duration-300"
          style={{ borderColor: fadingBoxColor }}
        />
      )}
    </div>
  );
}
