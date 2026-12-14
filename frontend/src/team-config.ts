export type TeamMember = {
  id: string;
  assetKey: "bhumika" | "trupti" | "bhagyashree";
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
  university: string;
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
  degreeProgram: "B.E. Computer Engineering",
  academicYear: "2026–2027",
  college: "Sharadchandra Pawar College of Engineering and Technology",
  collegeLocation: "Someshwarnagar, Baramati",
  collegeLogo: "/assets/college-logo.webp",
  domain: "https://blinkvaani.in",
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
];

export const PROJECT_GUIDE: ProjectGuide = {
  assetKey: "guide",
  name: "Prof. Dhumal S.N.",
  initials: "PD",
  designation: "Project Guide",
  department: "Department of Computer Engineering",
  college: "Sharadchandra Pawar College of Engineering and Technology",
  university: "Savitribai Phule Pune University",
  photo: "/assets/team/project-guide.webp",
};
