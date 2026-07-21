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
        title: "How do we detect something invisible?",
        copy: "A black hole emits no light of its own. Astronomers build a case from what its gravity does to stars, gas, light, and spacetime.",
        example: "The same conclusion can come from several independent kinds of evidence."
      },
      {
        title: "Watch a companion",
        copy: "A visible star can orbit an unseen massive object. Astrometry measures its position on the sky; spectroscopy measures motion toward and away from us.",
        example: "Gaia BH1 was found through its companion star's astrometric wobble and radial velocity—not through a glowing black hole."
      },
      {
        title: "Read the X-rays",
        copy: "Gas pulled from a companion can become extremely hot before crossing the horizon. Its X-rays reveal an accreting compact object, while the companion's orbit supplies the mass evidence.",
        example: "Cygnus X-1 is bright in X-rays, but its black-hole mass comes from a model combining distance and binary motion."
      },
      {
        title: "Listen to spacetime",
        copy: "A merger changes the distance between mirrors in a gravitational-wave detector by less than a proton's width. The waveform encodes component and remnant masses as probability distributions.",
        example: "GW150914 is one event exhibit: two inferred black holes, one inferred remnant, and several asymmetric credible intervals."
      },
      {
        title: "Keep the uncertainty",
        copy: "Different methods depend on different assumptions. A range is not a weakness; it is the honest boundary of what the evidence supports.",
        example: "Knowledge check: a companion star repeatedly moves toward and away from Earth while orbiting something dark. Which method supplies the mass evidence: binary motion, horizon imaging, or a gravitational-wave chirp?",
        answer: "Answer: binary motion. Spectra and orbital modelling reveal how strongly the unseen object pulls on its companion."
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
      { label: "Physics FAQ · Hawking radiation", url: "https://math.ucr.edu/home/baez/physics/Relativity/BlackHoles/hawking.html" },
      { label: "Space.com · 2026 research explainer", url: "https://www.space.com/astronomy/black-holes/stephen-hawkings-famous-leaky-black-hole-theory-gets-much-needed-update" },
      { label: "Ashtekar, Paraizo & Shu · dynamical thermodynamics", url: "https://journals.aps.org/prl/abstract/10.1103/3c1r-v8f1" }
    ],
    steps: [
      {
        title: "Black holes are not perfectly black",
        copy: "Quantum-field calculations in curved spacetime predict that a distant observer sees an almost thermal glow from a black hole. The effect is called Hawking radiation. It has not been directly detected from an astronomical black hole.",
        example: "This is an established theoretical prediction, not one of the signals used to identify the 100 objects in this census."
      },
      {
        title: "The heavier, the colder",
        copy: "For a non-spinning black hole, Hawking temperature falls as mass rises: roughly 6 × 10⁻⁸ kelvin divided by its mass in Suns. Stellar and supermassive black holes are therefore extraordinarily cold, and surrounding radiation or hot gas overwhelms the predicted signal.",
        example: "A one-solar-mass black hole would be only about sixty nanokelvin. Sagittarius A* would be colder still."
      },
      {
        title: "Evaporation—without the cartoon",
        copy: "If Hawking radiation carries energy away, the black hole loses mass and very slowly evaporates. The familiar story about a virtual particle pair splitting at the horizon is a teaching analogy, not the standard calculation itself, which compares quantum-field vacua across curved spacetime.",
        example: "A 2026 result extends black-hole thermodynamic laws to dynamical horizons that form, merge, and change. It updates how changing black holes are described; it is not a detection of Hawking radiation."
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
        title: "A black hole played backward",
        copy: "A white hole is the time-reversed mathematical counterpart of a black hole: matter and light may leave, but nothing may enter from outside. Such regions appear in idealized solutions of general relativity.",
        example: "A mathematical solution is not evidence that nature builds the object. No white hole has been observed."
      },
      {
        title: "Could a black hole become one?",
        copy: "Some quantum-gravity models replace the final singularity with a transition from a black hole into a white-hole-like remnant. In those models, information trapped during collapse might eventually emerge.",
        example: "This is a family of proposed models—not a settled consequence of general relativity or a prediction confirmed by a telescope."
      },
      {
        title: "What would count as evidence?",
        copy: "A convincing case would need a distinctive signal that survives comparison with ordinary explosions, neutron stars, accretion, and instrumental noise. At present there is no agreed observational signature and no confirmed candidate.",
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
        copy: "The fuzzball proposal comes from string theory. Instead of a smooth horizon surrounding a largely empty interior, each black-hole quantum state would be a horizon-sized configuration of strings and branes.",
        example: "The word “fuzzball” names a quantum structure, not a fuzzy astronomical image. The 3D viewer does not attempt to render one."
      },
      {
        title: "Why theorists care",
        copy: "If the structure stores the details of what formed the black hole, outgoing radiation could carry information rather than erase it. That makes fuzzballs one proposed route through the black-hole information paradox.",
        example: "The proposal changes the near-horizon quantum description while preserving a black-hole-like appearance from far away."
      },
      {
        title: "What remains unresolved",
        copy: "Researchers have constructed important examples for restricted, highly symmetric states. It has not been established that ordinary astrophysical black holes are fuzzballs, and there is no direct experimental confirmation.",
        example: "Status: an active research program, not a discovered class of object."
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
        title: "Where did the information go?",
        copy: "Hawking's calculation makes the outgoing radiation look thermal. If the black hole disappears and the radiation contains no record of what fell in, quantum evolution seems to destroy information.",
        example: "General relativity hides information behind a horizon; quantum theory ordinarily preserves it. The paradox is the collision between those expectations."
      },
      {
        title: "A curve that should turn over",
        copy: "If evaporation preserves information, the radiation's entanglement should first rise and later fall—a pattern called the Page curve. Modern “island” calculations reproduce that behavior in controlled gravity models.",
        example: "A successful calculation in a model is not yet an observation of information escaping from a real black hole."
      },
      {
        title: "Several ideas, no final verdict",
        copy: "Fuzzballs, quantum extremal surfaces, holography, remnants, and black-to-white-hole transitions attack different parts of the problem. There is no single experimentally confirmed description of a real evaporating black hole.",
        example: "The honest label is open problem—not solved fact and not empty speculation."
      }
    ]
  },
  {
    id: "thermodynamics",
    label: "Living horizons",
    status: "Established framework · active extension",
    tone: "theory",
    sources: [
      { label: "Bekenstein · black holes and entropy", url: "https://journals.aps.org/prd/abstract/10.1103/PhysRevD.7.2333" },
      { label: "Isi et al. · area theorem test", url: "https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.127.011103" },
      { label: "Ashtekar, Paraizo & Shu · far from equilibrium", url: "https://journals.aps.org/prl/abstract/10.1103/3c1r-v8f1" }
    ],
    steps: [
      {
        title: "A horizon behaves like thermodynamics",
        copy: "Black-hole mechanics links horizon area, mass, spin, and energy in equations that resemble the laws of thermodynamics. Quantum theory makes the analogy physical by associating the horizon with entropy and temperature.",
        example: "The temperature is Hawking's prediction; the entropy is proportional to horizon area."
      },
      {
        title: "Real black holes do not sit still",
        copy: "Classic laws were formulated most cleanly for black holes in equilibrium. Astrophysical black holes form, accrete, collide, and evaporate, so theorists use local, evolving boundaries called dynamical horizons to describe those changes.",
        example: "The event horizon depends on the entire future spacetime; a dynamical horizon can be followed locally while a simulation evolves."
      },
      {
        title: "The 2026 update",
        copy: "Ashtekar, Paraizo, and Shu extended the first law to finite changes far from equilibrium and connected the second law to dynamical-horizon area. That gives theorists a cleaner thermodynamic language for formation, mergers, and evaporation.",
        example: "This extends the framework. It does not replace Hawking radiation or make speculative end states observable."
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
    dom.example.textContent = answerRevealed && step.answer ? `${step.example}\n\n${step.answer}` : step.example;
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
