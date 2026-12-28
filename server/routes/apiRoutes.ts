import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import {
  clearSessionCookie,
  requireAuth,
  requireRole,
  sanitizePlainObject,
  setSessionCookie,
  signAuthToken,
  validateAttachmentDataUrl,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { db, getStorageMode, getStorageNote, sanitizeUser } from '../services/dataStore.ts';
import { analyzeComplaintWithAI } from '../services/geminiService.ts';
import {
  computeAreaPerformanceIndex,
  computeResolutionHours,
  generateTrackingId,
  isValidStatusTransition,
  parseReverseGeocodeAddress,
  type ReverseGeocodePayload,
} from '../../src/utils/civicLogic.ts';
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  ISSUE_CATEGORIES,
  type ComplaintPriority,
  type ComplaintStatus,
  type IssueCategory,
} from '../../src/types/civic.ts';

const router = Router();

// Helper to resolve department name safely
async function deptMap(): Promise<Map<string, string>> {
  const depts = await db.findDepartments();
  return new Map(depts.map((d) => [d.id, d.name]));
}

// ----------------- HEALTH & PUBLIC -----------------

router.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'CivicSetu API',
    storage: getStorageMode(),
    storageNote: getStorageNote(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
});

router.get('/public/stats', async (_req: Request, res: Response) => {
  try {
    const [complaints, users, feedback] = await Promise.all([
      db.findComplaints(),
      db.findUsers(),
      db.findFeedback(),
    ]);
    const validComplaints = complaints.filter((c) => c.status !== 'Rejected');
    const resolved = validComplaints.filter((c) => c.status === 'Resolved');
    const active = validComplaints.filter((c) => c.status !== 'Resolved');
    const citizens = users.filter((u) => u.role === 'citizen');
    const resolutionTimes = resolved
      .map((c) => computeResolutionHours(c.createdAt, c.resolvedAt))
      .filter((h) => h > 0);
    const avgResolutionHours =
      resolutionTimes.length > 0
        ? Math.round(
            (resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length) * 10
          ) / 10
        : 0;
    const avgRating =
      feedback.length > 0
        ? feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length
        : 0;
    const satisfactionRate = feedback.length > 0 ? Math.round((avgRating / 5) * 100) : 0;

    res.json({
      totalReports: validComplaints.length,
      issuesResolved: resolved.length,
      activeIssues: active.length,
      participatingCitizens: citizens.length,
      avgResolutionHours,
      satisfactionRate,
    });
  } catch (err) {
    console.error('Public stats error:', err);
    res.status(500).json({ error: 'Unable to load public statistics.' });
  }
});

// Public anonymized map markers (no citizen email/mobile PII)
router.get('/public/map', async (req: Request, res: Response) => {
  try {
    const { category, status, priority, search } = req.query;
    let list = await db.findComplaints();
    list = list.filter((c) => c.status !== 'Rejected');

    if (typeof category === 'string' && category && category !== 'All') {
      list = list.filter((c) => c.category === category);
    }
    if (typeof status === 'string' && status && status !== 'All') {
      list = list.filter((c) => c.status === status);
    }
    if (typeof priority === 'string' && priority && priority !== 'All') {
      list = list.filter((c) => c.priority === priority);
    }
    if (typeof search === 'string' && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.area.toLowerCase().includes(q) ||
          c.complaintId.toLowerCase().includes(q)
      );
    }

    res.json({
      complaints: list.map((c) => ({
        id: c.id,
        complaintId: c.complaintId,
        title: c.title,
        category: c.category,
        status: c.status,
        priority: c.priority,
        location: c.location,
        area: c.area,
        latitude: c.latitude,
        longitude: c.longitude,
        departmentName: c.departmentName,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    });
  } catch (err) {
    console.error('Public map error:', err);
    res.status(500).json({ error: 'Unable to load map issues.' });
  }
});

router.post('/contact', async (req: Request, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const subject = String(body.subject || 'General Inquiry').trim();
    const message = String(body.message || '').trim();

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (message.length < 10) {
      res.status(400).json({ error: 'Please include at least 10 characters in your message.' });
      return;
    }

    const saved = await db.addContactMessage({ name, email, subject, message });
    res.status(201).json({
      message: 'Your inquiry has been received by the CivicSetu support desk.',
      referenceId: saved.id,
    });
  } catch (err) {
    console.error('Contact submission error:', err);
    res.status(500).json({ error: 'Failed to submit contact message.' });
  }
});

// ----------------- AUTHENTICATION -----------------

router.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const mobile = String(body.mobile || '').trim();
    const password = String(body.password || '');
    const city = String(body.city || 'Bhopal').trim();
    const state = String(body.state || 'Madhya Pradesh').trim();

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!/^[+\d\s-]{10,15}$/.test(mobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existingEmail = await db.findUserByIdentifier(email);
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const existingMobile = await db.findUserByIdentifier(mobile);
    if (existingMobile) {
      res.status(409).json({ error: 'An account with this mobile number already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Self-registration always assigns Citizen role; only admins can create/approve staff
    const user = await db.createUser({
      fullName,
      email,
      mobile,
      passwordHash,
      role: 'citizen',
      city,
      state,
      departmentId: null,
      isActive: true,
      isApproved: true,
      notificationsEnabled: true,
    });

    await db.addNotification({
      userId: user.id,
      complaintId: null,
      complaintCode: null,
      title: 'Welcome to CivicSetu',
      message: 'Your citizen account is ready. Report local infrastructure issues and track them live.',
      type: 'success',
    });

    const token = signAuthToken({ userId: user.id, role: user.role, email: user.email });
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to register account. Please try again.' });
  }
});

router.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const identifier = String(body.identifier || body.email || '').trim();
    const password = String(body.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your email or mobile number and password.' });
      return;
    }

    const user = await db.findUserByIdentifier(identifier);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials. Please check and try again.' });
      return;
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid credentials. Please check and try again.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
      return;
    }

    if (user.role === 'staff' && !user.isApproved) {
      res.status(403).json({ error: 'Your department staff account is awaiting administrator approval.' });
      return;
    }

    const dMap = await deptMap();
    const token = signAuthToken({ userId: user.id, role: user.role, email: user.email });
    setSessionCookie(req, res, token);

    res.json({
      token,
      user: sanitizeUser(user, user.departmentId ? dMap.get(user.departmentId) || null : null),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/auth/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  res.json({ message: 'Signed out successfully.' });
});

router.post('/auth/forgot-password', async (req: Request, res: Response) => {
  const body = sanitizePlainObject(req.body);
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  // Always return neutral response to prevent account enumeration
  res.json({
    message:
      'If an account matches that email, a password reset instruction has been queued. (Email delivery requires SMTP configuration in production.)',
  });
});

router.get('/auth/session', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    const hasToken =
      Boolean(authHeader && authHeader.startsWith('Bearer ')) ||
      Boolean(cookies && cookies.civicsetu_session);
    if (!hasToken) {
      res.json({ user: null });
      return;
    }
    // Reuse requireAuth logic cleanly by delegating
    return requireAuth(req as AuthenticatedRequest, res, async () => {
      const authReq = req as AuthenticatedRequest;
      const user = await db.findUserById(authReq.user!.id);
      if (!user) {
        res.json({ user: null });
        return;
      }
      const dMap = await deptMap();
      res.json({
        user: sanitizeUser(user, user.departmentId ? dMap.get(user.departmentId) || null : null),
      });
    });
  } catch {
    res.json({ user: null });
  }
});

