/* judge-cases.js: the words for Judge mode, kept apart from its interface so
   the validator can check that every published verdict has an explanation.
   Reasons are the Gaia team's, from the archive table and arXiv:2612.04279. */

export const VERDICT_LABELS = { solid: "Black hole", uncertain: "Can't tell", refuted: "False alarm" };

export const REASONS = {
  "bad bootstrap": "The team worked out the orbit 500 times and kept getting different answers.",
  "inconsistent with RV": "The star's speed did not match this orbit, so the orbit can't be right.",
  "eclipsing": "The light dips as the two pass each other. A black hole is far too small to do that.",
  "too large scan angle signal": "The wobble changed with the direction the telescope was scanning, so the team did not trust it.",
  "no astrometric signal": "An orbit this big should have moved the star on the sky. It didn't.",
  "luminous companion": "The hidden thing must be giving off light, so it is not a black hole.",
  "implausibly large eccentricity": "The orbit came out squashed almost flat, and the team did not trust it.",
  "refuted in literature": "Other astronomers had already found the hidden thing. It is a fast-spinning star.",
  "no star mass": "Nobody knows how heavy the star is, so the hidden thing can't be weighed.",
  "possible neutron star": "It could be a neutron star instead, a lighter kind of dead star, so the team left it open.",
  "companion not heavy enough": "The hidden thing might not be much heavier than its star, so it could just be another star.",
  "marginal velocity candidate": "The hidden thing is only just heavy enough, so the team would not call it.",
  "low mass function": "The hidden thing may be too light to be a black hole."
};

/* Seven of the 126 were found from the star's speed alone. They have no
   published path on the sky, so there is nothing to show and judge. */
export function drawable(cases) {
  return cases.filter(item => item.wobbleMas != null);
}

/* The same number always deals the same ten, so a round can be sent to
   someone else as a link. The mix follows the real list: about a quarter
   accepted, a quarter left open, half rejected. */
export function deal(cases, seed, size = 10) {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shuffle = list => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const pool = drawable(cases);
  const take = (verdict, count) => shuffle(pool.filter(item => item.verdict === verdict)).slice(0, count);
  const solid = 2 + Math.floor(random() * 2), uncertain = 2 + Math.floor(random() * 2);
  return shuffle([...take("solid", solid), ...take("uncertain", uncertain), ...take("refuted", size - solid - uncertain)]);
}

/* Two yes or no questions that stand in for the team's full analysis. They are
   this project's shortcut, not the team's method, and the page says so and says
   how often they agree. The second question is close to a rule the paper does
   use: a companion that might be under twice its star's mass stays uncertain.
   The first is a pattern in the results: most rejected orbits are short ones,
   where two stars blurred together can pass for a wobble. */
export const QUICK_LAP_DAYS = 150;
export const HEAVY_RATIO = 2;

export function leastRatio(item) {
  return item.starMass == null || item.darkMassLower == null ? null : item.darkMassLower / item.starMass;
}

export function shortcut(item) {
  if (item.periodDays < QUICK_LAP_DAYS) return "refuted";
  const ratio = leastRatio(item);
  return ratio != null && ratio > HEAVY_RATIO ? "solid" : "uncertain";
}

/* The third clue, which the two checks leave out and the picture draws: how
   uncertain the size of the wobble is next to the wobble itself. It is the
   width of the ring. Every slow, heavy case the team threw out has a ring at
   least this thick, and most thick rings of any kind were thrown out. Three real
   black holes have one too, so it is a warning and not a rule. */
export const THICK_RING = .11;

export function hasThickRing(item) {
  return item.wobbleError / item.wobbleMas > THICK_RING;
}

export function explain(item) {
  if (item.verdict !== "solid") return REASONS[item.reason] || "";
  return `The orbit passed every test. The hidden thing weighs about ${item.darkMass.toFixed(item.darkMass < 20 ? 1 : 0)} Suns, and an ordinary star that heavy would be easy to see.`;
}
