const LESSONS = [
  {
    id: "evidence",
    label: "How we know",
    status: "Observed evidence",
    tone: "observed",
    sources: [
      { label: "GWOSC · GW150914", url: "https://gwosc.org/eventapi/html/GWTC-1-confident/GW150914/v3/" },
      { label: "EHT · Sagittarius A*", url: "https://eventhorizontelescope.org/publications/first-sagittarius-event-horizon-telescope-results-i-shadow-supermassive-black-hole" }
    ],
    steps: [
      {
        title: "How do we detect something so invisible?",
        copy: "A black hole emits no light of its own. Astronomers build a case from the effects its gravity has on surrounding stars, gas, light, and spacetime itself.",
        example: "The same conclusion can come from several kinds of evidence."
      },
      {
        title: "Watching a companion.",
        copy: "A visible star orbits an unseen massive object. Astrometry then measures its position on the sky, while spectroscopy measures motion toward and away from us (the Doppler effect).",
        example: "Gaia BH1 was found through its companion star's astrometric wobble and radial velocity."
      },
      {
        title: "Read the x-rays.",
        copy: "Gas pulled from a companion can become super hot before crossing the horizon, because of gravitational energy gain. Its x-rays reveal an accreting compact object, while the companion star's orbit shape and period provides us with the mass evidence.",
        example: "Cygnus X-1 is bright in x-rays, but its black hole mass comes from a model combining distance and binary system motion."
      },
      {
        title: "Listen to spacetime.",
        copy: "A merger changes the distance between mirrors in a gravitational wave detector on earth by less than a proton's width. The waveform encodes component and remnant masses as probability distributions, though relative uncertainties for this method are immense.",
        example: "GW150914 is one event exhibit with two inferred black holes, one inferred remnant, and many asymmetric credible intervals."
      },
      {
        title: "Keep the uncertainty.",
        copy: "Different methods depend on different assumptions. A range is but the honest boundary of what the evidence supports.",
        example: "Knowledge check: a companion star repeatedly moves toward and away from Earth while orbiting seemingly nothing. Which method supplies the mass evidence? a) binary motion b) horizon imaging c) gravitational-wave chirp.",
        answer: "Answer: binary motion."
      }
    ]
  },
  {
    id: "hawking-radiation",
    label: "Hawking radiation",
    status: "Prediction · not directly observed",
    tone: "theory",
    sources: [
      { label: "Hawking · Particle creation by black holes", url: "https://projecteuclid.org/journals/communications-in-mathematical-physics/volume-43/issue-3/Particle-creation-by-black-holes/cmp/1103899181.pdf" },
      { label: "Physics FAQ · Hawking radiation", url: "https://math.ucr.edu/home/baez/physics/Relativity/BlackHoles/hawking.html" }
    ],
    steps: [
      {
        title: "Black holes are not perfectly black.",
        copy: "Quantum-field calculations in curved spacetime predict that black holes have an almost thermal glow, over many years. The effect is Hawking radiation, and has not been directly detected from an astronomical black hole.",
        example: "This is an established prediction, but is not a signal used to identify black holes in this census."
      },
      {
        title: "For a non-spinning black hole, Hawking temperature is inversely proportional to mass:",
        copy: "Hawking temperature: 6*10^-8 divided by its mass in Suns. Stellar and supermassive black holes are extraordinarily cold, with surrounding hot gas overwhelming the predicted signal making it much harder to observe Hawking radiation.",
        example: "A one-solar-mass black hole would be only about sixty nanokelvin in temperature. Sagittarius A* would be even colder still."
      },
      {
        title: "Evaporation.",
        copy: "If Hawking radiation carries energy away, the black hole loses mass and slowly evaporates. A virtual particle pair splitting at the horizon is the familiar yet analogical story of this radiation - the standard calculation involving the comparison of quantum-field vacuums across the curved spacetime.",
        example: ""
      }
    ]
  },
  {
    id: "white-holes",
    label: "White holes",
    status: "Speculative proposal",
    tone: "speculative",
    sources: [
      { label: "Bianchi et al. · white-hole remnants", url: "https://arxiv.org/abs/1802.04264" },
      { label: "Bardeen · black holes to white holes", url: "https://arxiv.org/abs/2006.16804" }
    ],
    steps: [
      {
        title: "A black hole in reverse.",
        copy: "A white hole is the time-reversed mathematical counterpart of a black hole - with matter and light leaving but nothing entering from outside. This type of region appears in idealized general relativity solutions.",
        example: "No white hole has been observed ever."
      },
      {
        title: "Could a black hole become a white hole?",
        copy: "Some quantum gravity models replace the final singularity with a transition from a black hole into white-hole-like remnant. In those models, information trapped during collapse might eventually emerge.",
        example: ""
      },
      {
        title: "What would count as evidence?",
        copy: "A convincing case would necessitate distinctive signals that survive comparison with ordinary neutron stars, accretion, instrumental noise, and supernovae. There is no agreed observational signature and no confirmed candidate at present.",
        example: "Status: theoretically motivated, observationally unconfirmed."
      }
    ]
  },
  {
    id: "fuzzballs",
    label: "Quantum fuzzballs",
    status: "Speculative string-theory proposal",
    tone: "speculative",
    sources: [
      { label: "Mathur · elementary fuzzball review", url: "https://arxiv.org/abs/hep-th/0502050" },
      { label: "Skenderis & Taylor · fuzzball proposal", url: "https://arxiv.org/abs/0804.0552" }
    ],
    steps: [
      {
        title: "What if there is no empty interior?",
        copy: "The fuzzball proposal comes from string theory. Rather than a smooth horizon surrounding a largely empty interior, each black-hole quantum state would be a horizon-sized configuration of strings.",
        example: "The word \"fuzzball\" names a quantum structure, not a fuzzy astronomical image - for which reason the 3D viewer here does not attempt to render one."
      },
      {
        title: "Why theorists care.",
        copy: "If the structure stores details of what formed the black hole, then outgoing radiation could carry information rather than erase it, making fuzzballs a proposed route through the information paradox explained in the next lesson.",
        example: ""
      },
      {
        title: "What remains unresolved.",
        copy: "Researchers constructed important examples for restricted and highly symmetric states. It has not been established that ordinary astrophysical black holes are fuzzballs, and there is no direct experimental confirmation whatsoever.",
        example: "Status: active research program."
      }
    ]
  },
  {
    id: "information-paradox",
    label: "Information paradox",
    status: "Open theoretical problem",
    tone: "open",
    sources: [
      { label: "Hawking · breakdown of predictability", url: "https://journals.aps.org/prd/abstract/10.1103/PhysRevD.14.2460" },
      { label: "Penington · entanglement wedge and Page curve", url: "https://arxiv.org/abs/1905.08255" },
      { label: "Almheiri et al. · islands", url: "https://arxiv.org/abs/1908.10996" }
    ],
    steps: [
      {
        title: "Where does the information go?",
        copy: "Hawking's calculation makes the outgoing radiation look thermal, meaning that if the black hole disappears, the radiation contains no record of what fell in and quantum evolution appears to have destroyed the information. General relativity hides all information behind the event horizon, while quantum theory preserves it.",
        example: "The paradox is the collision between these expectations from both."
      },
      {
        title: "A curve that should turn over.",
        copy: "If evaporation preserves information, the radiation's entanglement should rise and later fall, a pattern called the \"Page Curve\". Modern calculations reproduce that behavior in controlled gravity models.",
        example: "A successful calculation in a model is not an observation of information escaping from a real black hole, however."
      },
      {
        title: "Several ideas, no verdict.",
        copy: "Fuzzballs, quantum extremal surfaces, holography, remnants, black-to-white-hole transitions address different parts of the problem, and yet there is no single experimentally confirmed description of a real evaporating black hole.",
        example: "The honest label is open problem rather than solved fact or empty speculation."
      }
    ]
  }
];