router.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await db.findUserById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const dMap = await deptMap();
    res.json({
      user: sanitizeUser(user, user.departmentId ? dMap.get(user.departmentId) || null : null),
    });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

router.patch('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const patch: Record<string, unknown> = {};
    if (typeof body.fullName === 'string' && body.fullName.trim().length >= 2) {
      patch.fullName = body.fullName.trim();
    }
    if (typeof body.city === 'string' && body.city.trim()) {
      patch.city = body.city.trim();
    }
    if (typeof body.state === 'string' && body.state.trim()) {
      patch.state = body.state.trim();
    }
    if (typeof body.notificationsEnabled === 'boolean') {
      patch.notificationsEnabled = body.notificationsEnabled;
    }

    const updated = await db.updateUser(req.user!.id, patch);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const dMap = await deptMap();
    res.json({
      user: sanitizeUser(updated, updated.departmentId ? dMap.get(updated.departmentId) || null : null),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Could not update profile.' });
  }
});

// ----------------- AI CLASSIFICATION -----------------

router.post('/ai/classify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const area = typeof body.area === 'string' ? body.area.trim() : undefined;

    if (!title && description.length < 5) {
      res.status(400).json({ error: 'Provide an issue title or description for AI analysis.' });
      return;
    }

    const existing = await db.findComplaints();
    const classification = await analyzeComplaintWithAI({
      title,
      description,
      area,
      existingComplaints: existing,
    });

    res.json({ classification });
  } catch (err) {
    console.error('AI classify error:', err);
    res.status(500).json({ error: 'Unable to analyze complaint right now.' });
  }
});

router.post(
  '/ai/summarize/:id',
  requireAuth,
  requireRole('admin', 'staff'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const complaint = await db.findComplaintById(req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      const existing = (await db.findComplaints()).filter((c) => c.id !== complaint.id);
      const classification = await analyzeComplaintWithAI({
        title: complaint.title,
        description: complaint.description,
        area: complaint.area,
        existingComplaints: existing,
      });
      await db.updateComplaint(complaint.id, { aiClassification: classification });
      res.json({ classification });
    } catch (err) {
      console.error('AI summarize error:', err);
      res.status(500).json({ error: 'Unable to refresh AI summary.' });
    }
  }
);

// ----------------- COMPLAINTS -----------------

