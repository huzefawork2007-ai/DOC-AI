import {
  User,
  Doctor,
  Patient,
  Appointment,
  QueueEntry,
  MedicalRecord,
  DocumentItem,
  NotificationItem,
  Staff,
  Department,
  AuditLog,
  AvailabilityConfig,
} from '../types';

// Key for LocalStorage
const STORAGE_KEY = 'carepoint_app_state_v2';

// Standard demo users
export const DEMO_USERS: Record<string, User> = {
  patient: {
    id: 'usr_pat_1',
    email: 'patient@carepoint.demo',
    name: 'Alex Rivera',
    role: 'patient',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAWjDsmPpg-bB8QeQPjtNUWa5xx94KsJkHB_1kIYzPJS3lq3pNVMmYcyY4cmVREBJ0cJ4W847rN-rTTudz-Zuj1DOKbAk9X4Lgqs8Ex-7k7uBcPKjS3YZcdtDczoABFuvlhM110w3TiaUtAKEGbQLKEd5V7SwSJWerVBp-ghrgBb-frKvan7_Tg4usFcF8_t9QeJL2hdFbXRHGP_0f5KrzT_fWd4REn6xVYoArNGNkt3a9lUsLokfVY',
    phone: '+1 (555) 234-5678',
    dob: '1992-08-14',
  },
  doctor: {
    id: 'usr_doc_1',
    email: 'doctor@carepoint.demo',
    name: 'Dr. Sarah Smith',
    role: 'doctor',
    specialty: 'General Practice',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDmNskfLfh7bMwE5z4c4EDrebVLX-oD5xIFP7y8lPz0ozZR7JJ-eir9dNQeqyHl5_p0uTcm2u6jsW1_d-mY3rk3LDJa5Wakn4PCFK_8j_OwXhDN3klAjdGzsboJSsnwn8VUzJVf4CR94CWaOjWnxLz7_Vj4uoOJSWvg7ggtNrd716nQuL2UDyx0TwA3JKBz7vDPsPVTEwKq5cOtJnmtPVJsgqaLjakggS1Okks3ePO8CSIWpfsu213k',
  },
  staff: {
    id: 'usr_stf_1',
    email: 'staff@carepoint.demo',
    name: 'Nurse Sarah Jenkins',
    role: 'staff',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDwIHfji95NrJ0Ii-tVXUwfvlx-oWCxvdOJEbB0hffCqyXYlGp6T5gbn3LQNneKPPBGj8Q29qmgzM7ThJ8gWJ-oV83nc5MWfVgXK-rFibnCqP-GZNDpLjES3KpgpiCzbWTboeRLfy05lnO1iUsvIlXR0R6oytGccbx2cuDqKBoCh-sL7jZTshLAtRMGcyWuy9pWrT1-sZfGN97PFUKgVoLIquFz2PFxkLExtID1k0Ofb-cpz3KxLJ_b',
  },
  admin: {
    id: 'usr_adm_1',
    email: 'admin@carepoint.demo',
    name: 'Admin Operational Manager',
    role: 'admin',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDwIHfji95NrJ0Ii-tVXUwfvlx-oWCxvdOJEbB0hffCqyXYlGp6T5gbn3LQNneKPPBGj8Q29qmgzM7ThJ8gWJ-oV83nc5MWfVgXK-rFibnCqP-GZNDpLjES3KpgpiCzbWTboeRLfy05lnO1iUsvIlXR0R6oytGccbx2cuDqKBoCh-sL7jZTshLAtRMGcyWuy9pWrT1-sZfGN97PFUKgVoLIquFz2PFxkLExtID1k0Ofb-cpz3KxLJ_b',
  },
};

