// Two computer racers. They fly the same course and dodge the same obstacles as the player.
const RIVAL_LANE_W = 2.6;
const RIVAL_HOVER = 0.9;
const RIVAL_DUCK = 0.42;
const RIVAL_GRAVITY = 35.5;
const RIVAL_JUMP = 12.8;

export const RIVALS = [
  // pace: speed against the player's; nerve: how far they last, as a range around the player's best
  { name: 'Maya', skins: ['phewa', 'everest'], lane: 1, lead: 9, pace: 0.004, nerve: [0.7, 1.5] },
  { name: 'Raju', skins: ['tihar', 'dashain'], lane: -1, lead: 5, pace: -0.012, nerve: [0.4, 1.2] },
];

export function makeRivals(bestDistance) {
  const usual = Math.max(450, bestDistance * 0.85);
  return RIVALS.map((r, i) => ({
    name: r.name,
    pace: r.pace,
    lane: r.lane,
    dist: r.lead,
    x: r.lane * RIVAL_LANE_W,
    y: RIVAL_HOVER,
    vy: 0,
    lean: 0,
    clock: i * 2.4,
    grounded: true,
    ducking: false,
    out: false,
    crashAt: usual * (r.nerve[0] + Math.random() * (r.nerve[1] - r.nerve[0])),
  }));
}

// run: { dist, lane, cruise, obstacles, rivals }. Returns true on the step the rival crashes.
export function stepRival(b, dt, run) {
  if (b.out) {
    b.vy -= RIVAL_GRAVITY * dt;
    b.y = Math.max(0.35, b.y + b.vy * dt);
    return false;
  }
  b.clock += dt;
  const gap = b.dist - run.dist;
  // Rivals ease off when far ahead and push when far behind, so the race stays close
  const chase = Math.max(-0.07, Math.min(0.07, -gap / 400));
  const speed = run.cruise * (1 + b.pace + chase + Math.sin(b.clock * 0.35) * 0.05);
  b.dist += speed * dt;

  const tired = b.dist > b.crashAt;
  if (tired && gap < -12) return (b.out = true); // too far back for obstacles to still exist

  // Pick a lane without a truck, leaving the player's lane when flying side by side
  const truckIn = (lane) =>
    run.obstacles.some((o) => o.type === 'truck' && o.lane === lane && o.s > b.dist - 5 && o.s < b.dist + 27);
  const crowding = (lane) =>
    (Math.abs(gap) < 10 && lane === run.lane) ||
    run.rivals.some((r) => r !== b && !r.out && r.lane === lane && r.dist >= b.dist && r.dist - b.dist < 5);
  if (!tired && (truckIn(b.lane) || crowding(b.lane))) {
    const free = [-1, 0, 1].filter((l) => !truckIn(l)).sort((p, q) => Math.abs(p - b.lane) - Math.abs(q - b.lane));
    // Giving way to the player can wait; swerving into an obstacle looks like cheating
    const clear = (lane) =>
      !run.obstacles.some((o) => o.lane === lane && o.s + o.len / 2 > b.dist - 2 && o.s - o.len / 2 < b.dist + speed * 0.45);
    const polite = free.find((l) => !crowding(l) && clear(l));
    if (truckIn(b.lane)) b.lane = polite ?? free.find(clear) ?? free[0] ?? b.lane;
    else if (b.grounded && !b.ducking) b.lane = polite ?? b.lane;
  }
  const dx = b.lane * RIVAL_LANE_W - b.x;
  b.x += dx * (1 - Math.exp(-dt * 12));
  b.lean += (Math.max(-1.4, Math.min(1.4, dx)) - b.lean) * Math.min(1, dt * 12);

  const next = run.obstacles.find((o) => o.lane === b.lane && o.s + o.len / 2 > b.dist - 0.6);
  const ahead = next ? next.s - next.len / 2 - b.dist : Infinity;
  if (tired && ahead < 0.8) {
    b.out = true;
    b.vy = 5;
    return true;
  }
  b.ducking = !tired && next?.type === 'high' && ahead < speed * 0.3;
  if (!tired && b.grounded && next?.type === 'low' && ahead < speed * 0.34) {
    b.vy = RIVAL_JUMP;
    b.grounded = false;
  }
  if (b.grounded) {
    b.y += ((b.ducking ? RIVAL_DUCK : RIVAL_HOVER) - b.y) * (1 - Math.exp(-dt * 26));
  } else {
    b.vy -= RIVAL_GRAVITY * dt;
    b.y += b.vy * dt;
    if (b.y <= RIVAL_HOVER && b.vy < 0) {
      b.y = RIVAL_HOVER;
      b.vy = 0;
      b.grounded = true;
    }
  }
  return false;
}
