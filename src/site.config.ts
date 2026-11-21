// ─────────────────────────────────────────────────────────────
// Everything about YOU lives here. Edit freely — the pages read
// from this file, so you rarely need to touch the page code.
// ─────────────────────────────────────────────────────────────

export const site = {
  name: 'Your Name',
  // One sentence shown under your name on the home page.
  tagline:
    'I study generative models — Langevin dynamics, diffusion and flow matching — and the statistics underneath them.',
  // Short paragraph for the home page. Longer bio goes in `about` below.
  intro:
    'I am a student working on deep learning and generative modelling. This site collects the projects I have built, the notes I write while learning, and occasional posts on competitive programming.',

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
    paragraphs: [
      'Write two or three paragraphs about yourself here: where you study, what got you into machine learning, and what you are working on now.',
      'A second paragraph could describe the kind of problems you enjoy, or what you are looking for next — a research position, an internship, collaborators.',
    ],
    interests: [
      'Score-based and diffusion generative models',
      'Flow matching and continuous normalising flows',
      'Langevin dynamics and MCMC',
      'Reinforcement learning',
      'Competitive programming',
    ],
    // Newest first. Shown as a timeline on the About page.
    education: [
      { period: '2023 – present', title: 'Bachelor of Science, Computer Science', place: 'Your University', detail: 'Major in AI. GPA x.xx / x.xx' },
      { period: '2020 – 2023', title: 'High school', place: 'Your School', detail: '' },
    ],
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
