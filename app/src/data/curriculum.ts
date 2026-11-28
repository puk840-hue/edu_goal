// 교육과정 데이터(data/*.json) 타입과 조회 도우미.
// 구조 설명은 저장소의 data/README.md 참고.

export type GradeBand = '1-2' | '3-4' | '5-6';
export type NationalLevel = 'A' | 'B' | 'C';

export interface Standard {
  code: string;
  grade_band: GradeBand;
  subject: string;
  area_no: number;
  area: string;
  text: string;
  levels: Record<NationalLevel, string>;
  explanations: string[];
}

export interface AreaLevel {
  grade_band: GradeBand;
  subject: string;
  area_no: number;
  area: string;
  standard_codes: string[];
  levels: Record<NationalLevel, { knowledge: string; skills: string; values: string }>;
  explanations_general: string[];
  considerations: string[];
}

export interface AssessmentTool {
  grade_band: GradeBand;
  subject: string;
  area: string;
  standard_codes: string[];
  task: string | null;
  elements: string;
  method: string;
  points: string;
  notes: string;
}

export interface SubjectInfo {
  subject: string;
  abbr: string;
  grade_bands: GradeBand[];
  nature: string[];
  goals: string[];
  teaching_learning: string[];
  assessment: string[];
}

export interface CurriculumRaw {
  standards: Standard[];
  areaLevels: AreaLevel[];
  assessmentTools: AssessmentTool[];
  subjects: SubjectInfo[];
  gradeHours: Record<GradeBand, Record<string, number>>;
}

export interface Curriculum extends CurriculumRaw {
  byCode: Map<string, Standard>;
  areaOf: (s: Standard) => AreaLevel | undefined;
  toolsFor: (code: string) => AssessmentTool[];
  /** 학년군에서 가르치는 교과 목록(데이터 순서) */
  subjectsFor: (band: GradeBand) => string[];
  standardsFor: (band: GradeBand, subject?: string) => Standard[];
}

export const GRADE_BANDS: GradeBand[] = ['1-2', '3-4', '5-6'];

export const NATIONAL_LABEL: Record<NationalLevel, string> = {
  A: '우수',
  B: '보통',
  C: '제한적',
};

export function gradeBandOf(grade: number): GradeBand {
  if (grade <= 2) return '1-2';
  if (grade <= 4) return '3-4';
  return '5-6';
}

const areaKey = (band: string, subject: string, areaNo: number) => `${band}|${subject}|${areaNo}`;

export function buildCurriculum(raw: CurriculumRaw): Curriculum {
  const byCode = new Map(raw.standards.map((s) => [s.code, s]));
  const areas = new Map(raw.areaLevels.map((a) => [areaKey(a.grade_band, a.subject, a.area_no), a]));
  const tools = new Map<string, AssessmentTool[]>();
  for (const t of raw.assessmentTools) {
    for (const code of t.standard_codes) {
      const list = tools.get(code) ?? [];
      list.push(t);
      tools.set(code, list);
    }
  }
  const subjectsByBand = new Map<GradeBand, string[]>();
  for (const s of raw.standards) {
    const list = subjectsByBand.get(s.grade_band) ?? [];
    if (!list.includes(s.subject)) list.push(s.subject);
    subjectsByBand.set(s.grade_band, list);
  }
  return {
    ...raw,
    byCode,
    areaOf: (s) => areas.get(areaKey(s.grade_band, s.subject, s.area_no)),
    toolsFor: (code) => tools.get(code) ?? [],
    subjectsFor: (band) => subjectsByBand.get(band) ?? [],
    standardsFor: (band, subject) =>
      raw.standards.filter((s) => s.grade_band === band && (!subject || s.subject === subject)),
  };
}

let cache: Promise<Curriculum> | null = null;

/** 큰 JSON을 별도 청크로 나눠 필요할 때 불러온다. */
export function loadCurriculum(): Promise<Curriculum> {
  cache ??= import('./curriculumData').then((m) => buildCurriculum(m.raw));
  return cache;
}
