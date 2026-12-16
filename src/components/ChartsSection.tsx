import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatThaiDate,
  type TeacherProfile,
  type WeighInRound,
  type WeightLog,
} from '../types/payslim';
import { AvatarCharacter } from './AvatarCharacter';

interface ChartsSectionProps {
  teachers: TeacherProfile[];
  approvedLogs: WeightLog[];
  rounds: WeighInRound[];
  selectedTeacherId: string;
  onSelectTeacher: (uid: string) => void;
}

export const ChartsSection: React.FC<ChartsSectionProps> = ({
  teachers,
  approvedLogs,
  rounds,
  selectedTeacherId,
  onSelectTeacher,
}) => {
  // 1. Weekly School Summary Chart: total school kg lost & participant check-ins per scheduled/logged week
  const weeklySummaryData = useMemo(() => {
    const teacherMap = new Map(teachers.map((t) => [t.uid, t]));
    const roundMap = new Map(rounds.map((r) => [r.weekNumber, r]));
    const weekBuckets = new Map<
      number,
      { week: number; totalLostKg: number; logsCount: number; teacherSeen: Set<string> }
    >();

    const weekSet = new Set<number>();
    rounds.forEach((r) => weekSet.add(r.weekNumber));
    approvedLogs.forEach((l) => weekSet.add(l.weekNumber));
    const sortedWeeks = Array.from(weekSet).sort((a, b) => a - b);

    sortedWeeks.forEach((w) => {
      weekBuckets.set(w, { week: w, totalLostKg: 0, logsCount: 0, teacherSeen: new Set() });
    });

    approvedLogs.forEach((log) => {
      const bucket = weekBuckets.get(log.weekNumber);
      if (bucket) {
        bucket.logsCount += 1;
        bucket.teacherSeen.add(log.teacherId);
      }
    });

    // For each scheduled/logged week w, sum (startingWeight - latestWeightUpToWeekW)
    const sortedLogs = [...approvedLogs].sort((a, b) => a.weekNumber - b.weekNumber);
    return Array.from(weekBuckets.values()).map((bucket) => {
      const latestByTeacher = new Map<string, number>();
      sortedLogs.forEach((log) => {
        if (log.weekNumber <= bucket.week) {
          latestByTeacher.set(log.teacherId, log.weightKg);
        }
      });

      let schoolLost = 0;
      latestByTeacher.forEach((wKg, tId) => {
        const t = teacherMap.get(tId);
        if (t) {
          schoolLost += t.startingWeight - wKg;
        }
      });

      const roundInfo = roundMap.get(bucket.week);
      return {
        label: roundInfo
          ? `ส.${bucket.week} (${formatThaiDate(roundInfo.weighInDate).replace(/^[ก-ฮ]+\.\s/, '')})`
          : `สัปดาห์ ${bucket.week}`,
        week: bucket.week,
        schoolLostKg: Number(schoolLost.toFixed(1)),
        participants: bucket.teacherSeen.size,
      };
    });
  }, [teachers, approvedLogs, rounds]);

  // 2. Individual Teacher Progress Chart
  const selectedTeacher = useMemo(
    () => teachers.find((t) => t.uid === selectedTeacherId) || teachers[0] || null,
    [teachers, selectedTeacherId]
  );

  const individualSeries = useMemo(() => {
    if (!selectedTeacher) return [];
    const logs = approvedLogs
      .filter((l) => l.teacherId === selectedTeacher.uid)
      .sort((a, b) => {
        if (a.weekNumber !== b.weekNumber) return a.weekNumber - b.weekNumber;
        return a.recordedDate.localeCompare(b.recordedDate);
      });

    const points = [
      {
        label: 'เริ่มต้น',
        weightKg: Number(selectedTeacher.startingWeight.toFixed(1)),
        date: 'วันเริ่มต้น',
      },
    ];

    logs.forEach((l) => {
      points.push({
        label: `ส.${l.weekNumber}`,
        weightKg: Number(l.weightKg.toFixed(1)),
        date: l.recordedDate,
      });
    });

    return points;
  }, [selectedTeacher, approvedLogs]);

  const yDomain = useMemo(() => {
    if (!selectedTeacher) return [40, 100];
    const weights = individualSeries.map((p) => p.weightKg);
    weights.push(selectedTeacher.targetWeight);
    const min = Math.floor(Math.min(...weights) - 2);
    const max = Math.ceil(Math.max(...weights) + 2);
    return [Math.max(25, min), max];
  }, [individualSeries, selectedTeacher]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Weekly School Summary Chart */}
      <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
              สรุปผลลดน้ำหนักรายสัปดาห์ (ทั้งโรงเรียน)
            </h3>
            <p className="text-xs text-[#6B647E] mt-0.5">
              ยอดกิโลกรัมสะสมที่คณะครูลดได้หลังท่าน ผอ. ยืนยันผลแล้ว
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-[#14967F] whitespace-nowrap shrink-0 tabular-nums">
            รวม {weeklySummaryData.length} สัปดาห์
          </span>
        </div>

        {approvedLogs.length === 0 ? (
          <div className="h-[240px] flex flex-col items-center justify-center text-center bg-[#FBF9F7] rounded-2xl border border-dashed border-[#DFD8E8] p-6">
            <p className="text-sm font-semibold text-[#4B4460]">ยังไม่มีผลชั่งน้ำหนักที่ได้รับการยืนยัน</p>
            <p className="text-xs text-[#7E7691] mt-1">
              เมื่อคณะครูบันทึกน้ำหนักและท่าน ผอ. กดยืนยัน กราฟสรุปรายสัปดาห์จะแสดงที่นี่อัตโนมัติ
            </p>
          </div>
        ) : (
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySummaryData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF5" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#6B647E' }}
                  axisLine={{ stroke: '#E9E4EE' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#6B647E' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
                />
                <Tooltip
                  cursor={{ fill: '#F8F5FA' }}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #E9E4EE',
                    boxShadow: '0 8px 24px rgba(30,27,46,0.08)',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    if (name === 'schoolLostKg') return [`${value} กก.`, 'ลดได้สะสมทั้งโรงเรียน'];
                    return [`${value} คน`, 'ครูที่ชั่งสัปดาห์นี้'];
                  }}
                />
                <Bar
                  dataKey="schoolLostKg"
                  fill="#66C7B4"
                  radius={[10, 10, 4, 4]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Individual Teacher Progress Chart */}
      <section className="bg-white border border-[#E9E4EE] rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1E1B2E]">
              กราฟพัฒนาการรายบุคคล
            </h3>
            <p className="text-xs text-[#6B647E] mt-0.5">
              เลือกดูพัฒนาการและแนวโน้มน้ำหนักของครูแต่ละท่านได้ทันที
            </p>
          </div>
          {teachers.length > 0 && (
            <select
              aria-label="เลือกคุณครูเพื่อดูกราฟพัฒนาการ"
              value={selectedTeacher?.uid || ''}
              onChange={(e) => onSelectTeacher(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F8F5FA] border border-[#E2DCEB] text-xs font-semibold text-[#1E1B2E] focus:outline-none focus:ring-2 focus:ring-[#E85D75] min-h-[40px] max-w-full sm:max-w-[210px]"
            >
              {teachers.map((t) => (
                <option key={t.uid} value={t.uid}>
                  {t.nickname} — {t.displayName}
                </option>
              ))}
            </select>
          )}
        </div>

        {!selectedTeacher ? (
          <div className="h-[240px] flex items-center justify-center bg-[#FBF9F7] rounded-2xl border border-dashed border-[#DFD8E8] text-xs text-[#6B647E]">
            ยังไม่มีข้อมูลคุณครูในระบบ
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-3 mb-3 pb-3 border-b border-[#F2EEF7]">
              <div className="flex items-center gap-3 min-w-0">
                <AvatarCharacter
                  config={selectedTeacher.avatarConfig}
                  size={44}
                  level={selectedTeacher.level}
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#1E1B2E] truncate">
                    {selectedTeacher.displayName}
                  </div>
                  <div className="text-xs text-[#6B647E] truncate">
                    {selectedTeacher.department} · เป้าหมาย{' '}
                    <span className="font-mono tabular-nums">{selectedTeacher.targetWeight}</span> กก.
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-mono font-bold text-[#14967F] tabular-nums">
                  {selectedTeacher.totalLostKg >= 0 ? `-${selectedTeacher.totalLostKg}` : `+${Math.abs(selectedTeacher.totalLostKg)}`} กก.
                </div>
                <div className="text-[11px] font-mono text-[#6B647E] tabular-nums">
                  ({selectedTeacher.totalLostPercent.toFixed(1)}%)
                </div>
              </div>
            </div>

            <div className="h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={individualSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pastelCoralGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E85D75" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#E85D75" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#6B647E' }}
                    axisLine={{ stroke: '#E9E4EE' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={yDomain}
                    tick={{ fontSize: 11, fill: '#6B647E' }}
                    axisLine={false}
                    tickLine={false}
                    unit=" kg"
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #E9E4EE',
                      boxShadow: '0 8px 24px rgba(30,27,46,0.08)',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => [`${val} กก.`, 'น้ำหนักที่ยืนยัน']}
                  />
                  <ReferenceLine
                    y={selectedTeacher.targetWeight}
                    stroke="#14967F"
                    strokeDasharray="4 4"
                    label={{
                      value: `เป้าหมาย ${selectedTeacher.targetWeight}`,
                      position: 'insideTopRight',
                      fill: '#14967F',
                      fontSize: 10,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    stroke="#E85D75"
                    strokeWidth={2.5}
                    fill="url(#pastelCoralGrad)"
                    dot={{ r: 4, fill: '#FFFFFF', stroke: '#E85D75', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#E85D75' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
