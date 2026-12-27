// The Weaver: sets memory challenges and learns from how the player answers.
// It runs entirely in the game; what it learns is saved with the player's progress.
import { DESIGN_STEPS } from './design.js';

const PARTS_BY_LEVEL = [2, 3, 3, 4, 4, 5, 5, 6, 6, 6];
export const TOP_MIND = PARTS_BY_LEVEL.length;
const NEUTRAL = { field: '#59606e', accent: '#b9b2a4', border: '', centre: '', pattern: '', corner: '' };

// skill: how reliably each part is remembered (0 to 1); mixed: which options get confused;
// guesses: which lanes wrong answers were flown through
export const freshMind = () => ({ level: 1, best: 1, skill: {}, mixed: {}, guesses: [0, 0, 0] });

const skillAt = (mind, key) => mind.skill[key] ?? 0.72;
const byWeight = (list, weight) => {
  const total = list.reduce((sum, x) => sum + weight(x), 0);
  let r = Math.random() * total;
  return list.find((x) => (r -= weight(x)) <= 0) ?? list[list.length - 1];
};
const randomOption = (step) => step.options[Math.floor(Math.random() * step.options.length)];

// A new carpet to remember. Weak parts are asked about more often.
export function newRound(mind) {
  const count = PARTS_BY_LEVEL[mind.level - 1];
  const left = [...DESIGN_STEPS];
  const asks = [];
  while (asks.length < count) {
    const step = byWeight(left, (s) => 1.15 - skillAt(mind, s.key));
    left.splice(left.indexOf(step), 1);
    asks.push({ step, answer: randomOption(step) });
  }
  const master = { ...NEUTRAL };
  for (const { step, answer } of asks) master[step.key] = answer.id;
  // From level 4 the whole carpet is woven, so nothing gives away what will be asked
  if (mind.level >= 4) for (const step of left) master[step.key] = randomOption(step).id;
  return { master, asks, look: Math.max(2.4, 1.9 + count * 0.65 - mind.level * 0.14) };
}

// The three carpets for one question, left to right, and whether the Weaver bets on a slip
export function askPart(mind, ask, index) {
  const { step, answer } = ask;
  // Wrong options lean towards the ones this player has mixed up before
  const decoys = step.options
    .filter((o) => o !== answer)
    .map((o) => [Math.random() + (mind.mixed[`${answer.id}>${o.id}`] || 0) * 0.6, o])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 2)
    .map((e) => e[1]);
  // The right one hides from the lane this player falls back on when guessing
  const spot = byWeight([0, 1, 2], (i) => 1 / (1 + mind.guesses[i] * 0.35));
  decoys.splice(spot, 0, answer);
  return {
    options: decoys,
    // Each carpet shows only the part in question, so later gates never give an answer away
    designs: decoys.map((o) => ({ ...NEUTRAL, ...(step.key === 'accent' && { pattern: 'lattice', centre: 'diamond' }), [step.key]: o.id })),
    doubt: skillAt(mind, step.key) - index * 0.04 < 0.56,
  };
}

export function learnAnswer(mind, ask, picked, lane) {
  const right = picked === ask.answer;
  const { key } = ask.step;
  mind.skill[key] = skillAt(mind, key) + ((right ? 1 : 0) - skillAt(mind, key)) * 0.25;
  const pair = `${ask.answer.id}>${picked.id}`;
  if (!right) {
    mind.mixed[pair] = Math.min(4, (mind.mixed[pair] || 0) + 1);
    mind.guesses = mind.guesses.map((n, i) => n * 0.85 + (i === lane ? 1 : 0));
  }
  return right;
}

// Harder after a perfect carpet, easier after a poor one
export function finishRound(mind, right, asked) {
  const before = mind.level;
  if (right === asked) mind.level = Math.min(TOP_MIND, mind.level + 1);
  else if (right < asked / 2) mind.level = Math.max(1, mind.level - 1);
  mind.best = Math.max(mind.best, mind.level);
  const weakest = [...DESIGN_STEPS].sort((a, b) => skillAt(mind, a.key) - skillAt(mind, b.key))[0];
  return { change: mind.level - before, weakest: skillAt(mind, weakest.key) < 0.6 ? weakest : null };
}
