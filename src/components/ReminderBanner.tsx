import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, CalendarClock, CheckCircle2 } from 'lucide-react';
import {
  formatThaiDate,
  getTodayIsoDate,
  type TeacherProfile,
  type WeighInRound,
  type WeightLog,
} from '../types/payslim';

interface ReminderBannerProps {
  teacher: TeacherProfile;
  currentWeek: number;
  rounds: WeighInRound[];
  myLogs: WeightLog[];
  onOpenLogModal: () => void;
}

export const ReminderBanner: React.FC<ReminderBannerProps> = ({
  teacher,
  currentWeek,
  rounds,
  myLogs,
  onOpenLogModal,
}) => {
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [dueTodayPrompt, setDueTodayPrompt] = useState(false);

  const activeRound = useMemo(() => {
    const open = [...rounds].filter((r) => r.isOpen);
    if (open.length === 0) return null;
    const matchCurrent = open.find((r) => r.weekNumber === currentWeek);
    if (matchCurrent) return matchCurrent;
    open.sort((a, b) => b.weekNumber - a.weekNumber);
    return open[0];
  }, [rounds, currentWeek]);

  const today = getTodayIsoDate();
  const hasLoggedToday = myLogs.some((l) => l.recordedDate === today);
  const hasLoggedActiveRound = activeRound
    ? myLogs.some((l) => l.weekNumber === activeRound.weekNumber)
    : false;

  useEffect(() => {
    if (!teacher.reminderEnabled || !activeRound || hasLoggedActiveRound) {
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

        const lastNotifiedKey = `ps_payslim_notified_${teacher.uid}_${today}_w${activeRound.weekNumber}`;
        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted' &&
          !localStorage.getItem(lastNotifiedKey)
        ) {
          localStorage.setItem(lastNotifiedKey, '1');
          new Notification(
            `PS PaySlim — เปิดรับชั่งน้ำหนักสัปดาห์ที่ ${activeRound.weekNumber} แล้ว!`,
            {
              body: `สวัสดี ${teacher.nickname} รอบวันชั่ง ${formatThaiDate(activeRound.weighInDate)} กำลังเปิดรับบันทึกน้ำหนักอยู่ครับ`,
            }
          );
        }
      }
    };

    checkReminder();
    const timer = window.setInterval(checkReminder, 60000);
    return () => window.clearInterval(timer);
  }, [
    teacher.reminderEnabled,
    teacher.reminderTime,
    teacher.uid,
    teacher.nickname,
    activeRound,
    hasLoggedActiveRound,
    today,
  ]);

  const requestBrowserNotif = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      new Notification('เปิดการแจ้งเตือน PS PaySlim สำเร็จ!', {
        body: `ระบบจะเตือนคุณทุกวันเวลา ${teacher.reminderTime} น. เมื่อท่าน ผอ. เปิดรอบชั่งน้ำหนัก`,
      });
    }
  };

  if (!activeRound) {
    return (
      <div className="bg-[#F8F5FA] border border-[#E2DCEB] rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EAE4F0] text-[#5E5873] flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-[#1E1B2E]">
              รอท่าน ผอ. กำหนดวันชั่งน้ำหนักรอบถัดไป
            </div>
            <div className="text-xs text-[#6B647E]">
              สัปดาห์ไหนที่มีการชั่ง ท่าน ผอ. กฤษดาพร จะกดเปิดรอบและระบุวันที่ให้คุณครูบันทึกน้ำหนักครับ
            </div>
          </div>
        </div>
        {notifPermission === 'default' && (
          <button
            type="button"
            onClick={requestBrowserNotif}
            className="px-3 py-2 rounded-xl bg-white border border-[#DFD8E8] text-xs font-semibold text-[#4B4460] hover:bg-[#F8F5FA] min-h-[40px] whitespace-nowrap self-start sm:self-auto"
          >
            เปิดแจ้งเตือนมือถือ/คอม
          </button>
        )}
      </div>
    );
  }

  if (hasLoggedActiveRound || hasLoggedToday) {
    return (
      <div className="bg-[#E6F7F0] border border-[#BDE9D8] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#0D5C4E]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            คุณส่งบันทึกน้ำหนักรอบสัปดาห์ที่ {activeRound.weekNumber} ({formatThaiDate(activeRound.weighInDate)}) เรียบร้อยแล้ว!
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
            เปิดรอบชั่งน้ำหนักสัปดาห์ที่ {activeRound.weekNumber} · กำหนดวันที่{' '}
            {formatThaiDate(activeRound.weighInDate)}
          </div>
          <div className="text-xs text-[#5E5873]">
            {activeRound.title
              ? `${activeRound.title} — ส่งผลเพื่อให้ท่าน ผอ. กฤษดาพร ยืนยันผลและอัปเดตอันดับ`
              : 'ส่งน้ำหนักของคุณรอบนี้เพื่อให้ท่าน ผอ. กฤษดาพร ยืนยันผลและอัปเดตอันดับเรียลไทม์'}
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
          บันทึกน้ำหนักสัปดาห์ที่ {activeRound.weekNumber}
        </button>
      </div>
    </div>
  );
};
