import type { OrgRole } from '@/lib/auth/permissions';

export interface TeamRolePreset {
  id: string;
  label: string;
  role: OrgRole;
  department: string;
  jobTitle: string;
  specialization: string;
}

/**
 * Current GenZ team disciplines & future-ready role presets.
 * Presets pre-fill the invite/edit forms while keeping every field editable
 * so new teams can be added anytime without changing database enums.
 */
export const GENZ_TEAM_PRESETS: readonly TeamRolePreset[] = [
  {
    id: 'backend',
    label: 'Backend Dev',
    role: 'developer',
    department: 'Engineering',
    jobTitle: 'Backend Developer',
    specialization: 'APIs, Databases & Security',
  },
  {
    id: 'mobile',
    label: 'Mobile Dev',
    role: 'developer',
    department: 'Mobile',
    jobTitle: 'Mobile Application Developer',
    specialization: 'Flutter & Mobile Apps',
  },
  {
    id: 'frontend',
    label: 'Frontend Dev',
    role: 'developer',
    department: 'Engineering',
    jobTitle: 'Frontend Developer',
    specialization: 'Web UI, Next.js & TypeScript',
  },
  {
    id: 'fullstack',
    label: 'Full-Stack Dev',
    role: 'developer',
    department: 'Engineering',
    jobTitle: 'Full-Stack Developer',
    specialization: 'End-to-End Web & API Delivery',
  },
  {
    id: 'uiux',
    label: 'UI/UX Dev',
    role: 'designer',
    department: 'Design',
    jobTitle: 'UI/UX Developer',
    specialization: 'Product Design & Frontend Craft',
  },
  {
    id: 'ivr',
    label: 'IVR Developer',
    role: 'developer',
    department: 'Voice & IVR',
    jobTitle: 'IVR Developer',
    specialization: 'Telephony, Call Flows & Voice Systems',
  },
  {
    id: 'agronomist',
    label: 'Agronomist',
    role: 'developer',
    department: 'Agronomy',
    jobTitle: 'Agronomist',
    specialization: 'Crop Advisory, Field Trials & Research',
  },
  {
    id: 'pm',
    label: 'Product Manager',
    role: 'product_manager',
    department: 'Product',
    jobTitle: 'Product Manager',
    specialization: 'Product Strategy & Delivery',
  },
  {
    id: 'admin',
    label: 'Admin',
    role: 'founder_admin',
    department: 'Leadership',
    jobTitle: 'Admin',
    specialization: 'Organization & Product Leadership',
  },
] as const;

export const SUGGESTED_DEPARTMENTS = [
  'Engineering',
  'Mobile',
  'Design',
  'Voice & IVR',
  'Agronomy',
  'Product',
  'Leadership',
] as const;

export const RECOMMENDED_SKILL_CATEGORIES = [
  'Backend',
  'Frontend',
  'Full-Stack',
  'Mobile',
  'Design',
  'Voice & IVR',
  'Agronomy',
  'Product',
  'Engineering',
  'DevOps',
] as const;

export const RECOMMENDED_SKILLS: readonly { name: string; category: string }[] = [
  { name: 'Full-Stack Development', category: 'Full-Stack' },
  { name: 'React Native', category: 'Mobile' },
  { name: 'Android', category: 'Mobile' },
  { name: 'iOS', category: 'Mobile' },
  { name: 'IVR Systems', category: 'Voice & IVR' },
  { name: 'SIP / Asterisk', category: 'Voice & IVR' },
  { name: 'Voice UX', category: 'Voice & IVR' },
  { name: "Africa's Talking", category: 'Voice & IVR' },
  { name: 'Twilio', category: 'Voice & IVR' },
  { name: 'Multilingual Audio', category: 'Voice & IVR' },
  { name: 'Agronomy', category: 'Agronomy' },
  { name: 'Crop Advisory', category: 'Agronomy' },
  { name: 'Soil & Pest Science', category: 'Agronomy' },
  { name: 'Field Research', category: 'Agronomy' },
  { name: 'Farmer Training', category: 'Agronomy' },
];
