import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useWs } from '../store';
import { useCurriculum } from '../curriculumContext';
import { gradeBandOf, type NationalLevel } from '../data/curriculum';
import { classLabel } from '../model/workspace';
import { classProgress, summarize, type StandardProgress } from '../model/progress';

type Filter = 'all' | 'unplanned' | 'unassessed' | 'incomplete' | 'remedial';

function Dist({ p }: { p: StandardProgress }) {
  if (!p.assessed) return <span className="muted small">—</span>;
  const done = p.national.A + p.national.B + p.national.C;
  if (done === 0 && p.absent === 0) return <span className="muted small">미입력</span>;
  const pct = (n: number) => `${(n / Math.max(p.total, 1)) * 100}%`;
  return (
    <div className="dist" title={`A ${p.national.A} · B ${p.national.B} · C ${p.national.C}${p.belowC ? ` (미도달 ${p.belowC})` : ''} · 결시 ${p.absent} · 미입력 ${p.total - p.recorded}`}>
      {(['A', 'B', 'C'] as NationalLevel[]).map((l) => (
        <span key={l} className={`seg lv-${l}`} style={{ width: pct(p.national[l]) }} />
      ))}
      <span className="seg absent" style={{ width: pct(p.absent) }} />
    </div>
  );
}

function Onboarding() {
  const ws = useWs();
  const steps = [
    { done: ws.classes.length > 0, text: '학급을 만들고 학생 명단을 붙여 넣으세요.', to: '/classes' },
    { done: ws.units.length > 0, text: '수업 계획에서 단원을 만들고 성취기준을 고르세요.', to: '/units' },
    { done: ws.assessments.length > 0, text: '단원 안에서 평가를 만드세요. 평가 기준이 자동으로 채워집니다.', to: '/units' },
    { done: Object.keys(ws.results).length > 0, text: '성취 체크 표에 학생별 결과를 입력하세요.', to: '/check' },
  ];
  if (steps.every((s) => s.done)) return null;
  return (
    <div className="card info">
      <h3>시작하기</h3>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={i} className={s.done ? 'done' : ''}>
            {s.done ? '✓ ' : ''}
            <Link to={s.to}>{s.text}</Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function DashboardPage() {
  const ws = useWs();
  const cur = useCurriculum();
  const currentId = useApp((s) => s.currentClassId);
  const cls = ws.classes.find((c) => c.id === currentId);
  const [subject, setSubject] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const subj = cls && subject && cls.subjects.includes(subject) ? subject : cls?.subjects[0];
  const bySubject = useMemo(
    () => (cls ? cls.subjects.map((s) => ({ s, list: classProgress(ws, cur, cls, s) })) : []),
    [ws, cur, cls],
  );

  if (!cls) return <Onboarding />;

  const list = bySubject.find((x) => x.s === subj)?.list ?? [];
  const sum = summarize(list);
  const shown = list.filter((p) => {
    switch (filter) {
      case 'unplanned':
        return !p.planned;
      case 'unassessed':
        return p.planned && !p.assessed;
      case 'incomplete':
        return p.assessed && p.recorded < p.total;
      case 'remedial':
        return p.remediation.length > 0;
      default:
        return true;
    }
  });

  // 보충 지도 대상: 학생 → 성취기준
  const remedial = new Map<string, { name: string; number?: number; codes: string[] }>();
  for (const { list: l } of bySubject) {
    for (const p of l) {
      for (const st of p.remediation) {
        const r = remedial.get(st.id) ?? { name: st.name, number: st.number, codes: [] };
        r.codes.push(p.standard.code);
        remedial.set(st.id, r);
      }
    }
  }

  return (
    <div>
      <Onboarding />
      <div className="page-head">
        <h2>
          대시보드 — {cls.year}학년도 {classLabel(cls)} ({gradeBandOf(cls.grade)}학년군)
        </h2>
      </div>

      <div className="subject-tabs">
        {bySubject.map(({ s, list: l }) => {
          const m = summarize(l);
          return (
            <button key={s} className={s === subj ? 'active' : ''} onClick={() => setSubject(s)}>
              {s}
              <small>
                평가 {m.assessed}/{m.total}
              </small>
            </button>
          );
        })}
      </div>

      <div className="stats">
        <div className="stat">
          <b>{sum.total}</b>
          <span>성취기준</span>
        </div>
        <div className="stat">
          <b>{sum.planned}</b>
          <span>계획에 반영</span>
        </div>
        <div className="stat">
          <b>{sum.taught}</b>
          <span>수업함</span>
        </div>
        <div className="stat">
          <b>{sum.assessed}</b>
          <span>평가 계획</span>
        </div>
        <div className="stat">
          <b>{sum.complete}</b>
          <span>결과 입력 완료</span>
        </div>
      </div>

      <div className="row filter-row">
        {(
          [
            ['all', '전체'],
            ['unplanned', '계획에 없음'],
            ['unassessed', '평가 없음'],
            ['incomplete', '입력 덜 됨'],
            ['remedial', '보충 지도 대상 있음'],
          ] as [Filter, string][]
        ).map(([f, label]) => (
          <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
            {label}
          </button>
        ))}
      </div>

      <table className="table progress-table">
        <thead>
          <tr>
            <th style={{ width: 90 }}>코드</th>
            <th>성취기준</th>
            <th style={{ width: 170 }}>진행</th>
            <th style={{ width: 160 }}>국가 수준 분포</th>
            <th style={{ width: 180 }}>보충 지도</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((p) => (
            <tr key={p.standard.code}>
              <td>
                <Link to={`/standards/${p.standard.code}`} className="code">
                  {p.standard.code}
                </Link>
              </td>
              <td>
                <span className="small muted">{p.standard.area}</span>
                <br />
                {p.standard.text}
              </td>
              <td>
                <span className={`badge ${p.planned ? 'on' : ''}`}>계획</span>
                <span className={`badge ${p.taught ? 'on' : ''}`}>수업</span>
                <span className={`badge ${p.assessed ? 'on' : ''}`}>평가</span>
                {p.assessed && (
                  <div className="small muted">
                    입력 {p.recorded}/{p.total}
                  </div>
                )}
              </td>
              <td>
                <Dist p={p} />
              </td>
              <td className="small">
                {p.remediation.map((s) => s.name).join(', ')}
              </td>
            </tr>
          ))}
          {shown.length === 0 && (
            <tr>
              <td colSpan={5} className="muted">
                해당하는 성취기준이 없습니다.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="hint">
        분포는 학생별로 가장 최근에 입력한 결과 기준입니다. 막대 색: <span className="lv-tag lv-A">A</span>{' '}
        <span className="lv-tag lv-B">B</span> <span className="lv-tag lv-C">C</span> · 회색 = 결시
      </p>

      <div className="card">
        <h3>보충 지도 대상 학생 ({remedial.size}명)</h3>
        {remedial.size === 0 ? (
          <p className="muted">보충 지도 단계(예: 노력 요함)로 입력된 학생이 없습니다.</p>
        ) : (
          <table className="table">
            <tbody>
              {[...remedial.values()]
                .sort((x, y) => (x.number ?? 999) - (y.number ?? 999))
                .map((r, i) => (
                  <tr key={i}>
                    <th style={{ width: 140 }}>
                      {r.number != null && `${r.number}. `}
                      {r.name}
                    </th>
                    <td>
                      {r.codes.map((c) => (
                        <span key={c} className="chip" title={cur.byCode.get(c)?.text}>
                          {c}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
