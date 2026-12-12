import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Providers } from './lib/api';
import { Gate } from './lib/guard';
import { InvitePage, LoginPage, OnboardingPage } from './screens/Account';
import { HomePage } from './screens/Home';
import { CalendarPage } from './screens/Calendar';
import { PerformancePage, SongPage } from './screens/Performance';
import { NewsPage } from './screens/News';
import { FootagePage } from './screens/Footage';

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Gate area="public"><LoginPage /></Gate>} />
          <Route path="/invite/:code" element={<InvitePage />} />
          <Route path="/welcome" element={<Gate area="onboarding"><OnboardingPage /></Gate>} />
          <Route path="/" element={<Gate area="app"><HomePage /></Gate>} />
          <Route path="/calendar" element={<Gate area="app"><CalendarPage /></Gate>} />
          <Route path="/calendar/:id" element={<Gate area="app"><CalendarPage /></Gate>} />
          <Route path="/performance" element={<Gate area="app"><PerformancePage /></Gate>} />
          <Route path="/songs/:id" element={<Gate area="app"><SongPage /></Gate>} />
          <Route path="/news" element={<Gate area="app"><NewsPage /></Gate>} />
          <Route path="/news/:id" element={<Gate area="app"><NewsPage /></Gate>} />
          <Route path="/footage" element={<Gate area="app"><FootagePage /></Gate>} />
          <Route path="/footage/:showId" element={<Gate area="app"><FootagePage /></Gate>} />
          <Route path="/footage/:showId/clip/:mediaId" element={<Gate area="app"><FootagePage /></Gate>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
