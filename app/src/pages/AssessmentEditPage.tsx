import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp, useWs } from '../store';
import { useCurriculum } from '../curriculumContext';
import { draftCriteria, nationalTag } from '../model/scale';
import type { Assessment } from '../model/types';
import { LevelTable } from '../components/StandardDetail';

const METHODS = ['관찰 평가', '서·논술형', '구술·발표', '실기·실험', '포트폴리오', '프로젝트', '토의·토론', '자기·동료 평가', '지필 평가'];

export default function AssessmentEditPage() {
  const { assessmentId } = useParams();
  const ws = useWs();
  const cur = useCurriculum();
  const update = useApp((s) => s.update);
  const navigate = useNavigate();
  const a = ws.assessments.find((x) => x.id === assessmentId);
  if (!a) return <p className="empty">평가를 찾을 수 없습니다. <Link to="/units">수업 계획으로</Link></p>;
  const unit = ws.units.find((u) => u.id === a.unitId);
  const hasResults = Object.keys(ws.results).some((k) => k.startsWith(a.id + '|'));

  const edit = (fn: (x: Assessment) => void) =>
    update((w) => {
      const x = w.assessments.find((y) => y.id === a.id);
      if (x) fn(x);
    });

  function toggleCode(code: string, on: boolean) {
    edit((x) => {
      if (on) {
        const order = unit?.standardCodes ?? [];
        x.standardCodes = order.filter((c) => c === code || x.standardCodes.includes(c));
        const s = cur.byCode.get(code);
        if (s && !x.criteria[code]) x.criteria[code] = draftCriteria(s, x.scale);
      } else {
        x.standardCodes = x.standardCodes.filter((c) => c !== code);
      }
    });
  }

  const sameScale = JSON.stringify(a.scale) === JSON.stringify(ws.settings.scale);

  return (
    <div>
      <div className="page-head no-print">
        <h2>
          <Link to="/units">수업 계획</Link> › {unit ? <Link to={`/units/${unit.id}`}>{unit.title}</Link> : '(삭제된 단원)'} › 평가
        </h2>
        <div className="row">
          <button className="btn" onClick={() => window.print()}>
            평가 기준표 인쇄
          </button>
          <Link className="btn primary" to={`/check/${a.id}`}>
            성취 체크하기
          </Link>
        </div>
      </div>

      <div className="card no-print">
        <div className="form-grid">
          <label className="field span2">
            <span>평가 이름</span>
            <input value={a.title} onChange={(e) => edit((x) => (x.title = e.target.value))} />
          </label>
          <label className="field">
            <span>평가 방법</span>
            <input list="methods" value={a.method} onChange={(e) => edit((x) => (x.method = e.target.value))} placeholder="선택 또는 입력" />
            <datalist id="methods">
              {METHODS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>평가 시기</span>
            <input type="date" value={a.date} onChange={(e) => edit((x) => (x.date = e.target.value))} />
          </label>
        </div>
        <label className="field">
          <span>평가 과제·메모</span>
          <textarea rows={2} value={a.memo} onChange={(e) => edit((x) => (x.memo = e.target.value))} />
        </label>
        {unit && (
          <fieldset className="checks">
            <legend>평가할 성취기준</legend>
            {unit.standardCodes.map((code) => (
              <label key={code} title={cur.byCode.get(code)?.text}>
                <input type="checkbox" checked={a.standardCodes.includes(code)} onChange={(e) => toggleCode(code, e.target.checked)} />
                {code}
              </label>
            ))}
          </fieldset>
        )}
        <p className="small muted">
          단계: {a.scale.map((l) => `${l.label}(${nationalTag(l)})`).join(' · ')}
          {!sameScale && !hasResults && (
            <>
              {' '}
              <button
                className="btn small"
                onClick={() =>
                  edit((x) => {
                    x.scale = structuredClone(ws.settings.scale);
                    for (const code of x.standardCodes) {
                      const s = cur.byCode.get(code);
                      if (s) x.criteria[code] = draftCriteria(s, x.scale);
                    }
                  })
                }
              >
                현재 설정의 단계로 바꾸기
              </button>
            </>
          )}
          {!sameScale && hasResults && ' (결과가 입력되어 있어 이 평가의 단계는 바꿀 수 없습니다)'}
        </p>
      </div>

      <div className="print-only">
        <h2>{a.title}</h2>
        <p>
          {unit?.subject} · {unit?.title} {a.method && `· ${a.method}`} {a.date && `· ${a.date}`}
        </p>
        {a.memo && <p>{a.memo}</p>}
      </div>

      {a.standardCodes.map((code) => {
        const s = cur.byCode.get(code);
        const crit = a.criteria[code] ?? {};
        return (
          <div key={code} className="card criteria">
            <div className="page-head">
              <h3>
                <span className="code">[{code}]</span> {s?.text}
              </h3>
              {s && (
                <button
                  className="btn small no-print"
                  onClick={() => {
                    if (confirm('이 성취기준의 평가 기준을 국가 성취수준 문장으로 다시 채울까요? 고친 내용은 사라집니다.'))
                      edit((x) => (x.criteria[code] = draftCriteria(s, x.scale)));
                  }}
                >
                  국가 문장으로 다시 채우기
                </button>
              )}
            </div>
            <table className="crit-table">
              <thead>
                <tr>
                  <th style={{ width: 130 }}>단계</th>
                  <th>평가 기준</th>
                </tr>
              </thead>
              <tbody>
                {a.scale.map((l) => (
                  <tr key={l.id}>
                    <th>
                      {l.label}
                      <small className={`lv-tag lv-${l.national}`}>{nationalTag(l)}</small>
                    </th>
                    <td>
                      <textarea
                        rows={2}
                        value={crit[l.id] ?? ''}
                        onChange={(e) =>
                          edit((x) => {
                            x.criteria[code] = { ...(x.criteria[code] ?? {}), [l.id]: e.target.value };
                          })
                        }
                      />
                      <div className="print-only">{crit[l.id]}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {s && (
              <details className="no-print">
                <summary>국가 성취수준 원문 보기</summary>
                <LevelTable standard={s} />
              </details>
            )}
          </div>
        );
      })}

      <div className="no-print">
        <button
          className="btn small danger"
          onClick={() => {
            if (!confirm('이 평가와 입력한 결과를 모두 삭제할까요?')) return;
            update((w) => {
              w.assessments = w.assessments.filter((x) => x.id !== a.id);
              for (const k of Object.keys(w.results)) if (k.startsWith(a.id + '|')) delete w.results[k];
            });
            navigate(unit ? `/units/${unit.id}` : '/units');
          }}
        >
          평가 삭제
        </button>
      </div>
    </div>
  );
}
