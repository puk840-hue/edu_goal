import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp, useWs } from '../store';
import { useCurriculum } from '../curriculumContext';
import { applyResult, classLabel, resultKey, sortStudents, type ResultInput } from '../model/workspace';
import { nationalTag } from '../model/scale';
import type { Assessment, ClassRoom, ResultEntry, ScaleLevel } from '../model/types';

function cellText(e: ResultEntry | undefined): string {
  if (!e) return '';
  if (e.status === 'absent') return '결시';
  return (e.label ?? '') + (e.belowC ? ' ·미도달' : '');
}

function AssessmentList({ cls }: { cls: ClassRoom }) {
  const ws = useWs();
  const units = ws.units.filter((u) => u.classIds.includes(cls.id));
  const rows = units.flatMap((u) => ws.assessments.filter((a) => a.unitId === u.id).map((a) => ({ u, a })));
  return (
    <div>
      <h2>성취 체크 — {classLabel(cls)}</h2>
      {rows.length === 0 && (
        <p className="empty">
          이 학급에 적용된 평가가 없습니다. <Link to="/units">수업 계획</Link>에서 단원을 만들고 평가를 추가하세요.
        </p>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>교과</th>
            <th>단원</th>
            <th>평가</th>
            <th>시기</th>
            <th>입력</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ u, a }) => {
            const total = a.standardCodes.length * cls.students.length;
            let filled = 0;
            for (const s of cls.students) for (const c of a.standardCodes) if (ws.results[resultKey(a.id, s.id, c)]) filled++;
            return (
              <tr key={a.id}>
                <td>{u.subject}</td>
                <td>{u.title}</td>
                <td>
                  <Link to={`/check/${a.id}`}>{a.title}</Link>
                </td>
                <td>{a.date}</td>
                <td>
                  <progress max={total || 1} value={filled} /> {filled}/{total}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function CheckPage() {
  const { assessmentId } = useParams();
  const ws = useWs();
  const currentId = useApp((s) => s.currentClassId);
  const cls = ws.classes.find((c) => c.id === currentId);
  const a = assessmentId ? ws.assessments.find((x) => x.id === assessmentId) : undefined;

  if (!cls) {
    return (
      <p className="empty">
        먼저 <Link to="/classes">학급을 추가</Link>하세요.
      </p>
    );
  }
  if (!assessmentId) return <AssessmentList cls={cls} />;
  if (!a) return <p className="empty">평가를 찾을 수 없습니다.</p>;
  return <CheckGrid key={a.id} assessment={a} />;
}

function CheckGrid({ assessment: a }: { assessment: Assessment }) {
  const ws = useWs();
  const cur = useCurriculum();
  const update = useApp((s) => s.update);
  const currentId = useApp((s) => s.currentClassId);
  const setCurrent = useApp((s) => s.setCurrentClass);
  const navigate = useNavigate();
  const unit = ws.units.find((u) => u.id === a.unitId);
  const classes = ws.classes.filter((c) => unit?.classIds.includes(c.id));
  const cls = classes.find((c) => c.id === currentId) ?? classes[0];
  const [pos, setPos] = useState({ r: 0, c: 0 });
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gridRef.current?.focus();
  }, []);

  if (!unit || !cls) {
    return (
      <p className="empty">
        이 평가의 단원이 적용된 학급이 없습니다. <Link to={unit ? `/units/${unit.id}` : '/units'}>단원에서 적용 학급을 고르세요.</Link>
      </p>
    );
  }

  const students = sortStudents(cls.students);
  const codes = a.standardCodes;
  const scale = a.scale;
  const selStudent = students[pos.r];
  const selCode = codes[pos.c];
  const selKey = selStudent && selCode ? resultKey(a.id, selStudent.id, selCode) : null;
  const selEntry = selKey ? ws.results[selKey] : undefined;

  function set(studentId: string, code: string, input: ResultInput) {
    update((w) => {
      const k = resultKey(a.id, studentId, code);
      const next = applyResult(w.results[k], input);
      if (next) w.results[k] = next;
      else delete w.results[k];
    });
  }

  function setSelected(input: ResultInput, advance = true) {
    if (!selStudent || !selCode) return;
    set(selStudent.id, selCode, input);
    if (advance) setPos((p) => ({ ...p, r: Math.min(p.r + 1, students.length - 1) }));
  }

  function toggleBelowC() {
    if (!selEntry || selEntry.status !== 'done') return;
    const level = scale.find((l) => l.id === selEntry.levelId);
    if (!level?.remediation) return;
    setSelected({ kind: 'level', level, belowC: !selEntry.belowC }, false);
  }

  function fillEmpty(code: string, level: ScaleLevel) {
    update((w) => {
      for (const s of students) {
        const k = resultKey(a.id, s.id, code);
        if (!w.results[k]) w.results[k] = applyResult(undefined, { kind: 'level', level })!;
      }
    });
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'SELECT') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const move = (dr: number, dc: number) => {
      e.preventDefault();
      setPos((p) => ({
        r: Math.max(0, Math.min(students.length - 1, p.r + dr)),
        c: Math.max(0, Math.min(codes.length - 1, p.c + dc)),
      }));
    };
    if (e.key === 'ArrowDown' || e.key === 'Enter') return move(1, 0);
    if (e.key === 'ArrowUp') return move(-1, 0);
    if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) return move(0, 1);
    if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) return move(0, -1);
    const digit = /^Digit(\d)$|^Numpad(\d)$/.exec(e.code);
    if (digit) {
      const n = Number(digit[1] ?? digit[2]);
      if (n >= 1 && n <= scale.length) {
        e.preventDefault();
        setSelected({ kind: 'level', level: scale[n - 1] });
      }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      setSelected({ kind: 'clear' }, false);
    } else if (e.code === 'KeyZ') {
      e.preventDefault();
      setSelected({ kind: 'absent' });
    } else if (e.code === 'KeyX') {
      e.preventDefault();
      toggleBelowC();
    }
  }

  let filled = 0;
  for (const s of students) for (const c of codes) if (ws.results[resultKey(a.id, s.id, c)]) filled++;

  return (
    <div className="check">
      <div className="page-head">
        <h2>
          <Link to="/check">성취 체크</Link> › {a.title}
        </h2>
        <div className="row">
          {classes.length > 1 && (
            <select value={cls.id} onChange={(e) => setCurrent(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {classLabel(c)}
                </option>
              ))}
            </select>
          )}
          <span className="muted">
            {unit.subject} · {unit.title} · 입력 {filled}/{students.length * codes.length}
          </span>
          <button className="btn small" onClick={() => navigate(`/assessments/${a.id}`)}>
            평가 기준 보기
          </button>
        </div>
      </div>

      {students.length === 0 ? (
        <p className="empty">
          {classLabel(cls)}에 학생이 없습니다. <Link to="/classes">학생을 등록하세요.</Link>
        </p>
      ) : (
        <div className="check-layout">
          <div className="grid-wrap" ref={gridRef} tabIndex={0} onKeyDown={onKey}>
            <table className="grid">
              <thead>
                <tr>
                  <th className="sticky">학생</th>
                  {codes.map((code, ci) => (
                    <th key={code} title={cur.byCode.get(code)?.text} className={ci === pos.c ? 'col-on' : ''}>
                      <div className="code">{code}</div>
                      <select
                        className="fill"
                        value=""
                        onChange={(e) => {
                          const level = scale.find((l) => l.id === e.target.value);
                          if (level && confirm(`[${code}] 빈 칸을 모두 "${level.label}"(으)로 채울까요?`)) fillEmpty(code, level);
                        }}
                      >
                        <option value="">빈 칸 채우기…</option>
                        {scale.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s, ri) => (
                  <tr key={s.id} className={ri === pos.r ? 'row-on' : ''}>
                    <th className="sticky">
                      {s.number != null && <span className="num">{s.number}</span>} {s.name}
                    </th>
                    {codes.map((code, ci) => {
                      const e = ws.results[resultKey(a.id, s.id, code)];
                      const level = e?.levelId ? scale.find((l) => l.id === e.levelId) : undefined;
                      const cls2 = [
                        'cell',
                        ri === pos.r && ci === pos.c ? 'sel' : '',
                        e ? (e.status === 'absent' ? 'absent' : `lv-${level?.national ?? ''}`) : 'empty',
                        level?.remediation ? 'remedial' : '',
                        e?.memo ? 'has-memo' : '',
                        e?.history.length ? 'has-history' : '',
                      ].join(' ');
                      return (
                        <td
                          key={code}
                          className={cls2}
                          onClick={() => {
                            setPos({ r: ri, c: ci });
                            gridRef.current?.focus();
                          }}
                        >
                          {cellText(e)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <aside className="check-side">
            {selStudent && selCode && (
              <>
                <h3>
                  {selStudent.number != null && `${selStudent.number}. `}
                  {selStudent.name}
                </h3>
                <p className="small">
                  <span className="code">[{selCode}]</span> {cur.byCode.get(selCode)?.text}
                </p>
                <div className="palette">
                  {scale.map((l, i) => (
                    <button
                      key={l.id}
                      className={`lvbtn lv-${l.national} ${selEntry?.levelId === l.id ? 'on' : ''}`}
                      onClick={() => setSelected({ kind: 'level', level: l })}
                      title={a.criteria[selCode]?.[l.id]}
                    >
                      <kbd>{i + 1}</kbd> {l.label}
                      <small>{nationalTag(l)}</small>
                    </button>
                  ))}
                  <button className={`lvbtn ${selEntry?.status === 'absent' ? 'on' : ''}`} onClick={() => setSelected({ kind: 'absent' })}>
                    <kbd>Z</kbd> 결시·보류
                  </button>
                  <button
                    className={`lvbtn ${selEntry?.belowC ? 'on' : ''}`}
                    disabled={!selEntry || !scale.find((l) => l.id === selEntry.levelId)?.remediation}
                    onClick={toggleBelowC}
                    title="보충 지도 단계에서 C 수준에도 못 미칠 때 표시"
                  >
                    <kbd>X</kbd> 미도달(C 미만)
                  </button>
                  <button className="lvbtn" onClick={() => setSelected({ kind: 'clear' }, false)}>
                    <kbd>Del</kbd> 지우기
                  </button>
                </div>

                <div className="crit-ref">
                  {scale.map((l) => (
                    <div key={l.id} className={selEntry?.levelId === l.id ? 'on' : ''}>
                      <b>{l.label}</b> {a.criteria[selCode]?.[l.id]}
                    </div>
                  ))}
                </div>

                <label className="field">
                  <span>관찰·피드백 메모</span>
                  <textarea
                    rows={3}
                    value={selEntry?.memo ?? ''}
                    disabled={!selEntry}
                    placeholder={selEntry ? '' : '단계를 먼저 입력하세요'}
                    onChange={(e) =>
                      update((w) => {
                        const r = w.results[selKey!];
                        if (r) r.memo = e.target.value;
                      })
                    }
                  />
                </label>

                {selEntry && selEntry.history.length > 0 && (
                  <div className="history">
                    <h4>이력</h4>
                    <ol>
                      {[...selEntry.history, selEntry].map((h, i) => (
                        <li key={i}>
                          {new Date(h.at).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })} —{' '}
                          {h.status === 'absent' ? '결시' : h.label}
                          {h.belowC ? ' (미도달)' : ''}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                <p className="hint">
                  키보드: 숫자 {scale.map((l, i) => `${i + 1}=${l.label}`).join(', ')} · Z 결시 · X 미도달 · Del 지우기 · 방향키/Enter 이동
                </p>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
