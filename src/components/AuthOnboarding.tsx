import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import {
  CheckCircle2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampNum,
  DEFAULT_AVATAR_CONFIG,
  DEPARTMENTS,
  getTodayIsoDate,
  sanitizeStr,
  SCHOOL_LOGO_PATH,
  sha256Hex,
  type AvatarConfig,
  type TeacherPrivate,
  type TeacherProfile,
} from '../types/payslim';
import { AvatarCustomizer } from './AvatarCharacter';

interface LoginScreenProps {
  authError: string | null;
  onDirectorEntry: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ authError, onDirectorEntry }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showForgotBox, setShowForgotBox] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [resetMessage, setResetMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const handleGoogleSignIn = async (asDirector = false) => {
    setSigningIn(true);
    setLocalError(null);
    if (asDirector) {
      onDirectorEntry();
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบด้วย Gmail ได้';
      setLocalError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailTrimmed = resetEmail.trim();
    if (!emailTrimmed) return;
    setResetSending(true);
    setResetMessage(null);
    try {
      await sendPasswordResetEmail(auth, emailTrimmed);
      setResetMessage({
        type: 'ok',
        text: `ส่งลิงก์สำหรับเปลี่ยนรหัสผ่านไปที่ ${emailTrimmed} เรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมายหรือโฟลเดอร์สแปม`,
      });
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setResetMessage({
          type: 'err',
          text: 'ระบบส่งอีเมลรีเซ็ตรหัสผ่านของ Firebase ยังไม่ได้เปิดใช้งานผู้ให้บริการ Email/Password (แอดมินสามารถเปิดได้ที่ Firebase Console > Authentication > Sign-in method > Email/Password) หรือคุณสามารถกด "เข้าสู่ระบบด้วย Gmail" เพื่อใช้งานและตั้งรหัส PIN ใหม่ได้ทันที',
        });
      } else if (code === 'auth/user-not-found') {
        setResetMessage({
          type: 'err',
          text: 'ไม่พบบัญชีอีเมลนี้ในระบบ กรุณากด "เข้าสู่ระบบด้วย Gmail" เพื่อลงทะเบียนครั้งแรก',
        });
      } else {
        setResetMessage({
          type: 'err',
          text: 'ไม่สามารถส่งอีเมลรีเซ็ตได้ในขณะนี้ กรุณาตรวจสอบอีเมลและลองใหม่อีกครั้ง',
        });
      }
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF9F7] flex flex-col justify-center p-4 sm:p-6">
      <div className="max-w-4xl w-full mx-auto bg-white border border-[#E9E4EE] rounded-3xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Brand & Policy Story */}
        <div className="lg:col-span-6 p-7 sm:p-10 bg-gradient-to-br from-[#FFF0EB] via-[#FEF6DF] to-[#E6F7F0] flex flex-col justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <img
              src={SCHOOL_LOGO_PATH}
              alt="ตราโรงเรียนบ้านป่าเสร้า"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover bg-white border border-[#E9E4EE] p-1 shrink-0"
            />
            <div>
              <div className="text-xs font-semibold text-[#5E5873]">โรงเรียนบ้านป่าเสร้า</div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1E1B2E] leading-tight">
                PS Slim
              </h1>
              <div className="text-xs font-semibold text-[#B84225]">ผอมปั๊บ รับรางวัล</div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1E1B2E] leading-snug">
              สุขภาพดีทั้งคณะครู
              <br />
              ลดอย่างต่อเนื่อง พิชิตรางวัล
            </h2>
            <p className="text-sm text-[#4B4460] leading-relaxed">
              โครงการส่งเสริมสุขภาพตามนโยบายของ{' '}
              <strong className="text-[#1E1B2E]">ท่าน ผอ.กฤษดาพร นทีนันทน์</strong>{' '}
              ชั่งน้ำหนักอย่างต่อเนื่องสม่ำเสมอตั้งแต่สัปดาห์แรกจนถึงสัปดาห์สุดท้าย ผู้ที่ลดน้ำหนักได้เยอะที่สุดและดีที่สุด อันดับ 1, 2, 3 รับรางวัลเมื่อ ผอ. กดสรุปผล
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/10 text-xs text-[#4B4460]">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#14967F] shrink-0" />
              <span>ซิงค์ข้อมูลข้ามทุกเครื่อง</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E85D75] shrink-0" />
              <span>ยืนยันผลโดย ผอ.</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Action */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center">
          <div className="max-w-sm w-full mx-auto space-y-6">
            <div>
              <h3 className="text-xl font-bold text-[#1E1B2E]">เข้าสู่ระบบคณะครู</h3>
              <p className="text-sm text-[#6B647E] mt-1.5">
                ล็อกอินด้วยบัญชี Gmail ของคุณเอง เพื่อบันทึกน้ำหนัก สร้างตัวละคร และเชื่อมข้อมูลอัตโนมัติทั้งมือถือและคอมพิวเตอร์
              </p>
            </div>

            {(authError || localError) && (
              <div className="p-3.5 rounded-2xl bg-[#FFF0EB] border border-[#F7C5B8] text-xs text-[#9D2745]">
                {authError || localError}
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => handleGoogleSignIn(false)}
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#E85D75] hover:bg-[#D64560] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'กำลังเชื่อมต่อ Gmail...' : 'เข้าสู่ระบบด้วย Gmail'}</span>
              </button>

              <button
                type="button"
                disabled={signingIn}
                onClick={() => handleGoogleSignIn(true)}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#FEF6DF] hover:bg-[#FCEEBF] border border-[#EED99B] disabled:opacity-60 text-[#7A5103] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>หน้าผู้อำนวยการ (สำหรับ ผอ. / แอดมิน)</span>
              </button>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowForgotBox((v) => !v);
                  setResetMessage(null);
                }}
                className="text-xs font-semibold text-[#51389A] hover:underline inline-flex items-center gap-1.5 min-h-[36px]"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>ลืมรหัส? ส่งลิงก์เปลี่ยนรหัสไปที่อีเมล</span>
              </button>

              {showForgotBox && (
                <form
                  onSubmit={handleSendResetEmail}
                  className="mt-2 p-4 rounded-2xl bg-[#F8F5FA] border border-[#E2DCEB] space-y-3"
                >
                  <div className="text-xs font-semibold text-[#1E1B2E]">
                    กรอกอีเมล Gmail เพื่อรับลิงก์ตั้งรหัสผ่านใหม่
                  </div>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD8E8] text-xs focus:outline-none focus:ring-2 focus:ring-[#51389A]"
                  />
                  {resetMessage && (
                    <div
                      className={`p-2.5 rounded-xl text-[11px] leading-relaxed ${
                        resetMessage.type === 'ok'
                          ? 'bg-[#E6F7F0] text-[#0F6A4B]'
                          : 'bg-[#FFF0EB] text-[#9D2745]'
                      }`}
                    >
                      {resetMessage.text}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={resetSending || !resetEmail.trim()}
                    className="w-full min-h-[40px] rounded-xl bg-[#51389A] hover:bg-[#3F2980] disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {resetSending ? 'กำลังส่งอีเมล...' : 'ส่งลิงก์เปลี่ยนรหัสไปในอีเมล'}
                  </button>
                </form>
              )}
            </div>

            <div className="text-xs text-[#7E7691] space-y-1.5 leading-relaxed">
              <p>• หลังล็อกอินครั้งแรก คุณสามารถตั้งรหัสส่วนตัว (PIN) และสร้างตัวละครประจำตัวได้ทันที</p>
              <p>• ผลการชั่งน้ำหนักทุกครั้งจะเข้าสู่คิวรอการยืนยันจากผู้อำนวยการก่อนอัปเดตอันดับ</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PinLockScreenProps {
  user: User;
  profile: TeacherProfile;
  privateData: TeacherPrivate;
  onUnlocked: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  user,
  profile,
  privateData,
  onUnlocked,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const [forgotMode, setForgotMode] = useState(false);
  const [emailSentStatus, setEmailSentStatus] = useState<string | null>(null);
  const [verifiedForNewPin, setVerifiedForNewPin] = useState(false);
  const [newPin1, setNewPin1] = useState('');
  const [newPin2, setNewPin2] = useState('');
  const [savingNewPin, setSavingNewPin] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setChecking(true);
    setError('');
    try {
      const hashed = await sha256Hex(pin.trim());
      if (hashed === privateData.pinHash) {
        onUnlocked();
      } else {
        setError('รหัสส่วนตัวไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleForgotSendEmailAndVerify = async () => {
    setChecking(true);
    setError('');
    setEmailSentStatus(null);
    const targetEmail = user.email || privateData.email;

    if (targetEmail) {
      try {
        await sendPasswordResetEmail(auth, targetEmail);
        setEmailSentStatus(
          `ส่งอีเมลแจ้งรีเซ็ตรหัสไปยัง ${targetEmail} แล้ว และคุณสามารถยืนยันบัญชี Gmail เพื่อตั้งรหัส PIN ใหม่ด้านล่างได้ทันที`
        );
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          setEmailSentStatus(
            `กรุณายืนยันตัวตนผ่านหน้าต่าง Gmail (${targetEmail}) เพื่อตั้งรหัส PIN ใหม่ได้ทันที (หมายเหตุ: หากต้องการส่งลิงก์ทาง Email/Password โดยตรง แอดมินสามารถเปิด Email/Password ใน Firebase Console ได้)`
          );
        }
      }
    }

    try {
      const res = await signInWithPopup(auth, googleProvider);
      if (res.user.uid === user.uid) {
        setVerifiedForNewPin(true);
      } else {
        setError('กรุณาเลือกบัญชี Gmail เดียวกันกับที่ลงทะเบียนไว้');
      }
    } catch {
      setError('ไม่สามารถยืนยันตัวตนผ่าน Gmail ได้ กรุณาลองใหม่');
    } finally {
      setChecking(false);
    }
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const p1 = newPin1.trim();
    const p2 = newPin2.trim();
    if (p1.length < 4 || p1.length > 12) {
      setError('รหัสส่วนตัวใหม่ต้องมีความยาว 4–12 ตัวอักษร');
      return;
    }
    if (p1 !== p2) {
      setError('รหัสส่วนตัวทั้งสองช่องไม่ตรงกัน');
      return;
    }

    setSavingNewPin(true);
    try {
      const nextHash = await sha256Hex(p1);
      await updateDoc(doc(db, 'teacherPrivate', user.uid), {
        pinHash: nextHash,
        hasPin: true,
        updatedAt: serverTimestamp(),
      });
      onUnlocked();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teacherPrivate/${user.uid}`);
    } finally {
      setSavingNewPin(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF9F7] flex items-center justify-center p-4">
      <div className="max-w-sm w-full bg-white border border-[#E9E4EE] rounded-3xl p-6 sm:p-7 shadow-sm space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#F1EDFF] text-[#51389A] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-[#1E1B2E]">สวัสดี {profile.nickname}</h2>
          <p className="text-xs text-[#6B647E]">
            {forgotMode
              ? 'กู้คืนและตั้งรหัสส่วนตัวใหม่ผ่านอีเมล Gmail ของคุณ'
              : 'กรุณากรอกรหัสส่วนตัวที่คุณตั้งไว้ เพื่อเข้าถึงข้อมูลบนอุปกรณ์นี้'}
          </p>
        </div>

        {!forgotMode ? (
          <form onSubmit={handleUnlock} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              maxLength={12}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="กรอกรหัสส่วนตัว (PIN)"
              className="w-full px-4 py-3 rounded-2xl bg-[#F8F5FA] border border-[#E2DCEB] text-center font-mono text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              autoFocus
            />
            {error && <p className="text-xs text-[#C84B31] text-center">{error}</p>}
            <button
              type="submit"
              disabled={checking || !pin.trim()}
              className="w-full min-h-[46px] rounded-2xl bg-[#E85D75] hover:bg-[#D64560] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {checking ? 'กำลังตรวจสอบ...' : 'ปลดล็อกเข้าใช้งาน'}
            </button>
          </form>
        ) : verifiedForNewPin ? (
          <form onSubmit={handleSaveNewPin} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-[#E6F7F0] text-[#0F6A4B] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>ยืนยันบัญชี Gmail สำเร็จ! กรุณาตั้งรหัสส่วนตัวใหม่</span>
            </div>
            <input
              type="password"
              maxLength={12}
              value={newPin1}
              onChange={(e) => setNewPin1(e.target.value)}
              placeholder="รหัสส่วนตัวใหม่ (4-12 ตัว)"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#51389A]"
              autoFocus
            />
            <input
              type="password"
              maxLength={12}
              value={newPin2}
              onChange={(e) => setNewPin2(e.target.value)}
              placeholder="ยืนยันรหัสส่วนตัวใหม่อีกครั้ง"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#51389A]"
            />
            {error && <p className="text-xs text-[#C84B31] text-center">{error}</p>}
            <button
              type="submit"
              disabled={savingNewPin}
              className="w-full min-h-[46px] rounded-2xl bg-[#51389A] hover:bg-[#3F2980] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {savingNewPin ? 'กำลังบันทึกรหัสใหม่...' : 'บันทึกรหัสใหม่และเข้าใช้งาน'}
            </button>
          </form>
        ) : (
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-2xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs text-[#4B4460] space-y-1">
              <div className="font-semibold text-[#1E1B2E]">อีเมลที่ผูกไว้กับบัญชีนี้:</div>
              <div className="font-mono text-[#51389A] break-all">
                {user.email || privateData.email}
              </div>
            </div>
            {emailSentStatus && (
              <div className="p-3 rounded-xl bg-[#E6F7F0] text-[#0F6A4B] text-[11px] leading-relaxed">
                {emailSentStatus}
              </div>
            )}
            {error && <p className="text-xs text-[#C84B31] text-center">{error}</p>}
            <button
              type="button"
              disabled={checking}
              onClick={handleForgotSendEmailAndVerify}
              className="w-full min-h-[46px] rounded-2xl bg-[#51389A] hover:bg-[#3F2980] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" />
              <span>{checking ? 'กำลังส่งคำขอ...' : 'ส่งลิงก์ไปที่อีเมล & ตั้งรหัสใหม่'}</span>
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-[#F0ECF5] flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setForgotMode((v) => !v);
              setError('');
              setEmailSentStatus(null);
            }}
            className="text-[#51389A] font-medium hover:underline min-h-[40px]"
          >
            {forgotMode ? 'กลับไปกรอกรหัสเดิม' : 'ลืมรหัส? ส่งไปที่อีเมล'}
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="text-[#6B647E] hover:text-[#1E1B2E] inline-flex items-center gap-1 min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface OnboardingWizardProps {
  user: User;
  onComplete: () => void;
  onDirectorEntry: () => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  user,
  onComplete,
  onDirectorEntry,
}) => {
  const defaultName = user.displayName || user.email?.split('@')[0] || 'คุณครู';
  const [displayName, setDisplayName] = useState(defaultName.slice(0, 60));
  const [nickname, setNickname] = useState(defaultName.split(' ')[0].slice(0, 30));
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [startingWeight, setStartingWeight] = useState('68');
  const [targetWeight, setTargetWeight] = useState('60');
  const [reminderTime, setReminderTime] = useState('07:30');
  const [personalPin, setPersonalPin] = useState('');
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(DEFAULT_AVATAR_CONFIG);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = sanitizeStr(displayName, 60);
    const cleanNick = sanitizeStr(nickname, 30);
    const startW = clampNum(parseFloat(startingWeight), 30, 250);
    const targetW = clampNum(parseFloat(targetWeight), 30, 250);

    if (!cleanName || !cleanNick) {
      setError('กรุณากรอกชื่อ-นามสกุล และชื่อเล่นของคุณ');
      return;
    }

    const pinClean = personalPin.trim();
    if (pinClean && (pinClean.length < 4 || pinClean.length > 12)) {
      setError('รหัสส่วนตัว (PIN) ควรมีความยาว 4-12 ตัวอักษร');
      return;
    }

    setSaving(true);
    try {
      const pinHash = pinClean ? await sha256Hex(pinClean) : '';
      const batch = writeBatch(db);
      const teacherRef = doc(db, 'teachers', user.uid);
      const privateRef = doc(db, 'teacherPrivate', user.uid);

      const profilePayload = {
        uid: user.uid,
        displayName: cleanName,
        nickname: cleanNick,
        department: sanitizeStr(department, 60),
        startingWeight: Number(startW.toFixed(1)),
        targetWeight: Number(targetW.toFixed(1)),
        currentWeight: Number(startW.toFixed(1)),
        totalLostKg: 0,
        totalLostPercent: 0,
        xp: 0,
        level: 1,
        approvedWeeksCount: 0,
        reminderEnabled: true,
        reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime) ? reminderTime : '07:30',
        avatarConfig,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const privatePayload = {
        uid: user.uid,
        email: sanitizeStr(user.email || `${user.uid}@gmail.com`, 160),
        pinHash,
        hasPin: Boolean(pinHash),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(teacherRef, profilePayload);
      batch.set(privateRef, privatePayload);
      await batch.commit();
      onComplete();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `teachers/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF9F7] py-6 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white border border-[#E9E4EE] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#F0ECF5] pb-4">
          <div className="flex items-center gap-3">
            <img
              src={SCHOOL_LOGO_PATH}
              alt="ตราโรงเรียนบ้านป่าเสร้า"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-[#E9E4EE]"
            />
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[#1E1B2E]">
                ลงทะเบียนเข้าร่วม PS Slim
              </h1>
              <p className="text-xs text-[#6B647E]">
                บัญชี Gmail: {user.email} · วันที่เริ่ม {getTodayIsoDate()}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDirectorEntry}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A5103] bg-[#FEF6DF] hover:bg-[#FCEEBF] border border-[#EED99B] px-3 py-2 rounded-xl min-h-[40px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>หน้าผู้อำนวยการ</span>
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="text-xs text-[#6B647E] hover:text-[#1E1B2E] px-3 py-2 rounded-xl border border-[#E9E4EE] min-h-[40px]"
            >
              เปลี่ยนบัญชี
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                ชื่อ-นามสกุล
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                ชื่อเล่น (แสดงบนบอร์ดอันดับ)
              </label>
              <input
                type="text"
                required
                maxLength={30}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                กลุ่มสาระ / ฝ่ายงาน
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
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
                เวลาแจ้งเตือนบันทึกน้ำหนักประจำวัน
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                น้ำหนักตั้งต้น (กก.)
              </label>
              <input
                type="number"
                step="0.1"
                min="30"
                max="250"
                required
                value={startingWeight}
                onChange={(e) => setStartingWeight(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                น้ำหนักเป้าหมาย (กก.)
              </label>
              <input
                type="number"
                step="0.1"
                min="30"
                max="250"
                required
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F1EDFF]/60 border border-[#DFD6FA]">
            <label className="block text-xs font-semibold text-[#4527A0] mb-1">
              ตั้งรหัสส่วนตัวของคุณ (ไม่บังคับ — 4 ถึง 12 ตัวอักษร)
            </label>
            <p className="text-[11px] text-[#5E5873] mb-2">
              ใช้สำหรับล็อกข้อมูลของคุณเวลาสลับใช้งานบนเครื่องส่วนรวมของโรงเรียน (เปลี่ยนได้ภายหลัง)
            </p>
            <input
              type="password"
              maxLength={12}
              value={personalPin}
              onChange={(e) => setPersonalPin(e.target.value)}
              placeholder="เว้นว่างได้ หรือตั้งรหัสเช่น 1234"
              className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-white border border-[#D4C7F7] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#7C5CFC]"
            />
          </div>

          <AvatarCustomizer value={avatarConfig} onChange={setAvatarConfig} level={1} />

          {error && (
            <div className="p-3 rounded-xl bg-[#FFF0EB] text-xs text-[#9D2745]">{error}</div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-2xl bg-[#E85D75] hover:bg-[#D64560] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {saving ? 'กำลังบันทึกข้อมูลและสร้างตัวละคร...' : 'เริ่มแข่งขันลดน้ำหนักเลย!'}
          </button>
        </form>
      </div>
    </div>
  );
};
