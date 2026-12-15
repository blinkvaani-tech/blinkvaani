export type TeamMember = {
  id: string;
  assetKey: "bhumika" | "trupti";
  name: string;
  initials: string;
  role: string;
  department: string;
  academicYear: string;
  photo: string;
  legacyPhoto: string;
  hasPhoto?: boolean;
  bio: string;
  responsibilities: string[];
  skills: string[];
  github?: string;
  linkedin?: string;
  email?: string;
  phone?: string;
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
 * Order: Bhumika Vilas Chavan -> Trupti Vitthal Jadhav.
 * Approved portraits live under assets/team/*.webp.
 */
export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: "bhumika",
    assetKey: "bhumika",
    name: "Bhumika Vilas Chavan",
    initials: "BC",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/chavan-bhumika.webp",
    legacyPhoto: "/assets/team/bhumika.webp",
    hasPhoto: true,
    bio: "Final-year Computer Engineering student leading machine learning blink classification pipelines, administrator analytics workflows, and dataset evaluation.",
    responsibilities: [
      "Blink feature extraction & ML model comparison (LR, SVM, Decision Tree, Random Forest)",
      "Administrator analytics, dataset validation, and role governance",
    ],
    skills: ["Python", "scikit-learn", "FastAPI", "PostgreSQL"],
    email: "chavanbhumika8@gmail.com",
    phone: "9834183256",
  },
  {
    id: "trupti",
    assetKey: "trupti",
    name: "Trupti Vitthal Jadhav",
    initials: "TJ",
    role: "Project Team Member",
    department: "Computer Engineering",
    academicYear: "2026–2027",
    photo: "/assets/team/jadhav-trupti.webp",
    legacyPhoto: "/assets/team/trupti.webp",
    hasPhoto: true,
    bio: "Final-year Computer Engineering student focused on computer vision eye-landmark detection, calibration, Morse decoding, and accessible frontend communication.",
    responsibilities: [
      "Facial landmark EAR measurement, calibration workflows, and Morse decoder logic",
      "Multilingual voice interface, caregiver workflows, and guest communication studio",
    ],
    skills: ["React", "TypeScript", "OpenCV", "MediaPipe", "Dlib"],
    email: "jadhavtrupti126@gmail.com",
    phone: "9730675049",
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
