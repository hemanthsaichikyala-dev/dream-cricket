const BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const isForm = options.body instanceof FormData;
  const headers = isForm
    ? { 'ngrok-skip-browser-warning': 'true', ...options.headers }
    : { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true', ...options.headers };

  const doFetch = () => fetch(`${BASE}${path}`, { ...options, headers });
  let res;
  try {
    res = await doFetch();
  } catch {
    // One brief retry for transient tunnel/network blips
    await new Promise((r) => setTimeout(r, 800));
    res = await doFetch();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Players (built-in database only)
  getPlayers: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return request(`/api/players${qs ? `?${qs}` : ''}`);
  },
  getRatingConfig: () => request('/api/players/rating-config'),
  recalculateRatings: (config) =>
    request('/api/players/recalculate', { method: 'POST', body: JSON.stringify({ config }) }),

  // Tournaments & Rooms
  createTournament: (payload) =>
    request('/api/tournaments', { method: 'POST', body: JSON.stringify(payload) }),
  joinTournament: (payload) =>
    request('/api/tournaments/join', { method: 'POST', body: JSON.stringify(payload) }),
  getRoomState: (roomCode) => request(`/api/tournaments/${encodeURIComponent(roomCode)}`),
  toggleReady: (roomCode, participantId, isReady) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/ready`, {
      method: 'POST',
      body: JSON.stringify({ participantId, isReady }),
    }),
  updateSettings: (roomCode, payload) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/settings`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  disbandRoom: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}`, {
      method: 'DELETE',
      body: JSON.stringify({ participantId }),
    }),
  startSelection: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/start-selection`, {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    }),
  saveTeam: (roomCode, payload) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/team`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  draftPick: (roomCode, participantId, playerId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/draft/pick`, {
      method: 'POST',
      body: JSON.stringify({ participantId, playerId }),
    }),
  auctionBid: (roomCode, participantId, amount) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/auction/bid`, {
      method: 'POST',
      body: JSON.stringify({ participantId, amount }),
    }),
  auctionSell: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/auction/sell`, {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    }),
  auctionPause: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/auction/pause`, {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    }),
  auctionResume: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/auction/resume`, {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    }),
  proposeTrade: (roomCode, payload) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/trades`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  respondTrade: (roomCode, tradeId, participantId, action) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/trades/${tradeId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ participantId, action }),
    }),
  autoFillTeams: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/auto-fill-teams`, {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    }),
  startLeague: (roomCode, participantId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/start-league`, {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    }),
  simulateMatch: (roomCode, matchId) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/matches/${matchId}/simulate`, {
      method: 'POST',
    }),
  simulateAllLeague: (roomCode) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/simulate-all-league`, {
      method: 'POST',
    }),
  startPlayoffs: (roomCode) =>
    request(`/api/tournaments/${encodeURIComponent(roomCode)}/start-playoffs`, {
      method: 'POST',
    }),

  // Matches
  getMatchHighlights: (matchId) => request(`/api/matches/${matchId}/highlights`),
  getMatchScorecard: (matchId) => request(`/api/matches/${matchId}/scorecard`),
};

