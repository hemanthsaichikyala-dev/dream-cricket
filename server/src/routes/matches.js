import express from 'express';
import { Match } from '../models/Match.js';
import { MatchEvent } from '../models/MatchEvent.js';
import { Scorecard } from '../models/Scorecard.js';

const router = express.Router();

// GET /api/matches/:matchId
router.get('/:matchId', async (req, res) => {
  try {
    const match = await Match.findById(req.params.matchId).lean();
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    res.json({ match });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/matches/:matchId/highlights
router.get('/:matchId/highlights', async (req, res) => {
  try {
    const match = await Match.findById(req.params.matchId).lean();
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    const events = await MatchEvent.find({ matchId: match._id }).sort({ sequence: 1 }).lean();
    res.json({ match, events });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/matches/:matchId/scorecard
router.get('/:matchId/scorecard', async (req, res) => {
  try {
    const match = await Match.findById(req.params.matchId).lean();
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    const scorecard = await Scorecard.findOne({ matchId: match._id }).lean();
    if (!scorecard) return res.status(404).json({ error: 'Scorecard not available yet. Simulate the match first.' });
    res.json({ match, scorecard });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;

