import mongoose from 'mongoose';

const statBlockSchema = new mongoose.Schema(
  {
    matches: { type: Number, default: 0 },
    innings: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    highestScore: { type: Number, default: 0 },
    average: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    boundaryPct: { type: Number, default: 0 },
    fifties: { type: Number, default: 0 },
    hundreds: { type: Number, default: 0 },
    consistency: { type: Number, default: 50 }, // 0-100 index
  },
  { _id: false }
);

const bowlingStatBlockSchema = new mongoose.Schema(
  {
    matches: { type: Number, default: 0 },
    innings: { type: Number, default: 0 },
    overs: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    average: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    dotBallPct: { type: Number, default: 0 },
    fourWickets: { type: Number, default: 0 },
    fiveWickets: { type: Number, default: 0 },
    bestFigures: { type: String, default: '0/0' },
  },
  { _id: false }
);

const fieldingStatBlockSchema = new mongoose.Schema(
  {
    catches: { type: Number, default: 0 },
    stumpings: { type: Number, default: 0 },
    runOuts: { type: Number, default: 0 },
  },
  { _id: false }
);

const playerSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    image: { type: String, default: '' },
    iplTeam: { type: String, required: true, index: true },
    nationality: { type: String, required: true },
    isOverseas: { type: Boolean, default: false },
    role: {
      type: String,
      enum: ['BAT', 'BOWL', 'AR', 'WK'],
      required: true,
      index: true,
    },
    battingStyle: { type: String, default: 'Right-hand bat' },
    bowlingStyle: { type: String, default: 'None' },
    season: { type: String, default: 'Career', index: true },
    seasons: { type: [String], default: [] },
    basePrice: { type: Number, default: 2.0 }, // in Cr
    isDemo: { type: Boolean, default: true },
    source: { type: String, default: 'demo-seed' },

    // Career stats
    battingStats: { type: statBlockSchema, default: () => ({}) },
    bowlingStats: { type: bowlingStatBlockSchema, default: () => ({}) },
    fieldingStats: { type: fieldingStatBlockSchema, default: () => ({}) },

    // Recent form stats (last 1-2 seasons or recent matches)
    recentBattingStats: { type: statBlockSchema, default: () => ({}) },
    recentBowlingStats: { type: bowlingStatBlockSchema, default: () => ({}) },
    recentFieldingStats: { type: fieldingStatBlockSchema, default: () => ({}) },

    // Computed ratings (0-100)
    battingRating: { type: Number, default: 50 },
    bowlingRating: { type: Number, default: 50 },
    fieldingRating: { type: Number, default: 50 },
    overallRating: { type: Number, default: 50 },

    recentBattingRating: { type: Number, default: 50 },
    recentBowlingRating: { type: Number, default: 50 },
    recentFieldingRating: { type: Number, default: 50 },
    recentOverallRating: { type: Number, default: 50 },
  },
  { timestamps: true, collection: 'Players' }
);

export const Player = mongoose.model('Player', playerSchema);

