const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const Lawyer = require('./models/Lawyer');
const CriminalRecord = require('./models/CriminalRecord');
const { isValidMongoUri } = require('./config/db');

dotenv.config({ path: path.join(__dirname, '.env') });

// Clearly fictional demo lawyer profiles (safe to upsert without deleting any existing data)
const DEMO_LAWYERS = [
  {
    barCouncilId: 'DEMO-DL-1001',
    name: 'Adv. Ananya Sharma (Demo)',
    specialization: 'Criminal Law',
    qualification: 'LLB, Faculty of Law — University of Delhi',
    experienceYears: 11,
    location: 'New Delhi',
    consultationFee: 5000,
    phone: '+91 90000 10001',
    email: 'ananya.demo@lawlinker.example',
    bio: 'Fictional demo profile specializing in criminal defense, bail applications, and trial representation across district courts and the High Court.',
    languages: ['English', 'Hindi'],
    rating: 4.9,
    casesHandled: 185,
    availableSlots: ['10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'],
    isFeatured: true,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-MH-1002',
    name: 'Adv. Rohit Mehra (Demo)',
    specialization: 'Civil Law',
    qualification: 'LLB, Symbiosis Law School, Pune',
    experienceYears: 9,
    location: 'Mumbai',
    consultationFee: 4000,
    phone: '+91 90000 10002',
    email: 'rohit.demo@lawlinker.example',
    bio: 'Fictional demo profile advising individuals and small businesses on civil disputes, contract recovery, and mediation settlements.',
    languages: ['English', 'Hindi', 'Marathi'],
    rating: 4.7,
    casesHandled: 142,
    availableSlots: ['10:00 AM', '12:00 PM', '02:30 PM', '04:00 PM', '05:30 PM'],
    isFeatured: true,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-KA-1003',
    name: 'Adv. Meera Nair (Demo)',
    specialization: 'Cyber Crime',
    qualification: 'LLM (Cyber Law), National Law School (Demo)',
    experienceYears: 8,
    location: 'Bengaluru',
    consultationFee: 4500,
    phone: '+91 90000 10003',
    email: 'meera.demo@lawlinker.example',
    bio: 'Fictional demo profile focusing on IT Act offenses, online financial fraud, data privacy compliance, and digital evidence matters.',
    languages: ['English', 'Malayalam', 'Hindi'],
    rating: 4.8,
    casesHandled: 118,
    availableSlots: ['09:30 AM', '11:00 AM', '02:00 PM', '04:00 PM', '06:00 PM'],
    isFeatured: true,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-BR-1004',
    name: 'Adv. Shobhit Kumar (Demo)',
    specialization: 'Property Law',
    qualification: 'LLB, Chanakya National Law University (Demo)',
    experienceYears: 7,
    location: 'Patna',
    consultationFee: 2500,
    phone: '+91 90000 10004',
    email: 'shobhit.demo@lawlinker.example',
    bio: 'Fictional demo profile helping families with land title verification, partition deeds, tenant disputes, and property registration.',
    languages: ['Hindi', 'English'],
    rating: 4.6,
    casesHandled: 96,
    availableSlots: ['10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'],
    isFeatured: false,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-WB-1005',
    name: 'Adv. Aisha Jawed (Demo)',
    specialization: 'Family Law',
    qualification: 'BA LLB, NUJS Kolkata (Demo)',
    experienceYears: 10,
    location: 'Kolkata',
    consultationFee: 3500,
    phone: '+91 90000 10005',
    email: 'aisha.demo@lawlinker.example',
    bio: 'Fictional demo profile handling family mediation, child custody, maintenance matters, and mutual-consent divorce guidance.',
    languages: ['English', 'Hindi', 'Bengali'],
    rating: 4.8,
    casesHandled: 164,
    availableSlots: ['10:30 AM', '12:00 PM', '02:00 PM', '03:30 PM', '05:00 PM'],
    isFeatured: true,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-TS-1006',
    name: 'Adv. Vikram Reddy (Demo)',
    specialization: 'Corporate Law',
    qualification: 'LLB, NALSAR University (Demo)',
    experienceYears: 12,
    location: 'Hyderabad',
    consultationFee: 6000,
    phone: '+91 90000 10006',
    email: 'vikram.demo@lawlinker.example',
    bio: 'Fictional demo profile assisting startups with incorporation, founder agreements, commercial contracts, and regulatory compliance.',
    languages: ['English', 'Telugu', 'Hindi'],
    rating: 4.9,
    casesHandled: 210,
    availableSlots: ['10:00 AM', '11:30 AM', '01:30 PM', '03:30 PM', '05:30 PM'],
    isFeatured: false,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-TN-1007',
    name: 'Adv. Kavya Krishnan (Demo)',
    specialization: 'Consumer Law',
    qualification: 'LLM, Dr. Ambedkar Law University (Demo)',
    experienceYears: 6,
    location: 'Chennai',
    consultationFee: 2000,
    phone: '+91 90000 10007',
    email: 'kavya.demo@lawlinker.example',
    bio: 'Fictional demo profile representing consumers in service deficiency complaints, defective product disputes, and e-commerce claims.',
    languages: ['English', 'Tamil'],
    rating: 4.5,
    casesHandled: 74,
    availableSlots: ['10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'],
    isFeatured: false,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
  {
    barCouncilId: 'DEMO-RJ-1008',
    name: 'Adv. Devansh Rathore (Demo)',
    specialization: 'Constitutional Law',
    qualification: 'LLB, National Law University Jodhpur (Demo)',
    experienceYears: 14,
    location: 'Jaipur',
    consultationFee: 5500,
    phone: '+91 90000 10008',
    email: 'devansh.demo@lawlinker.example',
    bio: 'Fictional demo profile focusing on writ petitions, public interest litigation, and fundamental rights advocacy.',
    languages: ['English', 'Hindi'],
    rating: 4.8,
    casesHandled: 158,
    availableSlots: ['09:30 AM', '11:00 AM', '02:00 PM', '04:00 PM', '05:30 PM'],
    isFeatured: false,
    isDemo: true,
    verificationStatus: 'demo_verified',
  },
];

// Clearly fictional educational demo records — NOT real people or real records
const DEMO_CRIMINAL_RECORDS = [
  {
    caseNumber: 'DEMO-CASE-2024-001',
    name: 'Sample Person Alpha',
    crime: 'Fictional Online Phishing Simulation',
    section: 'Demo Ref: IT Act 66D (Educational)',
    date: '2024-06-14',
    status: 'Under Investigation (Demo)',
    location: 'Demo City A (Fictional)',
    summary: 'Completely fictional placeholder record demonstrating how search results appear for cyber-related sample entries.',
    isFictionalDemo: true,
  },
  {
    caseNumber: 'DEMO-CASE-2024-002',
    name: 'Sample Person Beta',
    crime: 'Fictional Property Document Dispute',
    section: 'Demo Ref: IPC 420 / BNS 318 (Educational)',
    date: '2024-02-20',
    status: 'Trial Ongoing (Demo)',
    location: 'Demo City B (Fictional)',
    summary: 'Fabricated case example created solely to test the Law-Linker Know Criminal demo interface.',
    isFictionalDemo: true,
  },
  {
    caseNumber: 'DEMO-CASE-2023-003',
    name: 'Demo Citizen Kabir',
    crime: 'Fictional Traffic Negligence Case',
    section: 'Demo Ref: IPC 279 / BNS 281 (Educational)',
    date: '2023-11-05',
    status: 'Closed (Demo)',
    location: 'Demo City C (Fictional)',
    summary: 'Non-existent sample record for learning how court status labels are displayed in a legal portal.',
    isFictionalDemo: true,
  },
  {
    caseNumber: 'DEMO-CASE-2023-004',
    name: 'Fictional Subject Mira',
    crime: 'Fictional Retail Theft Simulation',
    section: 'Demo Ref: IPC 378 / BNS 303 (Educational)',
    date: '2023-08-19',
    status: 'Acquitted (Demo)',
    location: 'Demo City D (Fictional)',
    summary: 'Synthetic sample demonstrating an acquitted outcome in a fictional educational database.',
    isFictionalDemo: true,
  },
  {
    caseNumber: 'DEMO-CASE-2022-005',
    name: 'Demo Subject Arjun',
    crime: 'Fictional Contract Fraud Example',
    section: 'Demo Ref: IPC 406 / BNS 316 (Educational)',
    date: '2022-12-03',
    status: 'Convicted (Demo)',
    location: 'Demo City E (Fictional)',
    summary: 'Made-up textbook example illustrating a closed demo record stored in MongoDB.',
    isFictionalDemo: true,
  },
  {
    caseNumber: 'DEMO-CASE-2025-006',
    name: 'Sample Entry Tara',
    crime: 'Fictional Identity Impersonation Demo',
    section: 'Demo Ref: IT Act 66C (Educational)',
    date: '2025-01-12',
    status: 'Under Investigation (Demo)',
    location: 'Demo City F (Fictional)',
    summary: 'Dummy record used strictly to demonstrate Law-Linker search filtering and disclaimer notices.',
    isFictionalDemo: true,
  },
];

async function runSeed() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!isValidMongoUri(uri)) {
    console.error('MONGODB_URI is not configured properly in backend/.env.');
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log('Connected to MongoDB for seeding (existing data will NOT be deleted).');

  let lawyersAdded = 0;
  for (const lawyer of DEMO_LAWYERS) {
    const result = await Lawyer.updateOne(
      { barCouncilId: lawyer.barCouncilId },
      { $setOnInsert: lawyer },
      { upsert: true }
    );
    if (result.upsertedCount > 0) lawyersAdded += 1;
  }

  let recordsAdded = 0;
  for (const record of DEMO_CRIMINAL_RECORDS) {
    const result = await CriminalRecord.updateOne(
      { caseNumber: record.caseNumber },
      { $setOnInsert: record },
      { upsert: true }
    );
    if (result.upsertedCount > 0) recordsAdded += 1;
  }

  console.log(
    `Seed complete: added ${lawyersAdded} demo lawyers (${DEMO_LAWYERS.length} total demo entries ensured) and ${recordsAdded} fictional criminal demo records (${DEMO_CRIMINAL_RECORDS.length} total demo entries ensured).`
  );

  await mongoose.disconnect();
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
