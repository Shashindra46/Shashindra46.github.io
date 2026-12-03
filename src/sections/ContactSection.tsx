import { useEffect, useRef, useState } from 'react';
import { AgentText } from '../components/AgentText';
import { siteContent } from '../data/content';
import { copyTextWithFallback } from '../lib/clipboard';

export function ContactSection() {
  const { contact } = siteContent;
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    const success = await copyTextWithFallback(contact.email);
    if (!isMountedRef.current) return;

    setCopyState(success ? 'copied' : 'failed');
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      if (!isMountedRef.current) return;
      setCopyState('idle');
      timerRef.current = null;
    }, 2200);
  };

  return (
    <section id="contact" className="pt-20 sm:pt-28 pb-24 lg:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column */}
          <div className="lg:col-span-4 space-y-5">
            <AgentText
              as="span"
              priority={2}
              className="font-mono text-xs uppercase tracking-[0.22em] text-[#E6321E] font-semibold"
            >
              {contact.eyebrow}
            </AgentText>

            <h2 className="font-poster uppercase text-5xl sm:text-6xl leading-[0.9] flex flex-col items-start">
              <AgentText as="span" priority={2} className="text-white">
                {contact.headlineTop}
              </AgentText>
              <AgentText as="span" priority={2} className="text-[#E6321E]">
                {contact.headlineAccent}
              </AgentText>
            </h2>

            <AgentText
              as="p"
              priority={1}
              className="text-sm text-zinc-400 leading-relaxed max-w-sm"
            >
              {contact.availability}
            </AgentText>

            <div className="pt-1">
              <a
                href={`mailto:${contact.email}?subject=Software%20Engineering%20Opportunity`}
                data-testid="contact-mailto-link"
                className="inline-flex items-center gap-2 rounded-md bg-[#E6321E] hover:bg-[#ff3b24] px-4 py-2 font-mono text-xs uppercase tracking-wider font-semibold text-white transition-colors"
              >
                <span>SEND EMAIL ↗</span>
              </a>
            </div>
          </div>

          {/* Center Column: 4 Interactive Rows */}
          <div className="lg:col-span-5 border-t border-[#1C1C21]">
            <button
              type="button"
              onClick={handleCopyEmail}
              aria-label={`Copy email address ${contact.email}`}
              className="group w-full py-4 border-b border-[#1C1C21] flex items-center justify-between gap-4 text-left cursor-pointer"
            >
              <AgentText
                as="span"
                priority={2}
                className="font-mono text-sm sm:text-base text-white group-hover:text-[#E6321E] transition-colors"
              >
                {contact.email}
              </AgentText>

              <span className="flex items-center gap-2.5 shrink-0">
                {copyState === 'copied' && (
                  <span className="rounded bg-[#E6321E]/15 border border-[#E6321E]/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#E6321E]">
                    Copied!
                  </span>
                )}
                {copyState === 'failed' && (
                  <span className="rounded bg-zinc-900 border border-[#1C1C21] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
                    Copy failed
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="font-mono text-base text-[#E6321E] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                >
                  ↗
                </span>
              </span>
            </button>

            <span className="sr-only" role="status" aria-live="polite">
              {copyState === 'copied'
                ? 'Email copied to clipboard'
                : copyState === 'failed'
                  ? 'Unable to copy email automatically'
                  : ''}
            </span>

            {contact.socials.map((social) => {
              const isExternal = social.href.startsWith('http');
              const isPdf = social.href.endsWith('.pdf');
              return (
                <a
                  key={social.id}
                  href={social.href}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  download={isPdf ? 'Lochana_Punchihewa_CV.pdf' : undefined}
                  className="group py-4 border-b border-[#1C1C21] flex items-center justify-between gap-4"
                >
                  <AgentText
                    as="span"
                    priority={1}
                    className="font-mono text-sm sm:text-base text-zinc-200 group-hover:text-white transition-colors"
                  >
                    {social.label}
                  </AgentText>
                  <span
                    aria-hidden="true"
                    className="font-mono text-base text-zinc-400 group-hover:text-[#E6321E] transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    {isPdf ? '↓' : '↗'}
                  </span>
                </a>
              );
            })}
          </div>

          {/* Right Column: Callout */}
          <div className="lg:col-span-3 flex flex-col lg:items-end lg:text-right">
            <div className="font-poster uppercase text-5xl sm:text-6xl lg:text-7xl leading-[0.88] flex flex-col items-start lg:items-end">
              <AgentText as="span" priority={2} className="text-white">
                {contact.calloutTop}
              </AgentText>
              <AgentText as="span" priority={2} className="text-[#E6321E]">
                {contact.calloutAccent}
              </AgentText>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
