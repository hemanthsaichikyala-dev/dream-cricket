import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    roomCode: { type: String, required: true, uppercase: true, index: true },
    participantId: { type: String, required: true, index: true },
    displayName: { type: String, required: true },
    teamName: { type: String, default: '' },
    isHost: { type: Boolean, default: false },
    isReady: { type: Boolean, default: false },
    isConnected: { type: Boolean, default: true },
    socketId: { type: String, default: null },
    remainingBudget: { type: Number, default: 100 },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'TournamentParticipants' }
);

participantSchema.index({ roomCode: 1, participantId: 1 }, { unique: true });
participantSchema.index({ roomCode: 1, displayName: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export const TournamentParticipant = mongoose.model('TournamentParticipant', participantSchema);

