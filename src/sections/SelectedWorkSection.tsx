import { AgentText } from '../components/AgentText';
import { siteContent } from '../data/content';

export function SelectedWorkSection() {
  const { selectedWork } = siteContent;

  return (
    <section
      id="work"
      className="py-20 sm:py-28 border-b border-[#1C1C21]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12">
          <div>
            <AgentText
              as="span"
              priority={5}
              className="font-mono text-xs uppercase tracking-[0.22em] text-[#E6321E] font-semibold"
            >
              {selectedWork.eyebrow}
            </AgentText>

            <h2 className="mt-3 font-poster uppercase text-5xl sm:text-6xl lg:text-7xl leading-[0.9] flex flex-col items-start">
              <AgentText as="span" priority={5} className="text-white">
                {selectedWork.headlineTop}
              </AgentText>
              <AgentText as="span" priority={5} className="text-[#E6321E]">
                {selectedWork.headlineAccent}
              </AgentText>
            </h2>
          </div>

          <div className="max-w-md space-y-6">
            <AgentText
              as="p"
              priority={4}
              className="text-sm sm:text-base text-zinc-400 leading-relaxed"
            >
              {selectedWork.summary}
            </AgentText>

            <div className="flex flex-wrap items-center gap-8 sm:gap-10">
              {selectedWork.counters.map((counter) => (
                <div key={counter.id}>
                  <AgentText
                    as="div"
                    priority={4}
                    className="font-poster text-3xl sm:text-4xl text-white leading-none"
                  >
                    {counter.value}
                  </AgentText>
                  <AgentText
                    as="p"
                    priority={3}
                    className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400"
                  >
                    {counter.label}
                  </AgentText>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2x2 Project Grid (NO overflow-hidden on cards so -top-5 Figma pills are never clipped) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {selectedWork.projects.map((project) => (
            <article
              key={project.id}
              className="flex flex-col justify-between bg-[#0A0A0C] border border-[#1C1C21] rounded-xl p-6 sm:p-8"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <AgentText
                    as="span"
                    priority={4}
                    className="font-poster text-3xl sm:text-4xl text-[#E6321E] leading-none"
                  >
                    {project.number}
                  </AgentText>
                  <AgentText
                    as="span"
                    priority={3}
                    className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-400 text-right"
                  >
                    {project.roleYear}
                  </AgentText>
                </div>

                <h3 className="mt-5 font-poster uppercase text-2xl sm:text-3xl text-white tracking-tight">
                  <AgentText as="span" priority={4}>
                    {project.title}
                  </AgentText>
                </h3>

                <AgentText
                  as="p"
                  priority={3}
                  className="mt-2.5 text-sm text-zinc-400 leading-relaxed"
                >
                  {project.summary}
                </AgentText>

                <ul className="mt-4 space-y-2 text-xs sm:text-sm text-zinc-300">
                  {project.bullets.map((bullet, idx) => (
                    <AgentText
                      key={idx}
                      as="li"
                      priority={2}
                      className="pl-4 before:content-['•'] before:absolute before:left-0 before:text-[#E6321E] leading-relaxed"
                    >
                      {bullet}
                    </AgentText>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-5 border-t border-[#1C1C21] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {project.stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded border border-[#1C1C21] bg-black/60 px-2 py-0.5 font-mono text-[10px] text-zinc-400"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs uppercase tracking-wider text-white hover:text-[#E6321E] transition-colors"
                    >
                      LIVE ↗
                    </a>
                  )}
                  <a
                    href={project.codeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs uppercase tracking-wider text-[#E6321E] hover:text-white transition-colors"
                  >
                    {project.ctaLabel ?? 'CODE ↗'}
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
