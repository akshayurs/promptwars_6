import type { ReactElement } from "react";

import { badgeClass } from "@/components/ui/styles";
import { aqiCategory, type AqiLevel } from "@/lib/aqi";

type Tone = Parameters<typeof badgeClass>[0];

const TONES: Record<AqiLevel, Tone> = {
  good: "success",
  moderate: "warning",
  sensitive: "warning",
  unhealthy: "danger",
  "very-unhealthy": "danger",
  hazardous: "danger",
};

const GLYPHS: Record<Tone, string> = { success: "✓", warning: "!", danger: "✕", brand: "•" };

/** AQI category as text with a shape glyph, so it never relies on colour alone. */
export const AqiBadge = ({ usAqi }: { usAqi: number }): ReactElement => {
  const category = aqiCategory(usAqi);
  const tone = TONES[category.level];
  return (
    <span className={badgeClass(tone)}>
      <span aria-hidden="true">{GLYPHS[tone]}</span>
      {category.label}
    </span>
  );
};
