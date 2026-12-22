import mongoose from 'mongoose';

const bidHistorySchema = new mongoose.Schema(
  {
    participantId: { type: String, required: true },
    displayName: { type: String, required: true },
    amount: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const soldRecordSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true },
    playerName: { type: String, required: true },
    role: { type: String, default: '' },
    winnerParticipantId: { type: String, default: null },
    winnerName: { type: String, default: null },
    amount: { type: Number, default: 0 },
    status: { type: String, enum: ['sold', 'unsold'], default: 'sold' },
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    participantId: { type: String, required: true },
    displayName: { type: String, required: true },
    teamName: { type: String, default: '' },
    kind: { type: String, enum: ['text', 'emoji', 'sticker', 'system'], default: 'text' },
    content: { type: String, required: true },
    stickerId: { type: String, default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const tradeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    fromParticipantId: { type: String, required: true },
    fromDisplayName: { type: String, required: true },
    fromTeamName: { type: String, default: '' },
    toParticipantId: { type: String, required: true },
    toDisplayName: { type: String, required: true },
    toTeamName: { type: String, default: '' },
    offerPlayerIds: { type: [String], default: [] },
    offerPlayerNames: { type: [String], default: [] },
    requestPlayerIds: { type: [String], default: [] },
    requestPlayerNames: { type: [String], default: [] },
    offerCash: { type: Number, default: 0 }, // Cr sent from -> to
    requestCash: { type: Number, default: 0 }, // Cr sent to -> from
    status: { type: String, enum: ['pending', 'accepted', 'rejected', 'cancelled'], default: 'pending' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const auctionSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true },
    roomCode: { type: String, required: true, unique: true, uppercase: true, index: true },
    status: {
      type: String,
      enum: ['idle', 'live', 'paused', 'completed'],
      default: 'idle',
    },
    playerPoolIds: { type: [String], default: [] },
    currentIndex: { type: Number, default: 0 },
    currentPlayerId: { type: String, default: null },
    currentBid: { type: Number, default: 0 },
    highestBidderId: { type: String, default: null },
    highestBidderName: { type: String, default: null },
    timerEndsAt: { type: Date, default: null },
    remainingTimeMs: { type: Number, default: 0 }, // Preserved when auction is paused by host
    bidHistory: { type: [bidHistorySchema], default: [] },
    soldHistory: { type: [soldRecordSchema], default: [] },
    chatMessages: { type: [chatMessageSchema], default: [] },
    trades: { type: [tradeSchema], default: [] },
  },
  { timestamps: true, versionKey: false, collection: 'Auctions' }
);

export const Auction = mongoose.model('Auction', auctionSchema);

