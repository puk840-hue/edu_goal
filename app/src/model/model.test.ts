import { describe, expect, it } from 'vitest';
import { buildCurriculum, gradeBandOf } from '../data/curriculum';
import { raw } from '../data/curriculumData';
import { DEFAULT_SCALE, draftCriteria, isPartial, SCALE_PRESETS, validateScale } from './scale';
import { applyResult, createWorkspace, normalizeWorkspace, parseStudentLines, resultKey } from './workspace';
import { classProgress, latestResult, summarize } from './progress';
import { deriveSecret, deserialize, serialize, WrongPasswordError, PasswordRequiredError } from '../storage/fileFormat';
import type { Workspace } from './types';

const cur = buildCurriculum(raw);

describe('교육과정 데이터', () => {
  it('611개 성취기준과 고유 코드', () => {
    expect(cur.standards).toHaveLength(611);
    expect(cur.byCode.size).toBe(611);
  });
  it('모든 성취기준이 A·B·C 문장과 영역 성취수준을 가진다', () => {
    for (const s of cur.standards) {
      expect(s.levels.A && s.levels.B && s.levels.C, s.code).toBeTruthy();
      expect(cur.areaOf(s), s.code).toBeDefined();
    }
  });
  it('학년군별 교과 목록', () => {
    expect(cur.subjectsFor('1-2')).toEqual(['국어', '수학', '바른 생활', '슬기로운 생활', '즐거운 생활']);
    expect(cur.subjectsFor('5-6')).toContain('실과');
    expect(gradeBandOf(4)).toBe('3-4');
  });
  it('평가 도구 예시가 성취기준에 연결된다', () => {
    expect(cur.toolsFor('2국05-04').length).toBeGreaterThan(0);
  });
});

describe('평가 단계', () => {
  it('기본 4단계: 잘함만 A 일부 충족', () => {
    expect(DEFAULT_SCALE.map((l) => isPartial(DEFAULT_SCALE, l.id))).toEqual([false, true, false, false]);
    const s = cur.byCode.get('4국01-01')!;
    const c = draftCriteria(s, DEFAULT_SCALE);
    expect(c.L1).toBe(s.levels.A);
    expect(c.L2).toContain('B 수준을 넘어 A 수준의 요소를 일부');
    expect(c.L3).toBe(s.levels.B);
    expect(c.L4).toBe(s.levels.C);
  });
  it('프리셋은 모두 유효하고, 순서가 뒤집히면 오류', () => {
    for (const p of SCALE_PRESETS) expect(validateScale(p.scale)).toBeNull();
    expect(validateScale([...DEFAULT_SCALE].reverse())).not.toBeNull();
  });
});

describe('학생 명단 붙여넣기', () => {
  it('번호는 선택', () => {
    expect(parseStudentLines('1 김하늘\n2. 이바다\n\n박구름\n10\t최별')).toEqual([
      { number: 1, name: '김하늘' },
      { number: 2, name: '이바다' },
      { name: '박구름' },
      { number: 10, name: '최별' },
    ]);
  });
});

describe('결과 입력과 이력', () => {
  it('바꾸면 이전 값이 이력으로 간다', () => {
    const [vg, , normal, effort] = DEFAULT_SCALE;
    let e = applyResult(undefined, { kind: 'level', level: effort, belowC: true })!;
    expect(e.belowC).toBe(true);
    expect(e.national).toBe('C');
    e = { ...e, memo: '받아올림 보충' };
    const e2 = applyResult(e, { kind: 'level', level: normal })!;
    expect(e2.history).toHaveLength(1);
    expect(e2.history[0].label).toBe('노력 요함');
    expect(e2.memo).toBe('받아올림 보충');
    expect(applyResult(e2, { kind: 'level', level: normal })).toBe(e2);
    expect(applyResult(e2, { kind: 'level', level: vg, belowC: true })!.belowC).toBe(false);
    expect(applyResult(e2, { kind: 'clear' })).toBeUndefined();
  });
});

