import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useAgentElement, useAgentStore } from '../context/AgentContext';
import type { Point } from '../lib/agentEngine';

export interface AgentTextProps {
  children: string;
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'div' | 'li';
  className?: string;
  speed?: number;
  priority?: number;
  id?: string;
}

export function AgentText({
  children,
  as = 'span',
  className = '',
  speed,
  priority = 0,
  id,
}: AgentTextProps) {
  const store = useAgentStore();
  const autoId = useId();
  const elementId = id ?? autoId;

  const rootRef = useRef<HTMLElement | null>(null);
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const [pillAtBottom, setPillAtBottom] = useState(false);

  const snap = useAgentElement(elementId);

  const getCaretPos = useCallback((): Point | null => {
    const caretEl = caretRef.current;
    if (!caretEl || !caretEl.isConnected) return null;
    const rect = caretEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0 && rect.top === 0 && rect.left === 0) {
      return null;
    }
    return {
      x: rect.left,
      y: rect.top + rect.height * 0.45,
    };
  }, []);

  useLayoutEffect(() => {
    store.registerElement({
      id: elementId,
      textLength: children.length,
      priority,
      speed,
      el: rootRef.current,
      getCaretPos,
    });

    return () => {
      store.unregisterElement(elementId);
    };
  }, [store, elementId, children.length, priority, speed, getCaretPos]);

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
  const showCaret = snap.status === 'typing';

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

  const Tag = as;
  const isInline = as === 'span';
  const visibleLen =
    snap.status === 'done'
      ? children.length
      : Math.min(children.length, snap.visibleChars);
  const typedText = children.slice(0, visibleLen);
  const remainingText = children.slice(visibleLen);
  const boxColor = snap.agentColor ?? '#3B82F6';
  const pillTextColor = snap.agentTextColor ?? '#050507';
  const roleLabel = snap.agentRole ?? 'Typewriter';

  const typedLayerRef = useRef<HTMLSpanElement | null>(null);

  const setRootRef = useCallback((node: HTMLElement | null) => {
    rootRef.current = node;
  }, []);

  useLayoutEffect(() => {
    const caret = caretRef.current;
    const root = rootRef.current;
    const layer = typedLayerRef.current;
    if (!showCaret || !caret || !root || !layer) return;

    const rootRect = root.getBoundingClientRect();
    const range = document.createRange();
    let targetX: number | null = null;
    let targetY: number | null = null;

    if (typedText.length > 0 && layer.firstChild?.nodeType === Node.TEXT_NODE) {
      const len = layer.firstChild.textContent?.length ?? 0;
      if (len > 0) {
        range.setStart(layer.firstChild, len - 1);
        range.setEnd(layer.firstChild, len);
        const rects = range.getClientRects();
        const last = rects[rects.length - 1];
        if (last && last.height > 0) {
          targetX = last.right - rootRect.left;
          targetY = last.top - rootRect.top + last.height * 0.1;
        }
      }
    }

    if (targetX === null || targetY === null) {
      const remSpan = layer.querySelector('span');
      const remText = remSpan?.firstChild;
      if (
        remText &&
        remText.nodeType === Node.TEXT_NODE &&
        (remText.textContent?.length ?? 0) > 0
      ) {
        range.setStart(remText, 0);
        range.setEnd(remText, 1);
        const rects = range.getClientRects();
        const first = rects[0];
        if (first && first.height > 0) {
          targetX = first.left - rootRect.left;
          targetY = first.top - rootRect.top + first.height * 0.1;
        }
      }
    }

    if (targetX === null || targetY === null) {
      const layerRect = layer.getBoundingClientRect();
      targetX = layerRect.left - rootRect.left;
      targetY = layerRect.top - rootRect.top;
    }

    caret.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
  }, [showCaret, typedText, remainingText]);

  const combinedClassName = `relative ${isInline ? 'inline-block' : ''} ${className}`.trim();

  return (
    <Tag
      ref={setRootRef as never}
      data-agent-text="true"
      data-agent-status={snap.status}
      className={combinedClassName}
    >
      <span className="sr-only">{children}</span>

      <span aria-hidden="true" className={isInline ? 'inline-grid' : 'grid'}>
        <span className="col-start-1 row-start-1 invisible pointer-events-none select-none">
          {children}
        </span>

        <span ref={typedLayerRef} className="col-start-1 row-start-1">
          {typedText}
          {remainingText && (
            <span className="invisible pointer-events-none select-none">
              {remainingText}
            </span>
          )}
        </span>
      </span>

      {showCaret && (
        <span
          ref={caretRef}
          data-agent-caret="true"
          className="pointer-events-none absolute left-0 top-0 w-[2px] h-[0.85em] animate-pulse"
          style={{ backgroundColor: boxColor }}
        />
      )}

      {showBox && (
        <span
          aria-hidden="true"
          data-agent-box="true"
          className="pointer-events-none absolute -inset-[2px] z-20 border"
          style={{ borderColor: boxColor }}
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
            {roleLabel}
          </span>
        </span>
      )}
    </Tag>
  );
}
