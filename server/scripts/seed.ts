import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { createInitialSeedData } from '../services/seedData.ts';
import {
  ComplaintHistoryModel,
  ComplaintModel,
  DepartmentModel,
  FeedbackModel,
  NotificationModel,
  UserModel,
} from '../models/mongooseModels.ts';

dotenv.config();

async function seedMongo() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error('MONGODB_URI is not set. Add it to your environment before running this script.');
    process.exit(1);
  }

  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    console.error('MONGODB_URI must start with mongodb:// or mongodb+srv://.');
    process.exit(1);
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    family: 4,
  });
  console.log('Connected to MongoDB Atlas.');

  const existingDepts = await DepartmentModel.countDocuments();
  if (existingDepts > 0) {
    console.log('Database already contains departments. Skipping destructive reseed.');
    await mongoose.disconnect();
    return;
  }

  const seed = await createInitialSeedData();
  await DepartmentModel.insertMany(seed.departments.map(({ id: _id, ...d }) => d));
  const depts = await DepartmentModel.find().lean();
  const codeToDeptId = new Map(depts.map((d) => [String(d.departmentId), String(d._id)]));
  const seedDeptIdMap = new Map<string, string>();
  for (const sd of seed.departments) {
    const mapped = codeToDeptId.get(sd.departmentId);
    if (mapped) seedDeptIdMap.set(sd.id, mapped);
  }

  await UserModel.insertMany(
    seed.users.map(({ id: _id, ...u }) => ({
      ...u,
      departmentId: u.departmentId ? seedDeptIdMap.get(u.departmentId) || u.departmentId : null,
    }))
  );

  const users = await UserModel.find().lean();
  const userMap = new Map<string, string>();
  for (const su of seed.users) {
    const match = users.find((u) => u.email === su.email);
    if (match) userMap.set(su.id, String(match._id));
  }

  await ComplaintModel.insertMany(
    seed.complaints.map(({ id: _id, ...c }) => ({
      ...c,
      userId: userMap.get(c.userId) || c.userId,
      departmentId: c.departmentId ? seedDeptIdMap.get(c.departmentId) || c.departmentId : null,
      assignedStaffId: c.assignedStaffId ? userMap.get(c.assignedStaffId) || c.assignedStaffId : null,
    }))
  );

  const complaints = await ComplaintModel.find().lean();
  const codeToId = new Map(complaints.map((c) => [String(c.complaintId), String(c._id)]));
  const oldToCode = new Map(seed.complaints.map((c) => [c.id, c.complaintId]));

  await ComplaintHistoryModel.insertMany(
    seed.history.map(({ id: _id, ...h }) => ({
      ...h,
      complaintId: codeToId.get(oldToCode.get(h.complaintId) || '') || h.complaintId,
    }))
  );

  await FeedbackModel.insertMany(
    seed.feedback.map(({ id: _id, ...f }) => ({
      ...f,
      complaintId: codeToId.get(f.complaintCode) || f.complaintId,
      userId: userMap.get(f.userId) || f.userId,
    }))
  );

  await NotificationModel.insertMany(
    seed.notifications.map(({ id: _id, ...n }) => ({
      ...n,
      userId: userMap.get(n.userId) || n.userId,
      complaintId: n.complaintCode ? codeToId.get(n.complaintCode) || null : null,
    }))
  );

  console.log('CivicSetu MongoDB seed complete.');
  await mongoose.disconnect();
}

seedMongo().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
