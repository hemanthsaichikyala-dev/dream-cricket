import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    roomCode: { type: String, required: true, uppercase: true, index: true },
    matchNumber: { type: Number, required: true },
    stage: {
      type: String,
      enum: ['league', 'qualifier1', 'eliminator', 'qualifier2', 'final'],
      default: 'league',
      index: true,
    },
    label: { type: String, default: '' }, // e.g., "Match 1", "Qualifier 1"
    teamA: {
      participantId: { type: String, default: null },
      displayName: { type: String, default: 'TBD' },
      teamName: { type: String, default: 'TBD' },
    },
    teamB: {
      participantId: { type: String, default: null },
      displayName: { type: String, default: 'TBD' },
      teamName: { type: String, default: 'TBD' },
    },
    pitchType: {
      type: String,
      enum: ['balanced', 'batting', 'pace', 'spin'],
      default: 'balanced',
    },
    venue: { type: String, default: 'Wankhede Stadium, Mumbai' },
    status: {
      type: String,
      enum: ['scheduled', 'completed'],
      default: 'scheduled',
      index: true,
    },
    tossWinnerName: { type: String, default: null },
    tossDecision: { type: String, default: null },
    summary: {
      teamAScore: { type: String, default: '' },
      teamBScore: { type: String, default: '' },
      teamARuns: { type: Number, default: 0 },
      teamAWickets: { type: Number, default: 0 },
      teamAOvers: { type: String, default: '0.0' },
      teamBRuns: { type: Number, default: 0 },
      teamBWickets: { type: Number, default: 0 },
      teamBOvers: { type: String, default: '0.0' },
      superOver: { type: Boolean, default: false },
      superOverSummary: { type: String, default: '' },
      winnerParticipantId: { type: String, default: null },
      winnerName: { type: String, default: null },
      margin: { type: String, default: '' },
      playerOfMatch: {
        playerId: { type: String, default: null },
        name: { type: String, default: '' },
        teamName: { type: String, default: '' },
        reason: { type: String, default: '' },
      },
    },
    simulatedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'Matches' }
);

export const Match = mongoose.model('Match', matchSchema);

