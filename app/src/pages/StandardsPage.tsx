import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../store';
import { useCurriculum } from '../curriculumContext';
import { GRADE_BANDS, gradeBandOf, type GradeBand } from '../data/curriculum';
import StandardDetail from '../components/StandardDetail';
import { matches } from '../components/StandardPicker';

export default function StandardsPage() {
  const { code } = useParams();
  const cur = useCurriculum();
  const navigate = useNavigate();
  const cls = useApp((s) => s.ws?.classes.find((c) => c.id === s.currentClassId));
  const selected = code ? cur.byCode.get(code) : undefined;

  const [band, setBand] = useState<GradeBand>(selected?.grade_band ?? (cls ? gradeBandOf(cls.grade) : '3-4'));
  const [subject, setSubject] = useState<string>(selected?.subject ?? '');
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');

  const subjects = cur.subjectsFor(band);
  const subj = subjects.includes(subject) ? subject : '';
  const base = cur.standardsFor(band, subj || undefined);
  const areas = subj ? [...new Set(base.map((s) => s.area))] : [];
  const list = base.filter((s) => (!area || s.area === area) && matches(s, q));

  return (
    <div>
      <div className="page-head">
        <h2>성취기준 찾기</h2>
        <span className="muted small">2022 개정 교육과정 · 성취수준(교육부·한국교육과정평가원, 2026.2.)</span>
      </div>
      <div className="row filter-row">
        <select
          value={band}
          onChange={(e) => {
            setBand(e.target.value as GradeBand);
            setArea('');
          }}
        >
          {GRADE_BANDS.map((b) => (
            <option key={b} value={b}>
              {b}학년군
            </option>
          ))}
        </select>
        <select
          value={subj}
          onChange={(e) => {
            setSubject(e.target.value);
            setArea('');
          }}
        >
          <option value="">전체 교과</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {areas.length > 0 && (
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">전체 영역</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        )}
        <input className="grow" placeholder="코드·문장·성취수준 검색 (예: 요약, 4수01)" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="muted small">{list.length}개</span>
      </div>
      <div className="browse">
        <ul className="browse-list">
          {list.map((s) => (
            <li
              key={s.code}
              className={s.code === code ? 'focus' : ''}
              onClick={() => navigate(`/standards/${s.code}`, { replace: true })}
            >
              <span className="code">[{s.code}]</span> {s.text}
              {!subj && <span className="tag">{s.subject}</span>}
            </li>
          ))}
        </ul>
        <div className="browse-detail">
          {selected ? <StandardDetail key={selected.code} standard={selected} /> : <p className="muted">왼쪽에서 성취기준을 고르세요.</p>}
        </div>
      </div>
    </div>
  );
}
