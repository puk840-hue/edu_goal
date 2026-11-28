import { useEffect, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useApp } from '../store';
import { classLabel } from '../model/workspace';

const NAV = [
  { to: '/', label: '대시보드', end: true },
  { to: '/classes', label: '학급·학생' },
  { to: '/units', label: '수업 계획' },
  { to: '/check', label: '성취 체크' },
  { to: '/standards', label: '성취기준 찾기' },
  { to: '/settings', label: '설정·파일' },
];

function SaveBadge() {
  const { saveState, saveError, handle, saveNow } = useApp();
  const text =
    saveState === 'saving'
      ? '저장 중…'
      : saveState === 'saved'
        ? handle
          ? '파일에 저장됨'
          : '저장됨'
        : saveState === 'error'
          ? '저장 실패'
          : handle
            ? '저장 대기'
            : '파일에 저장 안 됨';
  return (
    <div className={`save-badge save-${saveState}`} title={saveError ?? undefined}>
      <span>{text}</span>
      {(saveState === 'dirty' || saveState === 'error') && (
        <button className="btn small" onClick={() => void saveNow()}>
          지금 저장
        </button>
      )}
    </div>
  );
}

function ClassPicker() {
  const ws = useApp((s) => s.ws);
  const current = useApp((s) => s.currentClassId);
  const setCurrent = useApp((s) => s.setCurrentClass);
  if (!ws || ws.classes.length === 0) return null;
  return (
    <label className="class-picker">
      <span>학급</span>
      <select value={current ?? ''} onChange={(e) => setCurrent(e.target.value || null)}>
        {ws.classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.year} {classLabel(c)} {c.role === 'subject' ? `(전담: ${c.subjects.join('·')})` : '(담임)'}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Layout({ children, guest }: { children: ReactNode; guest?: boolean }) {
  const saveState = useApp((s) => s.saveState);
  const fileName = useApp((s) => s.fileName);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (useApp.getState().saveState !== 'saved') {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveState]);

  return (
    <div className="layout">
      <header className="topbar">
        <Link to="/" className="brand">
          성취기준 수업·평가 도우미
        </Link>
        {!guest && (
          <>
            <nav className="nav">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <div className="topbar-right">
              <ClassPicker />
              <span className="file-name" title="작업 파일">
                {fileName || '새 작업 파일'}
              </span>
              <SaveBadge />
            </div>
          </>
        )}
        {guest && (
          <div className="topbar-right">
            <Link to="/" className="btn small">
              작업 파일 열기
            </Link>
          </div>
        )}
      </header>
      <main className="content">{children}</main>
    </div>
  );
}
