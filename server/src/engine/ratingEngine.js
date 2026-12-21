export const DEFAULT_RATING_CONFIG = {
  batting: {
    avgWeight: 0.28,
    srWeight: 0.30,
    boundaryWeight: 0.18,
    consistencyWeight: 0.14,
    volumeWeight: 0.10,
  },
  bowling: {
    avgWeight: 0.24,
    econWeight: 0.28,
    wicketsWeight: 0.20,
    dotWeight: 0.18,
    strikeRateWeight: 0.10,
  },
  fielding: {
    catchWeight: 0.65,
    stumpingWeight: 0.20,
    runOutWeight: 0.15,
  },
  overallByRole: {
    BAT: { bat: 0.78, bowl: 0.08, field: 0.14 },
    WK: { bat: 0.72, bowl: 0.03, field: 0.25 },
    BOWL: { bat: 0.12, bowl: 0.76, field: 0.12 },
    AR: { bat: 0.44, bowl: 0.44, field: 0.12 },
  },
};

function clamp(value, min = 30, max = 99) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalize(value, min, max) {
  if (max <= min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

export function calculateBattingRating(stats = {}, config = DEFAULT_RATING_CONFIG) {
  if (!stats || (!stats.runs && !stats.matches)) return 40;
  const w = config.batting || DEFAULT_RATING_CONFIG.batting;

  const avgScore = normalize(stats.average || 0, 10, 48) * 100;
  const srScore = normalize(stats.strikeRate || 0, 95, 175) * 100;
  const boundaryPct =
    stats.boundaryPct ||
    (stats.ballsFaced > 0 ? (((stats.fours || 0) + (stats.sixes || 0)) / stats.ballsFaced) * 100 : 12);
  const boundaryScore = normalize(boundaryPct, 8, 28) * 100;
  const consistencyScore = Math.max(0, Math.min(100, stats.consistency ?? 55));
  const volumeScore = normalize(stats.matches || 0, 5, 140) * 100;

  const raw =
    avgScore * w.avgWeight +
    srScore * w.srWeight +
    boundaryScore * w.boundaryWeight +
    consistencyScore * w.consistencyWeight +
    volumeScore * w.volumeWeight;

  // Map 0..100 raw to realistic IPL rating scale 42..98
  return clamp(42 + raw * 0.56, 35, 98);
}

export function calculateBowlingRating(stats = {}, config = DEFAULT_RATING_CONFIG) {
  if (!stats || !stats.wickets || (stats.overs || 0) < 1) return 38;
  const w = config.bowling || DEFAULT_RATING_CONFIG.bowling;

  // Lower average, lower economy, lower strike rate are better
  const avgScore = (1 - normalize(stats.average || 40, 16, 48)) * 100;
  const econScore = (1 - normalize(stats.economy || 9.0, 6.2, 11.2)) * 100;
  const wicketsScore = normalize(stats.wickets || 0, 2, 170) * 100;
  const dotScore = normalize(stats.dotBallPct || 32, 24, 52) * 100;
  const srScore = (1 - normalize(stats.strikeRate || 28, 13, 36)) * 100;

  const raw =
    avgScore * w.avgWeight +
    econScore * w.econWeight +
    wicketsScore * w.wicketsWeight +
    dotScore * w.dotWeight +
    srScore * w.strikeRateWeight;

  return clamp(42 + raw * 0.56, 35, 98);
}

export function calculateFieldingRating(fielding = {}, role = 'BAT', matches = 20, config = DEFAULT_RATING_CONFIG) {
  const w = config.fielding || DEFAULT_RATING_CONFIG.fielding;
  const m = Math.max(1, matches);
  const catchRate = normalize((fielding.catches || 0) / m, 0.1, 0.85) * 100;
  const stumpRate = role === 'WK' ? normalize((fielding.stumpings || 0) / m, 0, 0.35) * 100 : 50;
  const runOutRate = normalize((fielding.runOuts || 0) / m, 0, 0.15) * 100;

  const raw = catchRate * w.catchWeight + stumpRate * w.stumpingWeight + runOutRate * w.runOutWeight;
  return clamp(50 + raw * 0.45, 45, 96);
}

export function calculateOverallRating(role, batR, bowlR, fieldR, config = DEFAULT_RATING_CONFIG) {
  const roleWeights = (config.overallByRole && config.overallByRole[role]) || DEFAULT_RATING_CONFIG.overallByRole.BAT;
  const raw = batR * roleWeights.bat + bowlR * roleWeights.bowl + fieldR * roleWeights.field;
  return clamp(raw, 40, 98);
}

export function computePlayerRatings(playerDoc, config = DEFAULT_RATING_CONFIG) {
  const batR = calculateBattingRating(playerDoc.battingStats, config);
  const bowlR = calculateBowlingRating(playerDoc.bowlingStats, config);
  const fieldR = calculateFieldingRating(
    playerDoc.fieldingStats,
    playerDoc.role,
    playerDoc.battingStats?.matches || playerDoc.bowlingStats?.matches || 20,
    config
  );
  const overallR = calculateOverallRating(playerDoc.role, batR, bowlR, fieldR, config);

  const hasRecentBat = playerDoc.recentBattingStats && (playerDoc.recentBattingStats.matches || 0) > 0;
  const hasRecentBowl = playerDoc.recentBowlingStats && (playerDoc.recentBowlingStats.matches || 0) > 0;

  const rBat = hasRecentBat ? calculateBattingRating(playerDoc.recentBattingStats, config) : batR;
  const rBowl = hasRecentBowl ? calculateBowlingRating(playerDoc.recentBowlingStats, config) : bowlR;
  const rField = calculateFieldingRating(
    playerDoc.recentFieldingStats || playerDoc.fieldingStats,
    playerDoc.role,
    playerDoc.recentBattingStats?.matches || playerDoc.battingStats?.matches || 14,
    config
  );
  const rOverall = calculateOverallRating(playerDoc.role, rBat, rBowl, rField, config);

  return {
    battingRating: batR,
    bowlingRating: bowlR,
    fieldingRating: fieldR,
    overallRating: overallR,
    recentBattingRating: rBat,
    recentBowlingRating: rBowl,
    recentFieldingRating: rField,
    recentOverallRating: rOverall,
  };
}

