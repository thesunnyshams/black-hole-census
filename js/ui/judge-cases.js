/* judge-cases.js: the words for Judge mode, kept apart from its interface so
   the validator can check that every published verdict has an explanation.
   Reasons are the Gaia team's, from the archive table and arXiv:2612.04279. */

export const VERDICT_LABELS = { solid: "Black hole", uncertain: "Nobody knows yet", refuted: "False alarm" };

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

/* Three clues, taught one at a time. They stand in for the team's full analysis
   and are this project's shortcut, not the team's method; the page says so and
   says how often they agree. One bad clue is enough to doubt a case.

   lap     A pattern in the results: most rejected orbits are short ones, where
           two stars blurred together can pass for a wobble.
   weight  Close to a rule the paper does use: a companion that might be under
           twice its star's mass could just be another star.
   ring    How uncertain the size of the wobble is next to the wobble itself,
           drawn as the width of the ring. Every slow, heavy case the team threw
           out has a ring at least this thick. */
export const QUICK_LAP_DAYS = 150;
export const HEAVY_RATIO = 2;
export const THICK_RING = .11;

export function leastRatio(item) {
  return item.starMass == null || item.darkMassLower == null ? null : item.darkMassLower / item.starMass;
}

export function hasThickRing(item) {
  return item.wobbleError / item.wobbleMas > THICK_RING;
}

/* The clues that speak against a case, in the order they are taught. */
export function failing(item) {
  const ratio = leastRatio(item);
  return [
    item.periodDays < QUICK_LAP_DAYS && "lap",
    !(ratio != null && ratio > HEAVY_RATIO) && "weight",
    hasThickRing(item) && "ring"
  ].filter(Boolean);
}

/* How often the clues agree with the team, over every case the team decided. */
export function clueRecord(cases) {
  const decided = drawable(cases).filter(item => item.verdict !== "uncertain");
  return { right: decided.filter(item => (failing(item).length ? "refuted" : "solid") === item.verdict).length, of: decided.length };
}

/* A round is three cases for each clue, and then one the clues do not settle. */
export const ROUND = 10, COUNTED = 9;
export const levelOf = index => Math.floor(index / 3);

/* The same number always deals the same ten, so a round can be sent to someone
   else as a link.

   The first nine are chosen so that the clues taught by then are enough to get
   each one right, starting with the plainest. That is easier than the real list,
   where about one in five was a black hole, and the page says that too. The
   last is either one the team left open or one of the five real black holes
   that break a clue. */
export function deal(cases, seed) {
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
  const deck = shuffle(drawable(cases));
  const take = test => deck.splice(deck.findIndex(test), 1)[0];

  const real = item => item.verdict === "solid" && !failing(item).length;
  const alarm = clue => item => item.verdict === "refuted" && failing(item)[0] === clue && (clue !== "weight" || leastRatio(item) != null);
  const plainReal = item => real(item) && item.periodDays > 500;
  const plainAlarm = item => alarm("lap")(item) && item.periodDays < 100;

  const first = [take(plainReal), take(plainAlarm), take(random() < .5 ? plainReal : plainAlarm)];
  const second = [take(alarm("weight")), take(real), take(random() < .5 ? real : alarm("lap"))];
  const luck = random();
  const third = [take(alarm("ring")), take(real), take(luck < .5 ? real : luck < .75 ? alarm("lap") : alarm("weight"))];
  const last = take(random() < .4 ? item => item.verdict === "solid" && failing(item).length : item => item.verdict === "uncertain");
  return [...shuffle(first), ...shuffle(second), ...shuffle(third), last];
}

export function explain(item) {
  if (item.verdict !== "solid") return REASONS[item.reason] || "";
  return `The orbit passed every test. The hidden thing weighs about ${item.darkMass.toFixed(item.darkMass < 20 ? 1 : 0)} Suns, and an ordinary star that heavy would be easy to see.`;
}
