import express from 'express';
import { Player } from '../models/Player.js';
import { computePlayerRatings, DEFAULT_RATING_CONFIG } from '../engine/ratingEngine.js';

const router = express.Router();

// GET /api/players (Built-in IPL player database only — user uploads disabled)
router.get('/', async (req, res) => {
  try {
    const { search, role, team, season, overseas, sort = 'overallRating', ratingMode = 'career' } = req.query;
    const filter = {};
    if (search) filter.name = { $regex: search, $options: 'i' };
    if (role && role !== 'ALL') filter.role = role;
    if (team && team !== 'ALL') filter.iplTeam = team;
    if (season && season !== 'ALL') {
      filter.$or = [{ season }, { seasons: season }];
    }
    if (overseas === 'true') filter.isOverseas = true;
    if (overseas === 'false') filter.isOverseas = false;

    const sortField =
      ratingMode === 'recent'
        ? sort === 'battingRating'
          ? 'recentBattingRating'
          : sort === 'bowlingRating'
          ? 'recentBowlingRating'
          : 'recentOverallRating'
        : ['overallRating', 'battingRating', 'bowlingRating', 'fieldingRating', 'basePrice', 'name'].includes(sort)
        ? sort
        : 'overallRating';

    const sortDir = sortField === 'name' ? 1 : -1;
    const players = await Player.find(filter).sort({ [sortField]: sortDir, name: 1 }).lean();

    const allTeams = await Player.distinct('iplTeam');
    const allSeasons = await Player.distinct('seasons');

    res.json({
      players,
      meta: {
        total: players.length,
        hasDemoData: players.some((p) => p.isDemo),
        teams: allTeams.sort(),
        seasons: ['ALL', ...new Set(['Career', '2026', '2025', ...allSeasons])],
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/rating-config
router.get('/rating-config', (_req, res) => {
  res.json({ config: DEFAULT_RATING_CONFIG });
});

// POST /api/players/recalculate
router.post('/recalculate', async (req, res) => {
  try {
    const config = req.body?.config || DEFAULT_RATING_CONFIG;
    const players = await Player.find({});
    for (const p of players) {
      const ratings = computePlayerRatings(p.toObject(), config);
      Object.assign(p, ratings);
      await p.save();
    }
    res.json({ updated: players.length, config });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
