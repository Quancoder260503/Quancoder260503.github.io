// ─────────────────────────────────────────────────────────────
// Everything about YOU lives here. Edit freely — the pages read
// from this file, so you rarely need to touch the page code.
// ─────────────────────────────────────────────────────────────

export const site = {
  name: "Ming's Personal Website",
  // One sentence shown under your name on the home page.
  tagline:
    'I work on generative models, mainly diffusion and flow matching, and the mathematics and statistics underneath them.',
  // Short paragraph for the home page. Longer bio goes in `about` below.
  intro:
    "I'm a recent computer science graduate from the Australian National University and the University of Melbourne. This site collects my projects and model demos, the notes I write while learning, and posts on competitive programming.",

  email: 'you@example.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/your-username' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/your-handle' },
    // { label: 'Google Scholar', href: 'https://scholar.google.com/...' },
    // { label: 'Codeforces', href: 'https://codeforces.com/profile/...' },
  ],

  // PDFs placed in  public/files/
  cv: '/files/cv.pdf',
  transcript: '/files/transcript.pdf',

  about: {
    // Links: write [text](address). Pages on this site start with "/", e.g. [Blog](/blog).
    paragraphs: [
      "I'm Minh Quan Le, a recent computer science graduate. Most people call me Quan, but in Australia I go by Ming, a name I chose because it was easier for my friends and supervisors to pronounce, which is why it's the name on this site.",
      "I completed a research honours degree at the Australian National University under the supervision of [Prof. Stephen Gould](https://users.cecs.anu.edu.au/~sgould/), and before that a computing degree at the University of Melbourne.",
      "I'm interested in machine learning and deep learning, especially work that relies heavily on mathematics and statistics. My current focus is generative modelling, particularly diffusion models and flow matching, and I'm also interested in reinforcement learning. You can try live demos of some of this work on the [Projects page](/projects).",
      "Outside research, I enjoy problem solving and competitive programming, and on the [Blog](/blog) I write up solutions to problems from contests I've taken part in. I work mostly in Python with PyTorch, but I still enjoy writing C++, the first programming language I learned.",
    ],
    interests: [
      'Diffusion models and score-based generative modelling',
      'Flow matching',
      'Langevin dynamics and sampling',
      'Reinforcement learning',
      'Competitive programming',
    ],
    // Newest first. Shown as a timeline on the About page.
    education: [
      { period: '20XX – 2026', title: 'Honours (research), Computer Science', place: 'Australian National University', detail: 'Supervised by Prof. Stephen Gould. Thesis under examination' },
      { period: '20XX – 20XX', title: 'Bachelor degree, Computing', place: 'University of Melbourne', detail: '' },
    ],
  },

  // "Outside work" section on the About page. Delete any part you don't want.
  outside: {
    paragraphs: [
      "Away from the desk, I'm a keen photographer. You can see some of my work on my photography site.",
      "Before moving into research, I competed in [SPORT] at the national level. [One sentence on what you achieved or what it taught you, e.g. discipline, handling pressure.]",
    ],
    // Short items, shown as a list beside the text.
    habits: [
      '[Habit 1, e.g. a morning run]',
      '[Habit 2, e.g. reading before bed]',
      '[Habit 3]',
    ],
    links: [
      { label: 'Photography portfolio', href: 'https://your-photography-site.example' },
    ],
    // A few of your photos, shown as a small gallery. Put the files in public/images/photos/
    // and list them here; leave the list empty to hide the gallery.
    photos: [
      // { file: '/images/photos/harbour-at-dusk.jpg', alt: 'Sydney Harbour at dusk' },
    ] as { file: string; alt: string }[],
  },
};

// The topics on the Notes page, in the order they appear.
// A note's `topic` field must match one of these `id`s.
export const noteTopics = [
  { id: 'dl-basics', title: 'Deep learning basics', blurb: 'Backpropagation, optimisation, regularisation and the standard architectures.' },
  { id: 'stat-ml', title: 'Statistical machine learning', blurb: 'Estimation, generalisation, kernels and probabilistic models.' },
  { id: 'rl', title: 'Reinforcement learning', blurb: 'MDPs, dynamic programming, policy gradients and value-based methods.' },
  { id: 'advanced-dl', title: 'Advanced deep learning', blurb: 'Langevin dynamics, score-based diffusion and flow matching.' },
] as const;

export type NoteTopicId = (typeof noteTopics)[number]['id'];
