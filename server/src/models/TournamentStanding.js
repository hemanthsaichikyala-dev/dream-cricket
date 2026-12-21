import mongoose from 'mongoose';

const standingSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    roomCode: { type: String, required: true, uppercase: true, index: true },
    participantId: { type: String, required: true },
    displayName: { type: String, required: true },
    teamName: { type: String, required: true },
    played: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    ties: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    runsFor: { type: Number, default: 0 },
    oversFor: { type: Number, default: 0 }, // stored as float overs (e.g. 20.0 or 19.5 -> 19 + 5/6)
    runsAgainst: { type: Number, default: 0 },
    oversAgainst: { type: Number, default: 0 },
    nrr: { type: Number, default: 0 },
    rank: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'TournamentStandings' }
);

standingSchema.index({ roomCode: 1, participantId: 1 }, { unique: true });

export const TournamentStanding = mongoose.model('TournamentStandings', standingSchema);

