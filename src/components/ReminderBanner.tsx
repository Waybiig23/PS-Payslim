import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCircle2 } from 'lucide-react';
import { getTodayIsoDate, type TeacherProfile, type WeightLog } from '../types/payslim';

interface ReminderBannerProps {
  teacher: TeacherProfile;
  currentWeek: number;
  myLogs: WeightLog[];
  onOpenLogModal: () => void;
}

export const ReminderBanner: React.FC<ReminderBannerProps> = ({
  teacher,
  currentWeek,
  myLogs,
  onOpenLogModal,
}) => {
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [dueTodayPrompt, setDueTodayPrompt] = useState(false);

  const today = getTodayIsoDate();
  const hasLoggedToday = myLogs.some((l) => l.recordedDate === today);
  const hasLoggedThisWeek = myLogs.some((l) => l.weekNumber === currentWeek);

  useEffect(() => {
    if (!teacher.reminderEnabled || hasLoggedToday) {
      setDueTodayPrompt(false);
      return;
    }

    const checkReminder = () => {
      const now = new Date();
      const [rh, rm] = teacher.reminderTime.split(':').map(Number);
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const targetMins = (rh || 7) * 60 + (rm || 30);

      if (nowMins >= targetMins) {
        setDueTodayPrompt(true);

        const lastNotifiedKey = `ps_payslim_notified_${teacher.uid}_${today}`;
        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted' &&
          !localStorage.getItem(lastNotifiedKey)
        ) {
          localStorage.setItem(lastNotifiedKey, '1');
          new Notification('PS PaySlim — ถึงเวลาบันทึกน้ำหนักประจำวันแล้ว!', {
            body: `สวัสดี ${teacher.nickname} อย่าลืมอัปเดตน้ำหนักสัปดาห์ที่ ${currentWeek} เพื่อรับ XP และลุ้นรางวัลจาก ผอ.!`,
          });
        }
      }
    };

    checkReminder();
    const timer = window.setInterval(checkReminder, 60000);
    return () => window.clearInterval(timer);
  }, [teacher.reminderEnabled, teacher.reminderTime, teacher.uid, teacher.nickname, hasLoggedToday, currentWeek, today]);

  const requestBrowserNotif = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      new Notification('เปิดการแจ้งเตือน PS PaySlim สำเร็จ!', {
        body: `ระบบจะเตือนคุณทุกวันเวลา ${teacher.reminderTime} น.`,
      });
    }
  };

  if (hasLoggedThisWeek && hasLoggedToday) {
    return (
      <div className="bg-[#E6F7F0] border border-[#BDE9D8] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#0D5C4E]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            วันนี้คุณส่งบันทึกน้ำหนักแล้ว! สัปดาห์ที่ {currentWeek} กำลังเดินหน้าเต็มกำลัง
          </span>
        </div>
        {notifPermission === 'default' && (
          <button
            type="button"
            onClick={requestBrowserNotif}
            className="text-xs font-semibold text-[#0D5C4E] underline hover:no-underline min-h-[36px]"
          >
            เปิดแจ้งเตือนบนเบราว์เซอร์
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        dueTodayPrompt
          ? 'bg-[#FFF0EB] border-[#F6C4B6]'
          : 'bg-[#FEF6DF] border-[#F3DFAA]'
      }`}
    >
      <div className="flex items-start sm:items-center gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            dueTodayPrompt ? 'bg-[#E85D75] text-white' : 'bg-[#F59E0B] text-white'
          }`}
        >
          {dueTodayPrompt ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
        </div>
        <div>
          <div className="text-xs sm:text-sm font-bold text-[#1E1B2E]">
            {hasLoggedThisWeek
              ? `แจ้งเตือนประจำวัน (ตั้งเวลา ${teacher.reminderTime} น.) — ติดตามความคืบหน้าวันนี้`
              : `ถึงเวลาชั่งน้ำหนักสัปดาห์ที่ ${currentWeek} แล้ว!`}
          </div>
          <div className="text-xs text-[#5E5873]">
            {hasLoggedThisWeek
              ? 'สามารถบันทึกเช็กอินเพิ่มเติมได้ หรือเปิดแจ้งเตือนไว้เพื่อกระตุ้นวินัยทุกวัน'
              : 'บันทึกน้ำหนักของคุณวันนี้เพื่อให้ท่าน ผอ. กฤษดาพร ยืนยันผลและอัปเดตอันดับเรียลไทม์'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {notifPermission === 'default' && (
          <button
            type="button"
            onClick={requestBrowserNotif}
            className="px-3 py-2 rounded-xl bg-white border border-[#DFD8E8] text-xs font-semibold text-[#4B4460] hover:bg-[#F8F5FA] min-h-[40px] whitespace-nowrap"
          >
            เปิดแจ้งเตือนมือถือ/คอม
          </button>
        )}
        <button
          type="button"
          onClick={onOpenLogModal}
          className="px-4 py-2 rounded-xl bg-[#E85D75] hover:bg-[#D64560] text-white text-xs font-semibold min-h-[40px] whitespace-nowrap"
        >
          บันทึกน้ำหนักเลย
        </button>
      </div>
    </div>
  );
};
