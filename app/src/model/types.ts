import type { GradeBand, NationalLevel } from '../data/curriculum';

/** 평가 단계 하나(예: 매우 잘함 → 국가 수준 A 상) */
export interface ScaleLevel {
  id: string;
  label: string;
  /** 연결되는 국가 성취수준 */
  national: NationalLevel;
  /** 같은 국가 수준을 나눠 쓸 때의 구분(예: 상·하) */
  tier?: string;
  /** 보충 지도 대상으로 볼지 */
  remediation: boolean;
}

export interface Student {
  id: string;
  name: string;
  number?: number;
}

export type ClassRole = 'homeroom' | 'subject';

export interface ClassRoom {
  id: string;
  year: number;
  grade: number;
  /** 예: "2반" */
  name: string;
  role: ClassRole;
  /** 이 학급에서 맡은 교과 */
  subjects: string[];
  students: Student[];
}

export interface Lesson {
  id: string;
  title: string;
  goal: string;
  activity: string;
  standardCodes: string[];
  done: boolean;
}

export interface Unit {
  id: string;
  gradeBand: GradeBand;
  subject: string;
  title: string;
  period: string;
  hours?: number;
  standardCodes: string[];
  /** 이 계획을 적용하는 학급 */
  classIds: string[];
  lessons: Lesson[];
  memo: string;
}

export interface Assessment {
  id: string;
  unitId: string;
  title: string;
  method: string;
  date: string;
  standardCodes: string[];
  /** 성취기준 코드 → 단계 id → 기준 문장 */
  criteria: Record<string, Record<string, string>>;
  /** 평가를 만들 때의 단계 설정 사본(설정을 바꿔도 기존 결과 유지) */
  scale: ScaleLevel[];
  memo: string;
}

export type ResultStatus = 'done' | 'absent';

export interface ResultSnapshot {
  status: ResultStatus;
  levelId: string | null;
  label: string | null;
  national: NationalLevel | null;
  belowC: boolean;
  at: string;
}

export interface ResultEntry extends ResultSnapshot {
  memo: string;
  /** 이전 기록(오래된 것부터). 재평가 추적용 */
  history: ResultSnapshot[];
}

export interface Settings {
  scale: ScaleLevel[];
}

export interface Workspace {
  format: 'edugoal-workspace';
  schemaVersion: 1;
  title: string;
  createdAt: string;
  updatedAt: string;
  settings: Settings;
  classes: ClassRoom[];
  units: Unit[];
  assessments: Assessment[];
  /** key: `${assessmentId}|${studentId}|${code}` */
  results: Record<string, ResultEntry>;
}
