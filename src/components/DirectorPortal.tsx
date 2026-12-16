import React, { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Award,
  CalendarDays,
  Check,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampNum,
  computeTeacherStatsFromApprovedLogs,
  formatThaiDate,
  getTodayIsoDate,
  sanitizeStr,
  SCHOOL_LOGO_PATH,
  sha256Hex,
  type ChallengeSettings,
  type TeacherProfile,
  type WeighInRound,
  type WeightLog,
} from '../types/payslim';
import { AvatarCharacter } from './AvatarCharacter';

const DIRECTOR_CODE_SHA256 =
  'fae6a1ec0c86b2c5849b87a2ee82ecf272b610eb90dd953c3dbe2a643f94b186';

interface DirectorPortalProps {
  user: User;
  teachers: TeacherProfile[];
  settings: ChallengeSettings;
  rounds: WeighInRound[];
  unlocked: boolean;
  onUnlocked: () => void;
  onLock: () => void;
  onNotify: (msg: string) => void;
}

export const DirectorPortal: React.FC<DirectorPortalProps> = ({
  user,
  teachers,
  settings,
  rounds,
  unlocked,
  onUnlocked,
  onLock,
  onNotify,
}) => {
  const [passcode, setPasscode] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [pendingLogs, setPendingLogs] = useState<WeightLog[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Campaign settings form
  const [currentWeek, setCurrentWeek] = useState(String(settings.currentWeek));
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [reward1, setReward1] = useState(String(settings.rewardFirstPct));
  const [reward2, setReward2] = useState(String(settings.rewardSecondPct));
  const [reward3, setReward3] = useState(String(settings.rewardThirdPct));
  const [savingSettings, setSavingSettings] = useState(false);

  // Starting weight adjustment
  const [editTeacherId, setEditTeacherId] = useState('');
  const [editStartKg, setEditStartKg] = useState('');
  const [savingStartKg, setSavingStartKg] = useState(false);

  // Weigh-in round creation & editing state
  const suggestedNextWeek =
    rounds.length > 0
      ? Math.min(52, Math.max(...rounds.map((r) => r.weekNumber)) + 1)
      : 1;
  const [newRoundWeek, setNewRoundWeek] = useState(String(suggestedNextWeek));
  const [newRoundDate, setNewRoundDate] = useState(getTodayIsoDate());
  const [newRoundTitle, setNewRoundTitle] = useState('');
  const [newRoundOpen, setNewRoundOpen] = useState(true);
  const [savingRound, setSavingRound] = useState(false);
  const [roundFormError, setRoundFormError] = useState('');

  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [editRoundDate, setEditRoundDate] = useState('');
  const [editRoundTitle, setEditRoundTitle] = useState('');
  const [confirmDeleteRoundId, setConfirmDeleteRoundId] = useState<string | null>(null);
  const [busyRoundId, setBusyRoundId] = useState<string | null>(null);

  useEffect(() => {
    setNewRoundWeek(String(suggestedNextWeek));
  }, [suggestedNextWeek]);

  useEffect(() => {
    setCurrentWeek(String(settings.currentWeek));
    setAnnouncement(settings.announcement);
    setReward1(String(settings.rewardFirstPct));
    setReward2(String(settings.rewardSecondPct));
    setReward3(String(settings.rewardThirdPct));
  }, [settings]);

  // Listen to pending logs only after Director Gate is unlocked
  useEffect(() => {
    if (!unlocked) return;
    const q = query(
      collection(db, 'weightLogs'),
      where('status', '==', 'pending'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: WeightLog[] = [];
        snap.forEach((d) => rows.push(d.data() as WeightLog));
        rows.sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
        setPendingLogs(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'weightLogs');
      }
    );
    return unsub;
  }, [unlocked]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    const trimmed = passcode.trim();
    if (!trimmed) return;

    setUnlocking(true);
    try {
      const hash = await sha256Hex(trimmed);
      if (hash !== DIRECTOR_CODE_SHA256) {
        setUnlockError('รหัสไม่ถูกต้อง — หน้านี้สงวนไว้สำหรับท่านผู้อำนวยการและแอดมินเท่านั้น');
        setUnlocking(false);
        return;
      }

      const adminRef = doc(db, 'admins', user.uid);
      const existingAdmin = await getDoc(adminRef);
      if (!existingAdmin.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          role: 'director',
          passcodeHash: hash,
          grantedAt: serverTimestamp(),
        });
      }
      setPasscode('');
      onUnlocked();
      onNotify('เข้าสู่ระบบผู้บริหารและแอดมินสำเร็จ');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${user.uid}`);
    } finally {
      setUnlocking(false);
    }
  };

  const handleReviewLog = async (log: WeightLog, decision: 'approved' | 'rejected') => {
    setProcessingId(log.id);
    try {
      const teacher = teachers.find((t) => t.uid === log.teacherId);
      const comment = sanitizeStr(comments[log.id] || '', 240);

      // Fetch all already-approved logs for this teacher to compute accurate stats
      const approvedSnap = await getDocs(
        query(
          collection(db, 'weightLogs'),
          where('teacherId', '==', log.teacherId),
          where('status', '==', 'approved'),
          limit(100)
        )
      );

      const approvedForTeacher: WeightLog[] = [];
      approvedSnap.forEach((d) => approvedForTeacher.push(d.data() as WeightLog));
      if (decision === 'approved') {
        approvedForTeacher.push({ ...log, status: 'approved' });
      }

      const batch = writeBatch(db);
      const logRef = doc(db, 'weightLogs', log.id);
      batch.update(logRef, {
        status: decision,
        directorComment: comment,
        reviewedBy: user.uid,
        isReviewed: true,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved' && teacher) {
        const nextStats = computeTeacherStatsFromApprovedLogs(
          teacher.startingWeight,
          approvedForTeacher
        );
        const teacherRef = doc(db, 'teachers', teacher.uid);
        batch.update(teacherRef, {
          currentWeight: nextStats.currentWeight,
          totalLostKg: nextStats.totalLostKg,
          totalLostPercent: nextStats.totalLostPercent,
          xp: nextStats.xp,
          level: nextStats.level,
          approvedWeeksCount: nextStats.approvedWeeksCount,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      onNotify(
        decision === 'approved'
          ? `ยืนยันน้ำหนักของ ${log.teacherName} (${log.weightKg} กก.) เรียบร้อย!`
          : `ส่งกลับบันทึกของ ${log.teacherName} แล้ว`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `weightLogs/${log.id}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const ref = doc(db, 'settings', 'challenge');
      await setDoc(ref, {
        schoolName: 'โรงเรียนบ้านป่าเสร้า',
        directorName: 'ผอ.กฤษดาพร นทีนันทน์',
        campaignTitle: 'PS PaySlim (ผอมปั๊บ รับเงินเพิ่ม)',
        currentWeek: clampNum(Math.round(Number(currentWeek)), 1, 52),
        announcement: sanitizeStr(announcement, 400),
        rewardFirstPct: Number(clampNum(parseFloat(reward1), 0, 20).toFixed(2)),
        rewardSecondPct: Number(clampNum(parseFloat(reward2), 0, 20).toFixed(2)),
        rewardThirdPct: Number(clampNum(parseFloat(reward3), 0, 20).toFixed(2)),
        updatedAt: serverTimestamp(),
      });
      onNotify('อัปเดตประกาศและรางวัลจากท่าน ผอ. เรียบร้อยแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/challenge');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAdjustStartingWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetTeacher = teachers.find((t) => t.uid === editTeacherId);
    if (!targetTeacher) return;
    const newStart = Number(clampNum(parseFloat(editStartKg), 30, 250).toFixed(1));
    setSavingStartKg(true);
    try {
      const approvedSnap = await getDocs(
        query(
          collection(db, 'weightLogs'),
          where('teacherId', '==', targetTeacher.uid),
          where('status', '==', 'approved'),
          limit(100)
        )
      );
      const approvedList: WeightLog[] = [];
      approvedSnap.forEach((d) => approvedList.push(d.data() as WeightLog));
      const nextStats = computeTeacherStatsFromApprovedLogs(newStart, approvedList);

      const batch = writeBatch(db);
      batch.update(doc(db, 'teachers', targetTeacher.uid), {
        startingWeight: newStart,
        currentWeight: nextStats.currentWeight,
        totalLostKg: nextStats.totalLostKg,
        totalLostPercent: nextStats.totalLostPercent,
        xp: nextStats.xp,
        level: nextStats.level,
        approvedWeeksCount: nextStats.approvedWeeksCount,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setEditStartKg('');
      onNotify(`ปรับแก้น้ำหนักตั้งต้นของ ${targetTeacher.displayName} เป็น ${newStart} กก. แล้ว`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teachers/${targetTeacher.uid}`);
    } finally {
      setSavingStartKg(false);
    }
  };

  const handleCreateRound = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoundFormError('');
    const wk = clampNum(Math.round(Number(newRoundWeek)), 1, 52);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newRoundDate)) {
      setRoundFormError('กรุณาเลือกวันที่ชั่งน้ำหนักให้ถูกต้อง');
      return;
    }
    const roundId = `week_${wk}`;
    if (rounds.some((r) => r.id === roundId)) {
      setRoundFormError(
        `สัปดาห์ที่ ${wk} ถูกสร้างไว้แล้ว สามารถกดแก้ไขวันที่หรือเปิด/ปิดรอบได้จากรายการด้านล่างครับ`
      );
      return;
    }

    setSavingRound(true);
    try {
      const batch = writeBatch(db);
      const roundRef = doc(db, 'weighInRounds', roundId);
      batch.set(roundRef, {
        id: roundId,
        weekNumber: wk,
        title: sanitizeStr(newRoundTitle, 80),
        weighInDate: newRoundDate,
        isOpen: newRoundOpen,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const settingsRef = doc(db, 'settings', 'challenge');
      batch.set(settingsRef, {
        schoolName: 'โรงเรียนบ้านป่าเสร้า',
        directorName: 'ผอ.กฤษดาพร นทีนันทน์',
        campaignTitle: 'PS PaySlim (ผอมปั๊บ รับเงินเพิ่ม)',
        currentWeek: wk,
        announcement: sanitizeStr(settings.announcement, 400),
        rewardFirstPct: Number(clampNum(settings.rewardFirstPct, 0, 20).toFixed(2)),
        rewardSecondPct: Number(clampNum(settings.rewardSecondPct, 0, 20).toFixed(2)),
        rewardThirdPct: Number(clampNum(settings.rewardThirdPct, 0, 20).toFixed(2)),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setNewRoundTitle('');
      onNotify(
        `สร้างรอบชั่งน้ำหนักสัปดาห์ที่ ${wk} (${formatThaiDate(newRoundDate)}) เรียบร้อยแล้ว`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `weighInRounds/${roundId}`);
    } finally {
      setSavingRound(false);
    }
  };

  const handleToggleRoundOpen = async (round: WeighInRound) => {
    setBusyRoundId(round.id);
    try {
      await updateDoc(doc(db, 'weighInRounds', round.id), {
        isOpen: !round.isOpen,
        updatedAt: serverTimestamp(),
      });
      onNotify(
        !round.isOpen
          ? `เปิดรับบันทึกน้ำหนักสัปดาห์ที่ ${round.weekNumber} แล้ว`
          : `ปิดรับบันทึกน้ำหนักสัปดาห์ที่ ${round.weekNumber} แล้ว`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `weighInRounds/${round.id}`);
    } finally {
      setBusyRoundId(null);
    }
  };

  const handleSaveRoundEdit = async (round: WeighInRound) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editRoundDate)) return;
    setBusyRoundId(round.id);
    try {
      await updateDoc(doc(db, 'weighInRounds', round.id), {
        weighInDate: editRoundDate,
        title: sanitizeStr(editRoundTitle, 80),
        updatedAt: serverTimestamp(),
      });
      setEditingRoundId(null);
      onNotify(`อัปเดตวันชั่งน้ำหนักสัปดาห์ที่ ${round.weekNumber} เรียบร้อยแล้ว`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `weighInRounds/${round.id}`);
    } finally {
      setBusyRoundId(null);
    }
  };

  const handleDeleteRound = async (round: WeighInRound) => {
    setBusyRoundId(round.id);
    try {
      await deleteDoc(doc(db, 'weighInRounds', round.id));
      setConfirmDeleteRoundId(null);
      onNotify(`ลบรอบชั่งน้ำหนักสัปดาห์ที่ ${round.weekNumber} แล้ว`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `weighInRounds/${round.id}`);
    } finally {
      setBusyRoundId(null);
    }
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="bg-white border border-[#E9E4EE] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 text-center">
          <div className="w-16 h-16 rounded-3xl bg-[#FEF6DF] border border-[#F3DFAA] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7 text-[#8F6008]" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-[#1E1B2E]">หน้าผู้อำนวยการ และแอดมิน</h2>
            <p className="text-xs text-[#6B647E] leading-relaxed">
              สงวนสิทธิ์เฉพาะ <strong className="text-[#1E1B2E]">ผอ.กฤษดาพร นทีนันทน์</strong>{' '}
              และแอดมินผู้ดูแลระบบ เพื่อตรวจสอบและยืนยันผลการชั่งน้ำหนักของคณะครู
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                รหัสผ่านเข้าหน้าผู้อำนวยการ
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7E7691] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="กรอกรหัสผู้อำนวยการ"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#D99B26]"
                />
              </div>
            </div>

            {unlockError && (
              <div className="p-3 rounded-xl bg-[#FFF0EB] border border-[#F7C5B8] text-xs text-[#9D2745]">
                {unlockError}
              </div>
            )}

            <button
              type="submit"
              disabled={unlocking || !passcode.trim()}
              className="w-full min-h-[48px] rounded-2xl bg-[#1E1B2E] hover:bg-[#332E4D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {unlocking ? 'กำลังตรวจสอบสิทธิ์...' : 'ยืนยันรหัสเข้าหน้าผู้อำนวยการ'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#FEF6DF] via-[#FFF9EC] to-[#F1EDFF] border border-[#EFE2B8] rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={SCHOOL_LOGO_PATH}
            alt="ตราโรงเรียนบ้านป่าเสร้า"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-2xl object-cover bg-white border border-[#E9E4EE] p-0.5 shrink-0"
          />
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8F6008]">
              <ShieldCheck className="w-4 h-4" />
              <span>ห้องทำงานท่านผู้อำนวยการ · ผอ.กฤษดาพร นทีนันทน์</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E1B2E] mt-0.5">
              ตรวจสอบและยืนยันผลการชั่งน้ำหนักคณะครู
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onLock}
          className="px-4 py-2 rounded-xl bg-white border border-[#DFD8E8] text-xs font-semibold text-[#4B4460] hover:bg-[#F8F5FA] min-h-[42px] whitespace-nowrap self-start sm:self-auto"
        >
          ล็อกหน้าผู้อำนวยการ
        </button>
      </div>

      {/* Director Weigh-in Schedule Manager */}
      <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E6F7F0] text-[#0F6A4B] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
                กำหนดรอบวันชั่งน้ำหนักแต่ละสัปดาห์ (ผอ. กำหนดก่อนเริ่มชั่ง)
              </h3>
              <p className="text-xs text-[#6B647E]">
                คุณครูจะส่งน้ำหนักได้เฉพาะสัปดาห์ที่ ผอ. กดสร้างและเปิดรับแล้วเท่านั้น (ไม่จำเป็นต้องตรงวันจันทร์–ศุกร์ และข้ามสัปดาห์ที่งดชั่งได้)
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-[#0F6A4B] shrink-0 tabular-nums">
            สร้างแล้ว {rounds.length} รอบ
          </span>
        </div>

        {/* Create New Round Form */}
        <form
          onSubmit={handleCreateRound}
          className="p-4 sm:p-5 rounded-2xl bg-[#FBF9F7] border border-[#EAE2EE] space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                สัปดาห์ที่
              </label>
              <input
                type="number"
                min={1}
                max={52}
                required
                value={newRoundWeek}
                onChange={(e) => setNewRoundWeek(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E2DCEB] text-sm font-mono font-bold tabular-nums"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                วันที่ชั่งน้ำหนัก
              </label>
              <input
                type="date"
                required
                value={newRoundDate}
                onChange={(e) => setNewRoundDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E2DCEB] text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                หมายเหตุรอบชั่ง (ไม่บังคับ)
              </label>
              <input
                type="text"
                maxLength={80}
                value={newRoundTitle}
                onChange={(e) => setNewRoundTitle(e.target.value)}
                placeholder="เช่น ชั่งเช้าหน้าห้อง ผอ. / ชั่งหลังเลิกเรียน"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2DCEB] text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#4B4460]">
              <input
                type="checkbox"
                checked={newRoundOpen}
                onChange={(e) => setNewRoundOpen(e.target.checked)}
                className="w-4 h-4 accent-[#14967F]"
              />
              <span>เปิดให้คุณครูบันทึกน้ำหนักรอบนี้ทันทีหลังสร้าง</span>
            </label>

            <button
              type="submit"
              disabled={savingRound}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#14967F] hover:bg-[#0F7B68] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {savingRound
                  ? 'กำลังสร้างรอบ...'
                  : `สร้างสัปดาห์ที่ ${newRoundWeek || '?'} (${formatThaiDate(newRoundDate)})`}
              </span>
            </button>
          </div>

          {roundFormError && (
            <p className="text-xs text-[#C84B31] font-medium">{roundFormError}</p>
          )}
        </form>

        {/* Scheduled Rounds List */}
        {rounds.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-[#FEF6DF]/60 border border-dashed border-[#EED99B] text-xs sm:text-sm text-[#6B5416]">
            ยังไม่มีการกำหนดวันชั่งน้ำหนัก — กรุณาสร้าง "สัปดาห์ที่ 1" ด้านบน เพื่อให้คณะครูเริ่มส่งบันทึกน้ำหนักได้ครับ
          </div>
        ) : (
          <div className="divide-y divide-[#F0ECF5]">
            {rounds.map((r) => {
              const isEditing = editingRoundId === r.id;
              const isBusy = busyRoundId === r.id;
              const isConfirmDelete = confirmDeleteRoundId === r.id;

              return (
                <div
                  key={r.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2.5 flex-1">
                      <span className="font-mono font-bold text-sm text-[#1E1B2E] min-w-[84px]">
                        สัปดาห์ที่ {r.weekNumber}
                      </span>
                      <input
                        type="date"
                        value={editRoundDate}
                        onChange={(e) => setEditRoundDate(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs font-mono"
                      />
                      <input
                        type="text"
                        maxLength={80}
                        value={editRoundTitle}
                        onChange={(e) => setEditRoundTitle(e.target.value)}
                        placeholder="หมายเหตุรอบชั่ง"
                        className="px-3 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs flex-1 min-w-[160px]"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveRoundEdit(r)}
                        className="px-3.5 py-2 rounded-xl bg-[#14967F] text-white text-xs font-semibold min-h-[38px]"
                      >
                        บันทึก
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRoundId(null)}
                        className="px-3 py-2 rounded-xl border border-[#E2DCEB] text-xs text-[#6B647E] min-h-[38px]"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-mono font-bold text-[#1E1B2E] tabular-nums">
                            สัปดาห์ที่ {r.weekNumber}
                          </span>
                          <span className="text-[#4B4460] font-semibold">
                            · {formatThaiDate(r.weighInDate)}
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              r.isOpen ? 'text-[#0F6A4B]' : 'text-[#7E7691]'
                            }`}
                          >
                            · {r.isOpen ? 'เปิดรับบันทึกน้ำหนัก' : 'ปิดรับแล้ว'}
                          </span>
                        </div>
                        {r.title && (
                          <p className="text-xs text-[#6B647E]">{r.title}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleRoundOpen(r)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold min-h-[38px] cursor-pointer ${
                            r.isOpen
                              ? 'bg-[#F5F2F8] hover:bg-[#EAE4F0] text-[#4B4460]'
                              : 'bg-[#E6F7F0] hover:bg-[#D1EFE2] text-[#0F6A4B]'
                          }`}
                        >
                          {r.isOpen ? 'ปิดรอบชั่งนี้' : 'เปิดรับรอบนี้อีกครั้ง'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingRoundId(r.id);
                            setEditRoundDate(r.weighInDate);
                            setEditRoundTitle(r.title);
                            setConfirmDeleteRoundId(null);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2DCEB] text-xs font-semibold text-[#4B4460] hover:bg-[#F8F5FA] min-h-[38px]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>แก้</span>
                        </button>

                        {isConfirmDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteRound(r)}
                              className="px-3 py-1.5 rounded-xl bg-[#C84B31] text-white text-xs font-semibold min-h-[38px]"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRoundId(null)}
                              className="px-2.5 py-1.5 rounded-xl border border-[#E2DCEB] text-xs text-[#6B647E] min-h-[38px]"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteRoundId(r.id)}
                            aria-label={`ลบรอบสัปดาห์ที่ ${r.weekNumber}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFF0EB] text-xs font-semibold text-[#9D2745] hover:bg-[#FCE0D7] min-h-[38px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ลบ</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pending Weight Approvals */}
      <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
              คิวรอยืนยันน้ำหนัก ({pendingLogs.length} รายการ)
            </h3>
            <p className="text-xs text-[#6B647E]">
              เมื่อกดยืนยัน ระบบจะคำนวณน้ำหนักลด % และอัปเดตเลเวล + อันดับบนแดชบอร์ดทันที
            </p>
          </div>
        </div>

        {pendingLogs.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[#FBF9F7] border border-dashed border-[#DFD8E8] text-sm text-[#6B647E]">
            ยังไม่มีรายการรอยืนยันในขณะนี้
          </div>
        ) : (
          <div className="divide-y divide-[#F0ECF5]">
            {pendingLogs.map((log) => {
              const teacher = teachers.find((t) => t.uid === log.teacherId);
              const prevWeight = teacher?.currentWeight ?? log.weightKg;
              const diffFromPrev = Number((log.weightKg - prevWeight).toFixed(1));
              const isBusy = processingId === log.id;

              return (
                <div
                  key={log.id}
                  className="py-4 first:pt-2 last:pb-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {teacher && (
                      <AvatarCharacter
                        config={teacher.avatarConfig}
                        size={48}
                        level={teacher.level}
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#1E1B2E]">
                          {log.teacherName}
                        </span>
                        <span className="text-xs text-[#6B647E]">
                          สัปดาห์ที่ {log.weekNumber} · {log.recordedDate}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-mono font-bold text-base text-[#E85D75] tabular-nums">
                          {log.weightKg} กก.
                        </span>
                        <span className="text-[#6B647E] font-mono tabular-nums">
                          {teacher ? `น้ำหนักตั้งต้น ${teacher.startingWeight} กก. · ` : ''}
                          ล่าสุด {prevWeight} กก. ·{' '}
                          <strong
                            className={
                              diffFromPrev <= 0 ? 'text-[#14967F]' : 'text-[#C84B31]'
                            }
                          >
                            {diffFromPrev > 0 ? `+${diffFromPrev}` : diffFromPrev} กก.
                          </strong>
                        </span>
                      </div>
                      {log.note && (
                        <p className="text-xs text-[#4B4460] bg-[#F8F5FA] px-3 py-1.5 rounded-xl inline-block">
                          "{log.note}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      maxLength={240}
                      value={comments[log.id] || ''}
                      onChange={(e) =>
                        setComments((prev) => ({ ...prev, [log.id]: e.target.value }))
                      }
                      placeholder="ข้อความให้กำลังใจจาก ผอ. (ไม่บังคับ)"
                      className="px-3 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs min-h-[40px] sm:w-56"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReviewLog(log, 'approved')}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#14967F] hover:bg-[#0F7B68] disabled:opacity-50 text-white text-xs font-semibold min-h-[42px] whitespace-nowrap"
                      >
                        <Check className="w-4 h-4" />
                        <span>ยืนยันผล</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReviewLog(log, 'rejected')}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF0EB] hover:bg-[#FCE0D7] disabled:opacity-50 text-[#9D2745] text-xs font-semibold min-h-[42px] whitespace-nowrap"
                      >
                        <X className="w-4 h-4" />
                        <span>ส่งกลับ</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All Registered Teachers & Starting Weights Table */}
      <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
              รายชื่อคุณครูและน้ำหนักตั้งต้นทั้งหมด ({teachers.length} ท่าน)
            </h3>
            <p className="text-xs text-[#6B647E]">
              ข้อมูลน้ำหนักตั้งต้นและผลล่าสุดของคุณครูทุกคนที่ลงทะเบียนเข้าร่วมโครงการ
            </p>
          </div>
        </div>

        {teachers.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-[#FBF9F7] border border-dashed border-[#DFD8E8] text-xs sm:text-sm text-[#6B647E] space-y-1">
            <p className="font-semibold text-[#1E1B2E]">ยังไม่มีข้อมูลคุณครูที่ลงทะเบียนแข่งขัน</p>
            <p>
              หากคุณกดเข้าหน้าผู้อำนวยการโดยตรงโดยยังไม่ได้ลงทะเบียนเป็นคุณครู ให้กดปุ่ม "ลงทะเบียนเข้าร่วมเป็นคุณครู" ด้านบนเพื่อกรอกน้ำหนักตั้งต้นของคุณ หรือรอคุณครูท่านอื่นล็อกอินสร้างโปรไฟล์ครับ
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0ECF5]">
            {teachers.map((t) => (
              <div
                key={t.uid}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarCharacter config={t.avatarConfig} size={42} level={t.level} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1E1B2E] truncate">
                      {t.displayName} ({t.nickname})
                    </div>
                    <div className="text-xs text-[#6B647E] truncate">{t.department}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs font-mono tabular-nums shrink-0">
                  <div>
                    <span className="text-[#6B647E] font-sans">ตั้งต้น: </span>
                    <strong className="text-[#1E1B2E]">{t.startingWeight} กก.</strong>
                  </div>
                  <div>
                    <span className="text-[#6B647E] font-sans">ปัจจุบัน: </span>
                    <strong className="text-[#14967F]">{t.currentWeight} กก.</strong>
                  </div>
                  <div>
                    <span className="text-[#6B647E] font-sans">เป้าหมาย: </span>
                    <strong className="text-[#51389A]">{t.targetWeight} กก.</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditTeacherId(t.uid);
                      setEditStartKg(String(t.startingWeight));
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#F1EDFF] hover:bg-[#E4DCFC] text-[#51389A] font-sans font-semibold text-xs min-h-[36px]"
                  >
                    แก้ตั้งต้น
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Campaign & Salary Bonus Config + Starting Weight Correction */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#D99B26]" />
            <h3 className="text-base font-bold text-[#1E1B2E]">
              ตั้งค่าสัปดาห์ & รางวัลเงินเดือนจากท่าน ผอ.
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                สัปดาห์ปัจจุบัน
              </label>
              <input
                type="number"
                min={1}
                max={52}
                value={currentWeek}
                onChange={(e) => setCurrentWeek(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                อันดับ 1 (+% เงินเดือน)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={20}
                value={reward1}
                onChange={(e) => setReward1(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FEF6DF] border border-[#EFE2B8] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                อันดับ 2 (+% เงินเดือน)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={20}
                value={reward2}
                onChange={(e) => setReward2(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                อันดับ 3 (+% เงินเดือน)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={20}
                value={reward3}
                onChange={(e) => setReward3(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFF0EB] border border-[#F7C5B8] text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
              สารจากท่านผู้อำนวยการ
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs leading-relaxed"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2.5 rounded-xl bg-[#1E1B2E] hover:bg-[#332E4D] disabled:opacity-50 text-white text-xs font-semibold min-h-[42px]"
          >
            {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าการแข่งขัน'}
          </button>
        </form>

        <form
          onSubmit={handleAdjustStartingWeight}
          className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#51389A]" />
            <h3 className="text-base font-bold text-[#1E1B2E]">
              แก้ไขน้ำหนักตั้งต้นของคุณครู (กรณีกรอกผิด)
            </h3>
          </div>
          <p className="text-xs text-[#6B647E]">
            ปรับแก้น้ำหนักวันเริ่มต้นของการแข่งขัน และคำนวณผลลดน้ำหนักสะสมของครูท่านนั้นใหม่โดยอัตโนมัติ
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                เลือกคุณครู
              </label>
              <select
                required
                value={editTeacherId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEditTeacherId(id);
                  const found = teachers.find((t) => t.uid === id);
                  if (found) setEditStartKg(String(found.startingWeight));
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs"
              >
                <option value="">-- เลือกคุณครู --</option>
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName} (ตั้งต้น {t.startingWeight} กก.)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4B4460] mb-1">
                น้ำหนักตั้งต้นใหม่ (กก.)
              </label>
              <input
                type="number"
                step="0.1"
                min={30}
                max={250}
                required
                value={editStartKg}
                onChange={(e) => setEditStartKg(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingStartKg || !editTeacherId}
            className="px-5 py-2.5 rounded-xl bg-[#51389A] hover:bg-[#3F2980] disabled:opacity-50 text-white text-xs font-semibold min-h-[42px]"
          >
            {savingStartKg ? 'กำลังอัปเดต...' : 'บันทึกน้ำหนักตั้งต้นใหม่'}
          </button>
        </form>
      </div>
    </div>
  );
};