router.post('/complaints', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const category = String(body.category || '') as IssueCategory;
    const location = String(body.location || '').trim();
    const area = String(body.area || '').trim() || 'MP Nagar';
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const priority = (COMPLAINT_PRIORITIES.includes(body.priority as ComplaintPriority)
      ? body.priority
      : 'Medium') as ComplaintPriority;

    if (title.length < 5) {
      res.status(400).json({ error: 'Issue title must be at least 5 characters.' });
      return;
    }
    if (description.length < 15) {
      res.status(400).json({ error: 'Please provide a detailed description (15+ characters).' });
      return;
    }
    if (!ISSUE_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Please choose a valid issue category.' });
      return;
    }
    if (!location) {
      res.status(400).json({ error: 'Please enter or select a street location.' });
      return;
    }
    if (Number.isNaN(latitude) || Number.isNaN(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      res.status(400).json({ error: 'Please provide valid latitude and longitude coordinates.' });
      return;
    }

    const rawImages = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
    const validImages: string[] = [];
    for (const img of rawImages) {
      if (typeof img === 'string' && validateAttachmentDataUrl(img, 'image')) {
        validImages.push(img);
      } else {
        res.status(400).json({ error: 'One or more images failed type or size validation (JPEG/PNG/WebP, max 3MB).' });
        return;
      }
    }

    let validVideo: string | null = null;
    if (body.video) {
      if (typeof body.video === 'string' && validateAttachmentDataUrl(body.video, 'video')) {
        validVideo = body.video;
      } else {
        res.status(400).json({ error: 'Video must be MP4 or WebM under 7MB.' });
        return;
      }
    }

    const existing = await db.findComplaints();
    const aiClassification = await analyzeComplaintWithAI({
      title,
      description,
      area,
      existingComplaints: existing,
    });

    const seq = await db.nextComplaintSequence();
    const trackingId = generateTrackingId(new Date().getFullYear(), seq);

    const created = await db.createComplaint({
      complaintId: trackingId,
      userId: req.user!.id,
      citizenName: req.user!.fullName,
      citizenEmail: req.user!.email,
      title,
      description,
      category,
      departmentId: null,
      departmentName: null,
      assignedStaffId: null,
      assignedStaffName: null,
      location,
      area,
      latitude,
      longitude,
      images: validImages,
      video: validVideo,
      priority,
      status: 'Submitted',
      rejectionReason: null,
      aiClassification,
      resolvedAt: null,
    });

    await db.addHistory({
      complaintId: created.id,
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: 'Complaint submitted',
      fromStatus: null,
      toStatus: 'Submitted',
      note: validImages.length > 0
        ? `Submitted with ${validImages.length} photo attachment(s).`
        : 'Submitted via CivicSetu citizen portal.',
      isInternal: false,
    });

    await db.addNotification({
      userId: req.user!.id,
      complaintId: created.id,
      complaintCode: created.complaintId,
      title: 'Complaint submitted',
      message: `Your report ${created.complaintId} ("${created.title}") has been received and queued for review.`,
      type: 'success',
    });

    // Notify administrators on new/urgent complaints
    const allUsers = await db.findUsers();
    const admins = allUsers.filter((u) => u.role === 'admin' && u.isActive);
    for (const admin of admins) {
      await db.addNotification({
        userId: admin.id,
        complaintId: created.id,
        complaintCode: created.complaintId,
        title: priority === 'Urgent' ? 'Urgent complaint arrived' : 'New complaint submitted',
        message: `${req.user!.fullName} reported ${created.complaintId} in ${area} (${category}).`,
        type: priority === 'Urgent' ? 'urgent' : 'warning',
      });
    }

    res.status(201).json({ complaint: created });
  } catch (err) {
    console.error('Create complaint error:', err);
    res.status(500).json({ error: 'Unable to submit complaint.' });
  }
});

router.get('/complaints', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    let list = await db.findComplaints();
    const user = req.user!;

    // Strict role-based scoping
    if (user.role === 'citizen') {
      list = list.filter((c) => c.userId === user.id);
    } else if (user.role === 'staff') {
      list = list.filter(
        (c) =>
          c.assignedStaffId === user.id ||
          (user.departmentId && c.departmentId === user.departmentId)
      );
    }

    const { status, category, priority, area, search, sortBy, sortDir, page, limit } = req.query;

    if (typeof status === 'string' && status && status !== 'All') {
      list = list.filter((c) => c.status === status);
    }
    if (typeof category === 'string' && category && category !== 'All') {
      list = list.filter((c) => c.category === category);
    }
    if (typeof priority === 'string' && priority && priority !== 'All') {
      list = list.filter((c) => c.priority === priority);
    }
    if (typeof area === 'string' && area && area !== 'All') {
      list = list.filter((c) => c.area.toLowerCase() === area.toLowerCase());
    }
    if (typeof search === 'string' && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.complaintId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.area.toLowerCase().includes(q) ||
          c.citizenName.toLowerCase().includes(q)
      );
    }

    const priorityRank: Record<string, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 };
    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (sortBy === 'priority') {
        return ((priorityRank[a.priority] || 0) - (priorityRank[b.priority] || 0)) * dir;
      }
      if (sortBy === 'status') {
        return a.status.localeCompare(b.status) * dir;
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title) * dir;
      }
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
    });

    const total = list.length;
    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 50));
    const paged = list.slice((pageNum - 1) * pageSize, pageNum * pageSize);

    const feedbackList = await db.findFeedback();
    const fbMap = new Map(feedbackList.map((f) => [f.complaintId, f]));

    res.json({
      complaints: paged.map((c) => ({
        ...c,
        feedback: fbMap.get(c.id) || null,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    console.error('List complaints error:', err);
    res.status(500).json({ error: 'Unable to fetch complaints.' });
  }
});

router.get('/complaints/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const complaint = await db.findComplaintById(req.params.id);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const user = req.user!;
    const isOwner = complaint.userId === user.id;
    const isAssignedStaff =
      user.role === 'staff' &&
      (complaint.assignedStaffId === user.id ||
        (user.departmentId && complaint.departmentId === user.departmentId));

    if (user.role === 'citizen' && !isOwner) {
      res.status(403).json({ error: 'You can only view details of your own complaints.' });
      return;
    }
    if (user.role === 'staff' && !isAssignedStaff) {
      res.status(403).json({ error: 'This complaint is not assigned to your department.' });
      return;
    }

    const includeInternal = user.role === 'admin' || user.role === 'staff';
    const [history, feedback] = await Promise.all([
      db.findHistory(complaint.id, includeInternal),
      db.findFeedbackByComplaint(complaint.id),
    ]);

    res.json({
      complaint: {
        ...complaint,
        history,
        feedback,
      },
    });
  } catch (err) {
    console.error('Get complaint error:', err);
    res.status(500).json({ error: 'Unable to load complaint details.' });
  }
});

