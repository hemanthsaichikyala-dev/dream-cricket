import { createHighlightEvent, formatCommentary } from './highlightsEngine.js';

const PITCH_MODIFIERS = {
  balanced: { runBoost: 1.0, wicketMult: 1.0, paceBoost: 1.0, spinBoost: 1.0 },
  batting: { runBoost: 1.12, wicketMult: 0.84, paceBoost: 0.92, spinBoost: 0.94 },
  pace: { runBoost: 0.95, wicketMult: 1.12, paceBoost: 1.14, spinBoost: 0.92 },
  spin: { runBoost: 0.93, wicketMult: 1.10, paceBoost: 0.94, spinBoost: 1.16 },
};

const VENUES = [
  'Wankhede Stadium, Mumbai',
  'M. Chinnaswamy Stadium, Bengaluru',
  'MA Chidambaram Stadium, Chennai',
  'Eden Gardens, Kolkata',
  'Narendra Modi Stadium, Ahmedabad',
  'Arun Jaitley Stadium, Delhi',
  'Rajiv Gandhi International Stadium, Hyderabad',
  'Sawai Mansingh Stadium, Jaipur',
];

function isSpinBowler(style = '') {
  const s = style.toLowerCase();
  return s.includes('spin') || s.includes('orthodox') || s.includes('break') || s.includes('leg') || s.includes('chinaman');
}

function getEffectiveRating(player, kind, isCaptain, isViceCaptain) {
  let base = kind === 'bat' ? player.battingRating : player.bowlingRating;
  // Subtle leadership boost for C/VC
  if (isCaptain) base += 2.5;
  else if (isViceCaptain) base += 1.2;
  // Small match-day form variance (-4 to +4)
  const formJitter = (Math.random() - 0.5) * 8;
  return Math.max(30, Math.min(99, base + formJitter));
}

function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

function selectBowlers(team) {
  const pool = [...team.players].map((p) => ({
    ...p,
    effBowl: getEffectiveRating(p, 'bowl', p.playerId === team.captainId, p.playerId === team.viceCaptainId),
  }));
  pool.sort((a, b) => b.effBowl - a.effBowl);
  // Ensure at least 5 bowlers (take top 6 if available so bowling changes feel realistic)
  const bowlers = pool.slice(0, Math.max(5, Math.min(6, pool.filter((p) => p.role === 'BOWL' || p.role === 'AR').length)));
  return bowlers;
}

