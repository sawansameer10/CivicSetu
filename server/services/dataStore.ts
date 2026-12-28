import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  createInitialSeedData,
  type CivicStoreData,
  type StoredUser,
} from './seedData.ts';
import {
  ComplaintHistoryModel,
  ComplaintModel,
  ContactMessageModel,
  DepartmentModel,
  FeedbackModel,
  NotificationModel,
  UserModel,
} from '../models/mongooseModels.ts';
import type {
  ComplaintHistoryEntry,
  ComplaintRecord,
  ContactMessage,
  DepartmentRecord,
  FeedbackRecord,
  NotificationRecord,
  UserProfile,
} from '../../src/types/civic.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'civicsetu-store.json');

let mode: 'mongodb' | 'json' = 'json';
let storageNote: string | null = null;
let memoryStore: CivicStoreData | null = null;
let initialized = false;

export function getStorageMode(): 'mongodb' | 'json' {
  return mode;
}

export function getStorageNote(): string | null {
  return storageNote;
}

function isValidMongoUri(uri: string): boolean {
  return /^mongodb(\+srv)?:\/\//i.test(uri);
}

function classifyMongoError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('whitelist') || (lower.includes('ip') && lower.includes('access'))) {
    return 'MongoDB Atlas blocked this host IP. Add 0.0.0.0/0 to Atlas Network Access (IP Access List) for dynamic cloud IPs; using local persistent datastore meanwhile.';
  }
  if (lower.includes('authentication failed') || lower.includes('bad auth')) {
    return 'MongoDB Atlas authentication failed. Verify username/password in MONGODB_URI; using local persistent datastore meanwhile.';
  }
  if (lower.includes('enotfound') || lower.includes('querysrv')) {
    return 'Could not resolve the MongoDB Atlas hostname. Verify MONGODB_URI; using local persistent datastore meanwhile.';
  }
  return 'MongoDB Atlas cluster unreachable; using local persistent datastore meanwhile.';
}

