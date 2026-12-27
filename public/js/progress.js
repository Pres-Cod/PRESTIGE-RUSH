// Saved progress, carpets to buy, and rotating missions

const STORAGE_KEY = 'prestige_carpet_rush_v1';

export const SKINS = [
  { id: 'royal', name: 'Prestige Royal', primary: '#1e2c4c', accent: '#d13b40', trim: '#e8b84b', price: 0 },
  { id: 'everest', name: 'Everest Gold', primary: '#16243d', accent: '#e8b84b', trim: '#f8f5ef', price: 200 },
  { id: 'dashain', name: 'Dashain Crimson', primary: '#b3242b', accent: '#1e2c4c', trim: '#f4c95d', price: 500 },
  { id: 'phewa', name: 'Phewa Teal', primary: '#0f6b6e', accent: '#f2a65a', trim: '#f8f5ef', price: 900 },
  { id: 'dhaka', name: 'Dhaka Heritage', primary: '#7c1d32', accent: '#1e2c4c', trim: '#f2e4c9', price: 1500 },
  { id: 'tihar', name: 'Tihar Lights', primary: '#5b2a86', accent: '#ff9f1c', trim: '#ffd34d', price: 2500 },
];

// best: true keeps the best single run; otherwise progress adds up across runs
const MISSION_TYPES = {
  momos: { icon: '🥟', text: (n) => `Collect ${n} momos`, base: 60 },
  distance: { icon: '🏁', text: (n) => `Fly ${n} m in one run`, base: 600, best: true },
  jumps: { icon: '⬆️', text: (n) => `Jump over ${n} rugs`, base: 10 },
  ducks: { icon: '⬇️', text: (n) => `Duck under ${n} gates`, base: 10 },
  close: { icon: '⚡', text: (n) => `Pull off ${n} close calls`, base: 5 },
  powers: { icon: '🎁', text: (n) => `Grab ${n} power-ups`, base: 4 },
  combo: { icon: '🔥', text: (n) => `Reach a x${n} combo`, base: 3, best: true, max: 6 },
  smash: { icon: '💥', text: (n) => `Smash ${n} obstacles on chiya`, base: 5 },
};

// Every achievement has eight levels, and each level lights one letter
export const WORD = 'PRESTIGE';
const LETTER_REWARDS = [25, 40, 60, 100, 150, 250, 400, 600];
export const WORD_REWARD = 200; // for collecting all the letters on the course

const num = (n) => n.toLocaleString();

// best: true compares single results; otherwise the count adds up for life
export const ACHIEVEMENTS = {
  word: { icon: '🔤', name: 'Prestige Speller', text: (n) => `Spell PRESTIGE ${n === 1 ? 'once' : `${num(n)} times`}`, goals: [1, 3, 7, 15, 30, 60, 100, 200] },
  designs: { icon: '🧶', name: 'Master Designer', text: (n) => `Finish ${num(n)} carpet ${n === 1 ? 'design' : 'designs'}`, goals: [1, 3, 8, 20, 40, 80, 150, 300] },
  wins: { icon: '🥇', name: 'Race Champion', text: (n) => `Win ${num(n)} ${n === 1 ? 'race' : 'races'}`, goals: [1, 3, 8, 20, 40, 80, 150, 300] },
  distance: { icon: '🏁', name: 'Long Hauler', text: (n) => `Fly ${num(n)} m in one run`, goals: [250, 500, 900, 1400, 2000, 2800, 3800, 5000], best: true },
  score: { icon: '🏆', name: 'High Flyer', text: (n) => `Score ${num(n)} in one run`, goals: [2000, 5000, 10000, 20000, 35000, 60000, 90000, 130000], best: true },
  flown: { icon: '🗺️', name: 'Wall to Wall', text: (n) => `Fly ${num(n)} m in total`, goals: [2000, 6000, 15000, 35000, 75000, 150000, 250000, 400000] },
  momos: { icon: '🥟', name: 'Momo Lover', text: (n) => `Collect ${num(n)} momos`, goals: [50, 200, 600, 1500, 3000, 6000, 10000, 15000] },
  jumps: { icon: '⬆️', name: 'Rug Hopper', text: (n) => `Jump over ${num(n)} rugs`, goals: [10, 40, 100, 250, 500, 1000, 1700, 2500] },
  ducks: { icon: '⬇️', name: 'Marigold Bow', text: (n) => `Duck under ${num(n)} gates`, goals: [10, 40, 100, 250, 500, 1000, 1700, 2500] },
  close: { icon: '⚡', name: 'Khatra Player', text: (n) => `Pull off ${num(n)} close calls`, goals: [5, 20, 60, 140, 280, 500, 800, 1200] },
  climbs: { icon: '🔥', name: 'Combo Weaver', text: (n) => `Raise your combo ${num(n)} times`, goals: [5, 25, 75, 180, 400, 800, 1500, 2500] },
  smash: { icon: '💥', name: 'Chiya Power', text: (n) => `Smash ${num(n)} obstacles on chiya`, goals: [5, 20, 60, 140, 300, 600, 1000, 1500] },
  powers: { icon: '🎁', name: 'Power Shopper', text: (n) => `Grab ${num(n)} power-ups`, goals: [5, 15, 40, 100, 200, 400, 700, 1000] },
  missions: { icon: '📋', name: 'Trusted Installer', text: (n) => `Finish ${num(n)} missions`, goals: [2, 6, 15, 35, 70, 120, 200, 300] },
};
export const MAX_LEVEL = Object.keys(ACHIEVEMENTS).length * WORD.length;
export const letterReward = (tier) => LETTER_REWARDS[tier];

