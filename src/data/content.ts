// All the words on the site live here, so every version of the site
// (workbench, a future ASCII one, ...) shows the same content.
// Anything marked PLACEHOLDER still needs Brandon's real text.

export type Story = {
  /** Short heading shown at the top of the popup card. */
  title: string;
  /** Small label above the title, e.g. a date range or role. */
  kicker?: string;
  /** One or more paragraphs. */
  body: string[];
};

/**
 * A node shows one story, or a list of stories. With a list, the card gets
 * arrows so visitors can flip between them (used for side projects).
 */
export type Entry = Story | Story[];

export const profile = {
  name: 'Brandon Best',
  // PLACEHOLDER
  tagline: 'I love building technology and companies.',
  // PLACEHOLDER
  skills: ['Product','Software Engineering'],
  social: {
    linkedin: 'https://www.linkedin.com/in/b-best/',
    x: 'https://x.com/thebrandonmbest',
  },
};

export const stories = {
  start: {
    kicker: 'Start',
    title: 'Where it all started',
    body: [
      'My interest in technology started as a child from video games like many others. I\'ve always liked to build and understand how things work, so naturally I wanted to understand how software was built given I spent so much time on computers.',
      'I had some early entrepreneurial drive as a child and so discovering technology startups was a perfect marriage of two aspects of myself that I was discovering. Since then I\'ve spent my entire professional career working at early stage startups and exploring ideas to start my own.',
      'What started as a love of purely building technology has evolved into a love of building technology companies as whole.'
    ],
  },
  work1: {
    kicker: 'Aug 2020 - Apr 2022',
    title: 'AirMatrix - Software Engineer & Product Manager',
    body: ['Product team leader for developing a web application for drone service providers to plan operations.',
      'Led customer research interviews, usability testing analysis, behaviour tracking & optimization. Directly accountable for product KPIs and business outcomes related to the product',
      'Crafted workflow of features from ideation to design, and finally to engineering to ensure a cohesive collaborative process. Provided professional mentorship for each member of my team via bi-weekly 1-on-1s in order to ensure personal and professional growth of each individual. Led an agile engineering team of 5 and mentored 10+ student interns. Designed, prototyped and developed full stack application for drone traffic management.',
      'Pre-seed stage startup working through trying to find product market fit while building for a future market.'],
  },
  work2: {
    kicker: 'May 2022 - Sept 2024',
    title: 'EnPowered - Product Manager',
    body: ['Led product discovery for several software products over my tenure, but mainly one that provided streamlined access to financing for commercial solar projects. Continuous discovery calls speaking with solar contractors, financiers to identify key problems to solve. Coordinated and communicated across multiple functions including sales, marketing, operations, design and engineering.',
      'Developed the product strategy for platform integration into solar design platforms to greatly increase access to project deal flow.'],
  },
  work3: {
    kicker: 'Sept 2024 - Present',
    title: 'Acorn Biolabs - Product Engineer',
    body: ['Product Engineer owning end-to-end product, design, and engineering across multiple digital products, including a web platform used by 350+ partner clinics across North America, a patient mobile application, and internal tools spanning lab and commercial teams.',
      'Architecting and executing the infrastructure needed to scale operations, leveraging AWS services such as RDS, EventBridge, EC2, Lambda, and CloudWatch.',
      'Leading AI/ML initiatives including developer tooling (coding harnesses, code review), computer vision model development for lab use cases deploying at the edge, exploring internal fine-tuned models (Bedrock), and RAG pipelines for external-facing AI chat experiences, with a focus on data sovereignty and IP protection.',
      'Core contributor to tech enablement for sales, marketing, customer success, and lab operations, and leading procurement and implementation of critical platforms including BI/reporting and commercial LIMS software.'],
  },
  // Add as many side projects as you like: one { ... } block per project.
  curious: [
    {
      kicker: 'Side project',
      title: 'Cozy Critters',
      body: ['A wildlife camera setup using a Raspberry Pi 5 and Pi Camera Module that detects and identifies wildlife in my backyard.',
        'The clips are available to view on a cute interactive website that reveals the recent visitors, collection book of clips, and a log book of stats.',
      'Next iteration is moving the compute to the cloud, designing an IP67 rated enclosure, and building a custom hardware setup (Pi Zero 2 W w/ custom HAT PCB) that includes IR LEDs for nighttime vision.'],
    },
    {
      kicker: 'Side project',
      title: 'Self Balancing Robot',
      body: ['Bought an ELEGOO Tumbller and wiped the software to write my own PID controller to balance the robot.',
        'Great starter project to learn about reading I2C sensors from an IMU, and writing to a motor driver.'
      ],
    },
  ],
  education: {
    kicker: 'University of Alberta 2013-2019',
    title: 'Bachelor of Science',
    body: ['Major in Computing Science with focuses including Database Management, Software Engineering, Algorithms, AI & Machine Learning, and Robotics. Minor in Mathematics with focuses including Calculus, Linear Algebra and Graph Theory.'],
  },
} satisfies Record<string, Entry>;

export type StoryId = keyof typeof stories;
