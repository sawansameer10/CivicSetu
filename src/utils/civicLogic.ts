import type {
  AiClassification,
  AreaPerformanceItem,
  ComplaintPriority,
  ComplaintRecord,
  ComplaintStatus,
  IssueCategory,
} from '../types/civic.ts';

export const CATEGORY_DEPARTMENT_MAP: Record<IssueCategory, string> = {
  'Road Damage / Potholes': 'Roads and Infrastructure',
  'Water Supply': 'Water Supply',
  'Sewage and Drainage': 'Sanitation and Sewage',
  'Waste Management': 'Waste Management',
  'Street Lighting': 'Electricity and Street Lighting',
  Electricity: 'Electricity and Street Lighting',
  'Public Infrastructure': 'Public Works',
  Other: 'Other Services',
};

const CATEGORY_KEYWORDS: Array<{ category: IssueCategory; keywords: string[] }> = [
  {
    category: 'Road Damage / Potholes',
    keywords: [
      'pothole',
      'road',
      'asphalt',
      'crack',
      'crater',
      'speed breaker',
      'divider',
      'pavement',
      'highway',
      'tar',
      'bump',
      'resurface',
    ],
  },
  {
    category: 'Water Supply',
    keywords: [
      'water',
      'pipeline',
      'pipe',
      'leak',
      'drinking',
      'supply',
      'tap',
      'tanker',
      'borewell',
      'pressure',
      'contamination',
      'burst',
    ],
  },
  {
    category: 'Sewage and Drainage',
    keywords: [
      'sewage',
      'drain',
      'drainage',
      'gutter',
      'manhole',
      'clog',
      'overflow',
      'stormwater',
      'sewer',
      'waterlog',
      'flooding',
      'stink',
    ],
  },
  {
    category: 'Waste Management',
    keywords: [
      'garbage',
      'trash',
      'waste',
      'dump',
      'bin',
      'litter',
      'rubbish',
      'debris',
      'compost',
      'collection',
      'sanitation',
      'plastic',
    ],
  },
  {
    category: 'Street Lighting',
    keywords: [
      'streetlight',
      'street light',
      'lamp',
      'bulb',
      'dark',
      'unlit',
      'flicker',
      'lighting',
      'led pole',
      'night light',
    ],
  },
  {
    category: 'Electricity',
    keywords: [
      'electricity',
      'electric',
      'transformer',
      'wire',
      'cable',
      'spark',
      'power',
      'outage',
      'short circuit',
      'live wire',
      'voltage',
      'meter',
    ],
  },
  {
    category: 'Public Infrastructure',
    keywords: [
      'park',
      'bench',
      'footpath',
      'sidewalk',
      'bus stop',
      'bridge',
      'railing',
      'toilet',
      'community hall',
      'playground',
      'signage',
      'wall',
    ],
  },
];

const URGENT_KEYWORDS = [
  'urgent',
  'emergency',
  'accident',
  'live wire',
  'sparking',
  'open manhole',
  'collapse',
  'school',
  'hospital',
  'flood',
  'major burst',
  'hazard',
  'dangerous',
  'injured',
];

const HIGH_KEYWORDS = [
  'overflow',
  'no water',
  'blocked',
  'broken',
  'deep',
  'severe',
  'days',
  'week',
  'outage',
  'dark',
  'leak',
];

const SPAM_PATTERNS = [
  /buy now/i,
  /free money/i,
  /click here/i,
  /casino/i,
  /crypto/i,
  /whatsapp\s*\+?\d{8,}/i,
  /^(test|asdf|qwerty|hello|hi|abc)+$/i,
  /(.)\1{6,}/,
];

export function generateTrackingId(year: number, sequence: number): string {
  const padded = String(Math.max(1, sequence)).padStart(4, '0');
  return `CS-${year}-${padded}`;
}

export function isValidStatusTransition(
  from: ComplaintStatus,
  to: ComplaintStatus
): boolean {
  if (from === to) return true;
  if (to === 'Rejected') {
    return from !== 'Resolved';
  }
  if (from === 'Rejected') {
    return to === 'Under Review';
  }
  const order: ComplaintStatus[] = [
    'Submitted',
    'Under Review',
    'Verified',
    'Assigned',
    'In Progress',
    'Resolved',
  ];
  const fromIdx = order.indexOf(from);
  const toIdx = order.indexOf(to);
  if (fromIdx === -1 || toIdx === -1) return false;
  // Allow moving forward smoothly or reopening from Resolved back to In Progress
  if (from === 'Resolved' && to === 'In Progress') return true;
  return toIdx >= fromIdx;
}

