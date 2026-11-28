import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, useWs } from '../store';
import { gradeBandOf } from '../data/curriculum';
import { classLabel, newId } from '../model/workspace';

export default function UnitsPage() {
  const ws = useWs();
  const update = useApp((s) => s.update);
  const currentId = useApp((s) => s.currentClassId);
  const navigate = useNavigate();
  const cls = ws.classes.find((c) => c.id === currentId);
  const [showAll, setShowAll] = useState(false);
  const [subject, setSubject] = useState(cls?.subjects[0] ?? '');
  const [title, setTitle] = useState('');

  if (!cls) {
    return (
      <div className="empty">
        먼저 <Link to="/classes">학급을 추가</Link>하세요.
      </div>
    );
  }

  const band = gradeBandOf(cls.grade);
  const units = ws.units.filter((u) => (showAll ? true : u.classIds.includes(cls.id)));
  const subjects = [...new Set(units.map((u) => u.subject))];
  const subj = cls.subjects.includes(subject) ? subject : cls.subjects[0];

  function create() {
    const id = newId('u');
    update((w) => {
      w.units.push({
        id,
        gradeBand: band,
        subject: subj,
        title: title.trim() || `${subj} 새 단원`,
        period: '',
        standardCodes: [],
        classIds: [cls!.id],
        lessons: [],
        memo: '',
      });
    });
    navigate(`/units/${id}`);
  }

  return (
    <div>
      <div className="page-head">
        <h2>수업 계획</h2>
        <label className="inline">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> 모든 학급의 단원 보기
        </label>
      </div>

      <div className="card">
        <h3>새 단원 — {classLabel(cls)}</h3>
        <div className="row">
          <select value={subj} onChange={(e) => setSubject(e.target.value)}>
            {cls.subjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input
            className="grow"
            placeholder="단원명 (예: 1. 생각과 느낌을 나누어요)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && create()}
          />
          <button className="btn primary" onClick={create}>
            만들기
          </button>
        </div>
      </div>

      {units.length === 0 && <p className="empty">아직 단원 계획이 없습니다.</p>}
      {subjects.map((s) => (
        <section key={s}>
          <h3>{s}</h3>
          <div className="unit-list">
            {units
              .filter((u) => u.subject === s)
              .map((u) => {
                const asCount = ws.assessments.filter((a) => a.unitId === u.id).length;
                const done = u.lessons.filter((l) => l.done).length;
                return (
                  <Link key={u.id} to={`/units/${u.id}`} className="unit-card">
                    <strong>{u.title}</strong>
                    <span className="muted small">
                      {u.gradeBand}학년군 {u.period && `· ${u.period}`}
                    </span>
                    <span className="small">
                      성취기준 {u.standardCodes.length} · 차시 {done}/{u.lessons.length} · 평가 {asCount}
                    </span>
                    <span className="codes">{u.standardCodes.map((c) => `[${c}]`).join(' ')}</span>
                    <span className="muted small">
                      적용: {u.classIds.map((id) => ws.classes.find((c) => c.id === id)).filter(Boolean).map((c) => classLabel(c!)).join(', ') || '없음'}
                    </span>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