// Initial Data Generators
const INITIAL_DOCTORS: Doctor[] = [
  {
    id: 'doc_1',
    name: 'Dr. Ananya Sharma',
    title: 'Senior Cardiologist',
    specialty: 'Cardiology',
    qualifications: 'MBBS, MD (Medicine), DM (Cardiology)',
    experienceYears: 12,
    rating: 4.9,
    reviewsCount: 124,
    bio: 'Dr. Ananya Sharma is a highly skilled cardiologist with over 12 years of experience in diagnosing and treating cardiovascular diseases. She is dedicated to providing comprehensive patient care and emphasizes preventive cardiology.',
    consultationFee: 150,
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuApMYtRWgYNsdPNk_DOXxmBX7Av-gAjO__H0ivoz8liyRNidcg0cutlLejKWr9I2oQt2GbrZePljzyJfNlyBa7ja8Dk8w2aBgFspInwR6O482TZHLcEnlysAAssjscd2W_j-ViAahue6lI5EvEaotzDdF4DgZL3bzk8xa6jSli1KwPMG4Y6Gls4zipfMdl2lZ-fmIWq3-iE21cv8xEGVJZ-MC6bK5JFly_FBHRaOd7DqeOuHCOezuI4',
    availableToday: true,
    nextAvailable: 'Today, 10:30 AM',
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    workingHours: '09:00 AM - 05:00 PM',
    phone: '+1 (555) 987-6543',
    email: 'ananya.sharma@carepoint.demo',
    status: 'active',
  },
  {
    id: 'doc_2',
    name: 'Dr. Sarah Smith',
    title: 'General Practitioner',
    specialty: 'General Medicine',
    qualifications: 'MBBS, MD (Family Medicine)',
    experienceYears: 10,
    rating: 4.9,
    reviewsCount: 98,
    bio: 'Dr. Sarah Smith specializes in comprehensive family medicine, preventive health screenings, and managing chronic lifestyle conditions with empathetic, evidence-based care.',
    consultationFee: 100,
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDmNskfLfh7bMwE5z4c4EDrebVLX-oD5xIFP7y8lPz0ozZR7JJ-eir9dNQeqyHl5_p0uTcm2u6jsW1_d-mY3rk3LDJa5Wakn4PCFK_8j_OwXhDN3klAjdGzsboJSsnwn8VUzJVf4CR94CWaOjWnxLz7_Vj4uoOJSWvg7ggtNrd716nQuL2UDyx0TwA3JKBz7vDPsPVTEwKq5cOtJnmtPVJsgqaLjakggS1Okks3ePO8CSIWpfsu213k',
    availableToday: true,
    nextAvailable: 'Today, 2:30 PM',
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    workingHours: '08:30 AM - 04:30 PM',
    phone: '+1 (555) 123-8899',
    email: 'sarah.smith@carepoint.demo',
    status: 'active',
  },
  {
    id: 'doc_3',
    name: 'Dr. Michael Chen',
    title: 'Cardiologist',
    specialty: 'Cardiology',
    qualifications: 'MD, FACC, FSCAI',
    experienceYears: 15,
    rating: 4.8,
    reviewsCount: 156,
    bio: 'Board-certified cardiologist focused on interventional cardiology, heart rhythm management, and advanced cardiac diagnostics.',
    consultationFee: 160,
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA3VzSrn_EUAo9_3-XP878hXkHbauRf65ZrhPk8PPu6nG9vOdtrtHPWAgQJepZX3xTjOu9e-_Mm3UXpQ8OXdvwqTYvB6QWkdTtYwXYXxlcadtfzFGSQcccxcSuLuN_6KwIYmos90CQo6ynEmgAlt3f-ow4I-GlOcEO9CSTpbO4n2smsg-ecAjJ7sB1KytofKHi47Nk-NbaJlD3RS31TGu6Okyc8Zo51QUNWm3mk5_aEASf6V2c2Jr1C',
    availableToday: true,
    nextAvailable: 'Tomorrow, 09:00 AM',
    workingDays: ['Mon', 'Wed', 'Thu', 'Fri'],
    workingHours: '09:00 AM - 04:00 PM',
    phone: '+1 (555) 456-7890',
    email: 'michael.chen@carepoint.demo',
    status: 'active',
  },
  {
    id: 'doc_4',
    name: 'Dr. Emily Patel',
    title: 'Dermatologist',
    specialty: 'Dermatology',
    qualifications: 'MD, FAAD',
    experienceYears: 8,
    rating: 4.9,
    reviewsCount: 88,
    bio: 'Expert dermatologist catering to clinical skin conditions, allergies, eczema, and procedural dermatology with gentle care.',
    consultationFee: 130,
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBETFjdU1NQ3kbIQF4Ix1g1XDBHnkfJGKgjZwWpo1tpIClc3Dm4oD_JWM_peix7q71FnXNY-9X6BofcwQ5EJlest82C4J8RRCw8nLl61Qicw9JWY47FpoKUZ5558LopOmr94kImSLY3zOFlzIxpFzx9WtuoW5-t2laD5Mri7cc5s1A4cDaWy79EoJX4ZnkAWZBrHpxwqUv5-K5cDFGRVWt3r2Gwn2ez-ch-T8i0usRBY6sxqykvFFnS',
    availableToday: false,
    nextAvailable: 'Wed, 01:15 PM',
    workingDays: ['Tue', 'Wed', 'Fri'],
    workingHours: '10:00 AM - 05:00 PM',
    phone: '+1 (555) 321-6540',
    email: 'emily.patel@carepoint.demo',
    status: 'active',
  },
  {
    id: 'doc_5',
    name: 'Dr. Rahul Mehta',
    title: 'Consultant Dermatologist',
    specialty: 'Dermatology',
    qualifications: 'MBBS, MD (Dermatology)',
    experienceYears: 11,
    rating: 4.7,
    reviewsCount: 67,
    bio: 'Specialist in dermatological therapies, psoriasis management, and pediatric skin ailments.',
    consultationFee: 125,
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuACxfobOw36lxPhrGnx4-qr1YUwEjROQShbdlecyppw69LDfKVinPd8RGb1f7Hpxn3x5plIKpJS0T8cE3w1TvhVS1YJEUzW0g-yzK4EtER_X1tOb9M3vSUNtd8pEUv6Cs8XiQxJ3DAmFh_AWMbtrlSH5i3Rd249s9bKvMtyshkGUcN4yOd4BorDAZz4fvnn8rLiW52_vyiIWLodIn5jBAIZGoPmqCwC0u9UrRNrcDE7Uh92FGuKRSWZ',
    availableToday: true,
    nextAvailable: 'Today, 03:00 PM',
    workingDays: ['Mon', 'Tue', 'Thu', 'Sat'],
    workingHours: '09:00 AM - 03:00 PM',
    phone: '+1 (555) 789-0123',
    email: 'rahul.mehta@carepoint.demo',
    status: 'active',
  },
];

