import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './store';
import Layout from './components/Layout';
import StartPage from './pages/StartPage';
import DashboardPage from './pages/DashboardPage';
import ClassesPage from './pages/ClassesPage';
import UnitsPage from './pages/UnitsPage';
import UnitEditPage from './pages/UnitEditPage';
import AssessmentEditPage from './pages/AssessmentEditPage';
import CheckPage from './pages/CheckPage';
import StandardsPage from './pages/StandardsPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const open = useApp((s) => s.ws !== null);
  return (
    <HashRouter>
      {!open ? (
        <Routes>
          <Route path="/standards" element={<Layout guest><StandardsPage /></Layout>} />
          <Route path="/standards/:code" element={<Layout guest><StandardsPage /></Layout>} />
          <Route path="*" element={<StartPage />} />
        </Routes>
      ) : (
        <Layout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/classes" element={<ClassesPage />} />
            <Route path="/units" element={<UnitsPage />} />
            <Route path="/units/:unitId" element={<UnitEditPage />} />
            <Route path="/assessments/:assessmentId" element={<AssessmentEditPage />} />
            <Route path="/check" element={<CheckPage />} />
            <Route path="/check/:assessmentId" element={<CheckPage />} />
            <Route path="/standards" element={<StandardsPage />} />
            <Route path="/standards/:code" element={<StandardsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      )}
    </HashRouter>
  );
}
