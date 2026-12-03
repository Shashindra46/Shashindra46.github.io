import portraitImg from '../assets/portrait.png';
import { AgentImageBox } from '../components/AgentImageBox';
import { AgentText } from '../components/AgentText';
import { siteContent } from '../data/content';

export function HeroSection() {
  const { hero } = siteContent;

  return (
    <section
      id="home"
      className="relative pt-24 sm:pt-28 pb-16 sm:pb-24 border-b border-[#1C1C21] overflow-x-clip"
    >
      {/* Full-width edge-to-edge solid crimson PORTFOLIO backdrop behind portrait */}
      <div className="relative z-0 w-full flex justify-center select-none pointer-events-none">
        <AgentText
          as="div"
          priority={10}
          className="font-poster uppercase text-[#E6321E] text-[clamp(4.2rem,18.5vw,16.5rem)] leading-[0.84] tracking-tight whitespace-nowrap text-center"
        >
          {hero.backdrop}
        </AgentText>
      </div>

      {/* 3-Column Foreground overlapping PORTFOLIO */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-8 sm:-mt-16 lg:-mt-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-end">
          {/* Left Column */}
          <div className="relative z-20 lg:col-span-5 space-y-4 pb-2">
            <AgentText
              as="p"
              priority={9}
              className="font-sans text-base sm:text-lg text-zinc-300"
            >
              {hero.greeting}
            </AgentText>

            <h1 className="font-poster uppercase text-4xl sm:text-5xl xl:text-[4rem] tracking-tight text-white leading-[0.94]">
              <AgentText as="span" priority={10}>
                {hero.name}
              </AgentText>
            </h1>

            <AgentText
              as="p"
              priority={8}
              className="font-mono text-xs sm:text-sm uppercase tracking-[0.18em] text-[#E6321E] font-semibold"
            >
              {hero.role}
            </AgentText>

            <AgentText
              as="p"
              priority={7}
              className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-md"
            >
              {hero.bio}
            </AgentText>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={hero.ctaHref}
                data-testid="hero-hire-cta"
                className="inline-flex items-center justify-center rounded-md bg-[#E6321E] hover:bg-[#ff3b24] px-4 py-2 font-mono text-xs uppercase tracking-wider font-semibold text-white transition-colors"
              >
                <AgentText as="span" priority={6}>
                  {hero.ctaLabel}
                </AgentText>
              </a>

              <a
                href={hero.cvHref}
                download={hero.cvFilename}
                data-testid="hero-download-cv"
                className="inline-flex items-center justify-center rounded-md bg-[#0A0A0C] border border-[#1C1C21] hover:border-[#E6321E]/70 px-4 py-2 font-mono text-xs uppercase tracking-wider font-semibold text-zinc-200 hover:text-white transition-colors"
              >
                <AgentText as="span" priority={6}>
                  {hero.cvLabel}
                </AgentText>
              </a>
            </div>

            <AgentText
              as="p"
              priority={5}
              className="pt-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400"
            >
              {hero.status}
            </AgentText>
          </div>

          {/* Center Column: Prominent Cutout Portrait built by a Designer agent & fading smoothly into #000000 */}
          <div className="relative z-10 lg:col-span-5 flex justify-center lg:-mt-16">
            <AgentImageBox
              id="hero-portrait"
              label="Portrait"
              roleTag="Designer • img"
              preferredRole="Designer"
              priority={9}
              className="w-full max-w-[400px] sm:max-w-[460px] lg:max-w-[520px] h-[460px] sm:h-[520px] lg:h-[580px] max-h-[600px] flex justify-center"
            >
              {/* Subtle crimson editorial rim glow behind cutout */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-10 bottom-12 rounded-full bg-[#E6321E]/20 blur-3xl"
              />
              <img
                src={portraitImg}
                alt={hero.photoAlt}
                loading="eager"
                decoding="async"
                className="relative z-10 w-full h-full object-contain object-bottom origin-bottom scale-[1.08] lg:scale-[1.12] contrast-[1.08] brightness-[0.96] drop-shadow-[0_0_28px_rgba(230,50,30,0.24)] drop-shadow-[0_24px_45px_rgba(0,0,0,0.9)]"
              />
            </AgentImageBox>
          </div>

          {/* Right Column: 3 Vertically Stacked Metrics */}
          <div className="relative z-20 lg:col-span-2 flex flex-row flex-wrap lg:flex-col justify-between lg:justify-end gap-6 pb-2 lg:items-end lg:text-right">
            {hero.metrics.map((metric, idx) => (
              <div key={metric.id} className="flex flex-col lg:items-end">
                <AgentText
                  as="div"
                  priority={7 - idx}
                  className="font-poster text-4xl sm:text-5xl text-[#E6321E] leading-none"
                >
                  {metric.value}
                </AgentText>
                <AgentText
                  as="p"
                  priority={6 - idx}
                  className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400"
                >
                  {metric.label}
                </AgentText>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
