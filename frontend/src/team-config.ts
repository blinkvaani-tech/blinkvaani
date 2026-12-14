export type TeamMember = {
  id: string;
  assetKey: "bhagyashree" | "bhumika" | "trupti";
  name: string;
  initials: string;
  role: string;
  department: string;
  academicYear: string;
  photo: string;
  bio?: string;
  responsibilities?: string[];
  skills?: string[];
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
  photo: string;
  bio?: string;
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
  academicYear: "2026–2027",
  college: "Sharadchandra Pawar College of Engineering and Technology",
  collegeLocation: "Someshwarnagar, Baramati",
  collegeLogo: "/assets/college-logo.webp",
  domain: "https://blinkvaani.in",
};

/**
 * Centralized team profile configuration.
 * Update member biographies, approved responsibilities, skills, or optional links here
 * without modifying UI components. Place images under assets/team/*.webp.
 */
export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: "bhagyashree",
    assetKey: "bhagyashree",
    name: "Bengare Bhagyashree",
    initials: "BB",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/bhagyashree.webp",
    responsibilities: [],
    skills: [],
  },
  {
    id: "bhumika",
    assetKey: "bhumika",
    name: "Chavan Bhumika",
    initials: "CB",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/bhumika.webp",
    responsibilities: [],
    skills: [],
  },
  {
    id: "trupti",
    assetKey: "trupti",
    name: "Jadhav Trupti",
    initials: "JT",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/trupti.webp",
    responsibilities: [],
    skills: [],
  },
];

export const PROJECT_GUIDE: ProjectGuide = {
  assetKey: "guide",
  name: "Prof. Dhumal S.N.",
  initials: "PD",
  designation: "Project Guide",
  department: "Department of Computer Engineering",
  college: "Sharadchandra Pawar College of Engineering and Technology",
  photo: "/assets/team/project-guide.webp",
};
