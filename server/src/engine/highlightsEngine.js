const TEMPLATES = {
  four: [
    '{batter} drives crisply through the covers off {bowler} for FOUR!',
    'Short and wide from {bowler}, {batter} cuts it past point for a boundary!',
    'Classic timing from {batter}! Placed beautifully through mid-wicket for FOUR.',
    'Shot! {batter} picks the length early and punches {bowler} down the ground for 4.',
  ],
  six: [
    'MASSIVE SIX! {batter} launches {bowler} high over long-on!',
    'Clean strike! {batter} deposits {bowler} deep into the stands for SIX!',
    'Boom! Right out of the meat of the bat — {batter} sends {bowler} soaring over deep mid-wicket!',
    'Effortless power from {batter}, flicked away for a towering MAXIMUM off {bowler}!',
  ],
  wicket: [
    'WICKET! {bowler} strikes! {batter} has to walk back ({dismissal}).',
    'OUT! Big breakthrough for the bowling side — {batter} falls to {bowler} ({dismissal}).',
    'Gone! {batter} looks to force it and pays the price against {bowler} ({dismissal}).',
  ],
  run_out: [
    'RUN OUT! Direct hit from the deep! {batter} is caught well short of the crease.',
    'Mix-up in the middle and {batter} is run out! Huge moment in the match.',
  ],
  hat_trick: [
    'HAT-TRICK!! Unbelievable scenes! {bowler} takes three wickets in three consecutive balls!',
  ],
  fifty: [
    'FIFTY for {batter}! A composed and vital half-century ({runs} off {balls} balls).',
  ],
  century: [
    'CENTURY!! Sensational knock from {batter} — reaches 100 in {balls} balls!',
  ],
  five_fer: [
    'FIVE-WICKET HAUL! {bowler} tears through the lineup with {wickets} wickets!',
  ],
  consecutive_boundaries: [
    'Back-to-back boundaries! {batter} is shifting gears against {bowler}!',
  ],
  last_over_thriller: [
    'Final over drama! {runsNeeded} needed from 6 balls with {wicketsLeft} wickets in hand.',
  ],
  winning_moment: [
    'THAT IS IT! {winnerName} clinch victory — {margin}!',
  ],
  super_over: [
    'SCORES ARE LEVEL! We are heading to a thrilling SUPER OVER!',
  ],
};

function pickTemplate(type) {
  const list = TEMPLATES[type] || ['Big moment in the match!'];
  return list[Math.floor(Math.random() * list.length)];
}

export function formatCommentary(type, vars = {}) {
  let text = pickTemplate(type);
  for (const [key, val] of Object.entries(vars)) {
    text = text.replaceAll(`{${key}}`, String(val ?? ''));
  }
  return text;
}

export function createHighlightEvent({
  innings,
  over,
  ball,
  type,
  importance = 2,
  batterName = '',
  bowlerName = '',
  scoreSnapshot = '',
  commentary = '',
  sequence = 0,
}) {
  return {
    innings,
    over,
    ball,
    overLabel: `${over}.${ball}`,
    type,
    importance,
    batterName,
    bowlerName,
    scoreSnapshot,
    commentary,
    sequence,
  };
}