export function calculateTokenSimilarity(a: string, b: string): number {
  const tokenize = (input: string) =>
    new Set(
      input
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
    );
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function classifyComplaintRuleBased(
  title: string,
  description: string,
  existingComplaints: Array<{
    complaintId: string;
    title: string;
    description: string;
    area?: string;
    status?: ComplaintStatus;
  }> = [],
  area?: string
): AiClassification {
  const combined = `${title} ${description}`.toLowerCase();
  const trimmedDesc = description.trim();

  let bestCategory: IssueCategory = 'Other';
  let bestScore = 0;

  for (const entry of CATEGORY_KEYWORDS) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (combined.includes(kw)) {
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = entry.category;
    }
  }

  let suggestedPriority: ComplaintPriority = 'Medium';
  if (URGENT_KEYWORDS.some((kw) => combined.includes(kw))) {
    suggestedPriority = 'Urgent';
  } else if (HIGH_KEYWORDS.some((kw) => combined.includes(kw))) {
    suggestedPriority = 'High';
  } else if (combined.includes('minor') || combined.includes('small')) {
    suggestedPriority = 'Low';
  }

  // Spam / irrelevant heuristic check (never auto-rejects; flags for staff review)
  let spamLikelihood: 'low' | 'medium' | 'high' = 'low';
  let spamReason = 'Looks like a genuine civic infrastructure report.';

  if (SPAM_PATTERNS.some((re) => re.test(title) || re.test(trimmedDesc))) {
    spamLikelihood = 'high';
    spamReason =
      'Contains promotional language, repeated characters, or placeholder test text.';
  } else if (trimmedDesc.length < 18) {
    spamLikelihood = 'medium';
    spamReason =
      'Very short description — staff may request more location or issue context.';
  }

  // Duplicate detection against open complaints
  const duplicateCandidateIds: string[] = [];
  for (const item of existingComplaints) {
    if (item.status === 'Rejected') continue;
    const sim = calculateTokenSimilarity(
      `${title} ${description}`,
      `${item.title} ${item.description}`
    );
    const sameArea =
      area && item.area && item.area.toLowerCase() === area.toLowerCase();
    if (sim >= 0.42 || (sameArea && sim >= 0.28)) {
      duplicateCandidateIds.push(item.complaintId);
    }
  }

  const suggestedDepartment = CATEGORY_DEPARTMENT_MAP[bestCategory];
  const confidence =
    bestScore >= 3 ? 0.91 : bestScore === 2 ? 0.82 : bestScore === 1 ? 0.72 : 0.55;

  const summary =
    trimmedDesc.length > 130
      ? `${trimmedDesc.slice(0, 127).trim()}...`
      : trimmedDesc || title;

  return {
    suggestedCategory: bestCategory,
    suggestedDepartment,
    suggestedPriority,
    spamLikelihood,
    spamReason,
    duplicateWarning: duplicateCandidateIds.length > 0,
    duplicateCandidateIds: duplicateCandidateIds.slice(0, 3),
    summary: `[${suggestedPriority}] ${bestCategory} report routed to ${suggestedDepartment}. ${summary}`,
    confidence,
    source: 'rule-based',
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Area Performance Index (0–100 scale):
 *   50% Resolution Rate (% of complaints resolved)
 *   25% Resolution Speed Score (100 at <= 12 hrs, tapering linearly to 0 at >= 168 hrs / 7 days)
 *   25% Citizen Feedback Score (average 1–5 rating normalized to 0–100; neutral 70 if no ratings yet)
 */
export function computeAreaPerformanceIndex(input: {
  area: string;
  totalComplaints: number;
  resolvedComplaints: number;
  avgResolutionHours: number;
  avgRating: number;
  ratingCount: number;
}): AreaPerformanceItem {
  const {
    area,
    totalComplaints,
    resolvedComplaints,
    avgResolutionHours,
    avgRating,
    ratingCount,
  } = input;

  const resolutionRate =
    totalComplaints > 0
      ? Math.round((resolvedComplaints / totalComplaints) * 100)
      : 0;

  const speedScore =
    resolvedComplaints === 0
      ? 50
      : Math.max(
          0,
          Math.min(100, Math.round(100 - ((avgResolutionHours - 12) / 156) * 100))
        );

  const feedbackScore =
    ratingCount > 0 ? Math.round(((avgRating - 1) / 4) * 100) : 70;

  const performanceIndex =
    totalComplaints === 0
      ? 0
      : Math.round(resolutionRate * 0.5 + speedScore * 0.25 + feedbackScore * 0.25);

  const grade: 'A' | 'B' | 'C' | 'D' =
    performanceIndex >= 80
      ? 'A'
      : performanceIndex >= 65
        ? 'B'
        : performanceIndex >= 50
          ? 'C'
          : 'D';

  return {
    area,
    totalComplaints,
    resolvedComplaints,
    pendingComplaints: Math.max(0, totalComplaints - resolvedComplaints),
    resolutionRate,
    avgResolutionHours: Math.round(avgResolutionHours * 10) / 10,
    avgRating: Math.round(avgRating * 10) / 10,
    ratingCount,
    speedScore,
    feedbackScore,
    performanceIndex,
    grade,
  };
}

export function computeResolutionHours(
  createdAt: string,
  resolvedAt?: string | null
): number {
  if (!resolvedAt) return 0;
  const start = new Date(createdAt).getTime();
  const end = new Date(resolvedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return (end - start) / (1000 * 60 * 60);
}

export function getMarkerColor(complaint: Pick<ComplaintRecord, 'status' | 'priority'>): string {
  if (complaint.status === 'Resolved') return '#21976B'; // Green
  if (complaint.status === 'Rejected') return '#718096'; // Muted slate
  if (complaint.priority === 'Urgent') return '#DC5353'; // Red
  if (complaint.status === 'In Progress' || complaint.status === 'Assigned') {
    return '#2563EB'; // Blue
  }
  return '#F2A93B'; // Orange/Amber (Pending)
}

export function getStatusTextClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-[#21976B] dark:text-[#6ee7b7]';
    case 'In Progress':
    case 'Assigned':
      return 'text-[#1D4ED8] dark:text-[#93D5FF]';
    case 'Verified':
      return 'text-[#4f46e5] dark:text-[#a5b4fc]';
    case 'Under Review':
    case 'Submitted':
      return 'text-[#B45309] dark:text-[#FCD96B]';
    case 'Rejected':
      return 'text-[#DC5353] dark:text-[#FFA3A3]';
    default:
      return 'text-[#64748b] dark:text-[#cbd5e1]';
  }
}

export function getPriorityTextClass(priority: ComplaintPriority): string {
  switch (priority) {
    case 'Urgent':
      return 'text-[#DC5353] dark:text-[#FFA3A3] font-semibold';
    case 'High':
      return 'text-[#B45309] dark:text-[#FCD96B] font-semibold';
    case 'Medium':
      return 'text-[#0f172a] dark:text-[#e0e7ff] font-medium';
    case 'Low':
      return 'text-[#64748b] dark:text-[#94a3b8]';
    default:
      return 'text-[#64748b] dark:text-[#94a3b8]';
  }
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const now = Date.now();
  const diffMin = Math.floor((now - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatFullDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface ReverseGeocodeAddress {
  road?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  residential?: string;
  hamlet?: string;
  locality?: string;
  ward?: string;
  village?: string;
  town?: string;
  municipality?: string;
  city?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country?: string;
}

export interface ReverseGeocodePayload {
  name?: string;
  display_name?: string;
  address?: ReverseGeocodeAddress;
}

export interface ReverseGeocodeResult {
  city: string;
  state: string;
  ward: string;
  displayAddress: string;
  suggestions: string[];
}

export const KNOWN_CITY_WARDS: Record<string, string[]> = {
  bhopal: [
    'MP Nagar',
    'Arera Colony',
    'New Market',
    'Kolar Road',
    'Shahpura',
    'Bairagarh',
    'Habibganj',
    'TT Nagar',
    'BHEL',
  ],
  sasaram: [
    'Gaurakshani',
    'Dharmshala Road',
    'Station Road',
    'Civil Lines',
    'Kuraich',
    'Fazalganj',
    'Muradabad',
    'Takia',
    'Model Colony',
    'Company Sarai',
    'Sherganj',
  ],
  patna: [
    'Kankarbagh',
    'Boring Road',
    'Bailey Road',
    'Rajendra Nagar',
    'Patliputra',
    'Danapur',
    'Kadamkuan',
    'Fraser Road',
    'Gardanibagh',
  ],
  indore: [
    'Vijay Nagar',
    'Palasia',
    'Rajwada',
    'Bhawarkua',
    'Rau',
    'Annapurna',
    'Sudama Nagar',
  ],
  delhi: [
    'Connaught Place',
    'Karol Bagh',
    'Rohini',
    'Dwarka',
    'Saket',
    'Lajpat Nagar',
    'Vasant Kunj',
    'Janakpuri',
  ],
  mumbai: [
    'Andheri',
    'Bandra',
    'Dadar',
    'Colaba',
    'Powai',
    'Borivali',
    'Malad',
    'Kurla',
  ],
  bengaluru: [
    'Indiranagar',
    'Koramangala',
    'Whitefield',
    'Jayanagar',
    'HSR Layout',
    'Malleshwaram',
    'BTM Layout',
    'Hebbal',
  ],
};

function cleanLocationPart(value?: string): string {
  return (value || '').trim().replace(/\s+/g, ' ');
}

function pushUniqueSuggestion(list: string[], seen: Set<string>, raw?: string): void {
  const value = cleanLocationPart(raw);
  if (!value || value.length > 64) return;
  const key = value.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  list.push(value);
}

function findCityWardSupplement(candidates: string[]): string[] {
  for (const raw of candidates) {
    const lower = cleanLocationPart(raw).toLowerCase();
    if (!lower) continue;
    if (lower.includes('new delhi') || lower === 'delhi') return KNOWN_CITY_WARDS.delhi;
    if (lower.includes('bangalore')) return KNOWN_CITY_WARDS.bengaluru;
    for (const [cityKey, wards] of Object.entries(KNOWN_CITY_WARDS)) {
      if (lower === cityKey || lower.includes(cityKey)) {
        return wards;
      }
    }
  }
  return [];
}

export function parseReverseGeocodeAddress(payload: ReverseGeocodePayload): ReverseGeocodeResult {
  const addr = payload.address || {};
  const city =
    cleanLocationPart(addr.city) ||
    cleanLocationPart(addr.town) ||
    cleanLocationPart(addr.municipality) ||
    cleanLocationPart(addr.village) ||
    cleanLocationPart(addr.county).replace(/\s+district$/i, '') ||
    cleanLocationPart(addr.state_district).replace(/\s+district$/i, '');

  const state = cleanLocationPart(addr.state);

  const wardCandidates = [
    addr.suburb,
    addr.neighbourhood,
    addr.quarter,
    addr.residential,
    addr.hamlet,
    addr.locality,
    addr.ward,
    addr.city_district,
  ];

  const cleanedWardCandidates = wardCandidates.map(cleanLocationPart).filter(Boolean);
  const cityLower = city.toLowerCase();

  const primaryWard =
    cleanedWardCandidates.find((w) => w.toLowerCase() !== cityLower) ||
    cleanLocationPart(addr.village) ||
    cleanLocationPart(addr.road) ||
    cleanedWardCandidates[0] ||
    city;

  const suggestions: string[] = [];
  const seen = new Set<string>();

  for (const item of [
    ...cleanedWardCandidates.filter((w) => w.toLowerCase() !== cityLower),
    addr.road,
    addr.village,
    addr.town,
    addr.municipality,
    city,
  ]) {
    pushUniqueSuggestion(suggestions, seen, item);
  }

  const supplementWards = findCityWardSupplement([
    city,
    addr.city || '',
    addr.town || '',
    addr.municipality || '',
    addr.county || '',
  ]);

  for (const w of supplementWards) {
    pushUniqueSuggestion(suggestions, seen, w);
  }

  const stateDistrict = cleanLocationPart(addr.state_district).replace(/\s+district$/i, '');
  const addressParts: string[] = [];
  const addressSeen = new Set<string>();
  for (const part of [
    cleanLocationPart(addr.road) || cleanLocationPart(payload.name),
    primaryWard.toLowerCase() !== cityLower ? primaryWard : '',
    city,
    stateDistrict.toLowerCase() !== cityLower ? stateDistrict : '',
    state,
  ]) {
    if (!part) continue;
    const key = part.toLowerCase();
    if (addressSeen.has(key)) continue;
    addressSeen.add(key);
    addressParts.push(part);
  }

  const displayAddress =
    addressParts.join(', ') || cleanLocationPart(payload.display_name).slice(0, 140);

  return {
    city,
    state,
    ward: primaryWard,
    displayAddress,
    suggestions,
  };
}

