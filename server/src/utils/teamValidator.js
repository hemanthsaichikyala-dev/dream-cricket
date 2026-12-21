export function validateFantasyTeam({ players = [], captainId = null, viceCaptainId = null }) {
  const errors = [];

  if (players.length !== 11) {
    errors.push(`Team must have exactly 11 players (currently ${players.length}).`);
  }

  const uniqueIds = new Set(players.map((p) => p.playerId));
  if (uniqueIds.size !== players.length) {
    errors.push('Duplicate players are not allowed in a team.');
  }

  const overseasCount = players.filter((p) => p.isOverseas).length;
  if (overseasCount > 4) {
    errors.push(`Maximum 4 overseas players allowed (currently ${overseasCount}).`);
  }

  const wkCount = players.filter((p) => p.role === 'WK').length;
  if (wkCount < 1) {
    errors.push('Team must include at least 1 wicketkeeper (WK).');
  }

  const battingOptions = players.filter((p) => ['BAT', 'WK', 'AR'].includes(p.role)).length;
  if (battingOptions < 5) {
    errors.push(`Team needs balanced batting: at least 5 BAT/WK/AR players (currently ${battingOptions}).`);
  }

  const bowlingOptions = players.filter((p) => ['BOWL', 'AR'].includes(p.role)).length;
  if (bowlingOptions < 5) {
    errors.push(`Team needs at least 5 bowling options (BOWL or AR) to bowl 20 overs (currently ${bowlingOptions}).`);
  }

  if (players.length === 11) {
    if (!captainId || !uniqueIds.has(captainId)) {
      errors.push('Please select a valid Captain from your XI.');
    }
    if (!viceCaptainId || !uniqueIds.has(viceCaptainId)) {
      errors.push('Please select a valid Vice-Captain from your XI.');
    }
    if (captainId && viceCaptainId && captainId === viceCaptainId) {
      errors.push('Captain and Vice-Captain must be different players.');
    }
  }

  const composition = {
    total: players.length,
    overseas: overseasCount,
    indian: players.length - overseasCount,
    BAT: players.filter((p) => p.role === 'BAT').length,
    BOWL: players.filter((p) => p.role === 'BOWL').length,
    AR: players.filter((p) => p.role === 'AR').length,
    WK: wkCount,
    bowlingOptions,
    battingOptions,
  };

  return {
    isValid: errors.length === 0,
    errors,
    composition,
  };
}

