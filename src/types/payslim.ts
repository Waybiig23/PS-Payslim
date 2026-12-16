import type { Timestamp } from 'firebase/firestore';

export type AvatarBase =
  | 'cat'
  | 'bear'
  | 'bunny'
  | 'shiba'
  | 'panda'
  | 'owl'
  | 'frog'
  | 'fox';

export type AvatarOutfit =
  | 'sport'
  | 'teacher'
  | 'hero'
  | 'chef'
  | 'hoodie'
  | 'thai';

export type AvatarAccessory =
  | 'none'
  | 'glasses'
  | 'headband'
  | 'crown'
  | 'cap'
  | 'ribbon';

export type AvatarMood = 'happy' | 'determined' | 'cool' | 'sparkle';

export interface AvatarConfig {
  base: AvatarBase;
  skinColor: string;
  outfit: AvatarOutfit;
  accessory: AvatarAccessory;
  mood: AvatarMood;
  bgColor: string;
}

export interface TeacherProfile {
  uid: string;
  displayName: string;
  nickname: string;
  department: string;
  startingWeight: number;
  targetWeight: number;
  currentWeight: number;
  totalLostKg: number;
  totalLostPercent: number;
  xp: number;
  level: number;
  approvedWeeksCount: number;
  reminderEnabled: boolean;
  reminderTime: string;
  avatarConfig: AvatarConfig;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TeacherPrivate {
  uid: string;
  email: string;
  pinHash: string;
  hasPin: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type WeightLogStatus = 'pending' | 'approved' | 'rejected';

export interface WeightLog {
  id: string;
  teacherId: string;
  teacherName: string;
  weekNumber: number;
  recordedDate: string;
  weightKg: number;
  note: string;
  status: WeightLogStatus;
  directorComment: string;
  reviewedBy: string;
  isReviewed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChallengeSettings {
  schoolName: string;
  directorName: string;
  campaignTitle: string;
  currentWeek: number;
  announcement: string;
  rewardFirstPct: number;
  rewardSecondPct: number;
  rewardThirdPct: number;
  isFinalized?: boolean;
  finalizedAtLabel?: string;
  updatedAt?: Timestamp;
}

export interface WeighInRound {
  id: string;
  weekNumber: number;
  title: string;
  weighInDate: string;
  isOpen: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const DEFAULT_CHALLENGE_SETTINGS: Omit<ChallengeSettings, 'updatedAt'> = {
  schoolName: 'โรงเรียนบ้านป่าเสร้า',
  directorName: 'ผอ.กฤษดาพร นทีนันทน์',
  campaignTitle: 'PS Slim (ผอมปั๊บ รับรางวัล)',
  currentWeek: 1,
  announcement:
    'ขอเชิญคณะครูโรงเรียนบ้านป่าเสร้าร่วมดูแลสุขภาพ ชั่งน้ำหนักอย่างต่อเนื่องสม่ำเสมอตั้งแต่สัปดาห์แรกจนถึงสัปดาห์สุดท้าย ผู้ที่ลดน้ำหนักได้ดีที่สุดและต่อเนื่องที่สุด อันดับ 1–3 จะได้รับรางวัลจากท่าน ผอ.กฤษดาพร นทีนันทน์',
  rewardFirstPct: 0,
  rewardSecondPct: 0,
  rewardThirdPct: 0,
  isFinalized: false,
  finalizedAtLabel: '',
};

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  base: 'cat',
  skinColor: '#FDE2C8',
  outfit: 'sport',
  accessory: 'headband',
  mood: 'happy',
  bgColor: '#E9F5F2',
};

export const SCHOOL_LOGO_PATH = `${import.meta.env.BASE_URL}assets/aistudio/74b672b0a0fe6de292eed2faf8773242_86f26cc5.jpeg`;

export const DEPARTMENTS = [
  'บริหารงานทั่วไป / ผู้บริหาร',
  'ปฐมวัย',
  'ภาษาไทย',
  'คณิตศาสตร์',
  'วิทยาศาสตร์และเทคโนโลยี',
  'สังคมศึกษา ศาสนา และวัฒนธรรม',
  'ภาษาต่างประเทศ',
  'สุขศึกษาและพลศึกษา',
  'ศิลปะ / การงานอาชีพ',
  'บุคลากรสนับสนุน',
];

export const AVATAR_BASES: { id: AvatarBase; label: string }[] = [
  { id: 'cat', label: 'น้องแมว' },
  { id: 'bear', label: 'น้องหมี' },
  { id: 'bunny', label: 'น้องกระต่าย' },
  { id: 'shiba', label: 'น้องชิบะ' },
  { id: 'panda', label: 'น้องแพนด้า' },
  { id: 'owl', label: 'น้องฮูก' },
  { id: 'frog', label: 'น้องกบ' },
  { id: 'fox', label: 'น้องจิ้งจอก' },
];

export const AVATAR_OUTFITS: { id: AvatarOutfit; label: string }[] = [
  { id: 'sport', label: 'ชุดกีฬาฟิตเนส' },
  { id: 'teacher', label: 'ชุดคุณครูสุดเนี้ยบ' },
  { id: 'hero', label: 'ชุดฮีโร่สายเบิร์น' },
  { id: 'chef', label: 'เชฟอาหารคลีน' },
  { id: 'hoodie', label: 'ฮู้ดพาสเทล' },
  { id: 'thai', label: 'ชุดผ้าไทยล้านนา' },
];

export const AVATAR_ACCESSORIES: { id: AvatarAccessory; label: string }[] = [
  { id: 'none', label: 'ไม่ใส่' },
  { id: 'headband', label: 'ผ้าคาดหัวกีฬา' },
  { id: 'glasses', label: 'แว่นตาเนิร์ด' },
  { id: 'cap', label: 'หมวกแก๊ป' },
  { id: 'ribbon', label: 'โบว์น่ารัก' },
  { id: 'crown', label: 'มงกุฎแชมป์' },
];

export const AVATAR_MOODS: { id: AvatarMood; label: string }[] = [
  { id: 'happy', label: 'ยิ้มสดใส' },
  { id: 'determined', label: 'มุ่งมั่นตั้งใจ' },
  { id: 'cool', label: 'คูลสุดๆ' },
  { id: 'sparkle', label: 'ตาเป็นประกาย' },
];

export const AVATAR_SKIN_COLORS = [
  '#FDE2C8',
  '#FFF1E6',
  '#FAD2E1',
  '#D8E2DC',
  '#EDE7F6',
  '#FFE5B4',
  '#D7CCC8',
  '#E0F2FE',
];

export const AVATAR_BG_COLORS = [
  '#E9F5F2',
  '#FFF0EB',
  '#F1EDFF',
  '#FEF6DF',
  '#EBF4FF',
  '#FCEBF1',
  '#EEF6E8',
  '#F3F4F6',
];

export function calculateLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const thresholds = [0, 200, 450, 800, 1200, 1700, 2300, 3000, 3800, 4700];
  let level = 1;
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) {
      level = i + 1;
    }
  }
  if (xp >= 4700) {
    level = 10 + Math.floor((xp - 4700) / 1000);
  }

