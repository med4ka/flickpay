import type { ComponentType, SVGProps } from "react";
import {
  ChainLinkIcon,
  FlameIcon,
  SlidersIcon,
} from "@/components/icons/FlickPayIcons";

interface ValuePropItem {
  title: string;
  description: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const VALUE_PROPS: ValuePropItem[] = [
  {
    title: "Set a cap",
    description: "Choose exactly how much to share.",
    Icon: SlidersIcon,
  },
  {
    title: "Connect",
    description: "Pair a web app or issue an API key.",
    Icon: ChainLinkIcon,
  },
  {
    title: "Burn & reclaim",
    description: "Return unused funds to your vault.",
    Icon: FlameIcon,
  },
];

export function ValuePropGrid() {
  return (
    <section
      aria-label="How FlickPay works"
      className="bg-[#0B0D12] pt-4 pb-12 sm:pt-8 sm:pb-16"
    >
      <div className="mx-auto w-full max-w-[760px] px-5 sm:px-6">
        <div className="grid grid-cols-1 divide-y divide-white/[0.09] md:grid-cols-3 md:divide-x md:divide-y-0">
          {VALUE_PROPS.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="flex flex-col items-start py-6 first:pt-0 last:pb-0 md:px-7 md:py-1 md:first:pl-0 md:last:pr-0"
            >
              <Icon className="h-7 w-7 text-[#F6C958]" />
              <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.015em] text-white sm:text-[19px]">
                {title}
              </h3>
              <p className="mt-2 max-w-[220px] text-[14px] leading-[1.55] text-[#9EA8BC] sm:text-[14.5px]">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