export function createLesson(dom) {
  let topicIndex = 0;
  let stepIndex = 0;
  let answerRevealed = false;

  function renderTopics() {
    dom.topics.innerHTML = LESSONS.map((lesson, index) => `
      <button type="button" data-lesson="${lesson.id}" class="${index === topicIndex ? "active" : ""}" aria-current="${index === topicIndex ? "page" : "false"}">
        <span>${String(index + 1).padStart(2, "0")}</span>${lesson.label}
      </button>`).join("");
  }

  function render() {
    const lesson = LESSONS[topicIndex];
    const step = lesson.steps[stepIndex];
    dom.progress.style.transform = `scaleX(${(stepIndex + 1) / lesson.steps.length})`;
    dom.stepLabel.textContent = `${lesson.label} · ${stepIndex + 1} of ${lesson.steps.length}`;
    dom.status.textContent = lesson.status;
    dom.status.dataset.tone = lesson.tone;
    dom.title.textContent = step.title;
    dom.copy.textContent = step.copy;
    const exampleText = answerRevealed && step.answer ? `${step.example}\n\n${step.answer}` : step.example;
    dom.example.hidden = !exampleText;
    dom.example.textContent = exampleText;
    dom.sources.innerHTML = lesson.sources.map(source => `<a href="${source.url}" target="_blank" rel="noreferrer">${source.label} ↗</a>`).join("");

    dom.back.disabled = topicIndex === 0 && stepIndex === 0;
    dom.back.style.visibility = dom.back.disabled ? "hidden" : "visible";
    dom.back.textContent = stepIndex === 0 ? "Previous lesson" : "Back";

    const finalStep = stepIndex === lesson.steps.length - 1;
    const finalTopic = topicIndex === LESSONS.length - 1;
    if (step.answer && !answerRevealed) dom.next.textContent = "Show answer";
    else if (finalStep && finalTopic) dom.next.textContent = "Return to explorer";
    else if (finalStep) dom.next.textContent = "Next lesson";
    else dom.next.textContent = stepIndex === 0 ? "Begin" : "Continue";
    renderTopics();
  }

  function selectTopic(index, focusHeading = false) {
    topicIndex = Math.max(0, Math.min(LESSONS.length - 1, index));
    stepIndex = 0;
    answerRevealed = false;
    render();
    if (focusHeading) {
      dom.title.tabIndex = -1;
      dom.title.focus({ preventScroll: true });
    }
  }

  dom.topics.addEventListener("click", event => {
    const button = event.target.closest("[data-lesson]");
    if (!button) return;
    const index = LESSONS.findIndex(lesson => lesson.id === button.dataset.lesson);
    if (index >= 0) selectTopic(index, true);
  });

  dom.back.addEventListener("click", () => {
    answerRevealed = false;
    if (stepIndex > 0) stepIndex -= 1;
    else if (topicIndex > 0) { topicIndex -= 1; stepIndex = LESSONS[topicIndex].steps.length - 1; }
    render();
  });

  dom.next.addEventListener("click", () => {
    const lesson = LESSONS[topicIndex];
    const step = lesson.steps[stepIndex];
    if (step.answer && !answerRevealed) { answerRevealed = true; render(); return; }
    answerRevealed = false;
    if (stepIndex < lesson.steps.length - 1) stepIndex += 1;
    else if (topicIndex < LESSONS.length - 1) { topicIndex += 1; stepIndex = 0; }
    else { dom.onFinish?.(); return; }
    render();
  });

  render();
  return { reset() { selectTopic(0); } };
}