router.patch(
  '/complaints/:id/status',
  requireAuth,
  requireRole('admin', 'staff'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const complaint = await db.findComplaintById(req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      const body = sanitizePlainObject(req.body);
      const nextStatus = String(body.status || '') as ComplaintStatus;
      const note = String(body.note || '').trim();
      const rejectionReason = String(body.rejectionReason || '').trim();

      if (!COMPLAINT_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }
      if (!isValidStatusTransition(complaint.status, nextStatus)) {
        res.status(400).json({
          error: `Cannot move complaint directly from ${complaint.status} to ${nextStatus}.`,
        });
        return;
      }
      if (nextStatus === 'Rejected' && !rejectionReason) {
        res.status(400).json({ error: 'A clear reason is required when rejecting a complaint.' });
        return;
      }
      if (
        req.user!.role === 'staff' &&
        complaint.assignedStaffId !== req.user!.id &&
        complaint.departmentId !== req.user!.departmentId
      ) {
        res.status(403).json({ error: 'You can only update complaints assigned to you or your department.' });
        return;
      }

      const patch: Partial<typeof complaint> = {
        status: nextStatus,
        rejectionReason: nextStatus === 'Rejected' ? rejectionReason : null,
        resolvedAt: nextStatus === 'Resolved' ? new Date().toISOString() : complaint.resolvedAt,
      };
      if (nextStatus !== 'Resolved') {
        patch.resolvedAt = null;
      }

      const updated = await db.updateComplaint(complaint.id, patch);

      await db.addHistory({
        complaintId: complaint.id,
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action:
          nextStatus === 'Rejected'
            ? 'Complaint rejected'
            : nextStatus === 'Verified'
              ? 'Complaint verified'
              : nextStatus === 'Resolved'
                ? 'Issue resolved'
                : `Status updated to ${nextStatus}`,
        fromStatus: complaint.status,
        toStatus: nextStatus,
        note: nextStatus === 'Rejected' ? rejectionReason : note || `Updated to ${nextStatus}.`,
        isInternal: false,
      });

      // Notify citizen
      const titleMap: Record<ComplaintStatus, string> = {
        Submitted: 'Complaint submitted',
        'Under Review': 'Complaint under review',
        Verified: 'Complaint verified',
        Assigned: 'Department assigned',
        'In Progress': 'Work started on your issue',
        Resolved: 'Your complaint has been resolved',
        Rejected: 'Complaint rejected',
      };

      await db.addNotification({
        userId: complaint.userId,
        complaintId: complaint.id,
        complaintCode: complaint.complaintId,
        title: titleMap[nextStatus],
        message:
          nextStatus === 'Rejected'
            ? `${complaint.complaintId} was rejected: ${rejectionReason}`
            : nextStatus === 'Resolved'
              ? `${complaint.complaintId} is marked Resolved. Please rate the work and confirm resolution.`
              : `${complaint.complaintId} moved from ${complaint.status} to ${nextStatus}.${note ? ` Note: ${note}` : ''}`,
        type:
          nextStatus === 'Resolved'
            ? 'success'
            : nextStatus === 'Rejected'
              ? 'warning'
              : 'info',
      });

      res.json({ complaint: updated });
    } catch (err) {
      console.error('Status update error:', err);
      res.status(500).json({ error: 'Unable to update complaint status.' });
    }
  }
);

