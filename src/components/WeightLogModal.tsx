import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Scale, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampNum,
  getTodayIsoDate,
  sanitizeStr,
  type TeacherProfile,
  type WeightLog,
} from '../types/payslim';

interface WeightLogModalProps {
  teacher: TeacherProfile;
  currentWeek: number;
  editingLog?: WeightLog | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const WeightLogModal: React.FC<WeightLogModalProps> = ({
  teacher,
  currentWeek,
  editingLog,
  onClose,
  onSaved,
}) => {
  const [weekNumber, setWeekNumber] = useState(
    String(editingLog?.weekNumber ?? currentWeek)
  );
  const [recordedDate, setRecordedDate] = useState(
    editingLog?.recordedDate ?? getTodayIsoDate()
  );
  const [weightKg, setWeightKg] = useState(
    String(editingLog?.weightKg ?? teacher.currentWeight)
  );
  const [note, setNote] = useState(editingLog?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const wk = clampNum(Math.round(Number(weekNumber)), 1, 52);
    const kg = Number(clampNum(parseFloat(weightKg), 30, 250).toFixed(1));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(recordedDate)) {
      setError('รูปแบบวันที่ไม่ถูกต้อง');
      return;
    }

    setSaving(true);
    try {
      if (editingLog) {
        const ref = doc(db, 'weightLogs', editingLog.id);
        await updateDoc(ref, {
          weekNumber: wk,
          recordedDate,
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
          recordedDate,
          weightKg: kg,
          note: sanitizeStr(note, 240),
          status: 'pending',
          directorComment: '',
          reviewedBy: '',
          isReviewed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onSaved('ส่งบันทึกน้ำหนักเรียบร้อย! กรุณารอท่าน ผอ. กฤษดาพร ยืนยันผล');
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
                {editingLog ? 'แก้ไขบันทึกน้ำหนัก (รอยืนยัน)' : 'บันทึกน้ำหนักรายสัปดาห์'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                สัปดาห์ที่
              </label>
              <input
                type="number"
                min={1}
                max={52}
                required
                value={weekNumber}
                onChange={(e) => setWeekNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4460] mb-1.5">
                วันที่ชั่งน้ำหนัก
              </label>
              <input
                type="date"
                required
                value={recordedDate}
                onChange={(e) => setRecordedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E85D75]"
              />
            </div>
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
              น้ำหนักล่าสุดที่ยืนยันแล้ว: <span className="font-mono tabular-nums">{teacher.currentWeight}</span> กก.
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
              disabled={saving}
              className="flex-[2] min-h-[46px] rounded-2xl bg-[#E85D75] hover:bg-[#D64560] disabled:opacity-60 text-white text-sm font-semibold"
            >
              {saving ? 'กำลังส่งข้อมูล...' : 'ส่งให้ ผอ. ยืนยัน'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
