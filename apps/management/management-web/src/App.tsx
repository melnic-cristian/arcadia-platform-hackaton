import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Providers } from './lib/api';
import { Gate } from './lib/guard';
import { LoginPage } from './screens/Login';
import { OverviewPage } from './screens/Overview';
import { EventPage, EventsPage } from './screens/Events';
import { FootagePage } from './screens/Footage';
import { CampaignPage, CampaignsPage } from './screens/Campaigns';
import { TemplatesPage } from './screens/Templates';
import { RosterPage } from './screens/Roster';
import { NewsDetailPage, NewsPage } from './screens/News';
import { FansPage } from './screens/Fans';
import { SongPage } from './screens/Analytics';

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Gate area="public"><LoginPage /></Gate>} />
          <Route path="/" element={<Gate area="app"><OverviewPage /></Gate>} />
          <Route path="/events" element={<Gate area="app"><EventsPage /></Gate>} />
          <Route path="/events/:id" element={<Gate area="app"><EventPage /></Gate>} />
          <Route path="/campaigns" element={<Gate area="app"><CampaignsPage /></Gate>} />
          <Route path="/campaigns/templates" element={<Gate area="app"><TemplatesPage /></Gate>} />
          <Route path="/campaigns/templates/:id" element={<Gate area="app"><TemplatesPage /></Gate>} />
          <Route path="/campaigns/:id" element={<Gate area="app"><CampaignPage /></Gate>} />
          <Route path="/roster" element={<Gate area="app"><RosterPage /></Gate>} />
          <Route path="/news" element={<Gate area="app"><NewsPage /></Gate>} />
          <Route path="/news/:id" element={<Gate area="app"><NewsDetailPage /></Gate>} />
          <Route path="/footage" element={<Gate area="app"><FootagePage /></Gate>} />
          <Route path="/fans" element={<Gate area="app"><FansPage /></Gate>} />
          <Route path="/songs/:id" element={<Gate area="app"><SongPage /></Gate>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
