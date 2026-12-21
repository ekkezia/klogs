import LandingPageAnimation from "@/components/template/landing-page/landing-page-animation.component"
import LandingPageHero from "@/components/template/landing-page/landing-page-hero.component"
import LogsIndex from "@/components/organism/logs-index/logs-index.component"
import HomeScrollReveal from "@/components/template/landing-page/home-scroll-reveal.component"

export default function Home({ searchParams }: { searchParams?: { category?: string; q?: string } }) {
  return (
    <>
      <LandingPageAnimation />
      <LandingPageHero />

      {/* First screen: clock + drawing canvas. Click-through so drawing still works here.
          Height = viewport minus the top and bottom bars, so the logs start right at the fold. */}
      <div
        aria-hidden
        className="pointer-events-none h-[calc(100vh-var(--h-line1)*2)] sm:h-[calc(100vh-var(--h-line1-sm)*2)]"
      />

      {/* Logs slide up over the drawing like a sheet of paper (opaque so the canvas doesn't show through).
          scroll-margin keeps /#logs from tucking the category bar under the fixed top bar. */}
      <section
        id="logs"
        className="relative scroll-mt-[var(--h-line1)] bg-tertiary sm:scroll-mt-[var(--h-line1-sm)]"
      >
        <LogsIndex category={searchParams?.category} q={searchParams?.q} />
      </section>

      {/* One scroll on the clock screen jumps straight to the logs (and back up) */}
      <HomeScrollReveal targetId="logs" />
    </>
  )
}