router.patch(
  '/complaints/:id/assign',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const complaint = await db.findComplaintById(req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      const body = sanitizePlainObject(req.body);
      const departmentId = body.departmentId ? String(body.departmentId) : null;
      const assignedStaffId = body.assignedStaffId ? String(body.assignedStaffId) : null;
      const priority = COMPLAINT_PRIORITIES.includes(body.priority as ComplaintPriority)
        ? (body.priority as ComplaintPriority)
        : complaint.priority;
      const note = String(body.note || '').trim();

      let departmentName: string | null = null;
      if (departmentId) {
        const dept = await db.findDepartmentById(departmentId);
        if (!dept) {
          res.status(400).json({ error: 'Selected department does not exist.' });
          return;
        }
        departmentName = dept.name;
      }

      let assignedStaffName: string | null = null;
      if (assignedStaffId) {
        const staff = await db.findUserById(assignedStaffId);
        if (!staff || staff.role !== 'staff') {
          res.status(400).json({ error: 'Selected staff member is invalid.' });
          return;
        }
        assignedStaffName = staff.fullName;
        if (!departmentId && staff.departmentId) {
          const staffDept = await db.findDepartmentById(staff.departmentId);
          departmentName = staffDept?.name || null;
        }
      }

      const shouldAdvanceStatus =
        (departmentId || assignedStaffId) &&
        (complaint.status === 'Submitted' ||
          complaint.status === 'Under Review' ||
          complaint.status === 'Verified');

      const nextStatus: ComplaintStatus = shouldAdvanceStatus ? 'Assigned' : complaint.status;

      const updated = await db.updateComplaint(complaint.id, {
        departmentId,
        departmentName,
        assignedStaffId,
        assignedStaffName,
        priority,
        status: nextStatus,
      });

      await db.addHistory({
        complaintId: complaint.id,
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'Department / staff assigned',
        fromStatus: complaint.status,
        toStatus: nextStatus,
        note:
          note ||
          `Assigned to ${departmentName || 'Unassigned'}${assignedStaffName ? ` (${assignedStaffName})` : ''}.`,
        isInternal: false,
      });

      await db.addNotification({
        userId: complaint.userId,
        complaintId: complaint.id,
        complaintCode: complaint.complaintId,
        title: 'Department assigned',
        message: `${complaint.complaintId} is now assigned to ${departmentName || 'a municipal team'}${assignedStaffName ? ` (${assignedStaffName})` : ''}.`,
        type: 'info',
      });

      if (assignedStaffId) {
        await db.addNotification({
          userId: assignedStaffId,
          complaintId: complaint.id,
          complaintCode: complaint.complaintId,
          title: priority === 'Urgent' ? 'Urgent complaint assigned' : 'New complaint assigned',
          message: `You have been assigned ${complaint.complaintId} in ${complaint.area}.`,
          type: priority === 'Urgent' ? 'urgent' : 'info',
        });
      }

      res.json({ complaint: updated });
    } catch (err) {
      console.error('Assign complaint error:', err);
      res.status(500).json({ error: 'Unable to assign complaint.' });
    }
  }
);

router.post(
  '/complaints/:id/remarks',
  requireAuth,
  requireRole('admin', 'staff'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const complaint = await db.findComplaintById(req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      const body = sanitizePlainObject(req.body);
      const note = String(body.note || '').trim();
      const isInternal = Boolean(body.isInternal);

      if (note.length < 3) {
        res.status(400).json({ error: 'Remark must be at least 3 characters.' });
        return;
      }

      const entry = await db.addHistory({
        complaintId: complaint.id,
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: isInternal ? 'Internal remark added' : 'Official update posted',
        fromStatus: complaint.status,
        toStatus: complaint.status,
        note,
        isInternal,
      });

      if (!isInternal) {
        await db.addNotification({
          userId: complaint.userId,
          complaintId: complaint.id,
          complaintCode: complaint.complaintId,
          title: 'New update on your complaint',
          message: `${req.user!.fullName}: ${note}`,
          type: 'info',
        });
      }

      res.status(201).json({ entry });
    } catch (err) {
      console.error('Add remark error:', err);
      res.status(500).json({ error: 'Unable to add remark.' });
    }
  }
);

router.delete(
  '/complaints/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const deleted = await db.deleteComplaint(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      res.json({ message: 'Complaint deleted.' });
    } catch (err) {
      console.error('Delete complaint error:', err);
      res.status(500).json({ error: 'Unable to delete complaint.' });
    }
  }
);

// ----------------- DEPARTMENTS -----------------

router.get('/departments', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [departments, complaints, users] = await Promise.all([
      db.findDepartments(),
      db.findComplaints(),
      db.findUsers(),
    ]);

    const enriched = departments.map((dept) => {
      const deptComplaints = complaints.filter((c) => c.departmentId === dept.id);
      const resolved = deptComplaints.filter((c) => c.status === 'Resolved');
      const inProgress = deptComplaints.filter(
        (c) => c.status === 'In Progress' || c.status === 'Assigned'
      );
      const pending = deptComplaints.filter(
        (c) =>
          c.status === 'Submitted' ||
          c.status === 'Under Review' ||
          c.status === 'Verified'
      );
      const hrs = resolved
        .map((c) => computeResolutionHours(c.createdAt, c.resolvedAt))
        .filter((h) => h > 0);
      const avgResolutionHours =
        hrs.length > 0
          ? Math.round((hrs.reduce((a, b) => a + b, 0) / hrs.length) * 10) / 10
          : 0;
      const staffCount = users.filter((u) => u.role === 'staff' && u.departmentId === dept.id).length;

      return {
        ...dept,
        staffCount,
        totalComplaints: deptComplaints.length,
        pendingComplaints: pending.length,
        inProgressComplaints: inProgress.length,
        resolvedComplaints: resolved.length,
        avgResolutionHours,
      };
    });

    res.json({ departments: enriched });
  } catch (err) {
    console.error('Departments list error:', err);
    res.status(500).json({ error: 'Unable to load departments.' });
  }
});

