export const guestNav = [
  "Home",
  "Live demo",
  "Field trials",
  "Calibration",
  "Morse guide",
  "Practice",
  "Quick messages",
  "Settings",
  "Help",
];

export const userNav = [
  "Dashboard",
  "Live communication",
  "Field trials",
  "Calibration",
  "Word assistant",
  "Virtual keyboard",
  "Quick messages",
  "Morse guide",
  "Practice",
  "History",
  "Analytics",
  "My caregivers",
  "Notifications",
  "Profile",
  "Settings",
  "Help",
];

export const caregiverNav = [
  "Caregiver dashboard",
  "Connected users",
  "Inbox",
  "Assistance requests",
  "Shared activity",
  "Caregiver settings",
];

export const adminGroups: Array<{
  label: string;
  items: Array<{ page: string; title: string; icon: string }>;
}> = [
  {
    label: "Overview",
    items: [{ page: "Admin dashboard", title: "Dashboard", icon: "⌂" }],
  },
  {
    label: "Account management",
    items: [
      { page: "User management", title: "Users", icon: "○" },
      { page: "Caregiver management", title: "Caregivers", icon: "◇" },
      { page: "Connection management", title: "Connections", icon: "⇄" },
      { page: "Roles & permissions", title: "Roles & permissions", icon: "⚑" },
    ],
  },
  {
    label: "Artificial intelligence",
    items: [
      { page: "Model management", title: "ML models", icon: "⚙" },
      { page: "Dataset management", title: "Datasets", icon: "▤" },
      { page: "Model training", title: "Model training", icon: "◎" },
      { page: "Field trial analytics", title: "Field trials", icon: "≋" },
    ],
  },
  {
    label: "Analytics & support",
    items: [
      {
        page: "Communication analytics",
        title: "Communication analytics",
        icon: "▥",
      },
      { page: "Reports", title: "Reports", icon: "▦" },
      { page: "Feedback & support", title: "Feedback & support", icon: "▷" },
    ],
  },
  {
    label: "System management",
    items: [
      {
        page: "Security & audit logs",
        title: "Security & audit logs",
        icon: "◷",
      },
      { page: "Backup & restore", title: "Backup & restore", icon: "⊞" },
      { page: "System settings", title: "System settings", icon: "⚙" },
    ],
  },
];

export const adminNav = adminGroups.flatMap((g) => g.items.map((i) => i.page));

export const publicNav = [
  "Home",
  "About",
  "Features",
  "How it works",
  "Research",
  "Resources",
  "FAQ",
  "Team",
  "Contact",
  "Privacy",
];

export const authNav = [
  "Sign in",
  "Register",
  "Verify email",
  "Forgot password",
  "Reset password",
  "Onboarding",
];
