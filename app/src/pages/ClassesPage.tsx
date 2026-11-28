import { useState } from 'react';
import { useApp, useWs } from '../store';
import { useCurriculum } from '../curriculumContext';
import { gradeBandOf } from '../data/curriculum';
import { classLabel, newId, parseStudentLines, sortStudents } from '../model/workspace';
import type { ClassRole, ClassRoom, Workspace } from '../model/types';

function removeStudentResults(ws: Workspace, studentIds: Set<string>) {
  for (const key of Object.keys(ws.results)) {
    const sid = key.split('|')[1];
    if (studentIds.has(sid)) delete ws.results[key];
  }
}

function NewClassForm({ onDone }: { onDone: () => void }) {
  const cur = useCurriculum();
  const update = useApp((s) => s.update);
  const setCurrent = useApp((s) => s.setCurrentClass);
  const [year, setYear] = useState(new Date().getFullYear());
  const [grade, setGrade] = useState(3);
  const [name, setName] = useState('1반');
  const [role, setRole] = useState<ClassRole>('homeroom');
  const bandSubjects = cur.subjectsFor(gradeBandOf(grade));
  const [subjects, setSubjects] = useState<string[]>([]);

  function submit() {
    const chosen = role === 'homeroom' ? bandSubjects : subjects.filter((s) => bandSubjects.includes(s));
    if (chosen.length === 0) {
      alert('담당 교과를 하나 이상 고르세요.');
      return;
    }
    const id = newId('c');
    update((ws) => {
      ws.classes.push({ id, year, grade, name: name.trim() || '1반', role, subjects: chosen, students: [] });
    });
    setCurrent(id);
    onDone();
  }

  return (
    <div className="card">
      <h3>학급 추가</h3>
      <div className="form-grid">
        <label className="field">
          <span>학년도</span>
          <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </label>
        <label className="field">
          <span>학년</span>
          <select value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((g) => (
              <option key={g} value={g}>
                {g}학년
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>반</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 2반" />
        </label>
        <label className="field">
          <span>역할</span>
          <select value={role} onChange={(e) => setRole(e.target.value as ClassRole)}>
            <option value="homeroom">담임 (전 교과)</option>
            <option value="subject">교과전담</option>
          </select>
        </label>
      </div>
      {role === 'subject' && (
        <fieldset className="checks">
          <legend>담당 교과</legend>
          {bandSubjects.map((s) => (
            <label key={s}>
              <input
                type="checkbox"
                checked={subjects.includes(s)}
                onChange={(e) => setSubjects(e.target.checked ? [...subjects, s] : subjects.filter((x) => x !== s))}
              />
              {s}
            </label>
          ))}
        </fieldset>
      )}
      {role === 'homeroom' && <p className="hint">담당 교과: {bandSubjects.join(', ')}</p>}
      <div className="row">
        <button className="btn primary" onClick={submit}>
          추가
        </button>
        <button className="btn" onClick={onDone}>
          취소
        </button>
      </div>
    </div>
  );
}

function StudentEditor({ cls }: { cls: ClassRoom }) {
  const update = useApp((s) => s.update);
  const [bulk, setBulk] = useState('');
  const students = sortStudents(cls.students);

  function edit(fn: (c: ClassRoom, ws: Workspace) => void) {
    update((ws) => {
      const c = ws.classes.find((x) => x.id === cls.id);
      if (c) fn(c, ws);
    });
  }

  function addBulk() {
    const parsed = parseStudentLines(bulk);
    if (!parsed.length) return;
    edit((c) => {
      for (const p of parsed) c.students.push({ id: newId('s'), ...p });
    });
    setBulk('');
  }

  return (
    <div className="students">
      <table className="table">
        <thead>
          <tr>
            <th style={{ width: 90 }}>번호(선택)</th>
            <th>이름</th>
            <th style={{ width: 60 }}></th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id}>
              <td>
                <input
                  type="number"
                  min={1}
                  value={s.number ?? ''}
                  onChange={(e) =>
                    edit((c) => {
                      const t = c.students.find((x) => x.id === s.id)!;
                      t.number = e.target.value === '' ? undefined : Number(e.target.value);
                    })
                  }
                />
              </td>
              <td>
                <input
                  value={s.name}
                  onChange={(e) =>
                    edit((c) => {
                      c.students.find((x) => x.id === s.id)!.name = e.target.value;
                    })
                  }
                />
              </td>
              <td>
                <button
                  className="btn small danger"
                  onClick={() => {
                    if (!confirm(`${s.name} 학생과 그 학생의 평가 결과를 삭제할까요?`)) return;
                    edit((c, ws) => {
                      c.students = c.students.filter((x) => x.id !== s.id);
                      removeStudentResults(ws, new Set([s.id]));
                    });
                  }}
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
          {students.length === 0 && (
            <tr>
              <td colSpan={3} className="muted">
                아직 학생이 없습니다. 아래에 명단을 붙여 넣으세요.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <label className="field">
        <span>명단 붙여넣기 — 한 줄에 한 명. "1 김하늘"처럼 앞에 번호를 붙이면 번호도 들어갑니다.</span>
        <textarea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'1 김하늘\n2 이바다\n박구름'} />
      </label>
      <button className="btn primary" onClick={addBulk} disabled={!bulk.trim()}>
        학생 추가 ({parseStudentLines(bulk).length}명)
      </button>
    </div>
  );
}

export default function ClassesPage() {
  const ws = useWs();
  const update = useApp((s) => s.update);
  const currentId = useApp((s) => s.currentClassId);
  const setCurrent = useApp((s) => s.setCurrentClass);
  const [adding, setAdding] = useState(ws.classes.length === 0);
  const cls = ws.classes.find((c) => c.id === currentId) ?? ws.classes[0];

  return (
    <div>
      <div className="page-head">
        <h2>학급·학생</h2>
        {!adding && (
          <button className="btn primary" onClick={() => setAdding(true)}>
            학급 추가
          </button>
        )}
      </div>
      {adding && <NewClassForm onDone={() => setAdding(false)} />}

      {ws.classes.length > 0 && (
        <div className="class-tabs">
          {ws.classes.map((c) => (
            <button key={c.id} className={c.id === cls?.id ? 'active' : ''} onClick={() => setCurrent(c.id)}>
              {c.year} {classLabel(c)} · {c.role === 'homeroom' ? '담임' : `전담(${c.subjects.join('·')})`} ·{' '}
              {c.students.length}명
            </button>
          ))}
        </div>
      )}

      {cls && (
        <div className="card">
          <div className="page-head">
            <h3>
              {cls.year}학년도 {classLabel(cls)}
            </h3>
            <button
              className="btn small danger"
              onClick={() => {
                if (!confirm(`${classLabel(cls)} 학급과 학생, 평가 결과를 모두 삭제할까요? 수업 계획은 남습니다.`)) return;
                update((w) => {
                  w.classes = w.classes.filter((c) => c.id !== cls.id);
                  for (const u of w.units) u.classIds = u.classIds.filter((id) => id !== cls.id);
                  removeStudentResults(w, new Set(cls.students.map((s) => s.id)));
                });
                setCurrent(ws.classes.find((c) => c.id !== cls.id)?.id ?? null);
              }}
            >
              학급 삭제
            </button>
          </div>
          <p className="muted">
            {gradeBandOf(cls.grade)}학년군 · 담당 교과: {cls.subjects.join(', ')}
          </p>
          <StudentEditor cls={cls} />
        </div>
      )}
    </div>
  );
}