router.post(
  '/departments',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = sanitizePlainObject(req.body);
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();
      const email = String(body.email || '').trim();
      const phone = String(body.phone || '').trim();
      const categories = Array.isArray(body.categories)
        ? body.categories.filter((c): c is IssueCategory =>
            ISSUE_CATEGORIES.includes(c as IssueCategory)
          )
        : [];

      if (name.length < 3) {
        res.status(400).json({ error: 'Department name is required.' });
        return;
      }

      const existing = await db.findDepartments();
      const deptCode = `DEPT-${String(existing.length + 1).padStart(3, '0')}`;
      const created = await db.createDepartment({
        departmentId: String(body.departmentId || deptCode).trim(),
        name,
        description: description || 'Municipal civic service unit.',
        email,
        phone,
        categories,
      });

      res.status(201).json({ department: created });
    } catch (err) {
      console.error('Create department error:', err);
      res.status(500).json({ error: 'Unable to create department.' });
    }
  }
);

router.patch(
  '/departments/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = sanitizePlainObject(req.body);
      const patch: Record<string, unknown> = {};
      if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
      if (typeof body.description === 'string') patch.description = body.description.trim();
      if (typeof body.email === 'string') patch.email = body.email.trim();
      if (typeof body.phone === 'string') patch.phone = body.phone.trim();
      if (Array.isArray(body.categories)) {
        patch.categories = body.categories.filter((c): c is IssueCategory =>
          ISSUE_CATEGORIES.includes(c as IssueCategory)
        );
      }

      const updated = await db.updateDepartment(req.params.id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Department not found.' });
        return;
      }
      res.json({ department: updated });
    } catch (err) {
      console.error('Update department error:', err);
      res.status(500).json({ error: 'Unable to update department.' });
    }
  }
);

router.delete(
  '/departments/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ok = await db.deleteDepartment(req.params.id);
      if (!ok) {
        res.status(404).json({ error: 'Department not found.' });
        return;
      }
      res.json({ message: 'Department removed.' });
    } catch (err) {
      console.error('Delete department error:', err);
      res.status(500).json({ error: 'Unable to delete department.' });
    }
  }
);

// ----------------- STAFF MANAGEMENT -----------------

router.get(
  '/users/staff',
  requireAuth,
  requireRole('admin', 'staff'),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const [users, dMap] = await Promise.all([db.findUsers(), deptMap()]);
      const staff = users
        .filter((u) => u.role === 'staff' || u.role === 'admin')
        .map((u) => sanitizeUser(u, u.departmentId ? dMap.get(u.departmentId) || null : null));
      res.json({ staff });
    } catch (err) {
      console.error('Staff list error:', err);
      res.status(500).json({ error: 'Unable to load staff directory.' });
    }
  }
);

router.post(
  '/users/staff',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = sanitizePlainObject(req.body);
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const mobile = String(body.mobile || '').trim();
      const password = String(body.password || '');
      const departmentId = body.departmentId ? String(body.departmentId) : null;

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Staff name is required.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Valid email is required.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }
      const existing = await db.findUserByIdentifier(email);
      if (existing) {
        res.status(409).json({ error: 'A user with this email already exists.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const created = await db.createUser({
        fullName,
        email,
        mobile: mobile || '9880000000',
        passwordHash,
        role: 'staff',
        city: String(body.city || 'Bhopal'),
        state: String(body.state || 'Madhya Pradesh'),
        departmentId,
        isActive: true,
        isApproved: true,
        notificationsEnabled: true,
      });

      const dMap = await deptMap();
      res.status(201).json({
        user: sanitizeUser(created, created.departmentId ? dMap.get(created.departmentId) || null : null),
      });
    } catch (err) {
      console.error('Create staff error:', err);
      res.status(500).json({ error: 'Unable to create staff account.' });
    }
  }
);

router.patch(
  '/users/staff/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = sanitizePlainObject(req.body);
      const patch: Record<string, unknown> = {};
      if (typeof body.departmentId === 'string' || body.departmentId === null) {
        patch.departmentId = body.departmentId;
      }
      if (typeof body.isActive === 'boolean') patch.isActive = body.isActive;
      if (typeof body.isApproved === 'boolean') patch.isApproved = body.isApproved;

      const updated = await db.updateUser(req.params.id, patch);
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const dMap = await deptMap();
      res.json({
        user: sanitizeUser(updated, updated.departmentId ? dMap.get(updated.departmentId) || null : null),
      });
    } catch (err) {
      console.error('Update staff error:', err);
      res.status(500).json({ error: 'Unable to update staff account.' });
    }
  }
);

// ----------------- FEEDBACK -----------------

