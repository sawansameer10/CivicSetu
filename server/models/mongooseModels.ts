import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, required: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['citizen', 'staff', 'admin'], default: 'citizen', index: true },
    city: { type: String, default: 'Bhopal', trim: true },
    state: { type: String, default: 'Madhya Pradesh', trim: true },
    departmentId: { type: String, default: null, index: true },
    isActive: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: true },
    notificationsEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const DepartmentSchema = new Schema(
  {
    departmentId: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    categories: [{ type: String }],
  },
  { timestamps: true }
);

const AiClassificationSchema = new Schema(
  {
    suggestedCategory: { type: String },
    suggestedDepartment: { type: String },
    suggestedPriority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'] },
    spamLikelihood: { type: String, enum: ['low', 'medium', 'high'] },
    spamReason: { type: String },
    duplicateWarning: { type: Boolean, default: false },
    duplicateCandidateIds: [{ type: String }],
    summary: { type: String },
    confidence: { type: Number },
    source: { type: String, enum: ['gemini', 'rule-based'] },
    analyzedAt: { type: String },
  },
  { _id: false }
);

const ComplaintSchema = new Schema(
  {
    complaintId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    citizenName: { type: String, required: true },
    citizenEmail: { type: String, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    category: {
      type: String,
      required: true,
      enum: [
        'Road Damage / Potholes',
        'Water Supply',
        'Sewage and Drainage',
        'Waste Management',
        'Street Lighting',
        'Electricity',
        'Public Infrastructure',
        'Other',
      ],
      index: true,
    },
    departmentId: { type: String, default: null, index: true },
    departmentName: { type: String, default: null },
    assignedStaffId: { type: String, default: null, index: true },
    assignedStaffName: { type: String, default: null },
    location: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true, index: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    images: [{ type: String }],
    video: { type: String, default: null },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: [
        'Submitted',
        'Under Review',
        'Verified',
        'Assigned',
        'In Progress',
        'Resolved',
        'Rejected',
      ],
      default: 'Submitted',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    aiClassification: { type: AiClassificationSchema, default: null },
    resolvedAt: { type: String, default: null },
  },
  { timestamps: true }
);

ComplaintSchema.index({ createdAt: -1 });
ComplaintSchema.index({ status: 1, priority: 1 });
ComplaintSchema.index({ area: 1, category: 1 });

const ComplaintHistorySchema = new Schema(
  {
    complaintId: { type: String, required: true, index: true },
    actorId: { type: String, default: null },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    fromStatus: { type: String, default: null },
    toStatus: { type: String, default: null },
    note: { type: String, default: '' },
    isInternal: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    complaintId: { type: String, default: null },
    complaintCode: { type: String, default: null },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['info', 'success', 'warning', 'urgent'], default: 'info' },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const FeedbackSchema = new Schema(
  {
    complaintId: { type: String, required: true, unique: true, index: true },
    complaintCode: { type: String, required: true },
    complaintTitle: { type: String, required: true },
    departmentName: { type: String, default: null },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', maxlength: 1000 },
    confirmedResolved: { type: Boolean, required: true, default: true },
  },
  { timestamps: true }
);

const ContactMessageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const DepartmentModel =
  mongoose.models.Department || mongoose.model('Department', DepartmentSchema);
export const ComplaintModel =
  mongoose.models.Complaint || mongoose.model('Complaint', ComplaintSchema);
export const ComplaintHistoryModel =
  mongoose.models.ComplaintHistory ||
  mongoose.model('ComplaintHistory', ComplaintHistorySchema);
export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const FeedbackModel =
  mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);
export const ContactMessageModel =
  mongoose.models.ContactMessage ||
  mongoose.model('ContactMessage', ContactMessageSchema);
