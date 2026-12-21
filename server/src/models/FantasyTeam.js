import mongoose from 'mongoose';

const squadEntrySchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true },
    name: { type: String, required: true },
    iplTeam: { type: String, default: '' },
    role: { type: String, enum: ['BAT', 'BOWL', 'AR', 'WK'], required: true },
    nationality: { type: String, default: 'India' },
    isOverseas: { type: Boolean, default: false },
    battingStyle: { type: String, default: '' },
    bowlingStyle: { type: String, default: '' },
    battingRating: { type: Number, default: 50 },
    bowlingRating: { type: Number, default: 50 },
    fieldingRating: { type: Number, default: 50 },
    overallRating: { type: Number, default: 50 },
    purchasePrice: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const fantasyTeamSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    roomCode: { type: String, required: true, uppercase: true, index: true },
    participantId: { type: String, required: true, index: true },
    displayName: { type: String, required: true },
    teamName: { type: String, required: true },
    players: { type: [squadEntrySchema], default: [] },
    captainId: { type: String, default: null },
    viceCaptainId: { type: String, default: null },
    isLocked: { type: Boolean, default: false },
    isValid: { type: Boolean, default: false },
    validationErrors: { type: [String], default: [] },
  },
  { timestamps: true, collection: 'FantasyTeams' }
);

fantasyTeamSchema.index({ roomCode: 1, participantId: 1 }, { unique: true });

export const FantasyTeam = mongoose.model('FantasyTeam', fantasyTeamSchema);