router.post('/feedback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = sanitizePlainObject(req.body);
    const complaintId = String(body.complaintId || '');
    const rating = Number(body.rating);
    const comment = String(body.comment || '').trim();
    const confirmedResolved = Boolean(body.confirmedResolved);

    const complaint = await db.findComplaintById(complaintId);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.userId !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You can only submit feedback on your own complaint.' });
      return;
    }
    if (complaint.status !== 'Resolved') {
      res.status(400).json({ error: 'Feedback is enabled once the complaint is resolved.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    const existing = await db.findFeedbackByComplaint(complaint.id);
    if (existing) {
      res.status(409).json({ error: 'Feedback has already been submitted for this complaint.' });
      return;
    }

    const fb = await db.addFeedback({
      complaintId: complaint.id,
      complaintCode: complaint.complaintId,
      complaintTitle: complaint.title,
      departmentName: complaint.departmentName,
      userId: req.user!.id,
      userName: req.user!.fullName,
      rating,
      comment,
      confirmedResolved,
    });

    await db.addHistory({
      complaintId: complaint.id,
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: confirmedResolved ? 'Resolution confirmed with feedback' : 'Citizen reported issue still unresolved',
      fromStatus: 'Resolved',
      toStatus: confirmedResolved ? 'Resolved' : 'In Progress',
      note: `Rated ${rating}/5 stars. ${comment}`.trim(),
      isInternal: false,
    });

    if (!confirmedResolved) {
      await db.updateComplaint(complaint.id, { status: 'In Progress', resolvedAt: null });
    }

    res.status(201).json({ feedback: fb });
  } catch (err) {
    console.error('Feedback submit error:', err);
    res.status(500).json({ error: 'Unable to submit feedback.' });
  }
});

router.get('/feedback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    let list = await db.findFeedback();
    if (req.user!.role === 'citizen') {
      list = list.filter((f) => f.userId === req.user!.id);
    }
    res.json({ feedback: list });
  } catch (err) {
    console.error('Feedback list error:', err);
    res.status(500).json({ error: 'Unable to load feedback.' });
  }
});

// ----------------- NOTIFICATIONS -----------------

router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const notifications = await db.findNotificationsForUser(req.user!.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error('Notifications error:', err);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

router.patch('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const count = await db.markAllNotificationsRead(req.user!.id);
    res.json({ updated: count });
  } catch (err) {
    console.error('Mark all read error:', err);
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const note = await db.markNotificationRead(req.params.id, req.user!.id);
    if (!note) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: note });
  } catch (err) {
    console.error('Mark read error:', err);
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

// ----------------- ANALYTICS -----------------

router.get(
  '/analytics/overview',
  requireAuth,
  requireRole('admin', 'staff'),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const [complaints, feedback, users] = await Promise.all([
        db.findComplaints(),
        db.findFeedback(),
        db.findUsers(),
      ]);

      const total = complaints.length;
      const submitted = complaints.filter((c) => c.status === 'Submitted').length;
      const pending = complaints.filter(
        (c) =>
          c.status === 'Submitted' ||
          c.status === 'Under Review' ||
          c.status === 'Verified'
      ).length;
      const inProgress = complaints.filter(
        (c) => c.status === 'Assigned' || c.status === 'In Progress'
      ).length;
      const resolved = complaints.filter((c) => c.status === 'Resolved');
      const rejected = complaints.filter((c) => c.status === 'Rejected').length;
      const urgentOpen = complaints.filter(
        (c) => c.priority === 'Urgent' && c.status !== 'Resolved' && c.status !== 'Rejected'
      ).length;

      const times = resolved
        .map((c) => computeResolutionHours(c.createdAt, c.resolvedAt))
        .filter((h) => h > 0);
      const avgResolutionHours =
        times.length > 0
          ? Math.round((times.reduce((a, b) => a + b, 0) / times.length) * 10) / 10
          : 0;

      const avgRating =
        feedback.length > 0
          ? Math.round(
              (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length) * 10
            ) / 10
          : 0;

      const statusBreakdown = COMPLAINT_STATUSES.map((status) => ({
        status,
        count: complaints.filter((c) => c.status === status).length,
      }));

      res.json({
        overview: {
          totalComplaints: total,
          newComplaints: submitted,
          pendingComplaints: pending,
          inProgressComplaints: inProgress,
          resolvedComplaints: resolved.length,
          rejectedComplaints: rejected,
          urgentOpen,
          avgResolutionHours,
          avgRating,
          feedbackCount: feedback.length,
          citizenCount: users.filter((u) => u.role === 'citizen').length,
          statusBreakdown,
        },
      });
    } catch (err) {
      console.error('Analytics overview error:', err);
      res.status(500).json({ error: 'Unable to load analytics overview.' });
    }
  }
);

router.get(
  '/analytics/categories',
  requireAuth,
  requireRole('admin', 'staff'),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const complaints = await db.findComplaints();
      const categories = ISSUE_CATEGORIES.map((category) => {
        const subset = complaints.filter((c) => c.category === category);
        return {
          category,
          shortName: category.split('/')[0].trim().replace(' and ', ' & '),
          total: subset.length,
          resolved: subset.filter((c) => c.status === 'Resolved').length,
          open: subset.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length,
        };
      }).filter((c) => c.total > 0);
      res.json({ categories });
    } catch (err) {
      console.error('Analytics categories error:', err);
      res.status(500).json({ error: 'Unable to load category analytics.' });
    }
  }
);