const INITIAL_PATIENTS: Patient[] = [
  {
    id: 'pat_1',
    mrn: 'MRN-9842-AS',
    name: 'Aarav Sharma',
    dob: '12-May-1985',
    gender: 'Male',
    phone: '+1 (555) 123-4567',
    email: 'aarav.s@example.com',
    address: '124 Maple St, Apt 4B, Seattle, WA 98101',
    insurance: 'BlueCross PPO',
    allergies: ['Penicillin', 'Sulfa Drugs'],
    currentSymptoms: ['Persistent dry cough for 3 weeks', 'Mild shortness of breath during exertion', 'Occasional chest tightness'],
    clinicalFindings: ['Bilateral expiratory wheeze observed', 'SPO2 at 96% on room air', 'No signs of acute respiratory distress'],
    status: 'urgent',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB8itYBMtZQVGty7ZeQSCz913bVm7RS5uyxWwnzmPOsSepKaKWIPmszU3YxCBflwQUrjDkz3mQA0zH8JnMcTDoFVkKnUU1Mblsemj5C3CK2wmDaJSKM8__3Pl-LOag9fbTeHq_XZsGCfSb_VIb5DfJB4NEEfcATMKFzUc3tsbCjqLhXbo90GlI_JAn64J8n7YAMrwILMhn99iCVTrnvmiNnnMeQF0Nq90vHf2ZUxLNSzo4YjN-VZU20',
  },
  {
    id: 'pat_2',
    mrn: 'MRN-8472-X',
    name: 'James H. Sterling',
    dob: '18-Nov-1989',
    gender: 'Male',
    phone: '+1 (555) 987-1122',
    email: 'james.sterling@example.com',
    address: '884 Pine Ave, Bellevue, WA 98004',
    insurance: 'Aetna Select Choice',
    allergies: ['Penicillin'],
    currentSymptoms: ['Frontal sinus headache', 'Nausea for 2 days'],
    clinicalFindings: ['Mild sinus tenderness on palpation', 'Temp 98.6 F'],
    status: 'normal',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAjv0tmtTSgyimqD72aUGNENneWrwSj7GNP2eWMD5rCVG1yIjKVvdvaeX_852AWoTIuY8-Ok7SldYfCdG8KJZodzFrBdGDivtj12mCoq_rKjQJpwZCKBg3jkLTRGSWgaNuy_UY6II1Ck_Rp2k5n509GdsKCs_VbGcrcoiyggS3n8J7MVFbwiX--XRR3blhr5GQwP_26wue_N7B03Uhp-zvI7wSeeiXcQ27KnFnFLbahRkQZovnUl1aL',
  },
  {
    id: 'pat_3',
    mrn: 'MRN-1042-JD',
    name: 'John Doe',
    dob: '05-Dec-1980',
    gender: 'Male',
    phone: '+1 (555) 345-6789',
    email: 'john.doe@example.com',
    address: '421 Oak Street, Redmond, WA 98052',
    insurance: 'Kaiser Permanente',
    allergies: [],
    currentSymptoms: ['Routine physical checkup'],
    clinicalFindings: ['Vitals stable'],
    status: 'normal',
  },
  {
    id: 'pat_4',
    mrn: 'MRN-2219-MR',
    name: 'Maria Rodriguez',
    dob: '04-Nov-1992',
    gender: 'Female',
    phone: '+1 (555) 678-9012',
    email: 'm.rodriguez@example.com',
    address: '109 Cedar Lane, Renton, WA 98057',
    insurance: 'United Healthcare',
    allergies: ['Aspirin'],
    currentSymptoms: ['Acute abdominal discomfort', 'Elevated BP'],
    clinicalFindings: ['Tenderness in right upper quadrant'],
    status: 'urgent',
  },
  {
    id: 'pat_5',
    mrn: 'MRN-3301-AR',
    name: 'Alex Rivera',
    dob: '14-Aug-1992',
    gender: 'Male',
    phone: '+1 (555) 234-5678',
    email: 'patient@carepoint.demo',
    address: '742 Evergreen Terrace, Seattle, WA 98103',
    insurance: 'Cigna Health HealthCare',
    allergies: ['Dust Mites'],
    currentSymptoms: ['Follow-up consultation for General Medicine'],
    clinicalFindings: ['Vitals recorded, BP 120/80'],
    status: 'normal',
  },
];

