/**
 * Landing page copy & i18n — platform-level framing
 * Problem: Build voice-controlled games that teach practical, job-ready skills
 * (carpentry, welding, healthcare, trades). Learners speak instead of typing,
 * practice real tasks safely, get instant feedback, and are assessed through
 * the game itself.
 *
 * Mark unknowns with [PLACEHOLDER].
 */

export type Lang = "en" | "hi";

export const content = {
  meta: {
    title: "Riyaz – Voice-Controlled Vocational Training",
    description:
      "Speak. Practice. Get hired. Riyaz turns trade skill training into voice-controlled simulations — carpentry, welding, healthcare, and more. Free to start, works on any device.",
    ogTitle: "Riyaz – Say what you'd do. Learn what happens next.",
    ogDescription:
      "Voice-controlled simulations for trade skills. Speak instead of type, practice real tasks safely, get instant AI feedback. English and हिन्दी.",
  },

  nav: {
    brand: "Riyaz",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "Trades", href: "#trades" },
      { label: "For trainers", href: "#trainers" },
    ],
    cta: "Try free",
  },

  hero: {
    h1: {
      en: "Say what you'd do. Learn what happens next.",
      hi: "बोलो क्या करोगे। जानो क्या होगा।",
    },
    sub: {
      en: "Riyaz turns trade skills into voice-controlled simulations. Speak the move, hear the consequence, build real job-readiness — without putting anyone at risk.",
      hi: "Riyaz ट्रेड स्किल्स को voice simulation में बदलता है। बोलो, सुनो नतीजा, और बनो job-ready — बिना किसी खतरे के।",
    },
    cta1: {
      en: "Try a simulation, free",
      hi: "simulation आज़माओ, मुफ्त में",
    },
    cta2: {
      en: "See how it works",
      hi: "देखो कैसे काम करता है",
    },
    microcopy: {
      en: "No typing. No downloads. English and हिन्दी.",
      hi: "टाइपिंग नहीं। डाउनलोड नहीं। English और हिन्दी।",
    },
  },

  demoCard: {
    prompt: "A client needs the shelf brackets fixed before morning. What's your first move?",
    trade: "Carpentry",
    choices: [
      {
        label: "Measure the wall first",
        response: "Good call. Mark both studs — weight needs to spread.",
        tone: "safe",
      },
      {
        label: "Check the load capacity",
        response: "Smart. You'll need that before picking your anchors.",
        tone: "safe",
      },
      {
        label: "Drill straight in",
        response: "Hold on — you haven't found the studs yet.",
        tone: "warn",
      },
    ],
    ghostCta: "Try it with your voice",
  },

  strip: {
    lead: "Built for every place skills are learned",
    venues: [
      "ITIs",
      "Training centers",
      "Vocational colleges",
      "Inclusive classrooms",
    ],
  },

  problem: {
    headline: "Most vocational training teaches theory. Jobs require judgment.",
    lines: [
      "Learners read manuals, watch demos, and pass written tests — but on the job, they face live decisions with real consequences.",
      "Riyaz bridges that gap. Voice-driven simulations let learners practice the judgment before the job site does.",
    ],
  },

  howItWorks: {
    headline: "Three steps. Real skills.",
    steps: [
      {
        n: "1",
        label: "Hear the scenario",
        body: "A lifelike job situation plays out — a client call, a site problem, a safety moment.",
      },
      {
        n: "2",
        label: "Speak your move",
        body: "Say what you would do. English or Hindi. Tap also works for every learner.",
      },
      {
        n: "3",
        label: "See the consequence",
        body: "AI responds as a mentor — calm, specific, never just a score. The story continues from your decision.",
      },
    ],
  },

  whyItSticks: {
    headline: "Why learners remember it",
    points: [
      {
        icon: "🎙",
        title: "Voice-first, hands-free",
        body: "No typing, no tapping menus. Speak the way you'd speak on a job site.",
      },
      {
        icon: "⚡",
        title: "Consequences, not scores",
        body: "What you say changes what happens next. That's how procedural memory forms.",
      },
      {
        icon: "🤖",
        title: "AI mentor, not a quiz",
        body: "Every move gets calm, specific guidance — adapted to your skill level in real time.",
      },
      {
        icon: "🌐",
        title: "Accessible to every learner",
        body: "Captions, tap mode, screen-reader support, and two languages — no one left out.",
      },
    ],
  },

  skills: {
    headline: "Four skills measured. One outcome: job-ready.",
    skills: [
      { label: "Safety", color: "#6a4cf5" },
      { label: "Procedure", color: "#d44df0" },
      { label: "Diagnosis", color: "#ff7a3d" },
      { label: "Communication", color: "#0099ff" },
    ],
    ladder: ["Safety Aware", "Competent", "Job Ready"],
    ladderNote: "Every simulation maps to this ladder. Trainers see exactly where each learner stands.",
  },

  trades: {
    headline: "One simulation live. A platform being built.",
    sub: "Riyaz is a platform for voice-first vocational simulations across any trade. Each case is authored, tested with real trainees, and refined before launch.",
    live: {
      title: "Blackout: The Night Shift",
      tag: "LIVE NOW",
      duration: "~10 min",
      trade: "Electrician safety",
      href: "/play",
      description: "A family's power is out. Diagnose the fault, isolate the supply, and restore safely — speaking every step.",
    },
    planned: [
      {
        title: "The Broken Joint",
        trade: "Carpentry",
        tag: "IN DESIGN",
        description: "A structural joint fails on a live site. What do you do first?",
      },
      {
        title: "Burn Through",
        trade: "Welding",
        tag: "COMING SOON",
        description: "Material is burning through. Call the adjustment — before the weld is ruined.",
      },
      {
        title: "Vital Signs",
        trade: "Healthcare aide",
        tag: "COMING SOON",
        description: "A patient's readings are off. Triage the situation out loud.",
      },
      {
        title: "The Blocked Line",
        trade: "Plumbing",
        tag: "COMING SOON",
        description: "Pressure drop in the system. Speak your diagnostic steps.",
      },
    ],
    vote: {
      prompt: "Which trade should we build next?",
      options: ["Carpentry", "Welding", "Healthcare", "Plumbing", "Construction", "Automotive"],
    },
    optIn: {
      label: "Get notified when your trade launches",
      placeholder: "your@email.com",
      cta: "Notify me",
      disclaimer: "No spam. Unsubscribe any time.",
    },
  },

  trainers: {
    headline: "Know who is job-ready. Not just who showed up.",
    sub: "Every simulation produces a learning record — not just a pass/fail. Trainers see which step tripped up the class, export records, and adjust before the job site does.",
    points: [
      "Per-learner skill breakdown across all four dimensions",
      "Class-wide heatmap of the most-failed decision point",
      "Exportable records for certification and placement",
      "Adaptive difficulty — the simulation responds to each learner's pace",
    ],
    cta: "Request trainer access",
    ctaNote: "[PLACEHOLDER – link to contact or demo form]",
  },

  faq: [
    {
      q: "Do learners need a special microphone?",
      a: "No. The microphone built into any phone, laptop, or tablet works. If a device has no mic, tap mode lets every learner play by selecting options — full parity, no workaround stigma.",
    },
    {
      q: "Which languages does it support?",
      a: "English and Hindi today, with Hinglish understood naturally. Additional regional languages are on the roadmap — vote in the trade section to signal demand.",
    },
    {
      q: "Does this replace hands-on practice?",
      a: "No — and we are honest about that in the product itself. Riyaz trains the judgment, procedure knowledge, and communication you bring to the job site. Hands-on hours remain essential.",
    },
    {
      q: "How is it priced?",
      a: "[PLACEHOLDER – pricing not confirmed. The first simulation is free for all learners. Trainer dashboards and additional simulations may be paid.]",
    },
    {
      q: "What happens to voice recordings?",
      a: "[PLACEHOLDER – privacy policy pending legal review. No audio is retained after transcription; only the text transcript and safety-event log are stored per session.]",
    },
  ],

  finalCta: {
    headline: {
      en: "The job site won't wait. Neither should training.",
      hi: "काम रुकता नहीं। ट्रेनिंग भी नहीं रुकनी चाहिए।",
    },
    sub: {
      en: "Try a simulation now. About ten minutes. No sign-up needed.",
      hi: "अभी simulation आज़माओ। करीब दस मिनट। Sign-up नहीं चाहिए।",
    },
    cta: {
      en: "Start the simulation",
      hi: "simulation शुरू करो",
    },
  },

  footer: {
    brand: "Riyaz",
    tagline: "Voice-controlled vocational training",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "Trades", href: "#trades" },
      { label: "For trainers", href: "#trainers" },
      { label: "Privacy [PLACEHOLDER]", href: "#" },
      { label: "Contact [PLACEHOLDER]", href: "#" },
    ],
    langToggle: { en: "EN", hi: "हिन्दी" },
    copy: "© 2025 Riyaz. All rights reserved.",
  },
} as const;

export type Content = typeof content;