export function sanitizeUser(user: StoredUser | Record<string, unknown>, deptName?: string | null): UserProfile {
  const u = user as Record<string, unknown>;
  return {
    id: String(u.id || u._id || ''),
    fullName: String(u.fullName || ''),
    email: String(u.email || ''),
    mobile: String(u.mobile || ''),
    role: (u.role as UserProfile['role']) || 'citizen',
    city: String(u.city || 'Bhopal'),
    state: String(u.state || 'Madhya Pradesh'),
    departmentId: u.departmentId ? String(u.departmentId) : null,
    departmentName: deptName ?? null,
    isActive: u.isActive !== false,
    isApproved: u.isApproved !== false,
    notificationsEnabled: u.notificationsEnabled !== false,
    createdAt: u.createdAt ? new Date(String(u.createdAt)).toISOString() : new Date().toISOString(),
  };
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function persistJsonStore(): void {
  if (!memoryStore) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const resolved = path.resolve(STORE_PATH);
    if (!resolved.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid store path');
    }
    fs.writeFileSync(resolved, JSON.stringify(memoryStore, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not flush JSON store to disk:', err);
  }
}

export async function initDataStore(): Promise<void> {
  if (initialized) return;

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    if (!isValidMongoUri(mongoUri)) {
      storageNote = 'MONGODB_URI is invalid or placeholder; using local persistent datastore.';
      console.info(`CivicSetu storage: ${storageNote}`);
    } else {
      try {
        await mongoose.connect(mongoUri, {
          serverSelectionTimeoutMS: 10000,
          connectTimeoutMS: 10000,
          family: 4,
        });
        mode = 'mongodb';
        storageNote = null;
        console.log('CivicSetu connected to MongoDB Atlas.');

        const deptCount = await DepartmentModel.countDocuments();
        if (deptCount === 0) {
          const seed = await createInitialSeedData();
          await DepartmentModel.insertMany(
            seed.departments.map(({ id: _id, ...d }) => d)
          );
          const insertedDepts = await DepartmentModel.find().lean();
          const codeToDeptId = new Map<string, string>();
          for (const d of insertedDepts) {
            codeToDeptId.set(String(d.departmentId), String(d._id));
          }
          const seedDeptIdMap = new Map<string, string>();
          for (const sd of seed.departments) {
            const mapped = codeToDeptId.get(sd.departmentId);
            if (mapped) seedDeptIdMap.set(sd.id, mapped);
          }

          await UserModel.insertMany(
            seed.users.map(({ id: _id, ...rest }) => ({
              ...rest,
              departmentId: rest.departmentId
                ? seedDeptIdMap.get(rest.departmentId) || rest.departmentId
                : null,
            }))
          );
          const insertedUsers = await UserModel.find().lean();
          const emailToId = new Map<string, string>();
          for (const u of insertedUsers) {
            emailToId.set(String(u.email), String(u._id));
          }
          const seedUserIdMap = new Map<string, string>();
          for (const su of seed.users) {
            const mapped = emailToId.get(su.email);
            if (mapped) seedUserIdMap.set(su.id, mapped);
          }
          await ComplaintModel.insertMany(
            seed.complaints.map(({ id: _id, ...c }) => ({
              ...c,
              userId: seedUserIdMap.get(c.userId) || c.userId,
              departmentId: c.departmentId
                ? seedDeptIdMap.get(c.departmentId) || c.departmentId
                : null,
              assignedStaffId: c.assignedStaffId
                ? seedUserIdMap.get(c.assignedStaffId) || c.assignedStaffId
                : null,
            }))
          );
          const insertedComplaints = await ComplaintModel.find().lean();
          const codeToId = new Map<string, string>();
          for (const c of insertedComplaints) {
            codeToId.set(String(c.complaintId), String(c._id));
          }
          const oldCmpToCode = new Map(seed.complaints.map((c) => [c.id, c.complaintId]));
          await ComplaintHistoryModel.insertMany(
            seed.history.map(({ id: _id, ...h }) => ({
              ...h,
              complaintId: codeToId.get(oldCmpToCode.get(h.complaintId) || '') || h.complaintId,
            }))
          );
          await FeedbackModel.insertMany(
            seed.feedback.map(({ id: _id, ...f }) => ({
              ...f,
              complaintId: codeToId.get(f.complaintCode) || f.complaintId,
              userId: seedUserIdMap.get(f.userId) || f.userId,
            }))
          );
          await NotificationModel.insertMany(
            seed.notifications.map(({ id: _id, ...n }) => ({
              ...n,
              userId: seedUserIdMap.get(n.userId) || n.userId,
              complaintId: n.complaintCode ? codeToId.get(n.complaintCode) || null : null,
            }))
          );
          console.log('Seeded MongoDB Atlas with initial CivicSetu demo data.');
        } else {
          // Safe, idempotent migration for previously seeded Bengaluru/Aarav demo records
          const oldDemoUser = await UserModel.findOne({ email: 'aarav.patel@demo.in' });
          const oldAreaComplaint = await ComplaintModel.findOne({
            complaintId: { $regex: /^CS-2026-10(0[1-9]|1[0-4])$/ },
            area: { $in: ['Indiranagar', 'Koramangala', 'Jayanagar', 'HSR Layout', 'Malleswaram', 'Whitefield', 'Marathahalli', 'BTM Layout', 'Hebbal'] },
          });
          if (oldDemoUser || oldAreaComplaint) {
            await UserModel.updateOne(
              { email: 'aarav.patel@demo.in' },
              {
                $set: {
                  fullName: 'Sameer Sawan',
                  email: 'sameer.sawan@demo.in',
                  city: 'Bhopal',
                  state: 'Madhya Pradesh',
                },
              }
            );
            await UserModel.updateMany(
              { city: 'Bengaluru' },
              { $set: { city: 'Bhopal', state: 'Madhya Pradesh' } }
            );
            await ComplaintModel.updateMany(
              { citizenEmail: 'aarav.patel@demo.in' },
              { $set: { citizenName: 'Sameer Sawan', citizenEmail: 'sameer.sawan@demo.in' } }
            );
            const seed = await createInitialSeedData();
            for (const sc of seed.complaints) {
              await ComplaintModel.updateOne(
                { complaintId: sc.complaintId },
                {
                  $set: {
                    title: sc.title,
                    description: sc.description,
                    location: sc.location,
                    area: sc.area,
                    latitude: sc.latitude,
                    longitude: sc.longitude,
                  },
                }
              );
            }
            await ComplaintHistoryModel.updateMany(
              { actorName: 'Aarav Patel' },
              { $set: { actorName: 'Sameer Sawan' } }
            );
            await FeedbackModel.updateMany(
              { userName: 'Aarav Patel' },
              { $set: { userName: 'Sameer Sawan' } }
            );
            const notifFixes: Array<[RegExp, string, string]> = [
              [/Indiranagar 100ft Road pothole/g, 'Indiranagar 100ft Road pothole', 'MP Nagar Zone-1 pothole'],
              [/Malleswaram school/g, 'Malleswaram school', 'Shahpura school'],
              [/in Whitefield/g, 'in Whitefield', 'in Bairagarh'],
              [/in Indiranagar/g, 'in Indiranagar', 'in MP Nagar'],
            ];
            for (const [pattern, findText, replaceText] of notifFixes) {
              const matching = await NotificationModel.find({ message: pattern }).lean();
              for (const n of matching) {
                await NotificationModel.updateOne(
                  { _id: n._id },
                  { $set: { message: String(n.message).replaceAll(findText, replaceText) } }
                );
              }
            }
            console.log('Migrated demo citizen to Sameer Sawan and demo records to Bhopal.');
          }
        }

        initialized = true;
        return;
      } catch (err) {
        await mongoose.disconnect().catch(() => {});
        mode = 'json';
        storageNote = classifyMongoError(err);
        console.info(`CivicSetu storage fallback: ${storageNote}`);
      }
    }
  } else {
    storageNote = 'MONGODB_URI is not configured; using local persistent datastore.';
  }

  // Persistent JSON datastore fallback (works cleanly without external MongoDB credentials)
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as CivicStoreData;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.complaints)) {
        memoryStore = parsed;
        initialized = true;
        return;
      }
    }
  } catch (err) {
    console.warn('Could not load existing JSON store, regenerating seed data:', err);
  }

  memoryStore = await createInitialSeedData();
  persistJsonStore();
  initialized = true;
}