const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    id: 'apt_101',
    patientId: 'pat_1',
    patientName: 'Aarav Sharma',
    patientAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB8itYBMtZQVGty7ZeQSCz913bVm7RS5uyxWwnzmPOsSepKaKWIPmszU3YxCBflwQUrjDkz3mQA0zH8JnMcTDoFVkKnUU1Mblsemj5C3CK2wmDaJSKM8__3Pl-LOag9fbTeHq_XZsGCfSb_VIb5DfJB4NEEfcATMKFzUc3tsbCjqLhXbo90GlI_JAn64J8n7YAMrwILMhn99iCVTrnvmiNnnMeQF0Nq90vHf2ZUxLNSzo4YjN-VZU20',
    patientDob: '12-May-1985',
    doctorId: 'doc_1',
    doctorName: 'Dr. Ananya Sharma',
    doctorSpecialty: 'Cardiology',
    doctorAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuApMYtRWgYNsdPNk_DOXxmBX7Av-gAjO__H0ivoz8liyRNidcg0cutlLejKWr9I2oQt2GbrZePljzyJfNlyBa7ja8Dk8w2aBgFspInwR6O482TZHLcEnlysAAssjscd2W_j-ViAahue6lI5EvEaotzDdF4DgZL3bzk8xa6jSli1KwPMG4Y6Gls4zipfMdl2lZ-fmIWq3-iE21cv8xEGVJZ-MC6bK5JFly_FBHRaOd7DqeOuHCOezuI4',
    date: 'Today',
    time: '10:30 AM',
    consultationType: 'In-person',
    status: 'WAITING',
    token: '#18',
    createdAt: new Date().toISOString(),
    reason: 'Cardiology Follow-up',
  },
  {
    id: 'apt_102',
    patientId: 'pat_5',
    patientName: 'Alex Rivera',
    patientAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAWjDsmPpg-bB8QeQPjtNUWa5xx94KsJkHB_1kIYzPJS3lq3pNVMmYcyY4cmVREBJ0cJ4W847rN-rTTudz-Zuj1DOKbAk9X4Lgqs8Ex-7k7uBcPKjS3YZcdtDczoABFuvlhM110w3TiaUtAKEGbQLKEd5V7SwSJWerVBp-ghrgBb-frKvan7_Tg4usFcF8_t9QeJL2hdFbXRHGP_0f5KrzT_fWd4REn6xVYoArNGNkt3a9lUsLokfVY',
    patientDob: '14-Aug-1992',
    doctorId: 'doc_1',
    doctorName: 'Dr. Ananya Sharma',
    doctorSpecialty: 'General Medicine',
    doctorAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBAARqmzyaR-GQopFrAWG7ZMnApW-iXxs_rw2CllLrktoEjg_Ge7mbbh5erwgQy7TsAjQAVe9s649bjpjo7N4CrSXlJdr79FnzNdlHiDsnn_DOfOLtTT_951m3h3_BrIPDCpx92jkj_k33TWWhc3bzfinX0C0H2DVlZE83yOvRwzqx0G90Fhx6XPGJyHQ1DUHBS3kKuh3voCbIP3t9IxTV6B0-wKjgPHP7H3uzVM9KQID5WPJbEfTmy',
    date: 'Today',
    time: '10:30 AM',
    consultationType: 'In-person',
    status: 'BOOKED',
    token: '#18',
    createdAt: new Date().toISOString(),
    reason: 'Routine checkup & prescription refill',
  },
  {
    id: 'apt_103',
    patientId: 'pat_2',
    patientName: 'James H. Sterling',
    patientAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAjv0tmtTSgyimqD72aUGNENneWrwSj7GNP2eWMD5rCVG1yIjKVvdvaeX_852AWoTIuY8-Ok7SldYfCdG8KJZodzFrBdGDivtj12mCoq_rKjQJpwZCKBg3jkLTRGSWgaNuy_UY6II1Ck_Rp2k5n509GdsKCs_VbGcrcoiyggS3n8J7MVFbwiX--XRR3blhr5GQwP_26wue_N7B03Uhp-zvI7wSeeiXcQ27KnFnFLbahRkQZovnUl1aL',
    patientDob: '18-Nov-1989',
    doctorId: 'doc_2',
    doctorName: 'Dr. Sarah Smith',
    doctorSpecialty: 'General Practice',
    doctorAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDmNskfLfh7bMwE5z4c4EDrebVLX-oD5xIFP7y8lPz0ozZR7JJ-eir9dNQeqyHl5_p0uTcm2u6jsW1_d-mY3rk3LDJa5Wakn4PCFK_8j_OwXhDN3klAjdGzsboJSsnwn8VUzJVf4CR94CWaOjWnxLz7_Vj4uoOJSWvg7ggtNrd716nQuL2UDyx0TwA3JKBz7vDPsPVTEwKq5cOtJnmtPVJsgqaLjakggS1Okks3ePO8CSIWpfsu213k',
    date: 'Today',
    time: '11:00 AM',
    consultationType: 'In-person',
    status: 'IN_CONSULTATION',
    token: '#17',
    createdAt: new Date().toISOString(),
    reason: 'Frontal Sinus Consultation',
  },
];

const INITIAL_QUEUE: QueueEntry[] = [
  {
    id: 'q_1',
    appointmentId: 'apt_103',
    token: '#17',
    patientId: 'pat_2',
    patientName: 'James H. Sterling',
    patientDob: '18-Nov-1989',
    patientAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAjv0tmtTSgyimqD72aUGNENneWrwSj7GNP2eWMD5rCVG1yIjKVvdvaeX_852AWoTIuY8-Ok7SldYfCdG8KJZodzFrBdGDivtj12mCoq_rKjQJpwZCKBg3jkLTRGSWgaNuy_UY6II1Ck_Rp2k5n509GdsKCs_VbGcrcoiyggS3n8J7MVFbwiX--XRR3blhr5GQwP_26wue_N7B03Uhp-zvI7wSeeiXcQ27KnFnFLbahRkQZovnUl1aL',
    doctorId: 'doc_2',
    doctorName: 'Dr. Sarah Smith',
    doctorSpecialty: 'General Practice',
    status: 'IN_CONSULTATION',
    waitTimeMinutes: 4,
    priority: 'Routine',
    arrivedAt: '10:15 AM',
    room: 'Room 1',
    type: 'Appointment',
  },
  {
    id: 'q_2',
    appointmentId: 'apt_101',
    token: '#18',
    patientId: 'pat_1',
    patientName: 'Aarav Sharma',
    patientDob: '12-May-1985',
    patientAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB8itYBMtZQVGty7ZeQSCz913bVm7RS5uyxWwnzmPOsSepKaKWIPmszU3YxCBflwQUrjDkz3mQA0zH8JnMcTDoFVkKnUU1Mblsemj5C3CK2wmDaJSKM8__3Pl-LOag9fbTeHq_XZsGCfSb_VIb5DfJB4NEEfcATMKFzUc3tsbCjqLhXbo90GlI_JAn64J8n7YAMrwILMhn99iCVTrnvmiNnnMeQF0Nq90vHf2ZUxLNSzo4YjN-VZU20',
    doctorId: 'doc_1',
    doctorName: 'Dr. Ananya Sharma',
    doctorSpecialty: 'Cardiology',
    status: 'WAITING',
    waitTimeMinutes: 12,
    priority: 'Urgent',
    arrivedAt: '10:20 AM',
    type: 'Appointment',
    symptoms: 'Chest tightness, coughing',
  },
  {
    id: 'q_3',
    appointmentId: 'apt_104',
    token: 'W18',
    patientId: 'pat_4',
    patientName: 'Marcus King',
    patientDob: '02/15/1990',
    doctorId: 'doc_2',
    doctorName: 'Dr. Sarah Smith',
    doctorSpecialty: 'General Practice',
    status: 'WAITING',
    waitTimeMinutes: 32,
    priority: 'Urgent',
    arrivedAt: '10:00 AM',
    type: 'Walk-in',
    symptoms: 'Acute abdominal pain',
  },
  {
    id: 'q_4',
    appointmentId: 'apt_105',
    token: 'A43',
    patientId: 'pat_3',
    patientName: 'Sarah Connor',
    patientDob: '08/22/1995',
    doctorId: 'doc_3',
    doctorName: 'Dr. Michael Chen',
    doctorSpecialty: 'Cardiology',
    status: 'WAITING',
    waitTimeMinutes: 14,
    priority: 'Routine',
    arrivedAt: '10:18 AM',
    type: 'Appointment',
  },
];

