import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Award,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  Scale,
  Search,
  Shield,
  Sparkles,
  Trash2,
  TrendingDown,
  User as UserIcon,
  Users,
  XCircle,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  calculateLevelFromXp,
  clampNum,
  DEFAULT_CHALLENGE_SETTINGS,
  DEPARTMENTS,
  formatThaiDate,
  sanitizeStr,
  SCHOOL_LOGO_PATH,
  sha256Hex,
  sortTeachersForAward,
  type AvatarConfig,
  type ChallengeSettings,
  type TeacherPrivate,
  type TeacherProfile,
  type WeighInRound,
  type WeightLog,
} from './types/payslim';
import { AvatarCharacter, AvatarCustomizer } from './components/AvatarCharacter';
import {
  LoginScreen,
  OnboardingWizard,
  PinLockScreen,
} from './components/AuthOnboarding';
import { ChartsSection } from './components/ChartsSection';
import { DirectorPortal } from './components/DirectorPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ReminderBanner } from './components/ReminderBanner';
import { WeightLogModal } from './components/WeightLogModal';

type TabKey = 'overview' | 'mylog' | 'profile' | 'director';
type SortKey = 'percent' | 'kg' | 'xp';

function PsSlimApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [myProfile, setMyProfile] = useState<TeacherProfile | null | undefined>(
    undefined
  );
  const [myPrivate, setMyPrivate] = useState<TeacherPrivate | null>(null);
  const [pinUnlocked, setPinUnlocked] = useState(false);

  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [approvedLogs, setApprovedLogs] = useState<WeightLog[]>([]);
  const [myLogs, setMyLogs] = useState<WeightLog[]>([]);
  const [rounds, setRounds] = useState<WeighInRound[]>([]);
  const [settings, setSettings] = useState<ChallengeSettings>(
    DEFAULT_CHALLENGE_SETTINGS
  );

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [sortBy, setSortBy] = useState<SortKey>('percent');
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [chartTeacherId, setChartTeacherId] = useState('');

  const [showLogModal, setShowLogModal] = useState(false);
  const [editingLog, setEditingLog] = useState<WeightLog | null>(null);
  const [directorUnlocked, setDirectorUnlocked] = useState(false);
  const [directorEntryRequested, setDirectorEntryRequested] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Profile edit state
  const [editName, setEditName] = useState('');
  const [editNick, setEditNick] = useState('');
  const [editDept, setEditDept] = useState(DEPARTMENTS[0]);
  const [editTargetKg, setEditTargetKg] = useState('60');
  const [editReminderOn, setEditReminderOn] = useState(true);
  const [editReminderTime, setEditReminderTime] = useState('07:30');
  const [editAvatar, setEditAvatar] = useState<AvatarConfig | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Personal PIN edit state
  const [newPin, setNewPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setAuthReady(true);
        setPinUnlocked(false);
        setDirectorUnlocked(false);
        if (!u) {
          setMyProfile(undefined);
          setMyPrivate(null);
        }
      },
      (err) => {
        setAuthError(err.message);
        setAuthReady(true);
      }
    );
    return unsub;
  }, []);

  // 2. Subscribe to user's own profile & private doc + school data once verified
  const uid = user?.uid;
  const emailVerified = user?.emailVerified;

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    const unsubMe = onSnapshot(
      doc(db, 'teachers', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as TeacherProfile;
          setMyProfile(data);
        } else {
          setMyProfile(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `teachers/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'teacherPrivate', uid),
      (snap) => {
        if (snap.exists()) {
          const pData = snap.data() as TeacherPrivate;
          setMyPrivate(pData);
          if (!pData.hasPin) {
            setPinUnlocked(true);
          }
        } else {
          setMyPrivate(null);
          setPinUnlocked(true);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `teacherPrivate/${uid}`)
    );

    const unsubTeachers = onSnapshot(
      query(
        collection(db, 'teachers'),
        where('startingWeight', '>=', 30),
        limit(120)
      ),
      (snap) => {
        const list: TeacherProfile[] = [];
        snap.forEach((d) => list.push(d.data() as TeacherProfile));
        setTeachers(list);
        setSyncError(null);
      },
      (err) => {
        setSyncError(
          err instanceof Error ? err.message : 'ไม่สามารถซิงค์รายชื่อคุณครูได้'
        );
        handleFirestoreError(err, OperationType.LIST, 'teachers');
      }
    );

    const unsubApproved = onSnapshot(
      query(
        collection(db, 'weightLogs'),
        where('status', '==', 'approved'),
        limit(500)
      ),
      (snap) => {
        const list: WeightLog[] = [];
        snap.forEach((d) => list.push(d.data() as WeightLog));
        setApprovedLogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'weightLogs')
    );

    const unsubMyLogs = onSnapshot(
      query(
        collection(db, 'weightLogs'),
        where('teacherId', '==', uid),
        limit(100)
      ),
      (snap) => {
        const list: WeightLog[] = [];
        snap.forEach((d) => list.push(d.data() as WeightLog));
        list.sort((a, b) => {
          if (b.weekNumber !== a.weekNumber) return b.weekNumber - a.weekNumber;
          return b.recordedDate.localeCompare(a.recordedDate);
        });
        setMyLogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'weightLogs')
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'challenge'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as ChallengeSettings);
        } else {
          setSettings(DEFAULT_CHALLENGE_SETTINGS);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/challenge')
    );

    const unsubRounds = onSnapshot(
      query(
        collection(db, 'weighInRounds'),
        where('weekNumber', '>=', 1),
        limit(60)
      ),
      (snap) => {
        const list: WeighInRound[] = [];
        snap.forEach((d) => list.push(d.data() as WeighInRound));
        list.sort((a, b) => a.weekNumber - b.weekNumber);
        setRounds(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'weighInRounds')
    );

    return () => {
      unsubMe();
      unsubPrivate();
      unsubTeachers();
      unsubApproved();
      unsubMyLogs();
      unsubSettings();
      unsubRounds();
    };
  }, [authReady, uid, emailVerified]);

  // Sync profile form fields when myProfile loads
  useEffect(() => {
    if (!myProfile) return;
    setEditName(myProfile.displayName);
    setEditNick(myProfile.nickname);
    setEditDept(myProfile.department);
    setEditTargetKg(String(myProfile.targetWeight));
    setEditReminderOn(myProfile.reminderEnabled);
    setEditReminderTime(myProfile.reminderTime);
    setEditAvatar(myProfile.avatarConfig);
    if (!chartTeacherId) {
      setChartTeacherId(myProfile.uid);
    }
  }, [myProfile, chartTeacherId]);

  // Derived leaderboard & school KPIs
  const awardRankedTeachers = useMemo(
    () => sortTeachersForAward(teachers),
    [teachers]
  );

  const rankedTeachers = useMemo(() => {
    if (sortBy === 'percent') return awardRankedTeachers;
    const arr = [...teachers];
    arr.sort((a, b) => {
      if (sortBy === 'kg') {
        if (b.totalLostKg !== a.totalLostKg) return b.totalLostKg - a.totalLostKg;
        return b.approvedWeeksCount - a.approvedWeeksCount;
      }
      return b.xp - a.xp;
    });
    return arr;
  }, [teachers, awardRankedTeachers, sortBy]);

  const filteredLeaderboard = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rankedTeachers.filter((t) => {
      const matchDept = deptFilter === 'all' || t.department === deptFilter;
      const matchSearch =
        !q ||
        t.displayName.toLowerCase().includes(q) ||
        t.nickname.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q);
      return matchDept && matchSearch;
    });
  }, [rankedTeachers, searchTerm, deptFilter]);

  const totalSchoolLostKg = useMemo(
    () =>
      Number(
        teachers
          .reduce((acc, t) => acc + Math.max(0, t.totalLostKg), 0)
          .toFixed(1)
      ),
    [teachers]
  );

  const myRank = useMemo(() => {
    if (!myProfile) return 0;
    const idx = awardRankedTeachers.findIndex((t) => t.uid === myProfile.uid);
    return idx >= 0 ? idx + 1 : 0;
  }, [awardRankedTeachers, myProfile]);

  const topLeader = useMemo(
    () => (awardRankedTeachers.length > 0 ? awardRankedTeachers[0] : null),
    [awardRankedTeachers]
  );

  const maxPositiveLostPct = useMemo(() => {
    const maxVal = teachers.reduce(
      (m, t) => Math.max(m, t.totalLostPercent),
      0
    );
    return maxVal > 0 ? maxVal : 1;
  }, [teachers]);

  const activeDisplayRound = useMemo(() => {
    if (rounds.length === 0) return null;
    const open = rounds.filter((r) => r.isOpen);
    if (open.length > 0) return open[open.length - 1];
    return rounds[rounds.length - 1];
  }, [rounds]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myProfile || !editAvatar) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'teachers', myProfile.uid), {
        displayName: sanitizeStr(editName, 60) || myProfile.displayName,
        nickname: sanitizeStr(editNick, 30) || myProfile.nickname,
        department: sanitizeStr(editDept, 60) || myProfile.department,
        targetWeight: Number(
          clampNum(parseFloat(editTargetKg), 30, 250).toFixed(1)
        ),
        reminderEnabled: editReminderOn,
        reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(editReminderTime)
          ? editReminderTime
          : '07:30',
        avatarConfig: editAvatar,
        updatedAt: serverTimestamp(),
      });
      notify('บันทึกข้อมูลตัวละครและโปรไฟล์เรียบร้อยแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teachers/${myProfile.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePin = async (removePin: boolean) => {
    if (!user) return;
    const trimmed = newPin.trim();
    if (!removePin && (trimmed.length < 4 || trimmed.length > 12)) {
      notify('รหัสส่วนตัว (PIN) ต้องมีความยาว 4–12 ตัวอักษร');
      return;
    }
    setSavingPin(true);
    try {
      const pinHash = removePin ? '' : await sha256Hex(trimmed);
      await updateDoc(doc(db, 'teacherPrivate', user.uid), {
        email: sanitizeStr(user.email || `${user.uid}@gmail.com`, 160),
        pinHash,
        hasPin: !removePin,
        updatedAt: serverTimestamp(),
      });
      setNewPin('');
      notify(removePin ? 'ปิดการใช้รหัสส่วนตัวแล้ว' : 'บันทึกรหัสส่วนตัวใหม่สำเร็จ');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teacherPrivate/${user.uid}`);
    } finally {
      setSavingPin(false);
    }
  };

  const handleDeletePendingLog = async (log: WeightLog) => {
    if (log.status !== 'pending') return;
    try {
      await deleteDoc(doc(db, 'weightLogs', log.id));
      notify('ลบบันทึกที่รอยืนยันแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `weightLogs/${log.id}`);
    }
  };

  // --- Gate Screens ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FBF9F7] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img
            src={SCHOOL_LOGO_PATH}
            alt="โรงเรียนบ้านป่าเสร้า"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl mx-auto object-cover border border-[#E9E4EE]"
          />
          <p className="text-sm font-semibold text-[#4B4460]">
            กำลังเชื่อมต่อ PS Slim โรงเรียนบ้านป่าเสร้า...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        authError={authError}
        onDirectorEntry={() => {
          setDirectorEntryRequested(true);
          setActiveTab('director');
        }}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#FBF9F7] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#E9E4EE] rounded-3xl p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-[#1E1B2E]">กรุณายืนยันบัญชี Gmail</h2>
          <p className="text-sm text-[#6B647E]">
            บัญชี {user.email} ยังไม่ได้รับการยืนยันอีเมล กรุณาเข้าสู่ระบบด้วย Gmail ที่ยืนยันแล้ว
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-5 py-2.5 rounded-xl bg-[#E85D75] text-white text-sm font-semibold min-h-[44px]"
          >
            กลับไปหน้าเข้าสู่ระบบ
          </button>
        </div>
      </div>
    );
  }

  if (myProfile === undefined) {
    return (
      <div className="min-h-screen bg-[#FBF9F7] flex items-center justify-center p-6">
        <div className="text-sm text-[#5E5873]">กำลังซิงค์ข้อมูลข้ามอุปกรณ์...</div>
      </div>
    );
  }

  if (myProfile === null && (directorEntryRequested || directorUnlocked)) {
    return (
      <div className="min-h-screen bg-[#FBF9F7] py-6 px-4 sm:px-6">
        {toast && (
          <div className="fixed top-4 right-4 left-4 md:left-auto md:max-w-sm z-50 bg-[#1E1B2E] text-white px-4 py-3 rounded-2xl shadow-lg text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-white/70 hover:text-white text-xs shrink-0"
            >
              ปิด
            </button>
          </div>
        )}
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E9E4EE] rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <img
                src={SCHOOL_LOGO_PATH}
                alt="โรงเรียนบ้านป่าเสร้า"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-[#E9E4EE]"
              />
              <span className="font-display text-base font-bold text-[#1E1B2E]">
                PS Slim — โหมดผู้อำนวยการ
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDirectorEntryRequested(false);
                  setDirectorUnlocked(false);
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E2DCEB] text-xs font-semibold text-[#4B4460] hover:bg-[#F8F5FA] min-h-[40px]"
              >
                ลงทะเบียนเข้าร่วมเป็นคุณครู
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirectorEntryRequested(false);
                  signOut(auth);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#FFF0EB] text-xs font-semibold text-[#9D2745] min-h-[40px]"
              >
                ออกจากระบบ
              </button>
            </div>
          </div>

          <DirectorPortal
            user={user}
            teachers={teachers}
            settings={settings}
            rounds={rounds}
            unlocked={directorUnlocked}
            onUnlocked={() => setDirectorUnlocked(true)}
            onLock={() => setDirectorUnlocked(false)}
            onNotify={notify}
          />
        </div>
      </div>
    );
  }

  if (myProfile === null) {
    return (
      <OnboardingWizard
        user={user}
        onComplete={() => notify('ยินดีต้อนรับสู่ PS Slim (ผอมปั๊บ รับรางวัล) โรงเรียนบ้านป่าเสร้า!')}
        onDirectorEntry={() => setDirectorEntryRequested(true)}
      />
    );
  }

  if (myPrivate?.hasPin && !pinUnlocked) {
    return (
      <PinLockScreen
        user={user}
        profile={myProfile}
        privateData={myPrivate}
        onUnlocked={() => setPinUnlocked(true)}
      />
    );
  }

  const levelInfo = calculateLevelFromXp(myProfile.xp);

  const navItems: { id: TabKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'แดชบอร์ดรวม',
      shortLabel: 'แดชบอร์ด',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'mylog',
      label: 'บันทึกของฉัน',
      shortLabel: 'ของฉัน',
      icon: <Scale className="w-5 h-5" />,
    },
    {
      id: 'profile',
      label: 'ตัวละคร & โปรไฟล์',
      shortLabel: 'ตัวละคร',
      icon: <UserIcon className="w-5 h-5" />,
    },
    {
      id: 'director',
      label: 'หน้าผู้อำนวยการ',
      shortLabel: 'ผอ.',
      icon: <Shield className="w-5 h-5" />,
    },
  ];

  const getAwardLabelForRank = (rank: number) => {
    if (rank === 1) return 'รางวัลชนะเลิศ อันดับ 1';
    if (rank === 2) return 'รางวัลรองชนะเลิศ อันดับ 2';
    if (rank === 3) return 'รางวัลรองชนะเลิศ อันดับ 3';
    return '';
  };

  return (
    <div className="min-h-screen bg-[#FBF9F7] pb-24 md:pb-12">
      {/* Sync Error Alert */}
      {syncError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
          <div className="p-3.5 rounded-2xl bg-[#FFF0EB] border border-[#F7C5B8] text-xs text-[#9D2745]">
            แจ้งเตือนการซิงค์ข้อมูล: {syncError}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 md:top-20 right-4 left-4 md:left-auto md:max-w-sm z-50 bg-[#1E1B2E] text-white px-4 py-3 rounded-2xl shadow-lg text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-white/70 hover:text-white text-xs shrink-0"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Top Navigation Bar (Strict 3-Zone Contract on Desktop, Compact Sticky Header on Mobile) */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E9E4EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={SCHOOL_LOGO_PATH}
              alt="โรงเรียนบ้านป่าเสร้า"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-[#E9E4EE]"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1E1B2E]">
              PS Slim
            </span>
          </button>

          {/* Zone 2: 4 single-line nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E5873]">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#E85D75] text-[#1E1B2E] font-semibold'
                      : 'border-transparent hover:text-[#1E1B2E]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingLog(null);
                setShowLogModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D75] hover:bg-[#D64560] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>บันทึกน้ำหนัก</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {activeTab === 'overview' && (
          <>
            {/* Policy Hero & Announcement Card */}
            <section className="bg-gradient-to-br from-[#FFF0EB] via-[#FEF6DF]/70 to-[#E6F7F0] border border-[#EAE2EE] rounded-3xl p-5 sm:p-7">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="flex items-start gap-4">
                  <img
                    src={SCHOOL_LOGO_PATH}
                    alt="โรงเรียนบ้านป่าเสร้า"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover bg-white border border-[#E9E4EE] p-1 shrink-0"
                  />
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#5E5873]">
                      {settings.schoolName} · นโยบายโดย {settings.directorName}
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#1E1B2E] leading-tight">
                      {settings.campaignTitle}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#4B4460] max-w-2xl leading-relaxed">
                      {settings.announcement}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveTab('director')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E1B2E] hover:bg-[#332E4D] text-white text-xs font-semibold transition-colors min-h-[40px] cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#FACC15]" />
                        <span>เข้าหน้าผู้อำนวยการ (สำหรับ ผอ. / แอดมิน)</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Personal Quick Status Card */}
                <div className="bg-white/90 border border-[#E9E4EE] rounded-2xl p-4 flex items-center gap-3.5 shrink-0">
                  <AvatarCharacter
                    config={myProfile.avatarConfig}
                    size={54}
                    level={myProfile.level}
                  />
                  <div>
                    <div className="text-xs text-[#6B647E]">
                      {myProfile.nickname} · {levelInfo.title}
                    </div>
                    <div className="text-base font-bold text-[#1E1B2E] font-mono tabular-nums">
                      ลดแล้ว {myProfile.totalLostKg >= 0 ? `-${myProfile.totalLostKg}` : `+${Math.abs(myProfile.totalLostKg)}`} กก. ({myProfile.totalLostPercent.toFixed(1)}%)
                    </div>
                    <div className="text-xs text-[#14967F] font-semibold">
                      อันดับปัจจุบัน #{myRank || '-'} · {myProfile.xp} XP
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-column School KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-black/8">
                <div className="bg-white/85 rounded-2xl px-4 py-3 border border-white">
                  <div className="text-[11px] text-[#6B647E]">ลดน้ำหนักรวมทั้งโรงเรียน</div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#14967F] tabular-nums mt-0.5">
                    {totalSchoolLostKg} <span className="text-xs font-sans font-medium">กก.</span>
                  </div>
                </div>
                <div className="bg-white/85 rounded-2xl px-4 py-3 border border-white">
                  <div className="text-[11px] text-[#6B647E]">คณะครูที่เข้าร่วม</div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#1E1B2E] tabular-nums mt-0.5">
                    {teachers.length} <span className="text-xs font-sans font-medium">ท่าน</span>
                  </div>
                </div>
                <div className="bg-white/85 rounded-2xl px-4 py-3 border border-white">
                  <div className="text-[11px] text-[#6B647E]">เกณฑ์รับรางวัลจาก ผอ.</div>
                  <div className="text-lg sm:text-xl font-bold text-[#B84225] mt-0.5">
                    {settings.isFinalized ? 'ประกาศผลรางวัลแล้ว!' : 'อันดับ 1, 2, 3'}
                  </div>
                  <div className="text-[11px] text-[#5E5873] font-medium mt-0.5">
                    {settings.isFinalized
                      ? settings.finalizedAtLabel || 'ผอ. กดสรุปผลแล้ว'
                      : 'ลดเยอะและต่อเนื่องสม่ำเสมอ'}
                  </div>
                </div>
                <div className="bg-white/85 rounded-2xl px-4 py-3 border border-white">
                  <div className="text-[11px] text-[#6B647E]">รอบชั่งน้ำหนักล่าสุด</div>
                  {activeDisplayRound ? (
                    <>
                      <div className="text-xl sm:text-2xl font-bold font-mono text-[#51389A] tabular-nums mt-0.5">
                        สัปดาห์ที่ {activeDisplayRound.weekNumber}
                      </div>
                      <div className="text-[11px] text-[#5E5873] font-medium mt-0.5">
                        {formatThaiDate(activeDisplayRound.weighInDate)} ·{' '}
                        {activeDisplayRound.isOpen ? 'เปิดรับชั่ง' : 'ปิดรอบแล้ว'}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-base sm:text-lg font-bold text-[#51389A] mt-0.5">
                        รอ ผอ. กำหนดวัน
                      </div>
                      <div className="text-[11px] text-[#6B647E] mt-0.5">
                        ยังไม่ได้เปิดรอบชั่งน้ำหนัก
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* Official Finalized Award Announcement (visible once Director clicks finalize) */}
            {settings.isFinalized && awardRankedTeachers.length > 0 && (
              <section className="bg-gradient-to-r from-[#FEF6DF] via-[#FFF9EC] to-[#FFF0EB] border-2 border-[#E7C66C] rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#D99B26] text-white flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
                        ประกาศผลผู้ได้รับรางวัลโครงการ PS Slim (ผอมปั๊บ รับรางวัล)
                      </h2>
                      <p className="text-xs text-[#6B5416]">
                        สรุปผลอย่างเป็นทางการโดย {settings.directorName} · {settings.finalizedAtLabel}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {awardRankedTeachers.slice(0, 3).map((t, idx) => {
                    const rank = idx + 1;
                    return (
                      <div
                        key={`final-winner-${t.uid}`}
                        className="bg-white/95 border border-[#EFE2B8] rounded-2xl p-4 flex items-center gap-3.5"
                      >
                        <AvatarCharacter
                          config={t.avatarConfig}
                          size={54}
                          level={t.level}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-[#8F6008]">
                            {getAwardLabelForRank(rank)}
                          </div>
                          <div className="text-sm font-bold text-[#1E1B2E] truncate">
                            {t.displayName} {t.uid === myProfile.uid ? '(คุณ!)' : ''}
                          </div>
                          <div className="text-xs font-mono font-bold text-[#0F6A4B] tabular-nums mt-0.5">
                            -{t.totalLostPercent.toFixed(1)}% ({t.totalLostKg >= 0 ? `-${t.totalLostKg}` : `+${Math.abs(t.totalLostKg)}`} กก.)
                          </div>
                          <div className="text-[11px] text-[#5E5873]">
                            ชั่งต่อเนื่อง {t.approvedWeeksCount}
                            {rounds.length > 0 ? `/${rounds.length}` : ''} สัปดาห์
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Daily Weight Reminder Banner */}
            <ReminderBanner
              teacher={myProfile}
              currentWeek={settings.currentWeek}
              rounds={rounds}
              myLogs={myLogs}
              onOpenLogModal={() => {
                setEditingLog(null);
                setShowLogModal(true);
              }}
            />

            {/* Top Overview Comparison: Who Lost Most & Yourself Included */}
            {rankedTeachers.length > 0 && (
              <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
                      ภาพรวมการลดน้ำหนักทุกคน (รวมตัวคุณเอง)
                    </h2>
                    <p className="text-xs text-[#6B647E]">
                      เปรียบเทียบผลลัพธ์และความสม่ำเสมอตั้งแต่สัปดาห์แรกจนถึงสัปดาห์สุดท้าย — อันดับ 1, 2, 3 รับรางวัลเมื่อ ผอ. กดสรุปผล
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#14967F] shrink-0">
                    ทั้งหมด {rankedTeachers.length} ท่าน
                  </span>
                </div>

                {/* Head-to-Head Highlight: #1 Most Lost vs Yourself */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {topLeader && (
                    <div className="rounded-2xl bg-[#FEF6DF] border border-[#EED99B] p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarCharacter
                          config={topLeader.avatarConfig}
                          size={50}
                          level={topLeader.level}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#8F6008]">
                            ผู้นำอันดับ #1 · ลดได้ดีที่สุดและต่อเนื่องสม่ำเสมอ
                          </div>
                          <div className="text-sm sm:text-base font-bold text-[#1E1B2E] truncate">
                            {topLeader.displayName}
                            {topLeader.uid === myProfile.uid ? ' (คุณ!)' : ''}
                          </div>
                          <div className="text-xs text-[#5E5873] font-mono tabular-nums">
                            {topLeader.startingWeight} → {topLeader.currentWeight} กก. · ชั่ง {topLeader.approvedWeeksCount}
                            {rounds.length > 0 ? `/${rounds.length}` : ''} รอบ
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-base sm:text-lg font-bold text-[#0F6A4B]">
                          -{topLeader.totalLostPercent.toFixed(1)}%
                        </div>
                        <div className="text-xs font-semibold text-[#8F6008]">
                          -{topLeader.totalLostKg} กก.
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl bg-[#FFF0EB] border border-[#F6C8BB] p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarCharacter
                        config={myProfile.avatarConfig}
                        size={50}
                        level={myProfile.level}
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[#9D2745]">
                          ผลงานของคุณตอนนี้ · อันดับ #{myRank || '-'} จาก {teachers.length} ท่าน
                        </div>
                        <div className="text-sm sm:text-base font-bold text-[#1E1B2E] truncate">
                          {myProfile.displayName} ({myProfile.nickname})
                        </div>
                        <div className="text-xs text-[#5E5873] font-mono tabular-nums">
                          {myProfile.startingWeight} → {myProfile.currentWeight} กก. · เป้าหมาย {myProfile.targetWeight} กก.
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-base sm:text-lg font-bold text-[#E85D75]">
                        {myProfile.totalLostPercent >= 0
                          ? `-${myProfile.totalLostPercent.toFixed(1)}%`
                          : `+${Math.abs(myProfile.totalLostPercent).toFixed(1)}%`}
                      </div>
                      <div className="text-xs font-semibold text-[#9D2745]">
                        {myProfile.totalLostKg >= 0
                          ? `-${myProfile.totalLostKg} กก.`
                          : `+${Math.abs(myProfile.totalLostKg)} กก.`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Proportional Visual Comparison Bars for Everyone */}
                <div className="space-y-2.5 pt-1">
                  {rankedTeachers.map((t, idx) => {
                    const rank = idx + 1;
                    const isMe = t.uid === myProfile.uid;
                    const isFirst = rank === 1;
                    const barPct =
                      t.totalLostPercent > 0
                        ? Math.max(6, Math.round((t.totalLostPercent / maxPositiveLostPct) * 100))
                        : 0;

                    return (
                      <button
                        key={`cmp-${t.uid}`}
                        type="button"
                        onClick={() => setChartTeacherId(t.uid)}
                        className={`w-full text-left rounded-2xl p-2.5 sm:p-3 border transition-colors cursor-pointer ${
                          isMe
                            ? 'bg-[#FFF0EB]/60 border-[#F2B8A8]'
                            : 'bg-[#FBF9F7] border-[#F0ECF5] hover:bg-[#F5F2F8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-bold text-[#4B4460] w-6 shrink-0 tabular-nums">
                              #{rank}
                            </span>
                            <AvatarCharacter
                              config={t.avatarConfig}
                              size={28}
                              level={t.level}
                            />
                            <span className="font-bold text-[#1E1B2E] truncate">
                              {t.nickname} ({t.displayName})
                            </span>
                            {isMe && (
                              <span className="text-[11px] font-bold text-[#E85D75] shrink-0">
                                · ตัวคุณ
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 font-mono tabular-nums shrink-0">
                            <span className="hidden sm:inline text-[11px] text-[#6B647E]">
                              {t.startingWeight} → {t.currentWeight} กก.
                            </span>
                            <span
                              className={`font-bold ${
                                t.totalLostKg > 0
                                  ? 'text-[#0F6A4B]'
                                  : t.totalLostKg < 0
                                    ? 'text-[#C84B31]'
                                    : 'text-[#6B647E]'
                              }`}
                            >
                              {t.totalLostKg >= 0
                                ? `-${t.totalLostKg} กก.`
                                : `+${Math.abs(t.totalLostKg)} กก.`}{' '}
                              ({t.totalLostPercent >= 0 ? `-${t.totalLostPercent.toFixed(1)}%` : `+${Math.abs(t.totalLostPercent).toFixed(1)}%`})
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 w-full bg-white rounded-full overflow-hidden border border-[#EAE4F0]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isMe
                                ? 'bg-[#E85D75]'
                                : isFirst
                                  ? 'bg-[#D99B26]'
                                  : 'bg-[#14967F]'
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Top 3 Podium Spotlight */}
            {awardRankedTeachers.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
                    ทำเนียบผู้นำ 3 อันดับแรก (ลดต่อเนื่องสม่ำเสมอ ลุ้นรับรางวัลจาก ผอ.)
                  </h2>
                  <span className="text-xs text-[#6B647E]">
                    {settings.isFinalized ? 'สรุปผลอย่างเป็นทางการแล้ว' : 'อัปเดตเรียลไทม์หลัง ผอ. ยืนยัน'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {awardRankedTeachers.slice(0, 3).map((t, idx) => {
                    const rank = idx + 1;
                    const awardTitle = getAwardLabelForRank(rank);
                    const isMe = t.uid === myProfile.uid;
                    const cardTone =
                      rank === 1
                        ? 'bg-[#FEF6DF] border-[#EED99B]'
                        : rank === 2
                          ? 'bg-[#F1EDFF] border-[#DBD2FA]'
                          : 'bg-[#FFF0EB] border-[#F6C8BB]';

                    return (
                      <button
                        key={t.uid}
                        type="button"
                        onClick={() => setChartTeacherId(t.uid)}
                        className={`text-left rounded-3xl border p-4 sm:p-5 flex items-center gap-4 transition-transform hover:-translate-y-0.5 cursor-pointer ${cardTone}`}
                      >
                        <div className="relative shrink-0">
                          <AvatarCharacter
                            config={t.avatarConfig}
                            size={60}
                            level={t.level}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#4B4460]">
                            {awardTitle}
                          </div>
                          <div className="text-base font-bold text-[#1E1B2E] truncate mt-0.5">
                            {t.displayName} {isMe ? '(คุณ)' : ''}
                          </div>
                          <div className="text-xs text-[#6B647E] truncate">
                            {t.department} · ชั่งต่อเนื่อง {t.approvedWeeksCount}
                            {rounds.length > 0 ? `/${rounds.length}` : ''} รอบ
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 font-mono text-sm font-bold tabular-nums">
                            <span className="text-[#0F6A4B]">
                              -{t.totalLostPercent.toFixed(1)}%
                            </span>
                            <span className="text-[#4B4460]">
                              ({t.totalLostKg >= 0 ? `-${t.totalLostKg}` : `+${Math.abs(t.totalLostKg)}`} กก.)
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Real-Time School Leaderboard */}
            <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
                    ตารางอันดับคณะครูแบบเรียลไทม์
                  </h2>
                  <p className="text-xs text-[#6B647E]">
                    กดที่รายชื่อคุณครูเพื่อดูกราฟพัฒนาการรายบุคคลด้านล่าง
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Segmented Sort Control */}
                  <div className="flex items-center gap-1 p-1 bg-[#F5F2F8] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSortBy('percent')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        sortBy === 'percent'
                          ? 'bg-white text-[#1E1B2E] shadow-xs'
                          : 'text-[#6B647E] hover:text-[#1E1B2E]'
                      }`}
                    >
                      เรียงตาม % ลด
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortBy('kg')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        sortBy === 'kg'
                          ? 'bg-white text-[#1E1B2E] shadow-xs'
                          : 'text-[#6B647E] hover:text-[#1E1B2E]'
                      }`}
                    >
                      เรียงตาม กก.
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortBy('xp')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        sortBy === 'xp'
                          ? 'bg-white text-[#1E1B2E] shadow-xs'
                          : 'text-[#6B647E] hover:text-[#1E1B2E]'
                      }`}
                    >
                      เรียงตามเลเวล
                    </button>
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#7E7691] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="ค้นหาชื่อครู..."
                      className="pl-8 pr-3 py-1.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs min-h-[36px] w-36 sm:w-44 focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
                    />
                  </div>

                  {/* Department filter */}
                  <select
                    aria-label="กรองตามกลุ่มสาระ"
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs min-h-[36px] max-w-[160px]"
                  >
                    <option value="all">ทุกกลุ่มสาระ/ฝ่าย</option>
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="divide-y divide-[#F2EEF7]">
                {filteredLeaderboard.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[#6B647E]">
                    ไม่พบรายชื่อคุณครูที่ตรงกับเงื่อนไข
                  </div>
                ) : (
                  filteredLeaderboard.map((t) => {
                    const globalRank =
                      rankedTeachers.findIndex((x) => x.uid === t.uid) + 1;
                    const isMe = t.uid === myProfile.uid;
                    const isSelected = chartTeacherId === t.uid;
                    const lv = calculateLevelFromXp(t.xp);

                    return (
                      <button
                        key={t.uid}
                        type="button"
                        onClick={() => setChartTeacherId(t.uid)}
                        className={`w-full text-left py-3 px-3 rounded-2xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FFF0EB]/70'
                            : isMe
                              ? 'bg-[#F8F5FA]'
                              : 'hover:bg-[#FBF9F7]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 text-center font-mono text-sm font-bold text-[#4B4460] tabular-nums shrink-0">
                            {globalRank}
                          </span>
                          <AvatarCharacter
                            config={t.avatarConfig}
                            size={44}
                            level={t.level}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#1E1B2E] truncate">
                                {t.displayName}
                              </span>
                              {isMe && (
                                <span className="text-[11px] font-semibold text-[#E85D75] shrink-0">
                                  (คุณ)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#6B647E] truncate">
                              {t.nickname} · {t.department} · {lv.title}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 sm:gap-6 shrink-0 text-right font-mono tabular-nums">
                          <div className="hidden sm:block">
                            <div className="text-xs font-semibold text-[#1E1B2E]">
                              {t.currentWeight} กก.
                            </div>
                            <div className="text-[11px] text-[#7E7691]">
                              เริ่มต้น {t.startingWeight}
                            </div>
                          </div>
                          <div>
                            <div
                              className={`text-sm font-bold ${
                                t.totalLostKg > 0
                                  ? 'text-[#14967F]'
                                  : t.totalLostKg < 0
                                    ? 'text-[#C84B31]'
                                    : 'text-[#6B647E]'
                              }`}
                            >
                              {t.totalLostPercent > 0
                                ? `-${t.totalLostPercent.toFixed(1)}%`
                                : `${Math.abs(t.totalLostPercent).toFixed(1)}%`}
                            </div>
                            <div className="text-[11px] text-[#6B647E]">
                              {t.totalLostKg >= 0
                                ? `-${t.totalLostKg} กก.`
                                : `+${Math.abs(t.totalLostKg)} กก.`}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* Weekly & Individual Progress Charts */}
            <ChartsSection
              teachers={teachers}
              approvedLogs={approvedLogs}
              rounds={rounds}
              selectedTeacherId={chartTeacherId || myProfile.uid}
              onSelectTeacher={setChartTeacherId}
            />
          </>
        )}

        {activeTab === 'mylog' && (
          <div className="space-y-6">
            {/* Personal Summary Strip */}
            <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F2EEF7]">
                <div className="flex items-center gap-4">
                  <AvatarCharacter
                    config={myProfile.avatarConfig}
                    size={64}
                    level={myProfile.level}
                  />
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#1E1B2E]">
                      {myProfile.displayName} ({myProfile.nickname})
                    </h2>
                    <p className="text-xs text-[#6B647E]">
                      {myProfile.department} · {levelInfo.title} · {myProfile.xp} XP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLog(null);
                    setShowLogModal(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E85D75] hover:bg-[#D64560] text-white text-sm font-semibold min-h-[44px] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>ส่งบันทึกน้ำหนักสัปดาห์นี้</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5">
                <div className="p-3.5 rounded-2xl bg-[#F8F5FA]">
                  <div className="text-[11px] text-[#6B647E]">น้ำหนักตั้งต้น</div>
                  <div className="text-lg font-bold font-mono text-[#1E1B2E] tabular-nums mt-0.5">
                    {myProfile.startingWeight} กก.
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#E6F7F0]">
                  <div className="text-[11px] text-[#0F6A4B]">ปัจจุบัน (ผอ. ยืนยันแล้ว)</div>
                  <div className="text-lg font-bold font-mono text-[#0F6A4B] tabular-nums mt-0.5">
                    {myProfile.currentWeight} กก.
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FFF0EB]">
                  <div className="text-[11px] text-[#9D2745]">น้ำหนักที่ลดได้</div>
                  <div className="text-lg font-bold font-mono text-[#9D2745] tabular-nums mt-0.5">
                    {myProfile.totalLostKg >= 0 ? `-${myProfile.totalLostKg}` : `+${Math.abs(myProfile.totalLostKg)}`} กก.
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F1EDFF]">
                  <div className="text-[11px] text-[#51389A]">เป้าหมายของคุณ</div>
                  <div className="text-lg font-bold font-mono text-[#51389A] tabular-nums mt-0.5">
                    {myProfile.targetWeight} กก.
                  </div>
                </div>
              </div>
            </section>

            <ReminderBanner
              teacher={myProfile}
              currentWeek={settings.currentWeek}
              rounds={rounds}
              myLogs={myLogs}
              onOpenLogModal={() => {
                setEditingLog(null);
                setShowLogModal(true);
              }}
            />

            {/* Personal Chart */}
            <ChartsSection
              teachers={teachers}
              approvedLogs={approvedLogs}
              rounds={rounds}
              selectedTeacherId={myProfile.uid}
              onSelectTeacher={setChartTeacherId}
            />

            {/* Personal Weight Logs Timeline */}
            <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
                    ประวัติการส่งบันทึกน้ำหนักของคุณ
                  </h3>
                  <p className="text-xs text-[#6B647E]">
                    รายการที่สถานะ "รอ ผอ. ยืนยัน" สามารถแก้ไขหรือยกเลิกได้
                  </p>
                </div>
              </div>

              {myLogs.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[#FBF9F7] border border-dashed border-[#DFD8E8] space-y-3">
                  <TrendingDown className="w-8 h-8 text-[#E85D75] mx-auto" />
                  <p className="text-sm font-semibold text-[#1E1B2E]">
                    คุณยังไม่ได้ส่งบันทึกน้ำหนักรายสัปดาห์
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLog(null);
                      setShowLogModal(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#E85D75] text-white text-xs font-semibold min-h-[40px]"
                  >
                    บันทึกน้ำหนักครั้งแรกเลย
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#F0ECF5]">
                  {myLogs.map((log) => (
                    <div
                      key={log.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono font-bold text-base text-[#1E1B2E] tabular-nums">
                            {log.weightKg} กก.
                          </span>
                          <span className="text-xs text-[#6B647E]">
                            สัปดาห์ที่ {log.weekNumber} · {log.recordedDate}
                          </span>
                          {log.status === 'approved' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6A4B]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              ผอ. ยืนยันแล้ว
                            </span>
                          )}
                          {log.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                              <Clock className="w-3.5 h-3.5" />
                              รอ ผอ. ยืนยัน
                            </span>
                          )}
                          {log.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C84B31]">
                              <XCircle className="w-3.5 h-3.5" />
                              ส่งกลับแก้ไข
                            </span>
                          )}
                        </div>
                        {log.note && (
                          <p className="text-xs text-[#4B4460]">บันทึก: {log.note}</p>
                        )}
                        {log.directorComment && (
                          <p className="text-xs text-[#51389A] bg-[#F1EDFF] px-3 py-1.5 rounded-xl inline-block">
                            ความเห็นท่าน ผอ.: {log.directorComment}
                          </p>
                        )}
                      </div>

                      {log.status === 'pending' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLog(log);
                              setShowLogModal(true);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2DCEB] text-xs font-semibold text-[#4B4460] hover:bg-[#F8F5FA] min-h-[38px]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>แก้ไข</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePendingLog(log)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFF0EB] text-xs font-semibold text-[#9D2745] hover:bg-[#FCE0D7] min-h-[38px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ลบ</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'profile' && editAvatar && (
          <div className="space-y-6">
            {/* Level & XP Progress Card */}
            <section className="bg-gradient-to-r from-[#F1EDFF] via-[#F9F7FF] to-[#FFF0EB] border border-[#E2DCF5] rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <AvatarCharacter
                    config={editAvatar}
                    size={72}
                    level={myProfile.level}
                  />
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#51389A]">
                      <Sparkles className="w-4 h-4" />
                      <span>ระดับปัจจุบัน: Level {levelInfo.level}</span>
                    </div>
                    <h2 className="text-xl font-bold text-[#1E1B2E]">
                      {levelInfo.title}
                    </h2>
                    <p className="text-xs text-[#5E5873] mt-0.5">
                      สะสมแล้ว{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {myProfile.xp}
                      </span>{' '}
                      XP · ถัดไปที่ {levelInfo.nextLevelXp} XP
                    </p>
                  </div>
                </div>
                <div className="text-xs text-[#5E5873] bg-white/80 rounded-2xl px-4 py-3 border border-white max-w-xs">
                  <div className="font-semibold text-[#1E1B2E] mb-1">วิธีเก็บ XP อัปเลเวล</div>
                  <div>• ชั่งน้ำหนักและ ผอ. ยืนยัน: +100 XP / ครั้ง</div>
                  <div>• ลดน้ำหนักได้จริง: +150 XP / 1 กิโลกรัม</div>
                </div>
              </div>
              <div className="mt-4 h-3 w-full bg-white/80 rounded-full overflow-hidden border border-[#DFD6FA]">
                <div
                  className="h-full bg-[#7C5CFC] rounded-full transition-all duration-300"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
            </section>

            {/* Character & Profile Form */}
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 space-y-6"
            >
              <AvatarCustomizer
                value={editAvatar}
                onChange={setEditAvatar}
                level={myProfile.level}
              />

              <div className="pt-4 border-t border-[#F0ECF5] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                    ชื่อ-นามสกุล
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                    ชื่อเล่น
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={editNick}
                    onChange={(e) => setEditNick(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                    กลุ่มสาระ / ฝ่ายงาน
                  </label>
                  <select
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                    น้ำหนักเป้าหมาย (กก.)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={30}
                    max={250}
                    required
                    value={editTargetKg}
                    onChange={(e) => setEditTargetKg(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                    เวลาแจ้งเตือนประจำวัน
                  </label>
                  <input
                    type="time"
                    value={editReminderTime}
                    onChange={(e) => setEditReminderTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] cursor-pointer min-h-[42px]">
                    <span className="text-xs font-semibold text-[#4B4460] flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-[#E85D75]" />
                      <span>เปิดแจ้งเตือนชั่งน้ำหนัก</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={editReminderOn}
                      onChange={(e) => setEditReminderOn(e.target.checked)}
                      className="w-4 h-4 accent-[#E85D75]"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-3 rounded-2xl bg-[#E85D75] hover:bg-[#D64560] disabled:opacity-60 text-white text-sm font-semibold min-h-[46px]"
                >
                  {savingProfile ? 'กำลังบันทึก...' : 'บันทึกตัวละครและข้อมูลโปรไฟล์'}
                </button>
              </div>
            </form>

            {/* Personal PIN & Account Sync Security */}
            <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-lg">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1E1B2E]">
                  <Lock className="w-4 h-4 text-[#51389A]" />
                  <span>ความปลอดภัย & รหัสส่วนตัวข้ามเครื่อง</span>
                </div>
                <p className="text-xs text-[#6B647E]">
                  ล็อกอินด้วยบัญชี Gmail: <strong className="text-[#1E1B2E]">{user.email}</strong>{' '}
                  · สถานะรหัสส่วนตัว:{' '}
                  <strong className="text-[#51389A]">
                    {myPrivate?.hasPin ? 'เปิดใช้งานรหัส PIN แล้ว' : 'ยังไม่ได้ตั้งรหัส PIN'}
                  </strong>
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <input
                    type="password"
                    maxLength={12}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="ตั้งรหัสใหม่ 4-12 ตัว"
                    className="px-3.5 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs font-mono min-h-[40px] w-44"
                  />
                  <button
                    type="button"
                    disabled={savingPin || !newPin.trim()}
                    onClick={() => handleUpdatePin(false)}
                    className="px-4 py-2 rounded-xl bg-[#51389A] hover:bg-[#3F2980] disabled:opacity-50 text-white text-xs font-semibold min-h-[40px]"
                  >
                    บันทึกรหัส PIN
                  </button>
                  {myPrivate?.hasPin && (
                    <>
                      <button
                        type="button"
                        disabled={savingPin}
                        onClick={() => handleUpdatePin(true)}
                        className="px-3 py-2 rounded-xl border border-[#E2DCEB] text-xs font-semibold text-[#6B647E] hover:bg-[#F8F5FA] min-h-[40px]"
                      >
                        ยกเลิกรหัส
                      </button>
                      <button
                        type="button"
                        onClick={() => setPinUnlocked(false)}
                        className="px-3 py-2 rounded-xl bg-[#FEF6DF] text-xs font-semibold text-[#8F6008] min-h-[40px]"
                      >
                        ล็อกหน้าจอทันที
                      </button>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border border-[#E2DCEB] text-xs font-semibold text-[#9D2745] hover:bg-[#FFF0EB] min-h-[44px] shrink-0 self-start md:self-center"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ Gmail</span>
              </button>
            </section>
          </div>
        )}

        {activeTab === 'director' && (
          <DirectorPortal
            user={user}
            teachers={teachers}
            settings={settings}
            rounds={rounds}
            unlocked={directorUnlocked}
            onUnlocked={() => setDirectorUnlocked(true)}
            onLock={() => setDirectorUnlocked(false)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (4 tabs, <= 64px height) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E9E4EE] pb-safe">
        <div className="grid grid-cols-4 h-16 items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                  active ? 'text-[#E85D75]' : 'text-[#6B647E]'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-semibold mt-0.5 leading-tight">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Weight Log Modal */}
      {showLogModal && (
        <WeightLogModal
          teacher={myProfile}
          currentWeek={settings.currentWeek}
          rounds={rounds}
          editingLog={editingLog}
          onClose={() => {
            setShowLogModal(false);
            setEditingLog(null);
          }}
          onSaved={notify}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PsSlimApp />
    </ErrorBoundary>
  );
}
