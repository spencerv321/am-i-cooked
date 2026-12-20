// Curated job titles — side-effect free, shared by the server and scripts/seed-seo.js.

// Pre-generated /jobs pages (scripts/seed-seo.js)
export const SEED_JOBS = [
  // Tech
  'Software Engineer', 'Data Scientist', 'Web Developer', 'DevOps Engineer',
  'Product Manager', 'UX Designer', 'QA Tester', 'Systems Administrator',
  'Database Administrator', 'Network Engineer', 'Cybersecurity Analyst',
  'Machine Learning Engineer', 'Frontend Developer', 'Backend Developer',
  'Mobile App Developer', 'Cloud Architect', 'Technical Writer',
  'IT Support Specialist', 'Data Analyst', 'Business Intelligence Analyst',
  // Tech (expanded)
  'Data Engineer', 'Site Reliability Engineer', 'Solutions Architect',
  'Information Security Analyst', 'Scrum Master', 'Game Developer',
  'Salesforce Administrator', 'Business Analyst', 'AI Researcher',
  'Prompt Engineer', 'Blockchain Developer', 'Embedded Systems Engineer',
  'Computer Vision Engineer', 'NLP Engineer', 'Platform Engineer',

  // Business & Finance
  'Accountant', 'Financial Analyst', 'Investment Banker', 'Tax Preparer',
  'Bookkeeper', 'Auditor', 'Insurance Underwriter', 'Loan Officer',
  'Financial Advisor', 'Actuary', 'Real Estate Agent', 'Stockbroker',
  // Finance (expanded)
  'Risk Manager', 'Credit Analyst', 'Mortgage Broker', 'Bank Teller',
  'Payroll Specialist', 'Budget Analyst', 'Portfolio Manager',
  'Procurement Specialist', 'Contract Manager', 'Compliance Officer',

  // Healthcare
  'Nurse', 'Doctor', 'Surgeon', 'Dentist', 'Pharmacist', 'Physical Therapist',
  'Radiologist', 'Medical Technologist', 'Veterinarian', 'Paramedic',
  'Psychologist', 'Therapist', 'Optometrist', 'Anesthesiologist',
  // Healthcare (expanded)
  'Nurse Practitioner', 'Physician Assistant', 'Occupational Therapist',
  'Speech Language Pathologist', 'Dental Hygienist', 'Radiologic Technologist',
  'Medical Coder', 'Home Health Aide', 'Nutritionist', 'Phlebotomist',
  'Psychiatric Nurse', 'Oncologist', 'Dermatologist', 'Cardiologist',

  // Legal
  'Lawyer', 'Paralegal', 'Legal Secretary', 'Judge', 'Court Reporter',
  // Legal (expanded)
  'Patent Attorney', 'Compliance Manager', 'Legal Analyst',

  // Education
  'Teacher', 'Professor', 'Tutor', 'School Counselor', 'Librarian',
  'Curriculum Developer', 'Special Education Teacher',
  // Education (expanded)
  'Instructional Designer', 'Academic Advisor', 'School Principal',
  'Corporate Trainer', 'ESL Teacher', 'Online Course Creator',

  // Creative
  'Graphic Designer', 'Photographer', 'Videographer', 'Animator',
  'Copywriter', 'Content Writer', 'Journalist', 'Editor',
  'Music Producer', 'Actor', 'Interior Designer', 'Fashion Designer',
  // Creative (expanded)
  'Art Director', 'Social Media Manager', 'Video Editor',
  'Brand Strategist', 'Podcast Producer', 'Game Designer',
  'SEO Specialist', 'Email Marketer', 'Voice Actor', 'UX Writer',
  'Creative Director', 'Illustrator',

  // Trades & Labor
  'Electrician', 'Plumber', 'Carpenter', 'Welder', 'HVAC Technician',
  'Auto Mechanic', 'Construction Worker', 'Landscaper', 'Painter',
  'Roofer', 'Mason',
  // Trades (expanded)
  'Pipefitter', 'Diesel Mechanic', 'Sheet Metal Worker',
  'Solar Panel Installer', 'Elevator Technician', 'Industrial Maintenance Technician',

  // Service
  'Chef', 'Bartender', 'Waiter', 'Barista', 'Hotel Manager',
  'Flight Attendant', 'Travel Agent', 'Hair Stylist', 'Personal Trainer',
  // Service (expanded)
  'Event Planner', 'Concierge', 'Dog Trainer',
  'Fitness Coach', 'Esthetician', 'Massage Therapist',

  // Transportation
  'Truck Driver', 'Pilot', 'Bus Driver', 'Uber Driver', 'Delivery Driver',
  // Transportation (expanded)
  'Air Traffic Controller', 'Logistics Coordinator', 'Freight Broker',
  'Ship Captain', 'Railroad Engineer',

  // Office & Admin
  'Executive Assistant', 'Receptionist', 'Data Entry Clerk',
  'Customer Service Representative', 'Call Center Agent',
  'Human Resources Manager', 'Recruiter', 'Office Manager',
  // Admin (expanded)
  'Administrative Assistant', 'Operations Manager', 'Project Coordinator',
  'HR Specialist', 'Benefits Administrator', 'Quality Assurance Manager',

  // Other / Miscellaneous
  'Firefighter', 'Police Officer', 'Social Worker', 'Translator',
  'Architect', 'Civil Engineer', 'Mechanical Engineer', 'Electrical Engineer',
  'Environmental Scientist', 'Urban Planner', 'Supply Chain Manager',
  'Marketing Manager', 'Sales Representative', 'Public Relations Specialist',
  // Other (expanded)
  'Economist', 'Statistician', 'Policy Analyst', 'Geologist',
  'Marine Biologist', 'Forensic Scientist', 'Agricultural Scientist',
  'Emergency Management Director', 'Nonprofit Manager', 'Grant Writer',
  'Real Estate Appraiser', 'Insurance Agent', 'Claims Adjuster',
]

