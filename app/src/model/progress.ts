import type { Curriculum, NationalLevel, Standard } from '../data/curriculum';
import { gradeBandOf } from '../data/curriculum';
import { resultKey } from './workspace';
import type { ClassRoom, ResultEntry, Student, Workspace } from './types';

export interface StandardProgress {
  standard: Standard;
  planned: boolean;
  taught: boolean;
  assessed: boolean;
  /** 결과가 하나라도 입력된 학생 수(결시 포함) */
  recorded: number;
  total: number;
  /** 학생별 최신 결과 기준 국가 수준 분포 */
  national: Record<NationalLevel, number>;
  belowC: number;
  absent: number;
  /** 보충 지도 대상(최신 결과가 보충 지도 단계) */
  remediation: Student[];
}

export interface LatestResult {
  entry: ResultEntry;
  assessmentId: string;
  remediation: boolean;
}

/** 학생 한 명의 성취기준별 최신 결과(여러 평가 중 가장 나중에 입력한 것) */
export function latestResult(
  ws: Workspace,
  classId: string,
  studentId: string,
  code: string,
): LatestResult | undefined {
  let best: LatestResult | undefined;
  for (const a of ws.assessments) {
    if (!a.standardCodes.includes(code)) continue;
    const unit = ws.units.find((u) => u.id === a.unitId);
    if (!unit?.classIds.includes(classId)) continue;
    const entry = ws.results[resultKey(a.id, studentId, code)];
    if (!entry) continue;
    if (!best || entry.at > best.entry.at) {
      const level = a.scale.find((l) => l.id === entry.levelId);
      best = { entry, assessmentId: a.id, remediation: Boolean(level?.remediation) };
    }
  }
  return best;
}

export function classProgress(
  ws: Workspace,
  cur: Curriculum,
  cls: ClassRoom,
  subject: string,
): StandardProgress[] {
  const band = gradeBandOf(cls.grade);
  const units = ws.units.filter((u) => u.classIds.includes(cls.id) && u.subject === subject);
  const unitIds = new Set(units.map((u) => u.id));
  const assessments = ws.assessments.filter((a) => unitIds.has(a.unitId));

  return cur.standardsFor(band, subject).map((standard) => {
    const code = standard.code;
    const planned = units.some((u) => u.standardCodes.includes(code));
    const taught = units.some((u) => u.lessons.some((l) => l.done && l.standardCodes.includes(code)));
    const assessed = assessments.some((a) => a.standardCodes.includes(code));
    const national: Record<NationalLevel, number> = { A: 0, B: 0, C: 0 };
    let recorded = 0;
    let belowC = 0;
    let absent = 0;
    const remediation: Student[] = [];
    if (assessed) {
      for (const st of cls.students) {
        const latest = latestResult(ws, cls.id, st.id, code);
        if (!latest) continue;
        recorded++;
        const e = latest.entry;
        if (e.status === 'absent') {
          absent++;
          continue;
        }
        if (e.national) national[e.national]++;
        if (e.belowC) belowC++;
        if (latest.remediation || e.belowC) remediation.push(st);
      }
    }
    return {
      standard,
      planned,
      taught,
      assessed,
      recorded,
      total: cls.students.length,
      national,
      belowC,
      absent,
      remediation,
    };
  });
}

export interface ProgressSummary {
  total: number;
  planned: number;
  taught: number;
  assessed: number;
  complete: number;
}

export function summarize(list: StandardProgress[]): ProgressSummary {
  return {
    total: list.length,
    planned: list.filter((p) => p.planned).length,
    taught: list.filter((p) => p.taught).length,
    assessed: list.filter((p) => p.assessed).length,
    complete: list.filter((p) => p.assessed && p.total > 0 && p.recorded >= p.total).length,
  };
}