router.get(
  '/analytics/departments',
  requireAuth,
  requireRole('admin', 'staff'),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const [departments, complaints] = await Promise.all([
        db.findDepartments(),
        db.findComplaints(),
      ]);
      const data = departments.map((dept) => {
        const subset = complaints.filter((c) => c.departmentId === dept.id);
        const resolved = subset.filter((c) => c.status === 'Resolved');
        const hrs = resolved
          .map((c) => computeResolutionHours(c.createdAt, c.resolvedAt))
          .filter((h) => h > 0);
        const avgResolutionHours =
          hrs.length > 0
            ? Math.round((hrs.reduce((a, b) => a + b, 0) / hrs.length) * 10) / 10
            : 0;
        return {
          departmentId: dept.id,
          name: dept.name,
          shortName: dept.name
            .replace('Electricity and Street Lighting', 'Lighting & Power')
            .replace('Roads and Infrastructure', 'Roads')
            .replace('Sanitation and Sewage', 'Sanitation')
            .replace('Waste Management', 'Waste')
            .replace('Public Works', 'Public Works'),
          total: subset.length,
          resolved: resolved.length,
          pending: subset.length - resolved.length,
          resolutionRate:
            subset.length > 0 ? Math.round((resolved.length / subset.length) * 100) : 0,
          avgResolutionHours,
        };
      });
      res.json({ departments: data });
    } catch (err) {
      console.error('Analytics departments error:', err);
      res.status(500).json({ error: 'Unable to load department analytics.' });
    }
  }
);

router.get(
  '/analytics/trends',
  requireAuth,
  requireRole('admin', 'staff'),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const complaints = await db.findComplaints();
      const now = new Date();
      const months: Array<{ key: string; month: string; reported: number; resolved: number }> = [];

      for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        months.push({ key, month: label, reported: 0, resolved: 0 });
      }

      const monthMap = new Map(months.map((m) => [m.key, m]));
      for (const c of complaints) {
        const cd = new Date(c.createdAt);
        const ck = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}`;
        const bucket = monthMap.get(ck);
        if (bucket) bucket.reported += 1;

        if (c.resolvedAt) {
          const rd = new Date(c.resolvedAt);
          const rk = `${rd.getFullYear()}-${String(rd.getMonth() + 1).padStart(2, '0')}`;
          const rBucket = monthMap.get(rk);
          if (rBucket) rBucket.resolved += 1;
        }
      }

      res.json({ trends: months });
    } catch (err) {
      console.error('Analytics trends error:', err);
      res.status(500).json({ error: 'Unable to load trend analytics.' });
    }
  }
);

router.get(
  '/analytics/areas',
  requireAuth,
  requireRole('admin', 'staff'),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const [complaints, feedback] = await Promise.all([
        db.findComplaints(),
        db.findFeedback(),
      ]);
      const fbByComplaint = new Map(feedback.map((f) => [f.complaintId, f]));

      const grouped = new Map<string, typeof complaints>();
      for (const c of complaints) {
        if (c.status === 'Rejected') continue;
        const area = c.area || 'Central Ward';
        const list = grouped.get(area) || [];
        list.push(c);
        grouped.set(area, list);
      }

      const areas = Array.from(grouped.entries())
        .map(([area, items]) => {
          const resolved = items.filter((i) => i.status === 'Resolved');
          const hrs = resolved
            .map((i) => computeResolutionHours(i.createdAt, i.resolvedAt))
            .filter((h) => h > 0);
          const avgResolutionHours =
            hrs.length > 0 ? hrs.reduce((a, b) => a + b, 0) / hrs.length : 0;

          const ratings = items
            .map((i) => fbByComplaint.get(i.id)?.rating)
            .filter((r): r is number => typeof r === 'number');
          const avgRating =
            ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

          return computeAreaPerformanceIndex({
            area,
            totalComplaints: items.length,
            resolvedComplaints: resolved.length,
            avgResolutionHours,
            avgRating,
            ratingCount: ratings.length,
          });
        })
        .sort((a, b) => b.performanceIndex - a.performanceIndex);

      res.json({ areas });
    } catch (err) {
      console.error('Analytics areas error:', err);
      res.status(500).json({ error: 'Unable to load area performance index.' });
    }
  }
);

// ----------------- GEOCODING -----------------

router.get('/geocode/reverse', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: lat.toFixed(6),
      lon: lng.toFixed(6),
      zoom: '18',
      addressdetails: '1',
    });

    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      method: 'GET',
      headers: {
        'User-Agent': 'CivicSetuMunicipalPortal/1.0',
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      res.json({
        city: '',
        state: '',
        ward: '',
        displayAddress: '',
        suggestions: [],
        source: 'unavailable',
      });
      return;
    }

    const payload = (await response.json()) as ReverseGeocodePayload;
    const parsed = parseReverseGeocodeAddress(payload);
    res.json({
      ...parsed,
      source: 'nominatim',
    });
  } catch (err) {
    console.warn('Reverse geocode lookup skipped:', err instanceof Error ? err.message : err);
    res.json({
      city: '',
      state: '',
      ward: '',
      displayAddress: '',
      suggestions: [],
      source: 'unavailable',
    });
  } finally {
    clearTimeout(timeoutId);
  }
});

export default router;

