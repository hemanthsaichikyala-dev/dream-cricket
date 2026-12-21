import mongoose from 'mongoose';

const matchEventSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    roomCode: { type: String, required: true, uppercase: true, index: true },
    innings: { type: Number, required: true }, // 1, 2, 3/4 for super over
    over: { type: Number, required: true },
    ball: { type: Number, required: true },
    overLabel: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'four',
        'six',
        'wicket',
        'hat_trick',
        'fifty',
        'century',
        'five_fer',
        'run_out',
        'consecutive_boundaries',
        'last_over_thriller',
        'winning_moment',
        'super_over',
        'milestone',
      ],
      required: true,
    },
    importance: { type: Number, default: 1 }, // 1-5
    batterName: { type: String, default: '' },
    bowlerName: { type: String, default: '' },
    scoreSnapshot: { type: String, default: '' },
    commentary: { type: String, required: true },
    sequence: { type: Number, required: true },
  },
  { timestamps: true, collection: 'MatchEvents' }
);

matchEventSchema.index({ matchId: 1, sequence: 1 });

export const MatchEvent = mongoose.model('MatchEvent', matchEventSchema);

