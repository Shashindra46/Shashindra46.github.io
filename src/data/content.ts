export interface NavLinkItem {
  id: string;
  label: string;
  href: string;
}

export interface HeroMetric {
  id: string;
  value: string;
  label: string;
}

export interface WorkCounter {
  id: string;
  value: string;
  label: string;
}

export interface ProjectItem {
  id: string;
  number: string;
  title: string;
  roleYear: string;
  summary: string;
  bullets: string[];
  stack: string[];
  codeUrl: string;
  ctaLabel?: string;
  liveUrl?: string;
}

export interface TrackRecordRow {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
}

export interface SkillRow {
  label: string;
  value: string;
}

export interface BuildPrinciple {
  number: string;
  title: string;
  description: string;
}

export interface SocialLink {
  id: string;
  label: string;
  href: string;
}

export const siteContent = {
  nav: {
    brandMark: 'LP',
    brandName: 'LOCHANA.',
    links: [
      { id: 'home', label: 'Home', href: '#home' },
      { id: 'work', label: 'Work', href: '#work' },
      { id: 'about', label: 'About', href: '#about' },
      { id: 'contact', label: 'Contact', href: '#contact' },
    ] as NavLinkItem[],
  },

  hero: {
    backdrop: 'PORTFOLIO',
    greeting: "Hello, I'm",
    name: 'LOCHANA SHASHINDRA PUNCHIHEWA.',
    role: 'FULL-STACK & MOBILE DEVELOPER • GRAPHIC DESIGNER',
    bio: 'Final-semester HND IT undergraduate at SLIATE ATI Galle building Flutter apps, React.js interfaces, and Node.js APIs backed by PostgreSQL, Supabase, and MongoDB — paired with visual brand & graphic design in Photoshop, Illustrator, and Canva. 2nd Place Mobile App winner at SLIATE Innovision 2026.',
    ctaLabel: 'HIRE ME →',
    ctaHref: '#contact',
    cvLabel: 'DOWNLOAD CV ↓',
    cvHref: './Lochana_Punchihewa_CV.pdf',
    cvFilename: 'Lochana_Punchihewa_CV.pdf',
    status: '• GALLE, SRI LANKA • SEEKING SE INTERNSHIP',
    photoAlt: 'Lochana Shashindra Punchihewa portrait cutout',
    metrics: [
      { id: 'award', value: '2ND', label: 'INNOVISION 2026' },
      { id: 'languages', value: '06', label: 'CODE LANGUAGES' },
      { id: 'builds', value: '04', label: 'SHIPPED SYSTEMS' },
    ] as HeroMetric[],
  },

  selectedWork: {
    eyebrow: 'SELECTED WORK',
    headlineTop: 'WORK THAT',
    headlineAccent: 'SHIPS.',
    summary:
      'Production full-stack web apps, cross-platform Flutter mobility systems, and Adobe & Canva brand/UI visuals crafted end-to-end.',
    counters: [
      { id: 'featured', value: '04.', label: 'FEATURED WORK' },
      { id: 'platforms', value: '02.', label: 'DEV & DESIGN' },
      { id: 'award', value: '2ND.', label: 'INNOVISION 2026' },
    ] as WorkCounter[],
    projects: [
      {
        id: 'taxigo',
        number: '01',
        title: 'TAXIGO',
        roleYear: 'MOBILE & FULL-STACK • 2026',
        summary:
          'Cross-platform ride-hailing and fleet management system for passengers, drivers, and admins replacing manual taxi hailing in the Galle district.',
        bullets: [
          'Passenger app: map-based booking, vehicle selection (Bike, Tuk, Car, Mini Van, Commuter), fare estimate, and live route tracking',
          'Driver app: multi-step onboarding with licence/NIC/revenue licence upload, online toggle, Accept/Decline requests, and earnings summary',
          'Admin dashboard: pending driver verification queue with document viewer and Approve/Reject actions',
          'Powered by Flutter (Dart), Node.js, Express.js, Supabase (PostgreSQL), Google Maps Platform, and Cloudinary',
        ],
        stack: ['Flutter', 'Dart', 'Node.js', 'Express.js', 'Supabase', 'Google Maps'],
        codeUrl: 'https://github.com/Shashindra46',
      },
      {
        id: 'student-lms',
        number: '02',
        title: 'STUDENT-LMS',
        roleYear: 'FULL-STACK • 2026',
        summary:
          'Full-stack Student Learning Management System with an MVC Node.js/Express REST API and multi-page JavaScript frontend.',
        bullets: [
          'Architected clean MVC REST endpoints (models, controllers, routes) backed by MongoDB Atlas and Mongoose',
          'Implemented JWT authentication with bcrypt password hashing and role-based portal redirects',
          'Built assignment and lesson-note upload pipelines with Multer across User, Course, Enrollment, and Submission schemas',
        ],
        stack: ['HTML5', 'CSS3', 'JavaScript', 'Node.js', 'Express.js', 'MongoDB Atlas', 'JWT'],
        codeUrl: 'https://github.com/Shashindra46',
      },
      {
        id: 'aeronexus',
        number: '03',
        title: 'AERONEXUS',
        roleYear: 'FULL-STACK SPA • 2026',
        summary:
          'Airline Booking & Flight Information System combining a custom SPA router and Express API with real-time ADS-B aircraft tracking.',
        bullets: [
          'Built a custom-built vanilla JavaScript SPA router paired with an Express REST API',
          'Engineered airport & flight search, booking with PNR generation/lookup, visa check, and a live departure board',
          'Integrated Leaflet.js with live ADS-B flight telemetry from the OpenSky Network API',
        ],
        stack: ['JavaScript SPA', 'Node.js', 'Express.js', 'Leaflet.js', 'OpenSky API'],
        codeUrl: 'https://github.com/Shashindra46',
      },
      {
        id: 'graphic-brand-design',
        number: '04',
        title: 'GRAPHIC & BRAND DESIGN',
        roleYear: 'VISUAL IDENTITY & UI • 2026',
        summary:
          'Logos, social media posters, cohesive brand identities, and high-contrast UI visuals designed in Adobe Photoshop, Illustrator, and Canva.',
        bullets: [
          'Crafted custom vector logotypes, wordmarks, and scalable brand identity systems in Adobe Illustrator',
          'Designed social media posters, promotional flyers, and editorial visuals with Adobe Photoshop & Canva',
          'Produced pixel-accurate UI layouts, typography systems, and visual assets for web and Flutter mobile apps',
        ],
        stack: ['Adobe Photoshop', 'Adobe Illustrator', 'Canva', 'Figma', 'Logo & Poster Design', 'Brand Identity'],
        codeUrl: 'https://www.linkedin.com/in/lochana-shashindra-98b703387',
        ctaLabel: 'PORTFOLIO ↗',
      },
    ] as ProjectItem[],
  },

  marquee: {
    eyebrow: 'STACK I SHIP WITH',
    items: [
      'Flutter',
      'Dart',
      'TypeScript',
      'JavaScript',
      'Java',
      'C#',
      'PHP',
      'React.js',
      'Tailwind CSS',
      'Vite',
      'Node.js',
      'Express.js',
      'PostgreSQL',
      'Supabase',
      'MongoDB',
      'MySQL',
      'Firebase',
      'Neon',
      'GitHub',
      'Postman',
      'Vercel',
      'Railway',
      'Cloudinary',
      'Figma',
      'Adobe Photoshop',
      'Adobe Illustrator',
      'Canva',
    ],
  },

  trackRecord: {
    eyebrow: 'TRACK RECORD',
    headlineTop: 'BUILT FAST.',
    headlineAccent: 'SHIPPED REAL.',
    stat: '2ND.',
    caption:
      '2nd Place Mobile Application Winner at SLIATE Innovision 2026 — shipping real full-stack web & Flutter software from Galle, Sri Lanka.',
    rows: [
      {
        id: 'innovision',
        title: 'SLIATE Innovision 2026 Winner',
        subtitle:
          '2nd Place — Mobile Application category at SLIATE ATI Galle Student Project Showcase (July 2026).',
        badge: '2ND PLACE',
      },
      {
        id: 'hnd-it',
        title: 'HND in Information Technology',
        subtitle:
          'Final-semester IT undergraduate at Sri Lanka Institute of Advanced Technological Education (ATI Galle).',
        badge: '2024–PRESENT',
      },
      {
        id: 'fullstack-mobile',
        title: 'Full-Stack & Mobile Builder',
        subtitle:
          'Hands-on shipping with Flutter, React.js, Node.js, Express.js, PostgreSQL, Supabase, and MongoDB.',
        badge: 'FLUTTER & JS',
      },
      {
        id: 'graphic-brand-design',
        title: 'Graphic & Brand Design',
        subtitle:
          'Logos, social media posters, brand identities, and UI visuals designed with Adobe Photoshop, Illustrator & Canva.',
        badge: 'DESIGN SUITE',
      },
      {
        id: 'prefect',
        title: 'School Prefect & Open-Source',
        subtitle:
          'Former School Prefect at G/Rohana Secondary School, Ahangama (2018–2019); active GitHub builder.',
        badge: 'GITHUB',
      },
    ] as TrackRecordRow[],
  },

  about: {
    eyebrow: 'ABOUT',
    headlineTop: 'NOT JUST CODE.',
    headlineAccent: 'CODE THAT SHIPS.',
    bioParagraphs: [
      'I am Lochana Shashindra Punchihewa, a final-semester HND in Information Technology undergraduate at SLIATE, ATI Galle (Labuduwa). I combine full-stack web & Flutter mobile engineering with graphic and visual brand design in Adobe Photoshop, Illustrator, and Canva.',
      'Winner of 2nd Place in the Mobile Application category at SLIATE Innovision 2026 and a former School Prefect at G/Rohana Secondary School, I bring a team-oriented, accountable mindset and am seeking a software engineering internship to ship production code.',
    ],
    educationAndSkills: {
      title: 'EDUCATION & SKILLS',
      degree:
        'HND in Information Technology (2024 – Present) — SLIATE, ATI Galle • G.C.E. A/L Physical Science (2022) • O/L 6A, 3C (2019)',
      rows: [
        { label: 'LANGUAGES', value: 'Java, JavaScript, TypeScript, C#, PHP, Dart' },
        { label: 'FRONTEND', value: 'React.js, HTML5, CSS3, Bootstrap, Tailwind CSS, Vite' },
        { label: 'BACKEND', value: 'Node.js, Express.js, PostgreSQL, MySQL, MongoDB, Supabase, Firebase, Neon' },
        { label: 'MOBILE', value: 'Flutter (Dart), Google Maps Platform' },
        { label: 'DESIGN & CREATIVE', value: 'Adobe Photoshop, Adobe Illustrator, Canva, Logo & Poster Design, Brand Identity, UI/UX' },
        { label: 'CLOUD & TOOLS', value: 'Figma, GitHub, Postman, Vercel, Railway, Cloudinary' },
      ] as SkillRow[],
    },
    howIBuild: {
      title: 'HOW I BUILD',
      items: [
        {
          number: '01',
          title: 'Ship fast, test cleanly',
          description:
            'Deliver working features quickly while verifying critical auth, payment, and API flows end-to-end.',
        },
        {
          number: '02',
          title: 'Architecture first',
          description:
            'Design clean MVC routes, PostgreSQL/MongoDB schemas, and typed interfaces before styling.',
        },
        {
          number: '03',
          title: 'Pixel-accurate UI',
          description:
            'Translate Figma, Photoshop, and Illustrator concepts into responsive React and Flutter layouts.',
        },
        {
          number: '04',
          title: 'End-to-end ownership',
          description:
            'Carry builds from database modeling and REST APIs through Vercel, Railway, and Cloudinary deployment.',
        },
      ] as BuildPrinciple[],
    },
    quoteCard: {
      quote:
        '"SHIP THE FEATURE, THEN WRITE THE TEST THAT PROVES IT CAN\'T SILENTLY BREAK."',
      author: '— Lochana Shashindra',
    },
  },

  contact: {
    eyebrow: 'CONTACT',
    headlineTop: "LET'S WORK",
    headlineAccent: 'TOGETHER.',
    availability:
      'Galle, Sri Lanka • Seeking a Software Engineering Internship (Full-Stack & Mobile). Sinhala (Native) & English (Professional).',
    email: 'shashindralochana@gmail.com',
    socials: [
      {
        id: 'github',
        label: 'GitHub (@Shashindra46)',
        href: 'https://github.com/Shashindra46',
      },
      {
        id: 'linkedin',
        label: 'LinkedIn (Lochana Shashindra)',
        href: 'https://www.linkedin.com/in/lochana-shashindra-98b703387',
      },
      {
        id: 'cv',
        label: 'Download CV (PDF)',
        href: './Lochana_Punchihewa_CV.pdf',
      },
    ] as SocialLink[],
    calloutTop: 'SHIP IT',
    calloutAccent: 'FOR REAL.',
  },
};
