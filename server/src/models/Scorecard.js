import mongoose from 'mongoose';

const battingLineSchema = new mongoose.Schema(
  {
    playerId: String,
    name: String,
    role: String,
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    dismissal: { type: String, default: 'not out' },
    isOut: { type: Boolean, default: false },
  },
  { _id: false }
);

const bowlingLineSchema = new mongoose.Schema(
  {
    playerId: String,
    name: String,
    overs: { type: String, default: '0.0' },
    balls: { type: Number, default: 0 },
    maidens: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
    dots: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
  },
  { _id: false }
);

const inningsCardSchema = new mongoose.Schema(
  {
    inningsNumber: Number,
    battingTeamId: String,
    battingTeamName: String,
    bowlingTeamId: String,
    bowlingTeamName: String,
    runs: Number,
    wickets: Number,
    overs: String,
    totalBalls: Number,
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    runRate: Number,
    batting: [battingLineSchema],
    bowling: [bowlingLineSchema],
    fallOfWickets: [{ wicket: Number, score: String, over: String, batterName: String }],
  },
  { _id: false }
);

const scorecardSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, unique: true, index: true },
    roomCode: { type: String, required: true, uppercase: true, index: true },
    innings: { type: [inningsCardSchema], default: [] },
    superOver: {
      played: { type: Boolean, default: false },
      summary: { type: String, default: '' },
      teamARuns: { type: Number, default: 0 },
      teamAWickets: { type: Number, default: 0 },
      teamBRuns: { type: Number, default: 0 },
      teamBWickets: { type: Number, default: 0 },
    },
    resultText: { type: String, default: '' },
    playerOfMatch: {
      playerId: String,
      name: String,
      teamName: String,
      reason: String,
    },
  },
  { timestamps: true, collection: 'Scorecards' }
);

export const Scorecard = mongoose.model('Scorecard', scorecardSchema);

