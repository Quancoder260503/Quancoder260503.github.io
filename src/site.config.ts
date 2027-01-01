// ─────────────────────────────────────────────────────────────
// Everything about YOU lives here. Edit freely — the pages read
// from this file, so you rarely need to touch the page code.
// ─────────────────────────────────────────────────────────────

// Sections of the site that are switched on. A section set to false is left out of the menu and is not
// published (it still works in `npm run dev`, so you can write it before it goes live).
export const sections = {
  blog: false,
  other: false, // the "Other stuff" page
};

export const site = {
  name: "Ming's Personal Website",
  // One sentence shown under your name on the home page.
  tagline:
    'I work on generative models, mainly diffusion and flow matching, and the mathematics and statistics underneath them.',
  // Short paragraph for the home page. Longer bio goes in `about` below.
  intro:
    "I'm a recent computer science graduate from the Australian National University and the University of Melbourne. This site collects my projects and model demos, the notes I write while learning, and posts on competitive programming.",

  email: 'minhquan2003working@gmail.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/Quancoder260503' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/minh-quan-le-ab45a8352/' },
  ],

  // PDFs placed in  public/files/ . Leave a value empty ('') to hide it from the About page.
  // Set them back to '/files/cv.pdf' and '/files/transcript.pdf' once the real files are in that folder.
  cv: '/files/cv.pdf', // web copy of the CV, without the phone number
  transcripts: [
    { title: 'Australian National University', file: '/files/transcript-anu.pdf' },
    { title: 'University of Melbourne', file: '/files/transcript-melbourne.pdf' },
  ],
  about: {
    paragraphs: [
      "Hi, I'm Minh Quan Le (黎明君 in Chinese). Most people call me Quan, but in Australia I go by Ming, a name I chose because it was easier for my friends and supervisors to pronounce, which is why it's the name on this site.",
      "I completed a research honours degree, the Bachelor of Computing (Honours), at the Australian National University under the supervision of [Prof. Stephen Gould](https://users.cecs.anu.edu.au/~sgould/), supported by an International Chancellor's Scholarship. Before that I studied Computing and Software Systems at the University of Melbourne.",
      "I'm a machine learning research engineer, enthusiastic about bringing rigorous mathematics to computer vision and vision-language models for robotics and intelligent systems. My research interests focus on post-training, from fast sampling for diffusion and flow matching to reinforcement learning alignment, and on foundation model architectures.",
      "In my honours thesis I developed sampling algorithms and a transformer-based architecture that make diffusion-based human motion prediction 20 times faster while achieving state-of-the-art accuracy, and I have fine-tuned Stable Diffusion with online reinforcement learning. I also enjoy building and deploying reliable machine learning systems, and you can try live demos of this work on the [Projects page](/projects).",
      "Outside research, I enjoy problem solving and competitive programming, and on the [Blog](/blog) I write up solutions to problems from contests I've taken part in and those I solve in my free time. I work mostly in Python with PyTorch, but I still enjoy writing C++, the first programming language I learned.",
      "I also enjoy reading about mathematics and physics, which I see as the backbone of modern generative models. Lately I've been especially interested in optimization and spectral analysis.",
    ],
    interests: [
      'Post-training and alignment of generative models',
      'Fast sampling for diffusion and flow matching',
      'Foundation model architectures',
      'Computer vision and vision-language models',
      'Statistical machine learning',
      'Competitive programming',
    ],
    // Newest first. Shown as a timeline on the About page.
    education: [
      { period: '2026', title: 'Bachelor of Computing (Honours)', place: 'Australian National University', detail: 'Thesis: Towards Reliable Stochastic Human Motion Prediction by Improving Probabilistic Diffusion Models, supervised by Prof. Stephen Gould' },
      { period: '2023 – 2025', title: 'Bachelor of Science, Computing and Software Systems', place: 'University of Melbourne', detail: "Final weighted average mark 87.265. Dean's Honours List, 2023" },
      { period: '2018 – 2021', title: 'High School Diploma', place: 'Le Quy Don High School for the Gifted, Vung Tau (now part of Ho Chi Minh City)', detail: 'Graduated with distinction' },
    ],
    // Shown under Education on the About page. Leave a year empty ('') to hide it.
    achievements: [
      {
        group: 'Scholarships and honours',
        items: [
          { title: "International Chancellor's Scholarship, Australian National University", year: '2026' },
          { title: 'Engineering and IT Graduate Scholarship, University of Melbourne', year: '' }, // TODO(Ming): add the year
          { title: "Dean's Honours List, University of Melbourne", year: '2023' },
        ],
      },
      {
        group: 'Programming competitions',
        items: [
          { title: 'Airwallex UMCPC Programming Competition, 4th place', year: '2025' },
          { title: 'All-University Programming Competition (Division A), 9th place', year: '2025' },
          { title: 'ICPC South Pacific Divisional, 12th place', year: '2024' },
        ],
      },
    ],
  },

  // The "Other stuff" page (in the menu after Blog). Delete any part you don't want.
  // Links work in paragraphs: [text](address).
  other: {
    intro: 'Life outside research: photography, sport and the habits that keep me going.',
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

// Background image for the band at the top of every page.
// Put your image files in public/images/headers/ and write their paths below.
// `default` is used on every page; the others override it for one section or one notes topic.
// Leave a value empty ('') to fall back to the default; set `default` to '' to turn the band off everywhere.
// `veil` (0 to 1) is how strongly the page colour is laid over the image. The heading sits below the
// picture, so it can stay low; raise it only to soften a photo. Give one image its own veil by writing
// { file: '/images/headers/x.webp', veil: 0.1 } instead of just the path. Add position: 'top' (or 'bottom')
// to keep that part of the image in view on wide screens, where the band crops it; the default is the centre.
type HeadImage = string | { file: string; veil?: number; position?: 'top' | 'center' | 'bottom' };
export const headerImages: {
  default: HeadImage; veil: number;
  sections: Record<string, HeadImage>;
  noteTopics: Record<string, HeadImage>;
} = {
  default: '/images/headers/default.webp',
  veil: 0.1,
  sections: {
    home: '',
    notes: { file: '/images/headers/notes.webp', veil: 0.1 }, // the Notes page itself; each topic's sets can have their own below
    projects: { file: '/images/headers/singapore.webp', veil: 0.1 },
    blog: { file: '/images/headers/melbourne-shrine.webp', veil: 0.1 },
    about: { file: '/images/headers/melbourne-bay.webp', veil: 0.1 },
    other: '',      // Other stuff
  },
  // Used on every page of the sets in that topic (the set's overview and all its chapters).
  // The keys are the topic ids from `noteTopics` below.
  noteTopics: {
    'dl-basics': { file: '/images/headers/sea-cliff-bridge.webp', veil: 0.1 },
    'stat-ml': { file: '/images/headers/fuji.webp', veil: 0.1 },
    rl: { file: '/images/headers/rockies.webp', veil: 0.1 }, // Photo: Alex Gorey, Unsplash
    // Local-only for now: moraine.webp is a watermarked web copy, so .gitignore keeps it off GitHub.
    // Before publishing Robot Planning, swap in a free version (e.g. from Unsplash) and remove it from .gitignore.
    planning: { file: '/images/headers/moraine.webp', veil: 0.1 },
    'advanced-dl': { file: '/images/headers/canberra.webp', veil: 0.1 },
    // 'signal-processing': no photo yet, so its pages use the Notes header. Add one here when you have it.
  },
};

// The topics on the Notes page, in the order they appear.
// A note's `topic` field must match one of these `id`s.
export const noteTopics = [
  { id: 'dl-basics', title: 'Deep learning basics', blurb: 'Backpropagation, optimisation, regularisation and the standard architectures.' },
  { id: 'stat-ml', title: 'Statistical machine learning', blurb: 'Estimation, generalisation, kernels and probabilistic models.' },
  { id: 'rl', title: 'Reinforcement learning', blurb: 'MDPs, dynamic programming, policy gradients and value-based methods.' },
  { id: 'planning', title: 'Robotics and planning', blurb: 'Motion planning, MDPs and POMDPs, Monte Carlo tree search.' },
  { id: 'advanced-dl', title: 'Advanced deep learning', blurb: 'Langevin dynamics, score-based diffusion and flow matching.' },
  { id: 'signal-processing', title: 'Signal processing', blurb: 'The discrete Fourier transform, sampling, time–frequency analysis and wavelets.' },
] as const;

export type NoteTopicId = (typeof noteTopics)[number]['id'];