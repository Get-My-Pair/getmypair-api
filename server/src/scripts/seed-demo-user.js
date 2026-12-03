/**
 * Create or refresh the user-app demo account.
 *
 * Phone 6383837828 logs in with fixed OTP 012312 (no SMS).
 * Profile, family profiles, and My Rack footwear are dummy data.
 *
 * Usage (from /server):
 *   node src/scripts/seed-demo-user.js
 */
require('dotenv').config();

const mongoose = require('mongoose');
const config = require('../config/env');
const User = require('../models/user.model');
const Role = require('../models/role.model');
const UserProfile = require('../models/userProfile.model');
const Article = require('../models/article.model');

const DEMO_MOBILE = '+916383837828';
const DEMO_MOBILE_RAW = '6383837828';

const img = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`;

const avatar = (name, bg) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=fff&size=256`;

const RACK = [
  { who: 'self', brand: 'Nike', model: 'Air Force 1', category: 'sports_shoes', color: 'White', purchaseYear: 2024, condition: 'excellent', shoeSize: 'UK: 08', footwearType: 'everyday', isFavorite: true, materials: [{ type: 'Leather', percentage: 80 }, { type: 'Rubber', percentage: 20 }], images: [img('1549298916-b41d501d3772')] },
  { who: 'self', brand: 'Adidas', model: 'Ultraboost 22', category: 'sports_shoes', color: 'Black', purchaseYear: 2023, condition: 'good', shoeSize: 'UK: 08', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Knit', percentage: 70 }, { type: 'Rubber', percentage: 30 }], images: [img('1542291026-7eec264c27ff')] },
  { who: 'self', brand: 'Woodland', model: 'Camel Trek', category: 'boots', color: 'Brown', purchaseYear: 2022, condition: 'good', shoeSize: 'UK: 09', footwearType: 'everyday', isFavorite: true, materials: [{ type: 'Leather', percentage: 90 }], images: [img('1520639888713-7851133b1ed0')] },
  { who: 'self', brand: 'Red Tape', model: 'Oxford Classic', category: 'formal_shoes', color: 'Black', purchaseYear: 2024, condition: 'excellent', shoeSize: 'UK: 08', footwearType: 'luxury', isFavorite: false, materials: [{ type: 'Leather', percentage: 100 }], images: [img('1533867617858-e7b97e060509')] },
  { who: 'self', brand: 'Bata', model: 'Comfit Lace', category: 'casual_shoes', color: 'Navy', purchaseYear: 2021, condition: 'fair', shoeSize: 'UK: 08', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Synthetic', percentage: 60 }, { type: 'Mesh', percentage: 40 }], images: [img('1525966222134-fcfa99b8ae77')] },
  { who: 'partner', brand: 'Catwalk', model: 'Floral Stiletto', category: 'womens_heels', color: 'Multicolour', purchaseYear: 2024, condition: 'excellent', shoeSize: 'UK: 05', footwearType: 'luxury', isFavorite: true, materials: [{ type: 'Synthetic', percentage: 100 }], images: [img('1543163521-1bf539c55dd2')] },
  { who: 'partner', brand: 'Skechers', model: 'Go Walk', category: 'casual_shoes', color: 'Pink', purchaseYear: 2023, condition: 'good', shoeSize: 'UK: 05', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Mesh', percentage: 80 }], images: [img('1551107696-a4b0c5a0d9a2')] },
  { who: 'partner', brand: 'Metro', model: 'Kolhapuri', category: 'traditional_footwear', color: 'Tan', purchaseYear: 2022, condition: 'good', shoeSize: 'UK: 05', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Leather', percentage: 100 }], images: [img('1603487742131-4160ec999306')] },
  { who: 'child1', brand: 'Nike', model: 'Kids Revolution', category: 'childrens_shoes', color: 'Blue', purchaseYear: 2025, condition: 'excellent', shoeSize: 'UK: 01', footwearType: 'everyday', isFavorite: true, materials: [{ type: 'Mesh', percentage: 70 }], images: [img('1514989940723-e31e3d6d6b0b')] },
  { who: 'child1', brand: 'Crocs', model: 'Classic Clog', category: 'childrens_shoes', color: 'Green', purchaseYear: 2024, condition: 'good', shoeSize: 'UK: 01', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Foam', percentage: 100 }], images: [img('1560769629-975ec94e6a86')] },
  { who: 'child2', brand: 'Liberty', model: 'School Mary Jane', category: 'childrens_shoes', color: 'Black', purchaseYear: 2025, condition: 'excellent', shoeSize: 'UK: 10', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Synthetic', percentage: 100 }], images: [img('1595950653106-6c9ebd614d3a')] },
  { who: 'elder', brand: 'Relaxo', model: 'Flite Slip-on', category: 'casual_shoes', color: 'Grey', purchaseYear: 2023, condition: 'fair', shoeSize: 'UK: 06', footwearType: 'everyday', isFavorite: false, materials: [{ type: 'Canvas', percentage: 80 }], images: [img('1460353581641-37baddab0fa2')] },
];

async function run() {
  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to MongoDB');

  await Role.initializeDefaultRoles();
  const role = await Role.findOne({ name: 'USER' });
  if (!role) throw new Error('USER role missing');

  let user = await User.findOne({
    mobile: { $in: [DEMO_MOBILE, DEMO_MOBILE_RAW, '916383837828'] },
  });

  const userFields = {
    mobile: DEMO_MOBILE,
    name: 'Arun Kumar',
    dateOfBirth: new Date('1992-04-12'),
    gender: 'male',
    email: 'demo.6383837828@getmypair.com',
    role: role._id,
    isPhoneVerified: true,
    isActive: true,
    preferredLanguage: 'en',
    location: {
      lat: 13.0878,
      lng: 80.2785,
      address: '42 Anna Nagar Main Road, Chennai',
    },
  };

  if (user) {
    const emailTaken = await User.findOne({
      email: userFields.email,
      _id: { $ne: user._id },
    });
    if (emailTaken) delete userFields.email;
    Object.assign(user, userFields);
    await user.save();
    console.log(`Updated user ${user._id}`);
  } else {
    const emailTaken = await User.findOne({ email: userFields.email });
    if (emailTaken) delete userFields.email;
    user = await User.create(userFields);
    console.log(`Created user ${user._id}`);
  }

  const family = [
    {
      key: 'partner',
      name: 'Priya Kumar',
      relation: 'partner',
      gender: 'female',
      dateOfBirth: new Date('1994-08-20'),
      profileImage: avatar('Priya Kumar', 'C45C26'),
    },
    {
      key: 'child1',
      name: 'Aarav Kumar',
      relation: 'child',
      gender: 'male',
      dateOfBirth: new Date('2016-01-15'),
      profileImage: avatar('Aarav Kumar', '1F6F8B'),
    },
    {
      key: 'child2',
      name: 'Meera Kumar',
      relation: 'child',
      gender: 'female',
      dateOfBirth: new Date('2018-06-09'),
      profileImage: avatar('Meera Kumar', '6B4C9A'),
    },
    {
      key: 'elder',
      name: 'Lakshmi Kumar',
      relation: 'elder',
      gender: 'female',
      dateOfBirth: new Date('1960-11-02'),
      profileImage: avatar('Lakshmi Kumar', '3D5A40'),
    },
  ];

  const profileFields = {
    userId: user._id,
    name: 'Arun Kumar',
    phone: DEMO_MOBILE,
    email: user.email || null,
    profileImage: avatar('Arun Kumar', '1B4D3E'),
    householdType: 'with_children',
    activeProfileId: 'self',
    addresses: [
      {
        addressLine1: '42 Anna Nagar Main Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600040',
      },
      {
        addressLine1: '18 Residency Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560025',
      },
    ],
    familyMembers: family.map(({ name, relation, gender, dateOfBirth, profileImage }) => ({
      name,
      relation,
      gender,
      dateOfBirth,
      profileImage,
    })),
  };

  let profile = await UserProfile.findOne({ userId: user._id });
  if (profile) {
    profile.set(profileFields);
    await profile.save();
    console.log('Updated profile');
  } else {
    profile = await UserProfile.create(profileFields);
    console.log('Created profile');
  }

  const idByKey = { self: 'self' };
  for (const member of profile.familyMembers) {
    const match = family.find((f) => f.name === member.name);
    if (match) idByKey[match.key] = String(member._id);
  }

  const removed = await Article.deleteMany({ ownerId: user._id });
  console.log(`Removed ${removed.deletedCount} old rack items`);

  const docs = RACK.map(({ who, ...shoe }) => ({
    ...shoe,
    ownerId: user._id,
    profileId: idByKey[who] || 'self',
  }));
  await Article.insertMany(docs);
  console.log(`Imported ${docs.length} footwear items into My Rack`);

  const byProfile = {};
  for (const shoe of docs) {
    byProfile[shoe.profileId] = (byProfile[shoe.profileId] || 0) + 1;
  }
  console.log('Rack split:', {
    self: byProfile.self || 0,
    partner: byProfile[idByKey.partner] || 0,
    aarav: byProfile[idByKey.child1] || 0,
    meera: byProfile[idByKey.child2] || 0,
    lakshmi: byProfile[idByKey.elder] || 0,
  });
  console.log('Login: 6383837828  OTP: 012312');

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('seed-demo-user failed:', err.message);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