function chooseNextBowler(bowlers, oversBowledMap, lastBowlerId, phase) {
  const eligible = bowlers.filter((b) => (oversBowledMap[b.playerId] || 0) < 4 && b.playerId !== lastBowlerId);
  const candidates = eligible.length > 0 ? eligible : bowlers.filter((b) => (oversBowledMap[b.playerId] || 0) < 4);
  if (candidates.length === 0) return bowlers[0];

  // Weight by phase: pace prefers powerplay/death, spin prefers middle
  const scored = candidates.map((b) => {
    const spin = isSpinBowler(b.bowlingStyle);
    let score = b.effBowl + Math.random() * 10;
    if (phase === 'powerplay' && !spin) score += 6;
    if (phase === 'middle' && spin) score += 7;
    if (phase === 'death' && !spin) score += 8;
    // Prefer bowlers with remaining overs
    score -= (oversBowledMap[b.playerId] || 0) * 1.2;
    return { bowler: b, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].bowler;
}

function pickDeliveryOutcome({ batRating, bowlRating, phase, pitchType, rrrPressure, isSpin }) {
  const pitch = PITCH_MODIFIERS[pitchType] || PITCH_MODIFIERS.balanced;
  const bowlTypeMult = isSpin ? pitch.spinBoost : pitch.paceBoost;
  const diff = (batRating - bowlRating * bowlTypeMult) / 100; // roughly -0.45 to +0.45

  // Base probabilities for T20 cricket
  let pDot = 0.31;
  let p1 = 0.35;
  let p2 = 0.08;
  let p3 = 0.008;
  let p4 = 0.115;
  let p6 = 0.055;
  let pW = 0.047;
  let pExtra = 0.035;

  if (phase === 'powerplay') {
    pDot += 0.04;
    p4 += 0.03;
    p6 += 0.01;
    p1 -= 0.05;
    pW += 0.005;
  } else if (phase === 'death') {
    pDot -= 0.07;
    p4 += 0.035;
    p6 += 0.045;
    p2 += 0.02;
    p1 -= 0.04;
    pW += 0.028;
  }

  // Ability & pitch adjustments
  p4 *= pitch.runBoost * (1 + diff * 0.55);
  p6 *= pitch.runBoost * (1 + diff * 0.7);
  pDot *= Math.max(0.6, 1 - diff * 0.45);
  pW *= pitch.wicketMult * Math.max(0.55, 1 - diff * 0.75);

  // Required run rate pressure in chase
  if (rrrPressure > 0) {
    p4 *= 1 + Math.min(0.25, rrrPressure * 0.06);
    p6 *= 1 + Math.min(0.4, rrrPressure * 0.09);
    pW *= 1 + Math.min(0.35, rrrPressure * 0.08);
    pDot *= Math.max(0.75, 1 - rrrPressure * 0.05);
  }

  // Clamp & normalize
  const entries = [
    ['extra', Math.max(0.01, pExtra)],
    ['W', Math.max(0.018, pW)],
    ['0', Math.max(0.12, pDot)],
    ['1', Math.max(0.18, p1)],
    ['2', Math.max(0.03, p2)],
    ['3', Math.max(0.002, p3)],
    ['4', Math.max(0.05, p4)],
    ['6', Math.max(0.02, p6)],
  ];
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  let r = Math.random() * total;
  for (const [label, v] of entries) {
    r -= v;
    if (r <= 0) return label;
  }
  return '1';
}

function dismissalText(bowlerName, isSpin) {
  const roll = Math.random();
  if (roll < 0.12) return `run out`;
  if (roll < 0.30) return `b ${bowlerName}`;
  if (roll < 0.42) return `lbw b ${bowlerName}`;
  if (isSpin && roll < 0.50) return `st wk b ${bowlerName}`;
  return `c field b ${bowlerName}`;
}

function simulateInnings({
  battingTeam,
  bowlingTeam,
  inningsNumber,
  maxOvers = 20,
  target = null,
  pitchType = 'balanced',
  sequenceStart = 0,
}) {
  const batters = [...battingTeam.players]
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((p) => ({
      ...p,
      effBat: getEffectiveRating(p, 'bat', p.playerId === battingTeam.captainId, p.playerId === battingTeam.viceCaptainId),
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dismissal: 'did not bat',
      isOut: false,
      fiftyLogged: false,
      centuryLogged: false,
    }));

  // If no explicit order was set, keep batters sorted sensibly (BAT/WK top, BOWL bottom)
  const roleOrder = { BAT: 1, WK: 2, AR: 3, BOWL: 4 };
  if (batters.every((b) => !b.order)) {
    batters.sort((a, b) => (roleOrder[a.role] || 3) - (roleOrder[b.role] || 3) || b.battingRating - a.battingRating);
  }

  const bowlers = selectBowlers(bowlingTeam);
  const bowlerStatsMap = {};
  for (const bw of bowlers) {
    bowlerStatsMap[bw.playerId] = {
      playerId: bw.playerId,
      name: bw.name,
      balls: 0,
      maidens: 0,
      runs: 0,
      wickets: 0,
      dots: 0,
      extras: 0,
      fiveFerLogged: false,
    };
  }
  const oversBowledMap = {};
  const highlights = [];
  const fallOfWickets = [];
  let sequence = sequenceStart;

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;
  let strikerIdx = 0;
  let nonStrikerIdx = 1;
  let nextBatterIdx = 2;
  batters[strikerIdx].dismissal = 'not out';
  batters[nonStrikerIdx].dismissal = 'not out';

  let lastBowlerId = null;
  let consecutiveBoundaries = 0;
  let hatTrickStreak = 0;
  let lastWicketBowlerId = null;
  let currentBowler = null;
  let overRuns = 0;
  const maxLegalBalls = maxOvers * 6;
  const maxWickets = maxOvers === 1 ? 2 : 10;

  while (legalBalls < maxLegalBalls && wickets < maxWickets) {
    if (target !== null && runs >= target) break;

    const currentOver = Math.floor(legalBalls / 6);
    const ballInOver = legalBalls % 6;

    if (ballInOver === 0) {
      overRuns = 0;
      const phase = maxOvers === 1 ? 'death' : currentOver < 6 ? 'powerplay' : currentOver < 15 ? 'middle' : 'death';
      currentBowler = chooseNextBowler(bowlers, oversBowledMap, lastBowlerId, phase);
      lastBowlerId = currentBowler.playerId;

      if (target !== null && maxOvers === 20 && currentOver === 19) {
        const needed = target - runs;
        if (needed > 0 && needed <= 22) {
          highlights.push(
            createHighlightEvent({
              innings: inningsNumber,
              over: currentOver,
              ball: 0,
              type: 'last_over_thriller',
              importance: 5,
              scoreSnapshot: `${runs}/${wickets}`,
              commentary: formatCommentary('last_over_thriller', {
                runsNeeded: needed,
                wicketsLeft: 10 - wickets,
              }),
              sequence: ++sequence,
            })
          );
        }
      }
    }

    const phase = maxOvers === 1 ? 'death' : currentOver < 6 ? 'powerplay' : currentOver < 15 ? 'middle' : 'death';
    const rrrPressure =
      target !== null && legalBalls < maxLegalBalls
        ? Math.max(0, ((target - runs) / ((maxLegalBalls - legalBalls) / 6)) - 8.5)
        : 0;

    const striker = batters[strikerIdx];
    const bwStat = bowlerStatsMap[currentBowler.playerId];
    const isSpin = isSpinBowler(currentBowler.bowlingStyle);

    // Subtle matchup bonus (left/right hand slight advantage vs certain styles)
    const isLeftHand = (striker.battingStyle || '').toLowerCase().includes('left');
    const matchupAdj = isLeftHand && isSpin ? 2 : 0;

    const outcome = pickDeliveryOutcome({
      batRating: striker.effBat + matchupAdj,
      bowlRating: currentBowler.effBowl,
      phase,
      pitchType,
      rrrPressure,
      isSpin,
    });

    const overLabelBall = ballInOver + 1;

    if (outcome === 'extra') {
      const isNoBall = Math.random() < 0.25;
      runs += 1;
      overRuns += 1;
      bwStat.runs += 1;
      bwStat.extras += 1;
      if (isNoBall) noBalls += 1;
      else wides += 1;
      // Extra ball does not increment legalBalls
      continue;
    }

    legalBalls += 1;
    striker.balls += 1;
    bwStat.balls += 1;

    if (outcome === '0') {
      bwStat.dots += 1;
      consecutiveBoundaries = 0;
      hatTrickStreak = 0;
    } else if (outcome === '1' || outcome === '2' || outcome === '3') {
      const r = Number(outcome);
      runs += r;
      overRuns += r;
      striker.runs += r;
      bwStat.runs += r;
      consecutiveBoundaries = 0;
      hatTrickStreak = 0;
      if (r % 2 === 1) [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    } else if (outcome === '4' || outcome === '6') {
      const r = Number(outcome);
      runs += r;
      overRuns += r;
      striker.runs += r;
      bwStat.runs += r;
      if (r === 4) striker.fours += 1;
      else striker.sixes += 1;
      hatTrickStreak = 0;
      consecutiveBoundaries += 1;

      const evType = r === 6 ? 'six' : 'four';
      highlights.push(
        createHighlightEvent({
          innings: inningsNumber,
          over: currentOver,
          ball: overLabelBall,
          type: evType,
          importance: r === 6 ? 3 : 2,
          batterName: striker.name,
          bowlerName: currentBowler.name,
          scoreSnapshot: `${runs}/${wickets}`,
          commentary: formatCommentary(evType, { batter: striker.name, bowler: currentBowler.name }),
          sequence: ++sequence,
        })
      );

      if (consecutiveBoundaries >= 2) {
        highlights.push(
          createHighlightEvent({
            innings: inningsNumber,
            over: currentOver,
            ball: overLabelBall,
            type: 'consecutive_boundaries',
            importance: 3,
            batterName: striker.name,
            bowlerName: currentBowler.name,
            scoreSnapshot: `${runs}/${wickets}`,
            commentary: formatCommentary('consecutive_boundaries', {
              batter: striker.name,
              bowler: currentBowler.name,
            }),
            sequence: ++sequence,
          })
        );
      }
    } else if (outcome === 'W') {
      wickets += 1;
      consecutiveBoundaries = 0;
      const dismissal = dismissalText(currentBowler.name, isSpin);
      const isRunOut = dismissal === 'run out';

      striker.isOut = true;
      striker.dismissal = dismissal;
      fallOfWickets.push({
        wicket: wickets,
        score: `${runs}/${wickets}`,
        over: formatOvers(legalBalls),
        batterName: striker.name,
      });

      if (!isRunOut) {
        bwStat.wickets += 1;
        if (lastWicketBowlerId === currentBowler.playerId) hatTrickStreak += 1;
        else {
          hatTrickStreak = 1;
          lastWicketBowlerId = currentBowler.playerId;
        }
      } else {
        hatTrickStreak = 0;
      }

      highlights.push(
        createHighlightEvent({
          innings: inningsNumber,
          over: currentOver,
          ball: overLabelBall,
          type: isRunOut ? 'run_out' : 'wicket',
          importance: 4,
          batterName: striker.name,
          bowlerName: currentBowler.name,
          scoreSnapshot: `${runs}/${wickets}`,
          commentary: formatCommentary(isRunOut ? 'run_out' : 'wicket', {
            batter: striker.name,
            bowler: currentBowler.name,
            dismissal,
          }),
          sequence: ++sequence,
        })
      );

      if (hatTrickStreak === 3 && !isRunOut) {
        highlights.push(
          createHighlightEvent({
            innings: inningsNumber,
            over: currentOver,
            ball: overLabelBall,
            type: 'hat_trick',
            importance: 5,
            batterName: striker.name,
            bowlerName: currentBowler.name,
            scoreSnapshot: `${runs}/${wickets}`,
            commentary: formatCommentary('hat_trick', { bowler: currentBowler.name }),
            sequence: ++sequence,
          })
        );
      }

      if (bwStat.wickets >= 5 && !bwStat.fiveFerLogged) {
        bwStat.fiveFerLogged = true;
        highlights.push(
          createHighlightEvent({
            innings: inningsNumber,
            over: currentOver,
            ball: overLabelBall,
            type: 'five_fer',
            importance: 5,
            bowlerName: currentBowler.name,
            scoreSnapshot: `${runs}/${wickets}`,
            commentary: formatCommentary('five_fer', {
              bowler: currentBowler.name,
              wickets: bwStat.wickets,
            }),
            sequence: ++sequence,
          })
        );
      }

      if (nextBatterIdx < batters.length && wickets < maxWickets) {
        strikerIdx = nextBatterIdx++;
        batters[strikerIdx].dismissal = 'not out';
      }
    }

    // Batting milestones
    const activeBatter = batters[strikerIdx];
    if (activeBatter && !activeBatter.isOut) {
      if (activeBatter.runs >= 50 && !activeBatter.fiftyLogged && maxOvers > 1) {
        activeBatter.fiftyLogged = true;
        highlights.push(
          createHighlightEvent({
            innings: inningsNumber,
            over: currentOver,
            ball: overLabelBall,
            type: 'fifty',
            importance: 4,
            batterName: activeBatter.name,
            scoreSnapshot: `${runs}/${wickets}`,
            commentary: formatCommentary('fifty', {
              batter: activeBatter.name,
              runs: activeBatter.runs,
              balls: activeBatter.balls,
            }),
            sequence: ++sequence,
          })
        );
      }
      if (activeBatter.runs >= 100 && !activeBatter.centuryLogged && maxOvers > 1) {
        activeBatter.centuryLogged = true;
        highlights.push(
          createHighlightEvent({
            innings: inningsNumber,
            over: currentOver,
            ball: overLabelBall,
            type: 'century',
            importance: 5,
            batterName: activeBatter.name,
            scoreSnapshot: `${runs}/${wickets}`,
            commentary: formatCommentary('century', {
              batter: activeBatter.name,
              balls: activeBatter.balls,
            }),
            sequence: ++sequence,
          })
        );
      }
    }

    // End of over
    if (legalBalls % 6 === 0) {
      oversBowledMap[currentBowler.playerId] = (oversBowledMap[currentBowler.playerId] || 0) + 1;
      if (overRuns === 0) bwStat.maidens += 1;
      [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    }
  }

  const batting = batters
    .filter((b) => b.balls > 0 || b.dismissal === 'not out')
    .map((b) => ({
      playerId: b.playerId,
      name: b.name,
      role: b.role,
      runs: b.runs,
      balls: b.balls,
      fours: b.fours,
      sixes: b.sixes,
      strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
      dismissal: b.dismissal,
      isOut: b.isOut,
    }));

  const bowling = Object.values(bowlerStatsMap)
    .filter((b) => b.balls > 0)
    .map((b) => ({
      playerId: b.playerId,
      name: b.name,
      overs: formatOvers(b.balls),
      balls: b.balls,
      maidens: b.maidens,
      runs: b.runs,
      wickets: b.wickets,
      economy: b.balls > 0 ? Number(((b.runs / b.balls) * 6).toFixed(2)) : 0,
      dots: b.dots,
      extras: b.extras,
    }));

  const runRate = legalBalls > 0 ? Number(((runs / legalBalls) * 6).toFixed(2)) : 0;

  return {
    inningsCard: {
      inningsNumber,
      battingTeamId: battingTeam.participantId,
      battingTeamName: battingTeam.teamName,
      bowlingTeamId: bowlingTeam.participantId,
      bowlingTeamName: bowlingTeam.teamName,
      runs,
      wickets,
      overs: formatOvers(legalBalls),
      totalBalls: legalBalls,
      extras: { wides, noBalls, total: wides + noBalls },
      runRate,
      batting,
      bowling,
      fallOfWickets,
    },
    highlights,
    sequence,
  };
}

function computePlayerOfMatch(innings1, innings2) {
  const scores = new Map();

  for (const inn of [innings1, innings2]) {
    for (const b of inn.batting) {
      const prev = scores.get(b.playerId) || {
        playerId: b.playerId,
        name: b.name,
        teamName: inn.battingTeamName,
        points: 0,
        batLine: '',
        bowlLine: '',
      };
      prev.points += b.runs * 1.15 + (b.fours * 1) + (b.sixes * 2) + (b.strikeRate >= 150 && b.runs >= 20 ? 12 : 0);
      prev.batLine = `${b.runs}(${b.balls})`;
      scores.set(b.playerId, prev);
    }
    for (const bw of inn.bowling) {
      const prev = scores.get(bw.playerId) || {
        playerId: bw.playerId,
        name: bw.name,
        teamName: inn.bowlingTeamName,
        points: 0,
        batLine: '',
        bowlLine: '',
      };
      prev.points += bw.wickets * 24 + (bw.economy < 7 && bw.balls >= 12 ? 12 : 0) + bw.dots * 0.5;
      prev.bowlLine = `${bw.wickets}/${bw.runs}`;
      scores.set(bw.playerId, prev);
    }
  }

  const ranked = [...scores.values()].sort((a, b) => b.points - a.points);
  const top = ranked[0];
  if (!top) return { playerId: null, name: 'N/A', teamName: '', reason: '' };
  const reasonParts = [];
  if (top.batLine) reasonParts.push(top.batLine);
  if (top.bowlLine) reasonParts.push(top.bowlLine);
  return {
    playerId: top.playerId,
    name: top.name,
    teamName: top.teamName,
    reason: reasonParts.join(' & '),
  };
}

export function simulateT20Match({ teamA, teamB, pitchType = 'balanced' }) {
  const venue = VENUES[Math.floor(Math.random() * VENUES.length)];
  const tossWinner = Math.random() < 0.5 ? teamA : teamB;
  const tossDecision = Math.random() < 0.55 ? 'field' : 'bat';

  const firstBatTeam =
    (tossWinner.participantId === teamA.participantId && tossDecision === 'bat') ||
    (tossWinner.participantId === teamB.participantId && tossDecision === 'field')
      ? teamA
      : teamB;
  const secondBatTeam = firstBatTeam.participantId === teamA.participantId ? teamB : teamA;

  const inn1 = simulateInnings({
    battingTeam: firstBatTeam,
    bowlingTeam: secondBatTeam,
    inningsNumber: 1,
    maxOvers: 20,
    target: null,
    pitchType,
    sequenceStart: 0,
  });

  const inn2 = simulateInnings({
    battingTeam: secondBatTeam,
    bowlingTeam: firstBatTeam,
    inningsNumber: 2,
    maxOvers: 20,
    target: inn1.inningsCard.runs + 1,
    pitchType,
    sequenceStart: inn1.sequence,
  });

  const allHighlights = [...inn1.highlights, ...inn2.highlights];
  let seq = inn2.sequence;

  const scoreA = firstBatTeam.participantId === teamA.participantId ? inn1.inningsCard : inn2.inningsCard;
  const scoreB = firstBatTeam.participantId === teamB.participantId ? inn1.inningsCard : inn2.inningsCard;

  let winner = null;
  let margin = '';
  let superOverPlayed = false;
  let superOverData = { played: false, summary: '', teamARuns: 0, teamAWickets: 0, teamBRuns: 0, teamBWickets: 0 };

  if (inn2.inningsCard.runs > inn1.inningsCard.runs) {
    winner = secondBatTeam;
    margin = `won by ${10 - inn2.inningsCard.wickets} wickets`;
  } else if (inn1.inningsCard.runs > inn2.inningsCard.runs) {
    winner = firstBatTeam;
    margin = `won by ${inn1.inningsCard.runs - inn2.inningsCard.runs} runs`;
  } else {
    // Super Over!
    superOverPlayed = true;
    allHighlights.push(
      createHighlightEvent({
        innings: 3,
        over: 0,
        ball: 0,
        type: 'super_over',
        importance: 5,
        scoreSnapshot: `${inn1.inningsCard.runs} vs ${inn2.inningsCard.runs}`,
        commentary: formatCommentary('super_over'),
        sequence: ++seq,
      })
    );

    const so1 = simulateInnings({
      battingTeam: secondBatTeam,
      bowlingTeam: firstBatTeam,
      inningsNumber: 3,
      maxOvers: 1,
      target: null,
      pitchType,
      sequenceStart: seq,
    });
    const so2 = simulateInnings({
      battingTeam: firstBatTeam,
      bowlingTeam: secondBatTeam,
      inningsNumber: 4,
      maxOvers: 1,
      target: so1.inningsCard.runs + 1,
      pitchType,
      sequenceStart: so1.sequence,
    });
    seq = so2.sequence;
    allHighlights.push(...so1.highlights, ...so2.highlights);

    const soA = secondBatTeam.participantId === teamA.participantId ? so1.inningsCard : so2.inningsCard;
    const soB = secondBatTeam.participantId === teamB.participantId ? so1.inningsCard : so2.inningsCard;

    if (so2.inningsCard.runs >= so1.inningsCard.runs + 1) {
      winner = firstBatTeam;
    } else if (so1.inningsCard.runs > so2.inningsCard.runs) {
      winner = secondBatTeam;
    } else {
      // Boundary countback tie-breaker
      const b1 = inn1.inningsCard.batting.reduce((s, x) => s + x.fours + x.sixes, 0);
      const b2 = inn2.inningsCard.batting.reduce((s, x) => s + x.fours + x.sixes, 0);
      winner = b1 >= b2 ? firstBatTeam : secondBatTeam;
    }

    const soSummary = `${teamA.teamName} ${soA.runs}/${soA.wickets} vs ${teamB.teamName} ${soB.runs}/${soB.wickets} (Super Over)`;
    margin = `won via Super Over (${soSummary})`;
    superOverData = {
      played: true,
      summary: soSummary,
      teamARuns: soA.runs,
      teamAWickets: soA.wickets,
      teamBRuns: soB.runs,
      teamBWickets: soB.wickets,
    };
  }

  allHighlights.push(
    createHighlightEvent({
      innings: superOverPlayed ? 4 : 2,
      over: 20,
      ball: 0,
      type: 'winning_moment',
      importance: 5,
      scoreSnapshot: `${scoreA.runs}/${scoreA.wickets} vs ${scoreB.runs}/${scoreB.wickets}`,
      commentary: formatCommentary('winning_moment', { winnerName: winner.teamName, margin }),
      sequence: ++seq,
    })
  );

  const playerOfMatch = computePlayerOfMatch(inn1.inningsCard, inn2.inningsCard);

  return {
    venue,
    tossWinnerName: tossWinner.teamName,
    tossDecision,
    summary: {
      teamAScore: `${scoreA.runs}/${scoreA.wickets} (${scoreA.overs})`,
      teamBScore: `${scoreB.runs}/${scoreB.wickets} (${scoreB.overs})`,
      teamARuns: scoreA.runs,
      teamAWickets: scoreA.wickets,
      teamAOvers: scoreA.overs,
      teamBRuns: scoreB.runs,
      teamBWickets: scoreB.wickets,
      teamBOvers: scoreB.overs,
      superOver: superOverPlayed,
      superOverSummary: superOverData.summary,
      winnerParticipantId: winner.participantId,
      winnerName: winner.teamName,
      margin,
      playerOfMatch,
    },
    innings: [inn1.inningsCard, inn2.inningsCard],
    superOver: superOverData,
    highlights: allHighlights,
  };
}

