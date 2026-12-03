import { useSyncExternalStore } from 'react';
import {
  useOptionalAgentStore,
  type AgentStoreSnapshot,
} from '../context/AgentContext';

const noopSubscribe = () => () => {};
const getNullSnapshot = (): AgentStoreSnapshot | null => null;

export function AgentDock() {
  const store = useOptionalAgentStore();
  const snap = useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.getSnapshot : getNullSnapshot,
    store ? store.getSnapshot : getNullSnapshot,
  );

  if (!store || !snap) {
    return null;
  }

  const isLive = !snap.stopped && snap.agentsEnabled && !snap.prefersReducedMotion;
  const dotClass = !isLive
    ? 'bg-zinc-500'
    : snap.paused
      ? 'bg-[#F59E0B]'
      : 'bg-[#10B981] animate-pulse';

  const pauseDisabled =
    snap.stopped || !snap.agentsEnabled || snap.prefersReducedMotion;

  return (
    <aside
      data-testid="agent-dock"
      aria-label="22-agent construction controls"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1rem)] rounded-full bg-[#111114]/95 backdrop-blur-md border border-white/10 px-2.5 sm:px-3 py-1.5 shadow-2xl flex items-center gap-1 sm:gap-2 font-mono text-[9px] sm:text-[11px] text-white whitespace-nowrap"
    >
      <div
        data-testid="dock-status"
        className="flex items-center gap-1.5 px-1 sm:px-1.5 text-zinc-200 tracking-wide"
      >
        <span
          className={`inline-block h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full ${dotClass}`}
          aria-hidden="true"
        />
        <span className="font-semibold">{snap.agentCount} AGENTS LIVE</span>
      </div>

      <span
        className="hidden sm:block h-3 w-px bg-white/15"
        aria-hidden="true"
      />

      <button
        type="button"
        data-testid="dock-pause"
        disabled={pauseDisabled}
        onClick={() => store.togglePause()}
        aria-label={snap.paused ? 'Resume agents' : 'Pause agents'}
        className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full px-1.5 sm:px-2 py-0.5 text-zinc-200 hover:bg-white/10 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
      >
        {snap.paused ? '▶' : '||'}
      </button>

      <button
        type="button"
        data-testid="dock-replay"
        onClick={() => store.replay()}
        aria-label="Replay 22-agent construction"
        className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full px-1.5 sm:px-2 py-0.5 text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
      >
        ↻
      </button>

      <button
        type="button"
        data-testid="dock-agents-toggle"
        onClick={() => store.toggleAgents()}
        aria-pressed={snap.agentsEnabled}
        className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full px-1.5 sm:px-2 py-0.5 text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
      >
        {snap.agentsEnabled ? 'AGENTS ON' : 'AGENTS OFF'}
      </button>

      <button
        type="button"
        data-testid="dock-stop-start"
        onClick={() => {
          if (snap.stopped) {
            store.start();
          } else {
            store.stop();
          }
        }}
        className="min-h-[24px] min-w-[24px] inline-flex items-center justify-center rounded-full bg-[#E6321E] hover:bg-[#ff3b24] text-white font-semibold px-2 sm:px-3 py-0.5 sm:py-1 transition-colors cursor-pointer"
      >
        {snap.stopped ? 'START' : 'STOP'}
      </button>
    </aside>
  );
}
