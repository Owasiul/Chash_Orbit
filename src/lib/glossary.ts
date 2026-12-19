// Plain-language explanations for technical words shown in the detail panels.
// Values are English message keys (translated through t()).
export const GLOSSARY = {
  "fit-score": "How well a crop suits this field, from 0 (bad) to 100 (perfect). Above 65 is good.",
  confidence: "How sure we are. It is lower when some data is estimated instead of measured by satellite.",
  ndvi: "A satellite measure of how green and healthy the plants are. 0 is bare soil, close to 1 is thick green crops.",
  esi: "Evaporative Stress Index: shows if plants are short of water. Higher means more water stress.",
  lst: "Land surface temperature: how hot the ground is, measured from space.",
  "plan-score": "How good the whole 4-year plan is for soil, water, weather and income, from 0 to 100.",
  "soil-moisture": "How much water is in the soil near the roots.",
  rotation: "Growing different crops one after another on the same field, so the soil stays healthy.",
} as const;

export type GlossaryId = keyof typeof GLOSSARY;
