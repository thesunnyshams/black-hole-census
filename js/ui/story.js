/* story.js: what an exhibit opens with, before any measurement.

   The deeply reviewed exhibits have a line of their own. The other 679 share a
   few sentences between them, so theirs is put together from their own
   numbers: rounded, always marked as approximate or as a limit, and followed
   on the page by the uncertainty note. A published upper limit is never
   described as a black hole somebody found. */

import { allMasses } from "../physics.js";
import { num } from "../util.js";

function amount(value) {
  const rounded = Number(value.toPrecision(2));
  if (rounded >= 1e9) return `${num(rounded / 1e9, rounded < 1e10 ? 1 : 0)} billion`;
  if (rounded >= 1e6) return `${num(rounded / 1e6, rounded < 1e7 ? 1 : 0)} million`;
  return num(rounded, rounded < 10 ? 1 : 0);
}

function weight(mass) {
  if (mass.qualifier === "lower-limit") return `at least ${amount(mass.value)} Suns`;
  if (mass.qualifier === "upper-limit") return `less than about ${amount(mass.value)} Suns`;
  if (mass.qualifier === "range-only") return `somewhere between ${amount(mass.lower)} and ${amount(mass.upper)} Suns`;
  return `about ${amount(mass.value)} Suns`;
}

const RIPPLE = "Detectors on Earth picked up the ripple in space.";

function merger(record) {
  const [first, second, last] = allMasses(record);
  const [a, b, c] = [first, second, last].map(item => amount(item.measurement.value));
  if (second.nature === "neutron-star") return `A black hole of about ${a} Suns swallowed or tore apart a neutron star of about ${b}. ${RIPPLE}`;
  if (second.nature === "uncertain-compact-object") return `A black hole of about ${a} Suns merged with something of about ${b}. Nobody is sure what the smaller one was.`;
  return `Two black holes, of about ${a} and ${b} Suns, crashed together and became one of about ${c}. ${RIPPLE}`;
}

const HOW_WE_KNOW = {
  "galaxy-centre-dynamics": "We know from how fast the stars or gas near it move.",
  "megamaser-dynamics": "Clouds of water vapor circling it gave its weight away.",
  "reverberation-mapping": "Astronomers worked that out by timing how long its flickers take to reach the gas around it."
};

export function story(record) {
  if (record.reviewLevel !== "catalog-thin") return record.whyItMatters;
  if (record.kind === "merger-event") return merger(record);
  const mass = record.massSolar;
  if (record.population === "dormant") return `It weighs ${weight(mass)} and gives off no light anyone has detected. We know it's there because a star circles it.`;
  if (record.population === "x-ray-binary") {
    const suspected = record.status === "black-hole-candidate" ? "Astronomers suspect this is a black hole. " : "";
    return `${suspected}It pulls gas off a nearby star, and the gas glows in X-rays on its way in. It weighs ${weight(mass)}.`;
  }
  if (record.status === "mass-upper-limit") return `Nobody has found a black hole in the middle of ${record.name}. If there is one, it weighs ${weight(mass)}.`;
  if (record.status === "black-hole-candidate") return `There may be a black hole of ${weight(mass)} in the middle of ${record.name}. Astronomers still disagree.`;
  return `The black hole in the middle of ${record.name} weighs ${weight(mass)}. ${HOW_WE_KNOW[record.detectionMethod]}`;
}
