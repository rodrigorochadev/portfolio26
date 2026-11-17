"use client";

import { useRef } from "react";
import { cn } from "@/app/src/utils";
import TitleAnimation, {
  TRANSPARENT,
} from "../misc/titleAnimation/TitleAnimation";

import data from "@/app/data/hero.json";
import { useIntroReady } from "@/app/src/store/intro";

export default function Hero() {
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  // On the first load, rise in as the intro screen lifts.
  const ready = useIntroReady();

  return (
    <div className="container h-[calc(100dvh-28px)] w-full flex flex-col justify-end md:flex-row md:items-end md:justify-between pb-3 gap-2">
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-4">
          {/* Difference only works with white text (it inverts what's behind); black text in light
              mode would just take the background's color, so it's plain there. */}
          <div className="mix-blend-difference light:mix-blend-normal">
            <TitleAnimation
              label={data.title?.label ?? ""}
              fadeIn={descriptionRef}
              ready={ready}
              className={cn(
                "hero-title font-heading max-w-xl",
                data.title?.settings.uppercase && "uppercase",
              )}
            />
          </div>
          <p
            ref={descriptionRef}
            className={cn("text-text-light max-w-lg", TRANSPARENT)}
          >
            {data.subtitle}
          </p>
        </div>
      </div>
    </div>
  );
}
