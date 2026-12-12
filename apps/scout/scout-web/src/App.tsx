import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Providers } from './lib/api';
import { Gate } from './lib/guard';
import { LoginPage } from './screens/Login';
import { DiscoverPage } from './screens/Discover';
import { ProfilePage } from './screens/Profile';
import { WatchlistPage } from './screens/Watchlist';
import { ComparePage } from './screens/Compare';
import { PipelinePage } from './screens/Pipeline';
import { SignedPage } from './screens/Signed';

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Gate area="public"><LoginPage /></Gate>} />
          <Route path="/" element={<Gate area="app"><DiscoverPage /></Gate>} />
          <Route path="/artists/:id" element={<Gate area="app"><ProfilePage /></Gate>} />
          <Route path="/watchlist" element={<Gate area="app"><WatchlistPage /></Gate>} />
          <Route path="/compare" element={<Gate area="app"><ComparePage /></Gate>} />
          <Route path="/pipeline" element={<Gate area="app"><PipelinePage /></Gate>} />
          <Route path="/signed" element={<Gate area="app"><SignedPage /></Gate>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
