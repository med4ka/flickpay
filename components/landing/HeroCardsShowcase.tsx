import { GoldenWaveHorizon } from "@/components/landing/GoldenWaveHorizon";
import { VirtualCard } from "@/components/landing/VirtualCard";

export function HeroCardsShowcase() {
  return (
    <div
      aria-label="FlickPay virtual RUSD disposable cards preview"
      className="relative mt-10 sm:mt-14 w-full py-6 sm:py-10"
    >
      {/* Full-bleed golden dotted wave horizon behind the cards */}
      <GoldenWaveHorizon />

      {/* Centered 3-card overlapping fan stage */}
      <div className="relative z-10 mx-auto w-full max-w-[780px] px-4 sm:px-6">
        <div className="relative mx-auto aspect-[1.92/1] w-full max-w-[720px]">
          {/* Left Card: Copper/Amber Rays (•••• 5471) */}
          <div className="animate-float-side-left absolute left-[2%] top-[5%] z-10 w-[42.5%] transition-transform duration-500 ease-out hover:z-30 hover:scale-[1.03]">
            <div className="-rotate-[10deg] transition-transform duration-500 hover:-rotate-[7deg]">
              <VirtualCard variant="copper" lastFour="5471" />
            </div>
          </div>

          {/* Right Card: Dark Concentric Ripples (•••• 9026) */}
          <div className="animate-float-side-right absolute right-[2%] top-[7%] z-10 w-[42.5%] transition-transform duration-500 ease-out hover:z-30 hover:scale-[1.03]">
            <div className="rotate-[14deg] transition-transform duration-500 hover:rotate-[11deg]">
              <VirtualCard variant="obsidian" lastFour="9026" />
            </div>
          </div>

          {/* Front Focal Card: Electric Blue Waves (•••• 0842) */}
          <div className="animate-float-center absolute left-1/2 bottom-[4%] z-20 w-[51.5%] -translate-x-1/2 transition-transform duration-500 ease-out hover:scale-[1.035]">
            <div className="-rotate-[5.5deg] transition-transform duration-500 hover:-rotate-[3.5deg]">
              <VirtualCard variant="blue" lastFour="0842" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