function sampleWorkspace(): Workspace {
  const ws = createWorkspace('테스트');
  ws.classes.push({
    id: 'c1',
    year: 2026,
    grade: 3,
    name: '2반',
    role: 'homeroom',
    subjects: cur.subjectsFor('3-4'),
    students: [
      { id: 's1', name: '김하늘', number: 1 },
      { id: 's2', name: '이바다', number: 2 },
    ],
  });
  ws.units.push({
    id: 'u1',
    gradeBand: '3-4',
    subject: '국어',
    title: '듣기',
    period: '',
    standardCodes: ['4국01-01', '4국01-02'],
    classIds: ['c1'],
    lessons: [{ id: 'l1', title: '1차시', goal: '', activity: '', standardCodes: ['4국01-01'], done: true }],
    memo: '',
  });
  ws.assessments.push({
    id: 'a1',
    unitId: 'u1',
    title: '요약하기',
    method: '',
    date: '',
    standardCodes: ['4국01-01'],
    criteria: {},
    scale: DEFAULT_SCALE,
    memo: '',
  });
  ws.results[resultKey('a1', 's1', '4국01-01')] = applyResult(undefined, { kind: 'level', level: DEFAULT_SCALE[0] })!;
  ws.results[resultKey('a1', 's2', '4국01-01')] = applyResult(undefined, { kind: 'level', level: DEFAULT_SCALE[3] })!;
  return ws;
}

describe('진행 현황', () => {
  it('계획·수업·평가·분포·보충 지도', () => {
    const ws = sampleWorkspace();
    const list = classProgress(ws, cur, ws.classes[0], '국어');
    const p1 = list.find((p) => p.standard.code === '4국01-01')!;
    expect(p1).toMatchObject({ planned: true, taught: true, assessed: true, recorded: 2, total: 2 });
    expect(p1.national).toEqual({ A: 1, B: 0, C: 1 });
    expect(p1.remediation.map((s) => s.name)).toEqual(['이바다']);
    const p2 = list.find((p) => p.standard.code === '4국01-02')!;
    expect(p2).toMatchObject({ planned: true, taught: false, assessed: false });
    const sum = summarize(list);
    expect(sum).toMatchObject({ total: 30, planned: 2, taught: 1, assessed: 1, complete: 1 });
  });
  it('재평가하면 최신 결과가 반영된다', () => {
    const ws = sampleWorkspace();
    ws.assessments.push({ ...ws.assessments[0], id: 'a2', title: '재평가' });
    const later = applyResult(undefined, { kind: 'level', level: DEFAULT_SCALE[2] })!;
    later.at = new Date(Date.now() + 1000).toISOString();
    ws.results[resultKey('a2', 's2', '4국01-01')] = later;
    expect(latestResult(ws, 'c1', 's2', '4국01-01')!.entry.label).toBe('보통');
    const p = classProgress(ws, cur, ws.classes[0], '국어').find((x) => x.standard.code === '4국01-01')!;
    expect(p.remediation).toHaveLength(0);
  });
});

describe('작업 파일', () => {
  it('암호 없이 저장·열기', async () => {
    const ws = sampleWorkspace();
    const text = await serialize(ws, null);
    const back = await deserialize(text);
    expect(back.workspace).toEqual(ws);
    expect(back.secret).toBeNull();
  });
  it('암호화 저장·열기, 틀린 암호 거부', async () => {
    const ws = sampleWorkspace();
    const secret = await deriveSecret('비밀번호123', undefined, 1000);
    const text = await serialize(ws, secret);
    expect(text).not.toContain('김하늘');
    await expect(deserialize(text)).rejects.toBeInstanceOf(PasswordRequiredError);
    await expect(deserialize(text, '틀림')).rejects.toBeInstanceOf(WrongPasswordError);
    const back = await deserialize(text, '비밀번호123');
    expect(back.workspace).toEqual(ws);
    // 다시 저장해도 같은 키로 열린다
    const again = await serialize(back.workspace, back.secret);
    expect((await deserialize(again, '비밀번호123')).workspace).toEqual(ws);
  });
  it('다른 파일은 거부', () => {
    expect(() => normalizeWorkspace({ foo: 1 })).toThrow();
  });
});
