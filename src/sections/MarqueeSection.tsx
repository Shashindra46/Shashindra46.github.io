import { AgentText } from '../components/AgentText';
import { siteContent } from '../data/content';

export function MarqueeSection() {
  const { marquee } = siteContent;

  return (
    <section
      id="stack"
      className="py-14 sm:py-16 border-b border-[#1C1C21]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mb-6">
        <AgentText
          as="p"
          priority={3}
          className="font-mono text-xs uppercase tracking-[0.22em] text-[#E6321E] font-semibold"
        >
          {marquee.eyebrow}
        </AgentText>
      </div>

      {/* overflow-hidden strictly on the scrolling track below the <AgentText> eyebrow */}
      <div className="overflow-hidden">
        <div className="animate-marquee items-center">
          {[0, 1].map((copyIdx) => (
            <div
              key={copyIdx}
              aria-hidden={copyIdx === 1}
              className="flex items-center shrink-0"
            >
              {marquee.items.map((item) => (
                <div key={`${copyIdx}-${item}`} className="flex items-center">
                  <span className="font-poster uppercase text-2xl sm:text-4xl text-white tracking-wide whitespace-nowrap">
                    {item}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mx-6 h-2 w-2 rounded-full bg-[#E6321E] shrink-0"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
