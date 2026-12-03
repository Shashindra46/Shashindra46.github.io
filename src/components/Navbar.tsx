import { siteContent } from '../data/content';
import { AgentText } from './AgentText';

export function Navbar() {
  const { nav } = siteContent;

  return (
    <nav
      id="navbar"
      data-testid="navbar"
      aria-label="Primary navigation"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1rem)] rounded-full bg-[#111114]/90 backdrop-blur-md border border-white/10 px-3 py-1.5 flex items-center gap-2 sm:gap-4 shadow-2xl"
    >
      <a
        href="#home"
        aria-label="Lochana Punchihewa Home"
        className="flex items-center gap-2 shrink-0 group"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6321E] font-poster text-xs text-white leading-none transition-transform group-hover:scale-105">
          {nav.brandMark}
        </span>
        <span className="hidden sm:inline font-poster text-sm tracking-wider text-white">
          {nav.brandName}
        </span>
      </a>

      <div className="flex items-center gap-1.5 sm:gap-4">
        {nav.links.map((link) => (
          <a
            key={link.id}
            href={link.href}
            className="px-1.5 sm:px-2 py-1 font-mono text-[11px] sm:text-xs text-zinc-300 hover:text-white transition-colors whitespace-nowrap"
          >
            <AgentText as="span" priority={10}>
              {link.label}
            </AgentText>
          </a>
        ))}
      </div>
    </nav>
  );
}