function mapMongoDoc<T>(doc: Record<string, unknown>): T {
  const { _id, __v: _v, ...rest } = doc;
  return {
    ...rest,
    id: String(_id || doc.id || ''),
    createdAt: doc.createdAt ? new Date(String(doc.createdAt)).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(String(doc.updatedAt)).toISOString() : new Date().toISOString(),
  } as T;
}

function ensureStore(): CivicStoreData {
  if (!memoryStore) {
    throw new Error('Data store not initialized');
  }
  return memoryStore;
}

export const db = {
  // ---------------- USERS ----------------
  async findUsers(): Promise<StoredUser[]> {
    if (mode === 'mongodb') {
      const rows = await UserModel.find().sort({ createdAt: -1 }).lean();
      return rows.map((r) => mapMongoDoc<StoredUser>(r as Record<string, unknown>));
    }
    return [...ensureStore().users];
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const row = await UserModel.findById(id).lean();
      return row ? mapMongoDoc<StoredUser>(row as Record<string, unknown>) : null;
    }
    return ensureStore().users.find((u) => u.id === id) || null;
  },

  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    const clean = identifier.trim().toLowerCase();
    const digits = identifier.replace(/\D/g, '');
    if (mode === 'mongodb') {
      const row = await UserModel.findOne({
        $or: [
          { email: clean },
          ...(digits.length >= 6 ? [{ mobile: digits }] : []),
          { mobile: identifier.trim() },
        ],
      }).lean();
      return row ? mapMongoDoc<StoredUser>(row as Record<string, unknown>) : null;
    }
    return (
      ensureStore().users.find(
        (u) =>
          u.email.toLowerCase() === clean ||
          u.mobile === identifier.trim() ||
          (digits.length >= 6 && u.mobile.replace(/\D/g, '') === digits)
      ) || null
    );
  },

  async createUser(input: Omit<StoredUser, 'id' | 'createdAt' | 'updatedAt'>): Promise<StoredUser> {
    if (mode === 'mongodb') {
      const created = await UserModel.create(input);
      return mapMongoDoc<StoredUser>(created.toObject() as unknown as Record<string, unknown>);
    }
    const now = new Date().toISOString();
    const user: StoredUser = {
      ...input,
      id: makeId('user'),
      createdAt: now,
      updatedAt: now,
    };
    ensureStore().users.unshift(user);
    persistJsonStore();
    return user;
  },

  async updateUser(id: string, patch: Partial<StoredUser>): Promise<StoredUser | null> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return updated ? mapMongoDoc<StoredUser>(updated as Record<string, unknown>) : null;
    }
    const store = ensureStore();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    store.users[idx] = {
      ...store.users[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistJsonStore();
    return store.users[idx];
  },

  // ---------------- DEPARTMENTS ----------------
  async findDepartments(): Promise<DepartmentRecord[]> {
    if (mode === 'mongodb') {
      const rows = await DepartmentModel.find().sort({ departmentId: 1 }).lean();
      return rows.map((r) => mapMongoDoc<DepartmentRecord>(r as Record<string, unknown>));
    }
    return [...ensureStore().departments];
  },

  async findDepartmentById(id: string): Promise<DepartmentRecord | null> {
    if (mode === 'mongodb') {
      if (mongoose.isValidObjectId(id)) {
        const byOid = await DepartmentModel.findById(id).lean();
        if (byOid) return mapMongoDoc<DepartmentRecord>(byOid as Record<string, unknown>);
      }
      const byCode = await DepartmentModel.findOne({ departmentId: id }).lean();
      return byCode ? mapMongoDoc<DepartmentRecord>(byCode as Record<string, unknown>) : null;
    }
    return (
      ensureStore().departments.find((d) => d.id === id || d.departmentId === id) || null
    );
  },

  async createDepartment(
    input: Omit<DepartmentRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<DepartmentRecord> {
    if (mode === 'mongodb') {
      const created = await DepartmentModel.create(input);
      return mapMongoDoc<DepartmentRecord>(created.toObject() as unknown as Record<string, unknown>);
    }
    const now = new Date().toISOString();
    const dept: DepartmentRecord = {
      ...input,
      id: makeId('dept'),
      createdAt: now,
      updatedAt: now,
    };
    ensureStore().departments.push(dept);
    persistJsonStore();
    return dept;
  },

  async updateDepartment(
    id: string,
    patch: Partial<DepartmentRecord>
  ): Promise<DepartmentRecord | null> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await DepartmentModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { new: true }
      ).lean();
      return updated ? mapMongoDoc<DepartmentRecord>(updated as Record<string, unknown>) : null;
    }
    const store = ensureStore();
    const idx = store.departments.findIndex((d) => d.id === id || d.departmentId === id);
    if (idx === -1) return null;
    store.departments[idx] = {
      ...store.departments[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistJsonStore();
    return store.departments[idx];
  },

  async deleteDepartment(id: string): Promise<boolean> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await DepartmentModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    const store = ensureStore();
    const before = store.departments.length;
    store.departments = store.departments.filter((d) => d.id !== id && d.departmentId !== id);
    if (store.departments.length !== before) {
      persistJsonStore();
      return true;
    }
    return false;
  },

  // ---------------- COMPLAINTS ----------------
  async nextComplaintSequence(): Promise<number> {
    if (mode === 'mongodb') {
      const count = await ComplaintModel.countDocuments();
      return 1001 + count + Math.floor(Math.random() * 20);
    }
    const store = ensureStore();
    store.sequence += 1;
    persistJsonStore();
    return store.sequence;
  },

  async findComplaints(): Promise<ComplaintRecord[]> {
    if (mode === 'mongodb') {
      const rows = await ComplaintModel.find().sort({ createdAt: -1 }).lean();
      return rows.map((r) => mapMongoDoc<ComplaintRecord>(r as Record<string, unknown>));
    }
    return [...ensureStore().complaints].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async findComplaintById(idOrCode: string): Promise<ComplaintRecord | null> {
    if (mode === 'mongodb') {
      if (mongoose.isValidObjectId(idOrCode)) {
        const byOid = await ComplaintModel.findById(idOrCode).lean();
        if (byOid) return mapMongoDoc<ComplaintRecord>(byOid as Record<string, unknown>);
      }
      const byCode = await ComplaintModel.findOne({ complaintId: idOrCode }).lean();
      return byCode ? mapMongoDoc<ComplaintRecord>(byCode as Record<string, unknown>) : null;
    }
    return (
      ensureStore().complaints.find(
        (c) => c.id === idOrCode || c.complaintId === idOrCode
      ) || null
    );
  },

  async createComplaint(
    input: Omit<ComplaintRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ComplaintRecord> {
    if (mode === 'mongodb') {
      const created = await ComplaintModel.create(input);
      return mapMongoDoc<ComplaintRecord>(created.toObject() as unknown as Record<string, unknown>);
    }
    const now = new Date().toISOString();
    const record: ComplaintRecord = {
      ...input,
      id: makeId('cmp'),
      createdAt: now,
      updatedAt: now,
    };
    ensureStore().complaints.unshift(record);
    persistJsonStore();
    return record;
  },

  async updateComplaint(
    id: string,
    patch: Partial<ComplaintRecord>
  ): Promise<ComplaintRecord | null> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await ComplaintModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { new: true }
      ).lean();
      return updated ? mapMongoDoc<ComplaintRecord>(updated as Record<string, unknown>) : null;
    }
    const store = ensureStore();
    const idx = store.complaints.findIndex((c) => c.id === id || c.complaintId === id);
    if (idx === -1) return null;
    store.complaints[idx] = {
      ...store.complaints[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistJsonStore();
    return store.complaints[idx];
  },

  async deleteComplaint(id: string): Promise<boolean> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await ComplaintModel.findByIdAndDelete(id);
      if (res) {
        await ComplaintHistoryModel.deleteMany({ complaintId: id });
        await FeedbackModel.deleteMany({ complaintId: id });
        await NotificationModel.deleteMany({ complaintId: id });
        return true;
      }
      return false;
    }
    const store = ensureStore();
    const target = store.complaints.find((c) => c.id === id || c.complaintId === id);
    if (!target) return false;
    store.complaints = store.complaints.filter((c) => c.id !== target.id);
    store.history = store.history.filter((h) => h.complaintId !== target.id);
    store.feedback = store.feedback.filter((f) => f.complaintId !== target.id);
    store.notifications = store.notifications.filter((n) => n.complaintId !== target.id);
    persistJsonStore();
    return true;
  },

  // ---------------- HISTORY ----------------
  async findHistory(complaintId: string, includeInternal: boolean): Promise<ComplaintHistoryEntry[]> {
    if (mode === 'mongodb') {
      const query: Record<string, unknown> = { complaintId };
      if (!includeInternal) query.isInternal = false;
      const rows = await ComplaintHistoryModel.find(query).sort({ createdAt: 1 }).lean();
      return rows.map((r) => mapMongoDoc<ComplaintHistoryEntry>(r as Record<string, unknown>));
    }
    return ensureStore()
      .history.filter(
        (h) => h.complaintId === complaintId && (includeInternal || !h.isInternal)
      )
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  },

  async addHistory(
    input: Omit<ComplaintHistoryEntry, 'id' | 'createdAt'>
  ): Promise<ComplaintHistoryEntry> {
    if (mode === 'mongodb') {
      const created = await ComplaintHistoryModel.create(input);
      return mapMongoDoc<ComplaintHistoryEntry>(
        created.toObject() as unknown as Record<string, unknown>
      );
    }
    const entry: ComplaintHistoryEntry = {
      ...input,
      id: makeId('hist'),
      createdAt: new Date().toISOString(),
    };
    ensureStore().history.push(entry);
    persistJsonStore();
    return entry;
  },

  // ---------------- NOTIFICATIONS ----------------
  async findNotificationsForUser(userId: string): Promise<NotificationRecord[]> {
    if (mode === 'mongodb') {
      const rows = await NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
      return rows.map((r) => mapMongoDoc<NotificationRecord>(r as Record<string, unknown>));
    }
    return ensureStore()
      .notifications.filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async addNotification(
    input: Omit<NotificationRecord, 'id' | 'createdAt' | 'isRead'>
  ): Promise<NotificationRecord> {
    if (mode === 'mongodb') {
      const created = await NotificationModel.create({ ...input, isRead: false });
      return mapMongoDoc<NotificationRecord>(
        created.toObject() as unknown as Record<string, unknown>
      );
    }
    const note: NotificationRecord = {
      ...input,
      id: makeId('notif'),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    ensureStore().notifications.unshift(note);
    persistJsonStore();
    return note;
  },

  async markNotificationRead(id: string, userId: string): Promise<NotificationRecord | null> {
    if (mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await NotificationModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: { isRead: true } },
        { new: true }
      ).lean();
      return updated ? mapMongoDoc<NotificationRecord>(updated as Record<string, unknown>) : null;
    }
    const store = ensureStore();
    const note = store.notifications.find((n) => n.id === id && n.userId === userId);
    if (!note) return null;
    note.isRead = true;
    persistJsonStore();
    return note;
  },

  async markAllNotificationsRead(userId: string): Promise<number> {
    if (mode === 'mongodb') {
      const res = await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return res.modifiedCount;
    }
    const store = ensureStore();
    let count = 0;
    for (const n of store.notifications) {
      if (n.userId === userId && !n.isRead) {
        n.isRead = true;
        count += 1;
      }
    }
    persistJsonStore();
    return count;
  },

  // ---------------- FEEDBACK ----------------
  async findFeedback(): Promise<FeedbackRecord[]> {
    if (mode === 'mongodb') {
      const rows = await FeedbackModel.find().sort({ createdAt: -1 }).lean();
      return rows.map((r) => mapMongoDoc<FeedbackRecord>(r as Record<string, unknown>));
    }
    return [...ensureStore().feedback].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async findFeedbackByComplaint(complaintId: string): Promise<FeedbackRecord | null> {
    if (mode === 'mongodb') {
      const row = await FeedbackModel.findOne({ complaintId }).lean();
      return row ? mapMongoDoc<FeedbackRecord>(row as Record<string, unknown>) : null;
    }
    return ensureStore().feedback.find((f) => f.complaintId === complaintId) || null;
  },

  async addFeedback(input: Omit<FeedbackRecord, 'id' | 'createdAt'>): Promise<FeedbackRecord> {
    if (mode === 'mongodb') {
      const created = await FeedbackModel.create(input);
      return mapMongoDoc<FeedbackRecord>(created.toObject() as unknown as Record<string, unknown>);
    }
    const record: FeedbackRecord = {
      ...input,
      id: makeId('fb'),
      createdAt: new Date().toISOString(),
    };
    ensureStore().feedback.unshift(record);
    persistJsonStore();
    return record;
  },

  // ---------------- CONTACT ----------------
  async addContactMessage(input: Omit<ContactMessage, 'id' | 'createdAt'>): Promise<ContactMessage> {
    if (mode === 'mongodb') {
      const created = await ContactMessageModel.create(input);
      return mapMongoDoc<ContactMessage>(created.toObject() as unknown as Record<string, unknown>);
    }
    const msg: ContactMessage = {
      ...input,
      id: makeId('msg'),
      createdAt: new Date().toISOString(),
    };
    ensureStore().contactMessages.unshift(msg);
    persistJsonStore();
    return msg;
  },
};