  const titles = [
    'ผู้เริ่มต้นสายคลีน',
    'นักเดินยามเช้า',
    'สายเบิร์นมือใหม่',
    'นักสู้แคลอรี่',
    'จอมพลังป่าเสร้า',
    'ผู้พิชิตตาชั่ง',
    'ไอดอลสุขภาพดี',
    'ยอดครูฟิตแอนด์เฟิร์ม',
    'แชมป์เปี้ยนสุขภาพ',
    'ตำนานผอมปั๊บ รับรางวัล',
  ];
  const title = titles[Math.min(level - 1, titles.length - 1)];

  const currentFloor =
    level <= thresholds.length ? thresholds[level - 1] : 4700 + (level - 10) * 1000;
  const nextCeil =
    level < thresholds.length ? thresholds[level] : 4700 + (level - 9) * 1000;
  const span = Math.max(1, nextCeil - currentFloor);
  const progressPct = Math.min(100, Math.max(0, Math.round(((xp - currentFloor) / span) * 100)));

  return {
    level,
    title,
    currentLevelXp: currentFloor,
    nextLevelXp: nextCeil,
    progressPct,
  };
}

export function computeTeacherStatsFromApprovedLogs(
  startingWeight: number,
  approvedLogs: WeightLog[]
): {
  currentWeight: number;
  totalLostKg: number;
  totalLostPercent: number;
  xp: number;
  level: number;
  approvedWeeksCount: number;
} {
  if (approvedLogs.length === 0) {
    return {
      currentWeight: Number(startingWeight.toFixed(1)),
      totalLostKg: 0,
      totalLostPercent: 0,
      xp: 0,
      level: 1,
      approvedWeeksCount: 0,
    };
  }

  const sorted = [...approvedLogs].sort((a, b) => {
    if (a.weekNumber !== b.weekNumber) return a.weekNumber - b.weekNumber;
    return a.recordedDate.localeCompare(b.recordedDate);
  });

  const latest = sorted[sorted.length - 1];
  const currentWeight = Number(latest.weightKg.toFixed(1));
  const totalLostKg = Number((startingWeight - currentWeight).toFixed(2));
  const totalLostPercent =
    startingWeight > 0 ? Number(((totalLostKg / startingWeight) * 100).toFixed(2)) : 0;

  const uniqueWeeks = new Set(sorted.map((l) => l.weekNumber)).size;
  const checkInXp = sorted.length * 100;
  const weightLossXp = Math.max(0, Math.round(totalLostKg * 150));
  const xp = Math.min(1000000, checkInXp + weightLossXp);
  const { level } = calculateLevelFromXp(xp);

  return {
    currentWeight,
    totalLostKg,
    totalLostPercent,
    xp,
    level: Math.min(99, level),
    approvedWeeksCount: uniqueWeeks,
  };
}

export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest('SHA-256', enc.encode(input));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function clampNum(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export function formatThaiDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [yStr, mStr, dStr] = isoDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(y, m - 1, d);
  const dayName = THAI_DAYS_SHORT[dt.getDay()] ?? '';
  const monthName = THAI_MONTHS_SHORT[m - 1] ?? mStr;
  const buddhistYear = y + 543;
  return `${dayName} ${d} ${monthName} ${buddhistYear}`;
}

/**
 * Ranks teachers by highest percentage lost first, then consistency across weeks
 * (approvedWeeksCount), then absolute kg lost — rewarding teachers who lose the
 * most weight steadily from Week 1 through the final week.
 */
export function sortTeachersForAward(teachers: TeacherProfile[]): TeacherProfile[] {
  return [...teachers].sort((a, b) => {
    if (b.totalLostPercent !== a.totalLostPercent) {
      return b.totalLostPercent - a.totalLostPercent;
    }
    if (b.approvedWeeksCount !== a.approvedWeeksCount) {
      return b.approvedWeeksCount - a.approvedWeeksCount;
    }
    if (b.totalLostKg !== a.totalLostKg) {
      return b.totalLostKg - a.totalLostKg;
    }
    return b.xp - a.xp;
  });
}