const INITIAL_RECORDS: MedicalRecord[] = [
  {
    id: 'rec_1',
    patientId: 'pat_1',
    patientName: 'Aarav Sharma',
    doctorId: 'doc_1',
    doctorName: 'Dr. Ananya Sharma',
    doctorSpecialty: 'Cardiology',
    date: '12 Aug 2026',
    type: 'CONSULTATION',
    title: 'Cardiology Initial Assessment',
    summary: 'Patient reported occasional palpitations. EKG performed, results normal. Advised to reduce caffeine intake and monitor for 2 weeks.',
    vitals: { bp: '120/80', heartRate: '88 bpm', temp: '98.6 °F', spO2: '96%', weight: '75 kg' },
    symptoms: ['Persistent dry cough for 3 weeks', 'Mild shortness of breath during exertion'],
    clinicalFindings: ['Bilateral expiratory wheeze observed', 'SPO2 at 96% on room air'],
  },
  {
    id: 'rec_2',
    patientId: 'pat_1',
    patientName: 'Aarav Sharma',
    doctorId: 'doc_2',
    doctorName: 'Dr. Sarah Smith',
    date: '10 Aug 2026',
    type: 'PRESCRIPTION',
    title: 'Hypertension & Lipid Maintenance',
    summary: 'Prescribed Lisinopril 10mg daily and Atorvastatin 20mg at bedtime.',
    prescriptions: [
      { medicine: 'Lisinopril 10mg', dosage: '10mg', frequency: '1 tablet daily', duration: '30 days' },
      { medicine: 'Atorvastatin 20mg', dosage: '20mg', frequency: '1 tablet at bedtime', duration: '30 days' },
    ],
  },
  {
    id: 'rec_3',
    patientId: 'pat_1',
    patientName: 'Aarav Sharma',
    doctorId: 'doc_3',
    doctorName: 'Dr. Michael Chen',
    date: '05 Aug 2026',
    type: 'LAB_REPORT',
    title: 'Complete Blood Count (CBC)',
    summary: 'All hematology parameters within normal adult reference intervals. Hemoglobin: 14.8 g/dL, WBC: 6.2 k/uL, Platelets: 250 k/uL.',
  },
];

const INITIAL_DOCUMENTS: DocumentItem[] = [
  {
    id: 'doc_item_1',
    patientId: 'pat_1',
    name: 'Blood_Report_CBC_Aug2026.pdf',
    category: 'Lab Result',
    uploadedBy: 'CLINICIAN',
    uploadedAt: '05 Aug 2026',
    size: '1.2 MB',
    verified: true,
  },
  {
    id: 'doc_item_2',
    patientId: 'pat_1',
    name: 'EKG_Tracing_Scan_Aug2026.pdf',
    category: 'Imaging',
    uploadedBy: 'CLINICIAN',
    uploadedAt: '12 Aug 2026',
    size: '3.4 MB',
    verified: true,
  },
  {
    id: 'doc_item_3',
    patientId: 'pat_1',
    name: 'Patient_Allergy_History_Form.pdf',
    category: 'Other',
    uploadedBy: 'PATIENT',
    uploadedAt: '13 Aug 2026',
    size: '820 KB',
    verified: false,
  },
];

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif_1',
    role: 'patient',
    title: 'Appointment Reminder',
    message: 'Your appointment with Dr. Sharma is in 15 minutes.',
    timestamp: 'Just now',
    read: false,
    type: 'appointment',
  },
  {
    id: 'notif_2',
    role: 'patient',
    title: 'Lab Report Available',
    message: 'CBC results are ready for download in your Medical Records.',
    timestamp: 'Yesterday',
    read: true,
    type: 'report',
  },
  {
    id: 'notif_3',
    role: 'doctor',
    title: 'High Wait Time Triage Alert',
    message: 'Wait times in Triage exceed 20 minutes.',
    timestamp: '10 mins ago',
    read: false,
    type: 'queue',
  },
  {
    id: 'notif_4',
    role: 'staff',
    title: 'New Walk-in Registered',
    message: 'Marcus King checked in as a Walk-in (Token W18).',
    timestamp: '20 mins ago',
    read: false,
    type: 'system',
  },
];

