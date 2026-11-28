import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp, useWs } from '../store';
import { useCurriculum } from '../curriculumContext';
import { gradeBandOf } from '../data/curriculum';
import { classLabel, newId } from '../model/workspace';
import { draftCriteria } from '../model/scale';
import type { Lesson, Unit } from '../model/types';
import StandardPicker from '../components/StandardPicker';
import StandardDetail from '../components/StandardDetail';

export default function UnitEditPage() {
  const { unitId } = useParams();
  const ws = useWs();
  const cur = useCurriculum();
  const update = useApp((s) => s.update);
  const navigate = useNavigate();
  const unit = ws.units.find((u) => u.id === unitId);
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const usedElsewhere = useMemo(
    () =>
      new Set(
        ws.units
          .filter((u) => u.id !== unitId && unit && u.subject === unit.subject && u.gradeBand === unit.gradeBand)
          .flatMap((u) => u.standardCodes),
      ),
    [ws.units, unitId, unit],
  );

  if (!unit) return <p className="empty">단원을 찾을 수 없습니다. <Link to="/units">목록으로</Link></p>;

  const edit = (fn: (u: Unit) => void) =>
    update((w) => {
      const u = w.units.find((x) => x.id === unit.id);
      if (u) fn(u);
    });
  const editLesson = (id: string, fn: (l: Lesson) => void) =>
    edit((u) => {
      const l = u.lessons.find((x) => x.id === id);
      if (l) fn(l);
    });

  const eligibleClasses = ws.classes.filter(
    (c) => gradeBandOf(c.grade) === unit.gradeBand && c.subjects.includes(unit.subject),
  );
  const assessments = ws.assessments.filter((a) => a.unitId === unit.id);

  function addAssessment() {
    const id = newId('a');
    const scale = structuredClone(ws.settings.scale);
    const criteria: Record<string, Record<string, string>> = {};
    for (const code of unit!.standardCodes) {
      const s = cur.byCode.get(code);
      if (s) criteria[code] = draftCriteria(s, scale);
    }
    update((w) => {
      w.assessments.push({
        id,
        unitId: unit!.id,
        title: `${unit!.title} 평가`,
        method: '',
        date: '',
        standardCodes: [...unit!.standardCodes],
        criteria,
        scale,
        memo: '',
      });
    });
    navigate(`/assessments/${id}`);
  }

  return (
    <div>
      <div className="page-head">
        <h2>
          <Link to="/units">수업 계획</Link> › {unit.title}
        </h2>
        <button
          className="btn small danger"
          onClick={() => {
            if (!confirm('이 단원과 단원 안의 평가·평가 결과를 모두 삭제할까요?')) return;
            update((w) => {
              const ids = new Set(w.assessments.filter((a) => a.unitId === unit.id).map((a) => a.id));
              w.assessments = w.assessments.filter((a) => !ids.has(a.id));
              for (const k of Object.keys(w.results)) if (ids.has(k.split('|')[0])) delete w.results[k];
              w.units = w.units.filter((u) => u.id !== unit.id);
            });
            navigate('/units');
          }}
        >
          단원 삭제
        </button>
      </div>

      <div className="card">
        <div className="form-grid">
          <label className="field span2">
            <span>단원명</span>
            <input value={unit.title} onChange={(e) => edit((u) => (u.title = e.target.value))} />
          </label>
          <label className="field">
            <span>교과</span>
            <input value={`${unit.gradeBand}학년군 ${unit.subject}`} disabled />
          </label>
          <label className="field">
            <span>기간</span>
            <input value={unit.period} placeholder="예: 3월 2주~4월 1주" onChange={(e) => edit((u) => (u.period = e.target.value))} />
          </label>
          <label className="field">
            <span>시수</span>
            <input
              type="number"
              min={0}
              value={unit.hours ?? ''}
              onChange={(e) => edit((u) => (u.hours = e.target.value === '' ? undefined : Number(e.target.value)))}
            />
          </label>
        </div>
        <fieldset className="checks">
          <legend>적용 학급 {eligibleClasses.length > 1 && '— 같은 계획을 여러 반에 쓸 수 있습니다'}</legend>
          {eligibleClasses.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={unit.classIds.includes(c.id)}
                onChange={(e) =>
                  edit((u) => {
                    u.classIds = e.target.checked ? [...u.classIds, c.id] : u.classIds.filter((x) => x !== c.id);
                  })
                }
              />
              {c.year} {classLabel(c)}
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span>메모</span>
          <textarea rows={2} value={unit.memo} onChange={(e) => edit((u) => (u.memo = e.target.value))} />
        </label>
      </div>

      <div className="card">
        <div className="page-head">
          <h3>성취기준 ({unit.standardCodes.length})</h3>
          <button className="btn primary" onClick={() => setPicking(true)}>
            성취기준 고르기
          </button>
        </div>
        {unit.standardCodes.length === 0 && <p className="muted">이 단원에서 다룰 성취기준을 고르세요.</p>}
        <ul className="std-list">
          {unit.standardCodes.map((code) => {
            const s = cur.byCode.get(code);
            return (
              <li key={code}>
                <button className="linklike" onClick={() => setOpen(open === code ? null : code)}>
                  <span className="code">[{code}]</span> {s?.text ?? '(데이터에 없는 코드)'}
                </button>
                {open === code && s && <StandardDetail standard={s} />}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <div className="page-head">
          <h3>차시 계획</h3>
          <button
            className="btn"
            onClick={() =>
              edit((u) =>
                u.lessons.push({
                  id: newId('l'),
                  title: `${u.lessons.length + 1}차시`,
                  goal: '',
                  activity: '',
                  standardCodes: [],
                  done: false,
                }),
              )
            }
          >
            차시 추가
          </button>
        </div>
        {unit.lessons.length === 0 && <p className="muted">차시를 추가하면 수업한 성취기준이 대시보드에 "수업함"으로 표시됩니다.</p>}
        <div className="lessons">
          {unit.lessons.map((l, idx) => (
            <div key={l.id} className={`lesson ${l.done ? 'done' : ''}`}>
              <div className="row">
                <label className="inline">
                  <input type="checkbox" checked={l.done} onChange={(e) => editLesson(l.id, (x) => (x.done = e.target.checked))} />
                  수업 완료
                </label>
                <input className="grow" value={l.title} onChange={(e) => editLesson(l.id, (x) => (x.title = e.target.value))} />
                <button className="btn small" disabled={idx === 0} onClick={() => edit((u) => u.lessons.splice(idx - 1, 0, u.lessons.splice(idx, 1)[0]))}>
                  ↑
                </button>
                <button
                  className="btn small"
                  disabled={idx === unit.lessons.length - 1}
                  onClick={() => edit((u) => u.lessons.splice(idx + 1, 0, u.lessons.splice(idx, 1)[0]))}
                >
                  ↓
                </button>
                <button className="btn small danger" onClick={() => edit((u) => (u.lessons = u.lessons.filter((x) => x.id !== l.id)))}>
                  삭제
                </button>
              </div>
              <div className="form-grid two">
                <label className="field">
                  <span>학습 목표</span>
                  <textarea rows={2} value={l.goal} onChange={(e) => editLesson(l.id, (x) => (x.goal = e.target.value))} />
                </label>
                <label className="field">
                  <span>주요 활동</span>
                  <textarea rows={2} value={l.activity} onChange={(e) => editLesson(l.id, (x) => (x.activity = e.target.value))} />
                </label>
              </div>
              <div className="chips">
                {unit.standardCodes.map((code) => (
                  <button
                    key={code}
                    className={`chip ${l.standardCodes.includes(code) ? 'on' : ''}`}
                    title={cur.byCode.get(code)?.text}
                    onClick={() =>
                      editLesson(l.id, (x) => {
                        x.standardCodes = x.standardCodes.includes(code)
                          ? x.standardCodes.filter((c) => c !== code)
                          : [...x.standardCodes, code];
                      })
                    }
                  >
                    {code}
                  </button>
                ))}
                {unit.standardCodes.length === 0 && <span className="muted small">단원 성취기준을 먼저 고르세요.</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="page-head">
          <h3>평가 계획</h3>
          <button className="btn primary" onClick={addAssessment} disabled={unit.standardCodes.length === 0}>
            평가 만들기
          </button>
        </div>
        {assessments.length === 0 && <p className="muted">성취기준을 고른 뒤 평가를 만들면, 단계별 평가 기준이 국가 성취수준 문장으로 자동 입력됩니다.</p>}
        <ul className="assess-list">
          {assessments.map((a) => (
            <li key={a.id}>
              <Link to={`/assessments/${a.id}`}>
                <strong>{a.title}</strong>
              </Link>{' '}
              <span className="muted small">
                {a.method || '방법 미정'} {a.date && `· ${a.date}`} · {a.standardCodes.join(', ')}
              </span>{' '}
              <Link className="btn small" to={`/check/${a.id}`}>
                성취 체크
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {picking && (
        <StandardPicker
          band={unit.gradeBand}
          subject={unit.subject}
          selected={unit.standardCodes}
          usedElsewhere={usedElsewhere}
          onChange={(codes) =>
            edit((u) => {
              u.standardCodes = codes;
              for (const l of u.lessons) l.standardCodes = l.standardCodes.filter((c) => codes.includes(c));
            })
          }
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
