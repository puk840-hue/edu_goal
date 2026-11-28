import { useState } from 'react';
import type { NationalLevel, Standard } from '../data/curriculum';
import { NATIONAL_LABEL } from '../data/curriculum';
import { useCurriculum } from '../curriculumContext';

const LEVELS: NationalLevel[] = ['A', 'B', 'C'];

export function LevelTable({ standard }: { standard: Standard }) {
  return (
    <table className="level-table">
      <tbody>
        {LEVELS.map((l) => (
          <tr key={l}>
            <th className={`lv lv-${l}`}>
              {l}
              <small>{NATIONAL_LABEL[l]}</small>
            </th>
            <td>{standard.levels[l]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function StandardDetail({ standard }: { standard: Standard }) {
  const cur = useCurriculum();
  const area = cur.areaOf(standard);
  const tools = cur.toolsFor(standard.code);
  const [tab, setTab] = useState<'std' | 'area' | 'tools'>('std');

  return (
    <div className="std-detail">
      <div className="std-head">
        <span className="code">[{standard.code}]</span>
        <span className="muted">
          {standard.grade_band}학년군 · {standard.subject} · {standard.area}
        </span>
      </div>
      <p className="std-text">{standard.text}</p>

      <div className="tabs">
        <button className={tab === 'std' ? 'active' : ''} onClick={() => setTab('std')}>
          성취수준·해설
        </button>
        <button className={tab === 'area' ? 'active' : ''} onClick={() => setTab('area')} disabled={!area}>
          영역 성취수준·고려 사항
        </button>
        <button className={tab === 'tools' ? 'active' : ''} onClick={() => setTab('tools')} disabled={!tools.length}>
          평가 도구 예시 {tools.length ? `(${tools.length})` : ''}
        </button>
      </div>

      {tab === 'std' && (
        <>
          <LevelTable standard={standard} />
          {standard.explanations.length > 0 ? (
            <section>
              <h4>성취기준 해설</h4>
              {standard.explanations.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </section>
          ) : (
            <p className="muted small">원문에 이 성취기준의 해설이 없습니다.</p>
          )}
        </>
      )}

      {tab === 'area' && area && (
        <>
          <h4>
            영역 성취수준 — {area.area}
          </h4>
          <table className="area-table">
            <thead>
              <tr>
                <th></th>
                <th>지식·이해</th>
                <th>과정·기능</th>
                <th>가치·태도</th>
              </tr>
            </thead>
            <tbody>
              {LEVELS.map((l) => (
                <tr key={l}>
                  <th className={`lv lv-${l}`}>{l}</th>
                  <td>{area.levels[l].knowledge}</td>
                  <td>{area.levels[l].skills}</td>
                  <td>{area.levels[l].values}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {area.considerations.length > 0 && (
            <section>
              <h4>성취기준 적용 시 고려 사항</h4>
              {area.considerations.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </section>
          )}
          {area.explanations_general.length > 0 && (
            <section>
              <h4>영역 공통 해설</h4>
              {area.explanations_general.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </section>
          )}
        </>
      )}

      {tab === 'tools' && (
        <div className="tools">
          {tools.map((t, i) => (
            <div key={i} className="tool">
              <h4>{t.task ?? t.elements}</h4>
              <dl>
                <dt>평가 요소</dt>
                <dd>{t.elements}</dd>
                <dt>평가 방법</dt>
                <dd>{t.method}</dd>
                <dt>배점</dt>
                <dd>{t.points}</dd>
                <dt>관련 성취기준</dt>
                <dd>{t.standard_codes.join(', ')}</dd>
              </dl>
              <p className="small">{t.notes}</p>
            </div>
          ))}
          <p className="muted small">출처: 2022 개정 교육과정에 따른 초등학교 성취수준(교육부·한국교육과정평가원, 2026.2.) 예시 평가 도구 요지</p>
        </div>
      )}
    </div>
  );
}
