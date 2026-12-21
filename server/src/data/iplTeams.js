// Original city-inspired franchise names (not affiliated with BCCI, IPL, or any official franchise)
export const IPL_TEAMS = [
  { code: 'CHE', name: 'Chennai Mavericks' },
  { code: 'MUM', name: 'Mumbai Mariners' },
  { code: 'BLR', name: 'Bengaluru Strikers' },
  { code: 'KOL', name: 'Kolkata Riders' },
  { code: 'HYD', name: 'Hyderabad Blazers' },
  { code: 'JAI', name: 'Jaipur Monarchs' },
  { code: 'DEL', name: 'Delhi Falcons' },
  { code: 'PUN', name: 'Punjab Lions' },
  { code: 'GUJ', name: 'Gujarat Guardians' },
  { code: 'LKO', name: 'Lucknow Hurricanes' },
];

export const VALID_TEAM_NAMES = new Set(IPL_TEAMS.map((t) => t.name));

export function isValidIplTeamName(name) {
  return VALID_TEAM_NAMES.has(String(name || '').trim());
}