// Overall rank, from the number of achievement levels earned
const RANKS = [
  [0, 'New Flyer'], [4, 'Rug Runner'], [12, 'Apprentice Weaver'], [22, 'Knot Master'], [34, 'Carpet Pilot'],
  [48, 'Showroom Star'], [64, 'Silk Ace'], [84, 'Grand Weaver'], [MAX_LEVEL, 'Prestige Legend'],
];

function makeMission(kind, level) {
  const type = MISSION_TYPES[kind];
  let target = Math.round(type.base * (1 + level * 0.18));
  if (target >= 100) target = Math.round(target / 50) * 50;
  if (kind === 'combo') target = Math.min(type.max, type.base + Math.floor(level / 5));
  return { kind, target, value: 0, reward: 40 + Math.min(110, level * 6) };
}

function fresh() {
  return {
    best: 0,
    bestDistance: 0,
    runs: 0,
    bank: 0,
    owned: ['royal'],
    skin: 'royal',
    level: 0,
    stats: null, // achievement counts, by kind
    tiers: {}, // achievement levels earned, by kind
    letters: 0, // letters of PRESTIGE collected towards the next full word
    missions: [makeMission('momos', 0), makeMission('jumps', 0), makeMission('distance', 0)],
  };
}

// Saves from before achievements existed start with whatever they already recorded
function withStats(state) {
  state.stats ??= {
    distance: state.bestDistance,
    flown: state.bestDistance,
    score: state.best,
    missions: state.level,
  };
  state.tiers ??= {};
  return state;
}

export function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const state = { ...fresh(), ...saved };
    const valid =
      Array.isArray(state.owned) &&
      Array.isArray(state.missions) &&
      state.missions.length === 3 &&
      state.missions.every((m) => MISSION_TYPES[m.kind]);
    return withStats(valid ? state : fresh());
  } catch {
    return withStats(fresh());
  }
}

export function saveProgress(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage blocked: progress lasts for this visit only
  }
}

export const getSkin = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

export const describeMission = (m) => ({
  icon: MISSION_TYPES[m.kind].icon,
  text: MISSION_TYPES[m.kind].text(m.target),
});

// Records an event and returns any achievement levels it earned.
export function trackAchievement(state, kind, amount) {
  const a = ACHIEVEMENTS[kind];
  if (!a) return []; // some missions have no matching achievement
  const had = state.stats[kind] || 0;
  const value = (state.stats[kind] = a.best ? Math.max(had, amount) : had + amount);
  const earned = [];
  let tier = state.tiers[kind] || 0;
  while (tier < WORD.length && value >= a.goals[tier]) {
    const reward = letterReward(tier);
    state.bank += reward;
    state.tiers[kind] = ++tier;
    earned.push({ icon: a.icon, name: a.name, tier, reward });
  }
  return earned;
}

export function getRank(state) {
  const level = Object.values(state.tiers).reduce((sum, n) => sum + n, 0);
  const i = RANKS.findLastIndex(([need]) => level >= need);
  const [from, name] = RANKS[i];
  const next = RANKS[i + 1];
  return {
    level,
    name,
    next: next ? `${next[0] - level} to ${next[1]}` : 'Top rank',
    pct: next ? ((level - from) / (next[0] - from)) * 100 : 100,
  };
}

// Returns the missions completed by this event; each is replaced by a new one.
export function trackMission(state, kind, amount) {
  const done = [];
  state.missions.forEach((m, i) => {
    if (m.kind !== kind) return;
    m.value = MISSION_TYPES[kind].best ? Math.max(m.value, amount) : m.value + amount;
    if (m.value < m.target) return;
    done.push(m);
    state.bank += m.reward;
    state.level++;
    const active = state.missions.map((x) => x.kind);
    const choices = Object.keys(MISSION_TYPES).filter((k) => !active.includes(k));
    state.missions[i] = makeMission(choices[Math.floor(Math.random() * choices.length)], state.level);
  });
  return done;
}