const INITIAL_STAFF: Staff[] = [
  { id: 'stf_1', name: 'Nurse Sarah Jenkins', role: 'Head Nurse', department: 'General Medicine', email: 'sarah.jenkins@carepoint.demo', phone: '+1 (555) 444-1122', status: 'active' },
  { id: 'stf_2', name: 'David Miller', role: 'Receptionist', department: 'Front Desk', email: 'david.m@carepoint.demo', phone: '+1 (555) 444-3344', status: 'active' },
  { id: 'stf_3', name: 'Emily Lee', role: 'Triage Specialist', department: 'Triage', email: 'emily.l@carepoint.demo', phone: '+1 (555) 444-5566', status: 'active' },
];

const INITIAL_DEPARTMENTS: Department[] = [
  { id: 'dept_1', name: 'General Medicine', code: 'GM', headDoctorName: 'Dr. Sarah Smith', doctorsCount: 5, status: 'active' },
  { id: 'dept_2', name: 'Cardiology', code: 'CARD', headDoctorName: 'Dr. Ananya Sharma', doctorsCount: 4, status: 'active' },
  { id: 'dept_3', name: 'Dermatology', code: 'DERM', headDoctorName: 'Dr. Emily Patel', doctorsCount: 3, status: 'active' },
  { id: 'dept_4', name: 'Pediatrics', code: 'PEDS', headDoctorName: 'Dr. Mike Jones', doctorsCount: 2, status: 'active' },
];

const INITIAL_AUDIT_LOGS: AuditLog[] = [
  { id: 'log_1', timestamp: new Date().toISOString(), actor: 'Front Desk (David)', actorRole: 'Staff', action: 'Patient Check-In', resource: 'Appointment #101', result: 'Success', details: 'Token #18 generated for Aarav Sharma' },
  { id: 'log_2', timestamp: new Date(Date.now() - 3600000).toISOString(), actor: 'Dr. Sarah Smith', actorRole: 'Doctor', action: 'Start Consultation', resource: 'Patient James H. Sterling', result: 'Success' },
];

// Memory state container initialized from LocalStorage or Defaults
interface AppState {
  currentUser: User | null;
  doctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
  queue: QueueEntry[];
  records: MedicalRecord[];
  documents: DocumentItem[];
  notifications: NotificationItem[];
  staff: Staff[];
  departments: Department[];
  auditLogs: AuditLog[];
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to parse localStorage state:', err);
  }

  // Default initial state
  return {
    currentUser: DEMO_USERS.patient,
    doctors: INITIAL_DOCTORS,
    patients: INITIAL_PATIENTS,
    appointments: INITIAL_APPOINTMENTS,
    queue: INITIAL_QUEUE,
    records: INITIAL_RECORDS,
    documents: INITIAL_DOCUMENTS,
    notifications: INITIAL_NOTIFICATIONS,
    staff: INITIAL_STAFF,
    departments: INITIAL_DEPARTMENTS,
    auditLogs: INITIAL_AUDIT_LOGS,
  };
}

let state: AppState = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save state to localStorage:', err);
  }
}

