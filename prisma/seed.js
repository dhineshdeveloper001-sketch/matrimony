import bcrypt from 'bcryptjs';
import { PrismaClient } from '../server/node_modules/.prisma/client/index.js';

const prisma = new PrismaClient();

const DENOMINATIONS = [
  { name: 'CSI', description: 'Church of South India' },
  { name: 'CNI', description: 'Church of North India' },
  { name: 'Catholic', description: 'Roman Catholic / Syro-Malabar / Syro-Malankara' },
  { name: 'Pentecostal', description: 'Pentecostal Assemblies & Independent Churches' },
  { name: 'Baptist', description: 'Baptist Churches' },
  { name: 'Methodist', description: 'Methodist Church in India' },
  { name: 'Lutheran', description: 'Evangelical Lutheran Churches' },
  { name: 'Orthodox', description: 'Malankara / Indian Orthodox Church' },
  { name: 'Marthoma', description: 'Mar Thoma Syrian Church' },
  { name: 'Assemblies of God', description: 'Assemblies of God in India' },
  { name: 'Church of God', description: 'Church of God' },
  { name: 'Evangelical', description: 'Evangelical Fellowship & Independent' },
  { name: 'Other', description: 'Other Christian Fellowship' },
];

async function main() {
  console.log('Seeding Christian Matrimony database...');

  // 1. Seed Denominations
  const denominationMap = {};
  for (const denom of DENOMINATIONS) {
    const record = await prisma.denomination.upsert({
      where: { name: denom.name },
      update: { description: denom.description, isActive: true },
      create: { name: denom.name, description: denom.description, isActive: true },
    });
    denominationMap[denom.name] = record.id;
  }

  // 2. Seed Sample Verified Churches
  const sampleChurches = [
    {
      name: 'CSI St. George Cathedral',
      denominationId: denominationMap['CSI'],
      diocese: 'Madras Diocese',
      parish: 'Gopalapuram',
      location: 'Cathedral Road, Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      pastorName: 'Rev. Dr. Samuel Jebaraj',
      isVerified: true,
    },
    {
      name: 'Santhome Cathedral Basilica',
      denominationId: denominationMap['Catholic'],
      diocese: 'Archdiocese of Madras-Mylapore',
      parish: 'Santhome',
      location: 'Mylapore, Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      pastorName: 'Rev. Fr. Vincent Chinnadurai',
      isVerified: true,
    },
    {
      name: 'New Life Assemblies of God Church',
      denominationId: denominationMap['Assemblies of God'],
      diocese: 'South India AG',
      parish: 'Saidapet',
      location: 'Little Mount, Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      pastorName: 'Pastor David Mohan',
      isVerified: true,
    },
    {
      name: 'Mar Thoma Syrian Church',
      denominationId: denominationMap['Marthoma'],
      diocese: 'Chennai-Bangalore Diocese',
      parish: 'Chetpet',
      location: 'Chetpet, Chennai',
      district: 'Chennai',
      state: 'Tamil Nadu',
      pastorName: 'Rev. Thomas Mathew',
      isVerified: true,
    },
    {
      name: 'Bethel Pentecostal Assembly',
      denominationId: denominationMap['Pentecostal'],
      diocese: 'Tamil Nadu Fellowship',
      parish: 'RS Puram',
      location: 'RS Puram, Coimbatore',
      district: 'Coimbatore',
      state: 'Tamil Nadu',
      pastorName: 'Pastor Ebenezer Paul',
      isVerified: true,
    },
  ];

  for (const church of sampleChurches) {
    const existing = await prisma.church.findFirst({ where: { name: church.name } });
    if (!existing) {
      await prisma.church.create({ data: church });
    }
  }

  // 3. Seed System Settings
  const defaultSettings = [
    {
      key: 'matching_weights',
      value: {
        age: 20,
        denomination: 25,
        location: 15,
        education: 10,
        maritalStatus: 10,
        otherPreferences: 20,
      },
    },
    {
      key: 'payment_config',
      value: {
        annualFeeInr: 1000,
        durationDays: 365,
        razorpayEnabled: true,
        cashfreeEnabled: false,
        manualUpiEnabled: true,
        beneficiaryName: process.env.CHURCH_BENEFICIARY_NAME || 'Grace Christian Fellowship Matrimony Trust',
        upiId: process.env.CHURCH_UPI_ID || 'gracefellowship@upi',
      },
    },
    {
      key: 'website_content',
      value: {
        heroHeadline: 'Find Your God-Given Life Partner',
        heroSubtitle: 'Connecting Christian hearts and families through faith, trust and meaningful relationships.',
        contactEmail: 'support@christianmatrimony.org',
        contactPhone: '+91 44 2815 0000',
        churchAddress: 'Grace Christian Fellowship Centre, Cathedral Road, Chennai - 600086',
      },
    },
  ];

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // 4. Seed Initial Pastor / Admin Account
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'pastor.admin@christianmatrimony.org';
  const adminPhone = process.env.SEED_ADMIN_PHONE || '+919876543210';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'PastorAdmin@2026!';
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      phone: adminPhone,
      passwordHash,
      fullName: 'Pastor Samuel Raj (Administrator)',
      role: 'PASTOR_ADMIN',
      registeringAs: 'GROOM',
      isEmailVerified: true,
      isPhoneVerified: true,
      isActive: true,
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
