import mongoose from 'mongoose';

const tournamentSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, unique: true, uppercase: true, index: true },
    name: { type: String, default: 'IPL Fantasy Tournament' },
    hostParticipantId: { type: String, required: true },
    maxParticipants: { type: Number, default: 6, min: 2, max: 10 },
    selectionMode: {
      type: String,
      enum: ['auction', 'draft', 'free'],
      default: 'auction',
    },
    ratingMode: {
      type: String,
      enum: ['career', 'recent'],
      default: 'career',
    },
    season: { type: String, default: 'Career' },
    auctionBudget: { type: Number, default: 100 }, // Cr per team
    auctionMaxBasePrice: { type: Number, default: 2 }, // Max opening base price cap (Cr) set by host
    auctionOpeningTimerSeconds: { type: Number, enum: [5, 10, 15, 20], default: 10 }, // Opening bid timer before UNSOLD
    auctionTimerSeconds: { type: Number, enum: [5, 10], default: 10 }, // 5s or 10s post-bid timer before SOLD
    pitchType: {
      type: String,
      enum: ['balanced', 'batting', 'pace', 'spin'],
      default: 'balanced',
    },
    status: {
      type: String,
      enum: ['lobby', 'selection', 'league', 'playoffs', 'completed'],
      default: 'lobby',
      index: true,
    },
    draftOrder: { type: [String], default: [] },
    draftCurrentIndex: { type: Number, default: 0 },
    draftRound: { type: Number, default: 1 },
    draftDirection: { type: Number, default: 1 }, // 1 forward, -1 reverse (snake draft)
    championParticipantId: { type: String, default: null },
    championTeamName: { type: String, default: null },
    lastActivityAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'Tournaments' }
);

export const Tournament = mongoose.model('Tournament', tournamentSchema);

