import { Match } from '../models/Match.js';
import { TournamentStanding } from '../models/TournamentStanding.js';

const VENUES = [
  'Wankhede Stadium, Mumbai',
  'M. Chinnaswamy Stadium, Bengaluru',
  'MA Chidambaram Stadium, Chennai',
  'Eden Gardens, Kolkata',
  'Narendra Modi Stadium, Ahmedabad',
  'Arun Jaitley Stadium, Delhi',
];

export function oversStringToFloat(oversStr = '0.0', wickets = 0) {
  // In cricket NRR, if a team is bowled out (10 wickets), overs faced counts as full 20.0
  if (wickets >= 10) return 20.0;
  const [ov, b] = String(oversStr).split('.').map(Number);
  return (ov || 0) + ((b || 0) / 6);
}

export function generateRoundRobinPairs(teams = []) {
  const list = [...teams];
  const pairs = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      pairs.push([list[i], list[j]]);
    }
  }
  // Shuffle gently so the same team doesn't play back-to-back too often
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs;
}

export async function initializeTournamentFixturesAndStandings(tournament, teams) {
  await Match.deleteMany({ roomCode: tournament.roomCode });
  await TournamentStanding.deleteMany({ roomCode: tournament.roomCode });

  const standingsDocs = teams.map((t, idx) => ({
    tournamentId: tournament._id,
    roomCode: tournament.roomCode,
    participantId: t.participantId,
    displayName: t.displayName,
    teamName: t.teamName,
    rank: idx + 1,
  }));
  await TournamentStanding.insertMany(standingsDocs);

  const pairs = generateRoundRobinPairs(teams);
  const matchDocs = pairs.map(([a, b], idx) => ({
    tournamentId: tournament._id,
    roomCode: tournament.roomCode,
    matchNumber: idx + 1,
    stage: 'league',
    label: `Match ${idx + 1}`,
    teamA: { participantId: a.participantId, displayName: a.displayName, teamName: a.teamName },
    teamB: { participantId: b.participantId, displayName: b.displayName, teamName: b.teamName },
    pitchType: tournament.pitchType || 'balanced',
    venue: VENUES[idx % VENUES.length],
    status: 'scheduled',
  }));

  await Match.insertMany(matchDocs);
  return { fixturesCount: matchDocs.length };
}

export async function recalculateStandings(roomCode) {
  const standings = await TournamentStanding.find({ roomCode });
  const map = new Map();
  for (const s of standings) {
    s.played = 0;
    s.wins = 0;
    s.losses = 0;
    s.ties = 0;
    s.points = 0;
    s.runsFor = 0;
    s.oversFor = 0;
    s.runsAgainst = 0;
    s.oversAgainst = 0;
    s.nrr = 0;
    map.set(s.participantId, s);
  }

  const completedLeague = await Match.find({
    roomCode,
    stage: 'league',
    status: 'completed',
  });

  for (const m of completedLeague) {
    const a = map.get(m.teamA.participantId);
    const b = map.get(m.teamB.participantId);
    if (!a || !b) continue;

    a.played += 1;
    b.played += 1;

    const aOvers = oversStringToFloat(m.summary.teamAOvers, m.summary.teamAWickets);
    const bOvers = oversStringToFloat(m.summary.teamBOvers, m.summary.teamBWickets);

    a.runsFor += m.summary.teamARuns;
    a.oversFor += aOvers;
    a.runsAgainst += m.summary.teamBRuns;
    a.oversAgainst += bOvers;

    b.runsFor += m.summary.teamBRuns;
    b.oversFor += bOvers;
    b.runsAgainst += m.summary.teamARuns;
    b.oversAgainst += aOvers;

    if (m.summary.winnerParticipantId === a.participantId) {
      a.wins += 1;
      a.points += 2;
      b.losses += 1;
    } else if (m.summary.winnerParticipantId === b.participantId) {
      b.wins += 1;
      b.points += 2;
      a.losses += 1;
    } else {
      a.ties += 1;
      b.ties += 1;
      a.points += 1;
      b.points += 1;
    }
  }

  const updated = [...map.values()].map((s) => {
    const rrFor = s.oversFor > 0 ? s.runsFor / s.oversFor : 0;
    const rrAgainst = s.oversAgainst > 0 ? s.runsAgainst / s.oversAgainst : 0;
    s.nrr = Number((rrFor - rrAgainst).toFixed(3));
    return s;
  });

  updated.sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (y.nrr !== x.nrr) return y.nrr - x.nrr;
    return y.wins - x.wins;
  });

  for (let i = 0; i < updated.length; i++) {
    updated[i].rank = i + 1;
    await updated[i].save();
  }

  return updated;
}

