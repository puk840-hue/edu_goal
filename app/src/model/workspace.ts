import type { NationalLevel } from '../data/curriculum';
import { DEFAULT_SCALE } from './scale';
import type {
  Assessment,
  ClassRoom,
  ResultEntry,
  ResultSnapshot,
  ResultStatus,
  ScaleLevel,
  Unit,
  Workspace,
} from './types';

export function newId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function createWorkspace(title: string): Workspace {
  const now = nowIso();
  return {
    format: 'edugoal-workspace',
    schemaVersion: 1,
    title,
    createdAt: now,
    updatedAt: now,
    settings: { scale: structuredClone(DEFAULT_SCALE) },
    classes: [],
    units: [],
    assessments: [],
    results: {},
  };
}

/** 파일에서 읽은 값이 작업 파일인지 확인하고 빠진 필드를 채운다. */
export function normalizeWorkspace(value: unknown): Workspace {
  if (!value || typeof value !== 'object' || (value as Workspace).format !== 'edugoal-workspace') {
    throw new Error('이 앱의 작업 파일이 아닙니다.');
  }
  const ws = value as Partial<Workspace>;
  if (ws.schemaVersion !== 1) {
    throw new Error('이 앱보다 새 버전에서 만든 파일입니다. 앱을 새로고침해 최신 버전으로 열어 주세요.');
  }
  return {
    format: 'edugoal-workspace',
    schemaVersion: 1,
    title: ws.title ?? '작업 파일',
    createdAt: ws.createdAt ?? nowIso(),
    updatedAt: ws.updatedAt ?? nowIso(),
    settings: { scale: ws.settings?.scale?.length ? ws.settings.scale : structuredClone(DEFAULT_SCALE) },
    classes: ws.classes ?? [],
    units: (ws.units ?? []).map((u) => ({ ...u, lessons: u.lessons ?? [], classIds: u.classIds ?? [] })),
    assessments: ws.assessments ?? [],
    results: ws.results ?? {},
  };
}

export const resultKey = (assessmentId: string, studentId: string, code: string) =>
  `${assessmentId}|${studentId}|${code}`;

export function classLabel(c: Pick<ClassRoom, 'year' | 'grade' | 'name'>): string {
  return `${c.grade}학년 ${c.name}`;
}

export function sortStudents<T extends { name: string; number?: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.number != null && b.number != null) return a.number - b.number;
    if (a.number != null) return -1;
    if (b.number != null) return 1;
    return a.name.localeCompare(b.name, 'ko');
  });
}

/** "1 김하늘" / "김하늘" / "1\t김하늘" 줄 목록을 학생 목록으로 */
export function parseStudentLines(text: string): { name: string; number?: number }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(\d{1,3})[\s.,)\t]+(.+)$/);
      if (m) return { number: Number(m[1]), name: m[2].trim() };
      return { name: line };
    })
    .filter((s) => s.name.length > 0);
}

export type ResultInput =
  | { kind: 'level'; level: ScaleLevel; belowC?: boolean }
  | { kind: 'absent' }
  | { kind: 'clear' };

/** 결과 한 칸을 바꾼 새 값을 만든다. 이전 값은 이력으로 보낸다. */
export function applyResult(prev: ResultEntry | undefined, input: ResultInput): ResultEntry | undefined {
  if (input.kind === 'clear') return undefined;
  const at = nowIso();
  let snap: ResultSnapshot;
  if (input.kind === 'absent') {
    snap = { status: 'absent', levelId: null, label: null, national: null, belowC: false, at };
  } else {
    snap = {
      status: 'done' as ResultStatus,
      levelId: input.level.id,
      label: input.level.label,
      national: input.level.national as NationalLevel,
      belowC: Boolean(input.belowC && input.level.remediation),
      at,
    };
  }
  if (!prev) return { ...snap, memo: '', history: [] };
  const same =
    prev.status === snap.status && prev.levelId === snap.levelId && prev.belowC === snap.belowC;
  if (same) return prev;
  const { memo, history, ...prevSnap } = prev;
  return { ...snap, memo, history: [...history, prevSnap] };
}

export function unitsForClass(ws: Workspace, classId: string): Unit[] {
  return ws.units.filter((u) => u.classIds.includes(classId));
}

export function assessmentsForUnit(ws: Workspace, unitId: string): Assessment[] {
  return ws.assessments.filter((a) => a.unitId === unitId);
}
