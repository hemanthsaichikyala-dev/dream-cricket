import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { CreateTournamentPage } from './pages/CreateTournamentPage.jsx';
import { JoinTournamentPage } from './pages/JoinTournamentPage.jsx';
import { LobbyPage } from './pages/LobbyPage.jsx';
import { PlayerSelectionPage } from './pages/PlayerSelectionPage.jsx';
import { AuctionDraftPage } from './pages/AuctionDraftPage.jsx';
import { MyTeamPage } from './pages/MyTeamPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { FixturesPage } from './pages/FixturesPage.jsx';
import { MatchHighlightsPage } from './pages/MatchHighlightsPage.jsx';
import { ScorecardPage } from './pages/ScorecardPage.jsx';
import { PointsTablePage } from './pages/PointsTablePage.jsx';
import { PlayoffsPage } from './pages/PlayoffsPage.jsx';
import { ChampionPage } from './pages/ChampionPage.jsx';
import { PlayerDatabasePage } from './pages/PlayerDatabasePage.jsx';

function WithLayout({ children }) {
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WithLayout><LandingPage /></WithLayout>} />
        <Route path="/create" element={<WithLayout><CreateTournamentPage /></WithLayout>} />
        <Route path="/join" element={<WithLayout><JoinTournamentPage /></WithLayout>} />
        <Route path="/players" element={<WithLayout><PlayerDatabasePage /></WithLayout>} />

        <Route path="/room/:roomCode/lobby" element={<WithLayout><LobbyPage /></WithLayout>} />
        <Route path="/room/:roomCode/select" element={<WithLayout><PlayerSelectionPage /></WithLayout>} />
        <Route path="/room/:roomCode/auction-draft" element={<WithLayout><AuctionDraftPage /></WithLayout>} />
        <Route path="/room/:roomCode/team" element={<WithLayout><MyTeamPage /></WithLayout>} />
        <Route path="/room/:roomCode/dashboard" element={<WithLayout><DashboardPage /></WithLayout>} />
        <Route path="/room/:roomCode/fixtures" element={<WithLayout><FixturesPage /></WithLayout>} />
        <Route path="/room/:roomCode/points" element={<WithLayout><PointsTablePage /></WithLayout>} />
        <Route path="/room/:roomCode/playoffs" element={<WithLayout><PlayoffsPage /></WithLayout>} />
        <Route path="/room/:roomCode/champion" element={<WithLayout><ChampionPage /></WithLayout>} />

        <Route path="/match/:matchId/highlights" element={<WithLayout><MatchHighlightsPage /></WithLayout>} />
        <Route path="/match/:matchId/scorecard" element={<WithLayout><ScorecardPage /></WithLayout>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

