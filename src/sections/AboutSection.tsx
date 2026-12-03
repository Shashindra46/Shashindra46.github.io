import { AgentText } from '../components/AgentText';
import { siteContent } from '../data/content';

export function AboutSection() {
  const { about } = siteContent;

  return (
    <section
      id="about"
      className="py-20 sm:py-28 border-b border-[#1C1C21]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <AgentText
          as="span"
          priority={3}
          className="font-mono text-xs uppercase tracking-[0.22em] text-[#E6321E] font-semibold"
        >
          {about.eyebrow}
        </AgentText>

        <h2 className="mt-3 font-poster uppercase text-5xl sm:text-6xl lg:text-7xl leading-[0.9] flex flex-col items-start">
          <AgentText as="span" priority={3} className="text-white">
            {about.headlineTop}
          </AgentText>
          <AgentText as="span" priority={3} className="text-[#E6321E]">
            {about.headlineAccent}
          </AgentText>
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {about.bioParagraphs.map((paragraph, idx) => (
            <AgentText
              key={idx}
              as="p"
              priority={2}
              className="text-sm sm:text-base text-zinc-400 leading-relaxed"
            >
              {paragraph}
            </AgentText>
          ))}
        </div>

        {/* 3-Column Bento Grid */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Col 1: Education & Skills */}
          <div className="bg-[#0A0A0C] border border-[#1C1C21] rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#E6321E] font-semibold">
                <AgentText as="span" priority={2}>
                  {about.educationAndSkills.title}
                </AgentText>
              </h3>
              <AgentText
                as="p"
                priority={2}
                className="mt-3 text-sm text-white font-medium leading-snug"
              >
                {about.educationAndSkills.degree}
              </AgentText>
            </div>

            <div className="divide-y divide-[#1C1C21] border-t border-[#1C1C21]">
              {about.educationAndSkills.rows.map((row) => (
                <div
                  key={row.label}
                  className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4"
                >
                  <AgentText
                    as="span"
                    priority={1}
                    className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-400 shrink-0"
                  >
                    {row.label}
                  </AgentText>
                  <AgentText
                    as="span"
                    priority={1}
                    className="text-xs sm:text-sm text-zinc-200 sm:text-right"
                  >
                    {row.value}
                  </AgentText>
                </div>
              ))}
            </div>
          </div>

          {/* Col 2: How I Build (01-04) */}
          <div className="bg-[#0A0A0C] border border-[#1C1C21] rounded-xl p-6 sm:p-8 flex flex-col gap-6">
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#E6321E] font-semibold">
              <AgentText as="span" priority={2}>
                {about.howIBuild.title}
              </AgentText>
            </h3>

            <div className="space-y-4">
              {about.howIBuild.items.map((item) => (
                <div key={item.number} className="flex items-start gap-3.5">
                  <AgentText
                    as="span"
                    priority={1}
                    className="font-mono text-xs font-bold text-[#E6321E] pt-0.5 shrink-0"
                  >
                    {item.number}
                  </AgentText>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-white">
                      <AgentText as="span" priority={1}>
                        {item.title}
                      </AgentText>
                    </h4>
                    <AgentText
                      as="p"
                      priority={1}
                      className="text-xs text-zinc-400 leading-relaxed"
                    >
                      {item.description}
                    </AgentText>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Col 3: Solid Crimson Quote Card */}
          <div className="bg-[#E6321E] rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-8 text-[#050507]">
            <AgentText
              as="p"
              priority={2}
              className="font-poster uppercase text-2xl sm:text-3xl leading-[1.06] text-[#050507]"
            >
              {about.quoteCard.quote}
            </AgentText>

            <AgentText
              as="p"
              priority={1}
              className="font-mono text-xs uppercase tracking-[0.18em] font-semibold text-[#050507]"
            >
              {about.quoteCard.author}
            </AgentText>
          </div>
        </div>
      </div>
    </section>
  );
}
