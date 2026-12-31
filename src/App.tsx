import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Chat } from './pages/Chat';
import { Appointments } from './pages/Appointments';
import { HealthLibrary } from './pages/HealthLibrary';
import { Medications } from './pages/Medications';
import { PatientSupport } from './pages/PatientSupport';
import { Settings } from './pages/Settings';
import { NotFound } from './pages/NotFound';
import { Privacy } from './pages/Privacy';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmProvider } from './components/Confirm';

export default function App() {
  return (
    <ErrorBoundary>
    <ConfirmProvider>
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="chat" element={<Chat />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="library" element={<HealthLibrary />} />
            <Route path="medications" element={<Medications />} />
            <Route path="support" element={<PatientSupport />} />
            <Route path="settings" element={<Settings />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
    </ConfirmProvider>
    </ErrorBoundary>
  );
}