// Data Service API methods
export const DataService = {
  // Auth
  getCurrentUser(): User | null {
    return state.currentUser;
  },
  setCurrentUser(user: User | null) {
    state.currentUser = user;
    saveState();
  },
  loginAsRole(role: 'patient' | 'doctor' | 'staff' | 'admin'): User {
    const user = DEMO_USERS[role];
    state.currentUser = user;
    this.addAuditLog(user.name, user.role, 'User Login', `Role Portal (${role})`, 'Success');
    saveState();
    return user;
  },
  logout() {
    if (state.currentUser) {
      this.addAuditLog(state.currentUser.name, state.currentUser.role, 'User Logout', 'System', 'Success');
    }
    state.currentUser = null;
    saveState();
  },

  // Doctors
  getDoctors(): Doctor[] {
    return state.doctors;
  },
  getDoctorById(id: string): Doctor | undefined {
    return state.doctors.find((d) => d.id === id);
  },
  addDoctor(doc: Omit<Doctor, 'id'>): Doctor {
    const newDoc: Doctor = { ...doc, id: `doc_${Date.now()}` };
    state.doctors.push(newDoc);
    this.addAuditLog(state.currentUser?.name || 'Admin', 'Admin', 'Add Doctor', newDoc.name, 'Success');
    saveState();
    return newDoc;
  },
  updateDoctor(doc: Doctor) {
    const idx = state.doctors.findIndex((d) => d.id === doc.id);
    if (idx !== -1) {
      state.doctors[idx] = doc;
      this.addAuditLog(state.currentUser?.name || 'Admin', 'Admin', 'Update Doctor', doc.name, 'Success');
      saveState();
    }
  },

  // Patients
  getPatients(): Patient[] {
    return state.patients;
  },
  getPatientById(id: string): Patient | undefined {
    return state.patients.find((p) => p.id === id);
  },
  updatePatient(patient: Patient) {
    const idx = state.patients.findIndex((p) => p.id === patient.id);
    if (idx !== -1) {
      state.patients[idx] = patient;
      saveState();
    }
  },

  // Appointments
  getAppointments(): Appointment[] {
    return state.appointments;
  },
  getAppointmentById(id: string): Appointment | undefined {
    return state.appointments.find((a) => a.id === id);
  },
  createAppointment(data: {
    patientId: string;
    patientName: string;
    doctorId: string;
    doctorName: string;
    doctorSpecialty: string;
    date: string;
    time: string;
    consultationType: 'In-person' | 'Online';
    notes?: string;
  }): Appointment {
    const tokenNum = Math.floor(10 + Math.random() * 80);
    const token = `#${tokenNum}`;
    const newApt: Appointment = {
      id: `apt_${Date.now()}`,
      patientId: data.patientId,
      patientName: data.patientName,
      doctorId: data.doctorId,
      doctorName: data.doctorName,
      doctorSpecialty: data.doctorSpecialty,
      date: data.date,
      time: data.time,
      consultationType: data.consultationType,
      status: 'BOOKED',
      token,
      createdAt: new Date().toISOString(),
      notes: data.notes,
    };
    state.appointments.unshift(newApt);
    this.addAuditLog(data.patientName, 'Patient', 'Book Appointment', `Doctor: ${data.doctorName}`, 'Success');
    
    // Add notification
    state.notifications.unshift({
      id: `notif_${Date.now()}`,
      role: 'patient',
      title: 'Appointment Confirmed',
      message: `Appointment booked with ${data.doctorName} for ${data.date} at ${data.time} (Token ${token}).`,
      timestamp: 'Just now',
      read: false,
      type: 'appointment',
    });

    saveState();
    return newApt;
  },
  updateAppointmentStatus(id: string, status: Appointment['status']) {
    const apt = state.appointments.find((a) => a.id === id);
    if (apt) {
      apt.status = status;
      saveState();
    }
  },

  // Check-In & Live Queue
  checkInAppointment(appointmentId: string): QueueEntry | null {
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt) return null;

    apt.status = 'WAITING';

    const existingInQueue = state.queue.find((q) => q.appointmentId === appointmentId);
    if (existingInQueue) {
      existingInQueue.status = 'WAITING';
      saveState();
      return existingInQueue;
    }

    const newQueueEntry: QueueEntry = {
      id: `q_${Date.now()}`,
      appointmentId: apt.id,
      token: apt.token,
      patientId: apt.patientId,
      patientName: apt.patientName,
      patientDob: apt.patientDob || '12-May-1985',
      patientAvatar: apt.patientAvatar,
      doctorId: apt.doctorId,
      doctorName: apt.doctorName,
      doctorSpecialty: apt.doctorSpecialty,
      status: 'WAITING',
      waitTimeMinutes: 10,
      priority: 'Routine',
      arrivedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'Appointment',
    };

    state.queue.push(newQueueEntry);
    this.addAuditLog(apt.patientName, 'Patient', 'Check-In', `Token ${apt.token}`, 'Success');

    state.notifications.unshift({
      id: `notif_${Date.now()}`,
      role: 'patient',
      title: 'Checked In Successfully',
      message: `You are in line! Your token is ${apt.token}. Please wait in the main lobby.`,
      timestamp: 'Just now',
      read: false,
      type: 'queue',
    });

    saveState();
    return newQueueEntry;
  },

  addWalkIn(data: {
    patientName: string;
    patientDob: string;
    doctorId: string;
    doctorName: string;
    doctorSpecialty: string;
    priority: 'Routine' | 'Urgent' | 'Critical';
    symptoms?: string;
  }): QueueEntry {
    const tokenNum = Math.floor(10 + Math.random() * 80);
    const token = `W${tokenNum}`;
    const newEntry: QueueEntry = {
      id: `q_${Date.now()}`,
      appointmentId: `apt_walkin_${Date.now()}`,
      token,
      patientId: `pat_walkin_${Date.now()}`,
      patientName: data.patientName,
      patientDob: data.patientDob,
      doctorId: data.doctorId,
      doctorName: data.doctorName,
      doctorSpecialty: data.doctorSpecialty,
      status: 'WAITING',
      waitTimeMinutes: 20,
      priority: data.priority,
      arrivedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'Walk-in',
      symptoms: data.symptoms,
    };

    state.queue.push(newEntry);
    this.addAuditLog('Staff / Reception', 'Staff', 'Walk-in Registration', `Patient: ${data.patientName} (${token})`, 'Success');
    saveState();
    return newEntry;
  },

  getQueue(): QueueEntry[] {
    return state.queue;
  },

  updateQueueStatus(queueId: string, status: QueueEntry['status']) {
    const item = state.queue.find((q) => q.id === queueId);
    if (item) {
      item.status = status;
      if (item.appointmentId) {
        const apt = state.appointments.find((a) => a.id === item.appointmentId);
        if (apt) {
          if (status === 'IN_CONSULTATION') apt.status = 'IN_CONSULTATION';
          else if (status === 'COMPLETED') apt.status = 'COMPLETED';
          else if (status === 'NO_SHOW') apt.status = 'NO_SHOW';
        }
      }
      this.addAuditLog(state.currentUser?.name || 'Staff', state.currentUser?.role || 'Staff', `Queue Action: ${status}`, `Token ${item.token}`, 'Success');
      saveState();
    }
  },

  callNextQueueToken(doctorId?: string): QueueEntry | null {
    const waitingList = state.queue.filter((q) => q.status === 'WAITING' && (!doctorId || q.doctorId === doctorId));
    if (waitingList.length === 0) return null;

    const next = waitingList[0];
    next.status = 'CALLING';
    if (next.appointmentId) {
      const apt = state.appointments.find((a) => a.id === next.appointmentId);
      if (apt) apt.status = 'CALLED';
    }

    this.addAuditLog(state.currentUser?.name || 'Clinician', state.currentUser?.role || 'Staff', 'Call Next Patient', `Token ${next.token}`, 'Success');
    saveState();
    return next;
  },

  // Medical Records & Consultations
  getMedicalRecords(patientId?: string): MedicalRecord[] {
    if (patientId) {
      return state.records.filter((r) => r.patientId === patientId);
    }
    return state.records;
  },

  addConsultationRecord(data: {
    patientId: string;
    patientName: string;
    doctorId: string;
    doctorName: string;
    doctorSpecialty?: string;
    title: string;
    summary: string;
    vitals?: MedicalRecord['vitals'];
    symptoms?: string[];
    clinicalFindings?: string[];
    diagnosis?: string;
    treatmentPlan?: string;
    prescriptions?: MedicalRecord['prescriptions'];
  }): MedicalRecord {
    const record: MedicalRecord = {
      id: `rec_${Date.now()}`,
      patientId: data.patientId,
      patientName: data.patientName,
      doctorId: data.doctorId,
      doctorName: data.doctorName,
      doctorSpecialty: data.doctorSpecialty || 'General Medicine',
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      type: 'CONSULTATION',
      title: data.title || 'Clinical Consultation Note',
      summary: data.summary,
      vitals: data.vitals,
      symptoms: data.symptoms,
      clinicalFindings: data.clinicalFindings,
      diagnosis: data.diagnosis,
      treatmentPlan: data.treatmentPlan,
      prescriptions: data.prescriptions,
    };

    state.records.unshift(record);

    // Also update queue status to completed if patient is in queue
    const queueItem = state.queue.find((q) => q.patientId === data.patientId && q.status !== 'COMPLETED');
    if (queueItem) {
      queueItem.status = 'COMPLETED';
    }

    // Update appointment status to completed
    const apt = state.appointments.find((a) => a.patientId === data.patientId && a.status !== 'COMPLETED');
    if (apt) {
      apt.status = 'COMPLETED';
    }

    this.addAuditLog(data.doctorName, 'Doctor', 'Complete Consultation', `Patient ${data.patientName}`, 'Success');

    state.notifications.unshift({
      id: `notif_${Date.now()}`,
      role: 'patient',
      title: 'Consultation Note & Prescription Ready',
      message: `${data.doctorName} completed your visit note and updated your health records.`,
      timestamp: 'Just now',
      read: false,
      type: 'prescription',
    });

    saveState();
    return record;
  },

  // Documents
  getDocuments(patientId?: string): DocumentItem[] {
    if (patientId) {
      return state.documents.filter((d) => d.patientId === patientId);
    }
    return state.documents;
  },

  uploadDocument(doc: {
    patientId: string;
    name: string;
    category: DocumentItem['category'];
    uploadedBy: 'PATIENT' | 'CLINICIAN';
    size?: string;
  }): DocumentItem {
    const newDoc: DocumentItem = {
      id: `doc_item_${Date.now()}`,
      patientId: doc.patientId,
      name: doc.name,
      category: doc.category,
      uploadedBy: doc.uploadedBy,
      uploadedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      size: doc.size || '1.5 MB',
      verified: doc.uploadedBy === 'CLINICIAN',
    };

    state.documents.unshift(newDoc);
    this.addAuditLog(state.currentUser?.name || 'User', state.currentUser?.role || 'User', 'Upload Document', doc.name, 'Success');

    saveState();
    return newDoc;
  },

  deleteDocument(docId: string) {
    state.documents = state.documents.filter((d) => d.id !== docId);
    saveState();
  },

  // Notifications
  getNotifications(role?: string): NotificationItem[] {
    if (role) {
      return state.notifications.filter((n) => !n.role || n.role === role);
    }
    return state.notifications;
  },

  markNotificationRead(id: string) {
    const notif = state.notifications.find((n) => n.id === id);
    if (notif) {
      notif.read = true;
      saveState();
    }
  },

  markAllNotificationsRead() {
    state.notifications.forEach((n) => (n.read = true));
    saveState();
  },

  // Staff CRUD
  getStaff(): Staff[] {
    return state.staff;
  },
  addStaff(s: Omit<Staff, 'id'>): Staff {
    const item: Staff = { ...s, id: `stf_${Date.now()}` };
    state.staff.push(item);
    this.addAuditLog(state.currentUser?.name || 'Admin', 'Admin', 'Add Staff', item.name, 'Success');
    saveState();
    return item;
  },
  updateStaff(s: Staff) {
    const idx = state.staff.findIndex((item) => item.id === s.id);
    if (idx !== -1) {
      state.staff[idx] = s;
      this.addAuditLog(state.currentUser?.name || 'Admin', 'Admin', 'Update Staff', s.name, 'Success');
      saveState();
    }
  },

  // Departments CRUD
  getDepartments(): Department[] {
    return state.departments;
  },
  addDepartment(dept: Omit<Department, 'id'>): Department {
    const item: Department = { ...dept, id: `dept_${Date.now()}` };
    state.departments.push(item);
    this.addAuditLog(state.currentUser?.name || 'Admin', 'Admin', 'Add Department', item.name, 'Success');
    saveState();
    return item;
  },
  updateDepartment(dept: Department) {
    const idx = state.departments.findIndex((item) => item.id === dept.id);
    if (idx !== -1) {
      state.departments[idx] = dept;
      this.addAuditLog(state.currentUser?.name || 'Admin', 'Admin', 'Update Department', dept.name, 'Success');
      saveState();
    }
  },

  // Audit Logs
  getAuditLogs(): AuditLog[] {
    return state.auditLogs;
  },
  addAuditLog(actor: string, actorRole: string, action: string, resource: string, result: 'Success' | 'Failed', details?: string) {
    state.auditLogs.unshift({
      id: `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      actor,
      actorRole,
      action,
      resource,
      result,
      details,
    });
    saveState();
  },
};
