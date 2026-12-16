import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { CalendarDays, Scale, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampNum,
  formatThaiDate,
  sanitizeStr,
  type TeacherProfile,
  type WeighInRound,
  type WeightLog,
} from '../types/payslim';

interface WeightLogModalProps {
  teacher: TeacherProfile;
  currentWeek: number;
  rounds: WeighInRound[];
  editingLog?: WeightLog | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const WeightLogModal: React.FC<WeightLogModalProps> = ({
  teacher,
  currentWeek,
  rounds,
  editingLog,
  onClose,
  onSaved,
}) => {
  const openRounds = useMemo(
    () =>
      [...rounds]
        .filter((r) => r.isOpen)
        .sort((a, b) => a.weekNumber - b.weekNumber),
    [rounds]
  );

  const initialWeek = useMemo(() => {
    if (editingLog) return editingLog.weekNumber;
    const matchCurrent = openRounds.find((r) => r.weekNumber === currentWeek);
    if (matchCurrent) return matchCurrent.weekNumber;
    if (openRounds.length > 0) return openRounds[openRounds.length - 1].weekNumber;
    return currentWeek;
  }, [editingLog, openRounds, currentWeek]);

  const [selectedWeek, setSelectedWeek] = useState<number>(initialWeek);
  const [weightKg, setWeightKg] = useState(
    String(editingLog?.weightKg ?? teacher.currentWeight)
  );
  const [note, setNote] = useState(editingLog?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedRound = useMemo(
    () => rounds.find((r) => r.weekNumber === selectedWeek) || null,
    [rounds, selectedWeek]
  );

  const canSubmitNew = openRounds.length > 0 && Boolean(selectedRound?.isOpen);
  const canSubmitEdit = Boolean(editingLog) && Boolean(selectedRound?.isOpen);
  const canSubmit = editingLog ? canSubmitEdit : canSubmitNew;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedRound || !selectedRound.isOpen) {
      setError('รอบชั่งน้ำหนักนี้ยังไม่ได้เปิดรับ หรือถูกปิดรอบแล้ว');
      return;
    }

    const wk = clampNum(Math.round(selectedRound.weekNumber), 1, 52);
    const kg = Number(clampNum(parseFloat(weightKg), 30, 250).toFixed(1));
    const scheduledDate = selectedRound.weighInDate;

    setSaving(true);
    try {
      if (editingLog) {
        const ref = doc(db, 'weightLogs', editingLog.id);
        await updateDoc(ref, {
          weekNumber: wk,
          recordedDate: scheduledDate,
          weightKg: kg,
          note: sanitizeStr(note, 240),
          teacherName: sanitizeStr(teacher.displayName, 60),
          updatedAt: serverTimestamp(),
        });
        onSaved('อัปเดตบันทึกน้ำหนักเรียบร้อยแล้ว (รอท่าน ผอ. ยืนยัน)');
      } else {
        const logId = `wl_${teacher.uid.slice(0, 10)}_${Date.now()}`;
        const ref = doc(db, 'weightLogs', logId);
        await setDoc(ref, {
          id: logId,
          teacherId: teacher.uid,
          teacherName: sanitizeStr(teacher.displayName, 60),
          weekNumber: wk,
          recordedDate: scheduledDate,
          weightKg: kg,
          note: sanitizeStr(note, 240),
          status: 'pending',
          directorComment: '',
          reviewedBy: '',
          isReviewed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onSaved(
          `ส่งบันทึกน้ำหนักสัปดาห์ที่ ${wk} (${formatThaiDate(scheduledDate)}) เรียบร้อย! กรุณารอท่าน ผอ. ยืนยันผล`
        );
      }
      onClose();
    } catch (err) {
      handleFirestoreError(
        err,
        editingLog ? OperationType.UPDATE : OperationType.CREATE,
        'weightLogs'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E9E4EE] p-6 shadow-xl space-y-5">
        <div className="w-10 h-1.5 bg-[#DFD8E8] rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF0EB] text-[#E85D75] flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1E1B2E]">
                {editingLog ? 'แก้ไขบันทึกน้ำหนัก (รอยืนยัน)' : 'บันทึกน้ำหนักตามรอบที่ ผอ. กำหนด'}
              </h3>
              <p className="text-xs text-[#6B647E]">
                ผลจะนับคะแนนเมื่อท่าน ผอ. กดยืนยันแล้วเท่านั้น
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6B647E] hover:bg-[#F8F5FA]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {openRounds.length === 0 && !editingLog ? (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-[#FEF6DF] border border-[#EED99B] text-center space-y-2">
              <CalendarDays className="w-8 h-8 text-[#8F6008] mx-auto" />
              <div className="text-sm font-bold text-[#1E1B2E]">
                ยังไม่มีรอบชั่งน้ำหนักที่ ผอ. เปิดรับในขณะนี้
              </div>
              <p className="text-xs text-[#6B5416] leading-relaxed">
                การชั่งน้ำหนักแต่ละสัปดาห์ต้องรอให้ท่าน ผอ. กฤษดาพร กดสร้างกำหนดการและวันชั่งก่อน จึงจะสามารถส่งบันทึกน้ำหนักได้ครับ
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-2xl bg-[#1E1B2E] text-white text-sm font-semibold"
            >
              รับทราบ
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                เลือกรอบสัปดาห์ที่ ผอ. กำหนดวันชั่ง
              </label>
              {openRounds.length > 0 ? (
                <select
                  value={selectedWeek}
                  onChange={(e) => setSelectedWeek(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-semibold text-[#1E1B2E] focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
                >
                  {openRounds.map((r) => (
                    <option key={r.id} value={r.weekNumber}>
                      สัปดาห์ที่ {r.weekNumber} · {formatThaiDate(r.weighInDate)}
                      {r.title ? ` (${r.title})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF0EB] border border-[#F7C5B8] text-xs text-[#9D2745]">
                  รอบสัปดาห์ที่ {selectedWeek} ถูกท่าน ผอ. ปิดรับแล้ว ไม่สามารถแก้ไขได้
                </div>
              )}

              {selectedRound && (
                <p className="text-[11px] text-[#0F6A4B] font-medium mt-1.5">
                  วันที่ชั่งตามกำหนด: {formatThaiDate(selectedRound.weighInDate)}
                  {selectedRound.title ? ` · ${selectedRound.title}` : ''}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                น้ำหนักที่ชั่งได้ (กิโลกรัม)
              </label>
              <input
                type="number"
                step="0.1"
                min={30}
                max={250}
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5FA] border border-[#E2DCEB] text-xl font-mono font-bold text-[#1E1B2E] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
              <p className="text-[11px] text-[#6B647E] mt-1">
                น้ำหนักล่าสุดที่ยืนยันแล้ว:{' '}
                <span className="font-mono tabular-nums">{teacher.currentWeight}</span> กก.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                บันทึกภารกิจ / เคล็ดลับสัปดาห์นี้ (ไม่บังคับ)
              </label>
              <textarea
                rows={2}
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น งดชานมไข่มุก 7 วัน เดินรอบสนามโรงเรียนหลังเลิกเรียน"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>

            {error && <p className="text-xs text-[#C84B31]">{error}</p>}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[46px] rounded-2xl border border-[#E2DCEB] text-sm font-semibold text-[#4B4460] hover:bg-[#F8F5FA]"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving || !canSubmit}
                className="flex-[2] min-h-[46px] rounded-2xl bg-[#E85D75] hover:bg-[#D64560] disabled:opacity-50 text-white text-sm font-semibold"
              >
                {saving ? 'กำลังส่งข้อมูล...' : 'ส่งให้ ผอ. ยืนยัน'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
