export type TeamMember = {
  id: string;
  assetKey: "bhumika" | "trupti" | "bhagyashree";
  name: string;
  initials: string;
  role: string;
  department: string;
  academicYear: string;
  photo: string;
  legacyPhoto: string;
  bio: string;
  responsibilities: string[];
  skills: string[];
  github?: string;
  linkedin?: string;
  email?: string;
};

export type ProjectGuide = {
  assetKey: "guide";
  name: string;
  initials: string;
  designation: string;
  department: string;
  college: string;
  university: string;
  photo: string;
  legacyPhoto: string;
  bio: string;
  github?: string;
  linkedin?: string;
  email?: string;
};

export const ACADEMIC_INFO = {
  applicationName: "BlinkVaani AI",
  tagline: "Your Eyes. Your Voice.",
  academicTitle: "Decoding of Morse Code from Eye Blinks Using Machine Learning",
  university: "Savitribai Phule Pune University",
  department: "Department of Computer Engineering",
  degreeProgram: "B.E. Computer Engineering",
  academicYear: "2026–2027",
  college: "Sharadchandra Pawar College of Engineering and Technology",
  collegeLocation: "Someshwarnagar, Baramati",
  collegeLogo: "/assets/college-logo.webp",
  domain: "https://www.blinkvaani.in",
  apexDomain: "https://blinkvaani.in",
  repositoryUrl: "https://github.com/blinkvaani-tech/blinkvaani",
};

/**
 * Centralized team profile configuration.
 * Order: Chavan Bhumika -> Jadhav Trupti -> Bengare Bhagyashree.
 * Place approved photos under assets/team/*.webp and assets/college-logo.webp.
 */
export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: "bhumika",
    assetKey: "bhumika",
    name: "Chavan Bhumika",
    initials: "CB",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/chavan-bhumika.webp",
    legacyPhoto: "/assets/team/bhumika.webp",
    bio: "Final-year Computer Engineering student working on machine learning classification pipelines, administrator portal workflows, and dataset evaluation.",
    responsibilities: [
      "Blink feature extraction & ML model comparison (LR, SVM, Decision Tree, Random Forest)",
      "Administrator analytics, dataset validation, and role governance",
    ],
    skills: ["Python", "scikit-learn", "FastAPI", "PostgreSQL"],
  },
  {
    id: "trupti",
    assetKey: "trupti",
    name: "Jadhav Trupti",
    initials: "JT",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/jadhav-trupti.webp",
    legacyPhoto: "/assets/team/trupti.webp",
    bio: "Final-year Computer Engineering student focused on computer vision eye-landmark detection, calibration workflows, and accessible frontend interaction.",
    responsibilities: [
      "Facial landmark EAR measurement and calibration workflows",
      "Multilingual voice interface, virtual keyboard, and guest communication studio",
    ],
    skills: ["React", "TypeScript", "OpenCV", "MediaPipe", "Dlib"],
  },
  {
    id: "bhagyashree",
    assetKey: "bhagyashree",
    name: "Bengare Bhagyashree",
    initials: "BB",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/bengare-bhagyashree.webp",
    legacyPhoto: "/assets/team/bhagyashree.webp",
    bio: "Final-year Computer Engineering student contributing to Morse decoding state machines, caregiver alerting portals, and verification testing.",
    responsibilities: [
      "Morse decoder logic, caregiver portal workflows, and alert acknowledgments",
      "Accessibility validation, field trial tooling, and documentation",
    ],
    skills: ["Python", "TypeScript", "Playwright", "SQLite"],
  },
];

export const PROJECT_GUIDE: ProjectGuide = {
  assetKey: "guide",
  name: "Prof. Dhumal S.N.",
  initials: "PD",
  designation: "Project Guide",
  department: "Department of Computer Engineering",
  college: "Sharadchandra Pawar College of Engineering and Technology",
  university: "Savitribai Phule Pune University",
  photo: "/assets/team/professor-dhumal.webp",
  legacyPhoto: "/assets/team/project-guide.webp",
  bio: "Faculty guide advising architecture, machine learning validation rigor, participant separation safeguards, and accessible engineering practices.",
};
