import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { CurriculumContext } from './curriculumContext';
import { loadCurriculum, type Curriculum } from './data/curriculum';
import './styles.css';

registerSW({ immediate: true });

function Root() {
  const [cur, setCur] = useState<Curriculum | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    loadCurriculum().then(setCur, (e) => setErr(String(e)));
  }, []);
  if (err) return <div className="boot">교육과정 데이터를 불러오지 못했습니다: {err}</div>;
  if (!cur) return <div className="boot">교육과정 데이터를 불러오는 중…</div>;
  return (
    <CurriculumContext.Provider value={cur}>
      <App />
    </CurriculumContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