export async function generatePlayoffFixtures(tournament) {
  const existing = await Match.find({
    roomCode: tournament.roomCode,
    stage: { $in: ['qualifier1', 'eliminator', 'qualifier2', 'final'] },
  });
  if (existing.length > 0) return existing;

  const standings = await TournamentStanding.find({ roomCode: tournament.roomCode }).sort({ rank: 1 });
  const leagueCount = await Match.countDocuments({ roomCode: tournament.roomCode, stage: 'league' });

  // Support 2-3 team quick tournaments gracefully as a direct Final!
  if (standings.length < 4) {
    const [first, second] = standings;
    const finalMatch = await Match.create({
      tournamentId: tournament._id,
      roomCode: tournament.roomCode,
      matchNumber: leagueCount + 1,
      stage: 'final',
      label: 'Grand Final',
      teamA: { participantId: first.participantId, displayName: first.displayName, teamName: first.teamName },
      teamB: { participantId: second.participantId, displayName: second.displayName, teamName: second.teamName },
      pitchType: tournament.pitchType || 'balanced',
      venue: 'Narendra Modi Stadium, Ahmedabad',
      status: 'scheduled',
    });
    return [finalMatch];
  }

  const [t1, t2, t3, t4] = standings;
  const docs = [
    {
      tournamentId: tournament._id,
      roomCode: tournament.roomCode,
      matchNumber: leagueCount + 1,
      stage: 'qualifier1',
      label: 'Qualifier 1',
      teamA: { participantId: t1.participantId, displayName: t1.displayName, teamName: t1.teamName },
      teamB: { participantId: t2.participantId, displayName: t2.displayName, teamName: t2.teamName },
      pitchType: tournament.pitchType || 'balanced',
      venue: 'Wankhede Stadium, Mumbai',
      status: 'scheduled',
    },
    {
      tournamentId: tournament._id,
      roomCode: tournament.roomCode,
      matchNumber: leagueCount + 2,
      stage: 'eliminator',
      label: 'Eliminator',
      teamA: { participantId: t3.participantId, displayName: t3.displayName, teamName: t3.teamName },
      teamB: { participantId: t4.participantId, displayName: t4.displayName, teamName: t4.teamName },
      pitchType: tournament.pitchType || 'balanced',
      venue: 'Eden Gardens, Kolkata',
      status: 'scheduled',
    },
    {
      tournamentId: tournament._id,
      roomCode: tournament.roomCode,
      matchNumber: leagueCount + 3,
      stage: 'qualifier2',
      label: 'Qualifier 2',
      teamA: { participantId: null, displayName: 'Loser Q1', teamName: 'Loser Qualifier 1' },
      teamB: { participantId: null, displayName: 'Winner Elim', teamName: 'Winner Eliminator' },
      pitchType: tournament.pitchType || 'balanced',
      venue: 'MA Chidambaram Stadium, Chennai',
      status: 'scheduled',
    },
    {
      tournamentId: tournament._id,
      roomCode: tournament.roomCode,
      matchNumber: leagueCount + 4,
      stage: 'final',
      label: 'Grand Final',
      teamA: { participantId: null, displayName: 'Winner Q1', teamName: 'Winner Qualifier 1' },
      teamB: { participantId: null, displayName: 'Winner Q2', teamName: 'Winner Qualifier 2' },
      pitchType: tournament.pitchType || 'balanced',
      venue: 'Narendra Modi Stadium, Ahmedabad',
      status: 'scheduled',
    },
  ];

  return Match.insertMany(docs);
}

export async function advancePlayoffBracket(roomCode) {
  const matches = await Match.find({
    roomCode,
    stage: { $in: ['qualifier1', 'eliminator', 'qualifier2', 'final'] },
  });
  const byStage = Object.fromEntries(matches.map((m) => [m.stage, m]));
  const q1 = byStage.qualifier1;
  const elim = byStage.eliminator;
  const q2 = byStage.qualifier2;
  const fin = byStage.final;

  if (q1 && q1.status === 'completed' && q2 && fin) {
    const q1Winner = q1.summary.winnerParticipantId === q1.teamA.participantId ? q1.teamA : q1.teamB;
    const q1Loser = q1.summary.winnerParticipantId === q1.teamA.participantId ? q1.teamB : q1.teamA;
    q2.teamA = q1Loser;
    fin.teamA = q1Winner;
    await q2.save();
    await fin.save();
  }

  if (elim && elim.status === 'completed' && q2) {
    const elimWinner = elim.summary.winnerParticipantId === elim.teamA.participantId ? elim.teamA : elim.teamB;
    q2.teamB = elimWinner;
    await q2.save();
  }

  if (q2 && q2.status === 'completed' && fin) {
    const q2Winner = q2.summary.winnerParticipantId === q2.teamA.participantId ? q2.teamA : q2.teamB;
    fin.teamB = q2Winner;
    await fin.save();
  }
}

