import { AgentText } from '../components/AgentText';
import { siteContent } from '../data/content';

export function TrackRecordSection() {
  const { trackRecord } = siteContent;

  return (
    <section
      id="track-record"
      className="py-20 sm:py-28 border-b border-[#1C1C21]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <AgentText
              as="span"
              priority={3}
              className="font-mono text-xs uppercase tracking-[0.22em] text-[#E6321E] font-semibold"
            >
              {trackRecord.eyebrow}
            </AgentText>

            <h2 className="font-poster uppercase text-5xl sm:text-6xl leading-[0.9] flex flex-col items-start">
              <AgentText as="span" priority={3} className="text-white">
                {trackRecord.headlineTop}
              </AgentText>
              <AgentText as="span" priority={3} className="text-[#E6321E]">
                {trackRecord.headlineAccent}
              </AgentText>
            </h2>

            <AgentText
              as="div"
              priority={3}
              className="font-poster text-6xl sm:text-7xl text-[#E6321E] leading-none"
            >
              {trackRecord.stat}
            </AgentText>

            <AgentText
              as="p"
              priority={2}
              className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-sm"
            >
              {trackRecord.caption}
            </AgentText>
          </div>

          {/* Right Column: 4 Horizontal Divider Rows */}
          <div className="lg:col-span-7 border-t border-[#1C1C21]">
            {trackRecord.rows.map((row) => (
              <div
                key={row.id}
                className="py-6 border-b border-[#1C1C21] flex items-start sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <h3 className="font-poster uppercase text-2xl sm:text-3xl text-white leading-none">
                    <AgentText as="span" priority={3}>
                      {row.title}
                    </AgentText>
                  </h3>
                  <AgentText
                    as="p"
                    priority={2}
                    className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-lg"
                  >
                    {row.subtitle}
                  </AgentText>
                </div>

                <AgentText
                  as="span"
                  priority={3}
                  className="shrink-0 font-mono text-xs sm:text-sm uppercase tracking-[0.16em] font-bold text-[#E6321E]"
                >
                  {row.badge}
                </AgentText>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