// Real jobs people search for that aren't in the original seed set. Eligible for
// public lists and /jobs pages (generated on first visit), but not pre-seeded.
const EXTRA_JOBS = [
  // Tech
  'Software Developer', 'Senior Software Engineer', 'Software Architect', 'Programmer',
  'Web Designer', 'UX Researcher', 'Product Designer', 'Senior UI Designer', 'AI Engineer',
  'AI Developer', 'AI Research Engineer', 'ML Engineer', 'Full Stack Developer',
  'Front End Developer', 'Senior Frontend Developer', 'Computer Engineer', 'Embedded Software Engineer',
  'Systems Engineer', 'Systems Analyst', 'Security Engineer', 'Penetration Tester', 'QA Engineer',
  'SDET', 'DevOps', 'Cloud Engineer', 'IT Architect', 'SAP Consultant', 'Director of Site Reliability Engineering',
  // Engineering & science
  'Hardware Engineer', 'FPGA Engineer', 'DV Engineer', 'RTL Engineer', 'Analog IC Designer', 'Chip Designer',
  'Electronics Engineer', 'Controls Engineer', 'Power Engineer', 'Industrial Engineer',
  'Aerospace Engineer', 'Biomedical Engineer', 'Nuclear Engineer', 'Chemical Engineer',
  'Robotics Engineer', 'Perception Engineer', 'Physicist', 'Mathematician', 'Chemist', 'Biologist',
  'Biomedical Scientist', 'Historian',
  // Business & finance
  'Project Manager', 'Consultant', 'CEO', 'CTO', 'CFO', 'Entrepreneur', 'Sales Leader',
  'Pricing Analyst', 'Quant Trader', 'Internal Auditor', 'IT Auditor', 'IT Audit Manager',
  'Investment Banking Analyst', 'Data Entry Specialist', 'Head of HR', 'SEO Director',
  // Creative & education
  'Writer', 'Author', 'Artist', 'Proofreader', 'Storyboard Artist', 'DJ', 'Musician', 'High School Teacher',
  // Hands-on, service & public
  'Mechanic', 'Taxi Driver', 'Soldier', 'Farmer', 'Cashier', 'Baker', 'Cook', 'Fry Cook', 'Janitor',
  'Fisherman', 'Politician', 'NBA Player', 'Professional Cuddler', 'Coffin Bearer',
]

// ── What may appear in public lists (leaderboards, live feed, trending, sitemap) ──
// Anyone can type anything into the box, and a word blocklist never keeps up, so jobs
// are allowlisted here. Do NOT use the seo_pages table for this: until Dec 2026 any
// /jobs/<slug> URL created a row, so it contains junk titles.
export const CURATED_TITLES = [...new Set([...SEED_JOBS, ...EXTRA_JOBS].map(t => t.toLowerCase()))]
const curatedTitles = new Set(CURATED_TITLES)
export const isCuratedJob = title => curatedTitles.has(String(title).toLowerCase().trim())

const toSlug = t => t.replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 80)
export const CURATED_SLUGS = new Set(CURATED_TITLES.map(toSlug))
// slug -> title as written above, so acronyms keep their capitals (HVAC, NBA, QA)
export const CURATED_TITLE_BY_SLUG = new Map([...SEED_JOBS, ...EXTRA_JOBS].map(t => [toSlug(t.toLowerCase()), t]))

// Company names can't be allowlisted, so they get a whole-word blocklist.
// Plain alternatives only: the same string is used as a JS and a Postgres regex.
const BLOCKED_WORDS = [
  'porn', 'pornstar', 'pornhub', 'sex', 'slave', 'slut', 'whore', 'hooker', 'prostitute', 'rape', 'rapist',
  'pedo', 'pedophile', 'nazi', 'hitler', 'kkk', 'fuck', 'fucking', 'shit', 'bitch', 'cunt',
  // Carried over from the original leaderboard blocklist
  'pdq', 'chud', 'drug dealer', 'drunk driver', 'gooner', 'stripper', 'escort', 'money launderer', 'meth',
  'nigger', 'nigga', 'faggot', 'fag', 'retard', 'tranny', 'kike', 'spic', 'chink',
].join('|')
export const BLOCKED_SQL_PATTERN = `\\m(${BLOCKED_WORDS})s?\\M`
const blockedRe = new RegExp(`\\b(${BLOCKED_WORDS})s?\\b`, 'i')

export function isPublicTitle(title, type = 'job') {
  return type === 'company' ? !blockedRe.test(title) : isCuratedJob(title)
}
