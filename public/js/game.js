import { loadPhotos } from './photos.js';
import { LIGHT } from './device.js';
import { SoundFX } from './audio.js';
import {
  ACHIEVEMENTS,
  MAX_LEVEL,
  SKINS,
  WORD,
  WORD_REWARD,
  describeMission,
  getRank,
  getSkin,
  letterReward,
  loadProgress,
  saveProgress,
  trackAchievement,
  trackMission,
} from './progress.js';
import { paintCarpet, richDesign } from './design.js';
import { RIVALS, makeRivals, stepRival } from './rivals.js';
import { getLang, num, setLang, t, translatePage } from './i18n.js';
import { ANIMALS, VEHICLES } from './obstacles.js';
import { BRAND, loadLogo, loadPosters } from './textures.js';
import { GameWorld, HOVER_Y, LANE_W, TRUCK_LEN, ZONES, ZONE_LENGTH } from './scene.js';

const STEP = 1 / 120;
const VIEW_AHEAD = 125;
// Metres per second: where a run starts, how much it gains, and how gradually (in metres)
const SPEED_START = 13.5;
const SPEED_GAIN = 12.5;
const SPEED_BUILD = 1800;
const JUMP_TIME = 0.72;
const JUMP_HEIGHT = 2.3;
const GRAVITY = (8 * JUMP_HEIGHT) / JUMP_TIME ** 2;
const JUMP_VEL = (GRAVITY * JUMP_TIME) / 2;
const GLIDE = 23; // how quickly a lane change settles
const DUCK_TIME = 0.62;
const DUCK_Y = 0.42;
const COMBO_STEP = 12; // combo points per multiplier level
const MAX_MULT = 6;
const COMBO_HOLD = 3.5; // seconds before an idle combo drops a level
const REVIVE_COST = 50;
const TRIES = 3; // crashes allowed before the run ends

const POWERS = {
  turbo: { icon: '☕', name: 'Chiya Turbo!', time: 5 },
  magnet: { icon: '🧲', name: 'Momo Magnet!', time: 9 },
  shield: { icon: '🛡️', name: 'Shield Up!', time: 20 },
  double: { icon: '✨', name: 'Double Score!', time: 10 },
};
const LETTER_GAP = 75;
// The word with its first n letters lit, set like the logo
const wordHtml = (n) => [...WORD].map((c, i) => `<i class="${i < n ? 'on' : ''}">${c}</i>`).join('');
const PRIZES = [50, 20, 0]; // momos for 1st, 2nd and 3rd
const PRIZE_DISTANCE = 300; // no prize for crashing straight away
const PLACES = ['1st', '2nd', '3rd'];
const MODALS = ['modal-shop', 'modal-awards'];
const CLOSE_LINES = ['Dhanai bachyo!', 'Khatra!', 'Close call!', 'Babal move!'];
// What a driver shouts out of the window when you cut past: change it here and in i18n.js
const DRIVER_SHOUT = 'Oi, dekhdainas?!';
// Things the animals think as you skim past, and what the rivals call out: translated in i18n.js
const QUIPS = {
  cow: ['Moo? This is my road.', "Slow down, I'm on lunch break."],
  dog: ['Woof! Nice carpet!', 'Take me with you!'],
  monkey: ['Got any momos?', 'Do a flip!'],
  langur: ['Got any momos?', 'Do a flip!'],
};
const BANTER = ['Eat my dust!', 'My grandma flies faster!', 'See you at the momo shop!'];
// The end screen teases you about whatever you flew into
const TEASE = {
  cow: 'A cow stopped you. She did not even notice.',
  dog: 'The dog says sorry. (He is not sorry.)',
  monkey: 'The monkeys are still laughing.',
  langur: 'The monkeys are still laughing.',
};
const teaseFor = (kind) => TEASE[kind] || (VEHICLES.includes(kind) ? 'You hugged a truck. The truck was not ready.' : pick(['Good carpet. Bad parking.', 'Next time, try going around it.', ...CRASH_LINES]));
const CRASH_LINES = ['Ek choti feri!', 'So close, dai!', 'Chiya break, then rematch.', 'One more run?'];

const $ = (id) => document.getElementById(id);
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

class CarpetRush {
  constructor(world, progress) {
    this.progress = progress;
    this.sound = new SoundFX();
    this.world = world;
    // 'menu' | 'playing' | 'paused' | 'crashing' | 'over'
    this.state = 'menu';
    this.obstacles = [];
    this.momos = [];
    this.toasts = [];
    this._reset();
    this._bind();
    this._syncSound();
    this._syncLang();
    $('go-logo').src = document.querySelector('.brand-logo').src;
    this._catchUp();
    this._welcomeGift();
    this._renderMenu();
    loadPosters().then((images) => this.world.setPosters(images));
    loadLogo().then((img) => this.world.setLogo(img));
    this.last = performance.now();
    this.beat = 0;
    requestAnimationFrame((t) => this._loop(t));
  }

  // ---------- Input ----------

  _bind() {
    const click = (id, fn) =>
      $(id).addEventListener('click', () => {
        this.sound.unlock();
        $(id).blur();
        fn();
      });
    click('btn-play', () => this.start());
    click('btn-retry', () => this.start());
    click('btn-menu', () => this.showMenu());
    click('btn-quit', () => this.showMenu());
    click('btn-revive', () => this.revive());
    click('btn-pause', () => this.pause());
    click('btn-resume', () => this.resume());
    click('btn-shop', () => this.openShop());
    click('btn-close-shop', () => this._closeModals());
    click('menu-rank', () => this.openAwards());
    click('go-rank', () => this.openAwards());
    click('btn-close-awards', () => this._closeModals());
    click('btn-mute', () => this._toggleMute());
    click('btn-lang', () => {
      setLang(getLang() === 'ne' ? 'en' : 'ne');
      this._syncLang();
    });
    for (const id of MODALS) {
      $(id).addEventListener('click', (e) => e.target === $(id) && this._closeModals());
    }
    window.addEventListener('resize', () => this.world.resize());
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());

    const keys = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down',
    };
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyM') return this._toggleMute();
      if (MODALS.some((id) => !$(id).hidden)) {
        if (e.code === 'Escape') this._closeModals();
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        return this.state === 'paused' ? this.resume() : this.pause();
      }
      // Leave Space and Enter to a focused button
      const confirm = e.code === 'Space' || e.code === 'Enter';
      if (confirm && e.target instanceof HTMLButtonElement) return;
      if (confirm && this.state !== 'playing') {
        e.preventDefault();
        this.sound.unlock();
        if (this.state === 'paused') this.resume();
        else if (this.state === 'menu' || (this.state === 'over' && this.overFor > 0.4)) this.start();
        return;
      }
      if (keys[e.code]) {
        e.preventDefault();
        this.act(keys[e.code]);
      }
    });

    // Swipes fire as soon as the finger has moved far enough; one drag can chain moves
    const canvas = $('game-canvas');
    let from = null;
    canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      from = { x: e.clientX, y: e.clientY, used: false };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
      this.act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
      from = { x: e.clientX, y: e.clientY, used: true };
    });
    canvas.addEventListener('pointerup', () => {
      if (from && !from.used) this.act('up'); // a plain tap jumps
      from = null;
    });
    canvas.addEventListener('pointercancel', () => (from = null));
  }

  act(dir) {
    if (this.state !== 'playing' || this.countdown > 0) return;
    if (dir === 'left' || dir === 'right') {
      const lane = clamp(this.lane + (dir === 'left' ? -1 : 1), -1, 1);
      if (lane === this.lane) return;
      this.prevLane = this.lane;
      this.lane = lane;
      this.laneAge = 0;
      this.sound.flap();
    } else if (dir === 'up') {
      if (this.grounded) this._jump();
      else this.jumpBuffer = 0.16;
    } else {
      this.duckLeft = DUCK_TIME;
      if (!this.grounded) this.vy = Math.min(this.vy, -17);
      this.sound.duck();
    }
  }

  _jump() {
    this.vy = JUMP_VEL;
    this.grounded = false;
    this.duckLeft = 0;
    this.jumpBuffer = 0;
    this.sound.flap();
  }

  // ---------- Run lifecycle ----------

  _reset() {
    for (const o of this.obstacles) this.world.releaseObstacle(o.type, o.mesh);
    this.obstacles = [];
    this.momos = [];
    this.power = null;
    this.active = { turbo: 0, magnet: 0, shield: 0, double: 0 };
    Object.assign(this, {
      dist: 0, score: 0, runMomos: 0, zone: 0, speed: SPEED_START, moved: 0,
      lane: 0, prevLane: 0, laneAge: 9, x: 0, vx: 0, y: HOVER_Y, vy: 0, lean: 0,
      grounded: true, duckLeft: 0, jumpBuffer: 0, safe: 0, stumble: 0,
      combo: 0, comboIdle: 0, coinStep: 0, countdown: 0,
      nextRow: 48, nextPower: 150, rows: 0, openLane: 0,
      tries: TRIES, revived: false, counted: false, banked: 0, flown: 0, unlocked: [],
      rivals: [], result: null, prize: 0, won: false,
      nextPinch: 0, nextBanter: 0, crashedInto: '',
      letter: null, nextLetter: 60, spelled: false, crashLeft: 0, overFor: 0,
    });
  }

  start() {
    this._reset();
    this.state = 'playing';
    this.rivals = makeRivals(this.progress.bestDistance);
    // A rival never flies the player's own carpet
    this.world.setRivals(RIVALS.map((r) => ({ name: t(r.name), skin: getSkin(r.skins.find((id) => id !== this.progress.skin)) })));
    this.tutorial = this.progress.runs === 0;
    this._show('hud');
    this._syncHud(true);
    this._hint(this.tutorial ? t('Swipe or use ← → to change lanes') : t('Race Maya and Raju. You have {n} tries!', { n: TRIES }), this.tutorial ? 3200 : 2200);
  }

  showMenu() {
    this._reset();
    this.state = 'menu';
    this._renderMenu();
    this._show('overlay-menu');
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this._show('overlay-pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this._show('hud');
    this._startCountdown();
  }

  _startCountdown() {
    this.countdown = 1.8;
    this.countShown = 0;
  }

  crash() {
    if (this.state !== 'playing') return;
    this.state = 'crashing';
    this.result = this._standings();
    this.crashLeft = 0.9;
    this.world.shake = 1.1;
    this.sound.hit();
    navigator.vibrate?.(80);
    this.world.burst(this.x, this.y, 0, 24, BRAND.crimsonHex, 8);
    this.world.burst(this.x, this.y, 0, 14, BRAND.goldHex, 6);
  }

  _gameOver() {
    this.state = 'over';
    this.overFor = 0;
    const p = this.progress;
    const metres = Math.floor(this.dist);
    const score = Math.floor(this.score);
    if (!this.counted) p.runs++;
    this.counted = true;
    p.bank += this.runMomos - this.banked;
    const place = this.result.findIndex((r) => r.you);
    // A revived run can finish twice: pay only the improvement, and count one win
    const prize = metres >= PRIZE_DISTANCE ? Math.max(this.prize, PRIZES[place]) : this.prize;
    p.bank += prize - this.prize;
    this.prize = prize;
    if (place === 0 && metres >= PRIZE_DISTANCE && !this.won) {
      this.won = true;
      this._achieve('wins', 1);
    }
    this.banked = this.runMomos;
    const isBest = score > p.best && score > 0;
    p.best = Math.max(p.best, score);
    p.bestDistance = Math.max(p.bestDistance, metres);
    // A revived run ends twice, so only add the metres since last time
    this._achieve('flown', metres - this.flown);
    this.flown = metres;
    this._achieve('score', score);
    // The end screen sums the run up, so clear anything still floating over it
    this.toasts = [];
    $('toast').hidden = $('hint').hidden = $('shout').hidden = true;
    saveProgress(p);

    this.summary = { score, isBest, place, prize, line: isBest ? 'New personal best. Dami!' : teaseFor(this.crashedInto) };
    this._renderOver();
    this._show('overlay-over');
  }

  _renderOver() {
    const p = this.progress;
    const { score, isBest, place, prize, line } = this.summary;
    $('go-score').textContent = num(score);
    $('go-best').textContent = num(p.best);
    $('go-new-best').hidden = !isBest;
    $('go-place').textContent = place === 0 ? t('You won the race!') : t('{place} place', { place: t(PLACES[place]) });
    $('go-line').textContent = t(line);
    $('go-momos').textContent = prize ? t('+{n} and {prize} prize', { n: this.runMomos, prize }) : `+${num(this.runMomos)}`;
    $('go-race').innerHTML = this.result
      .map((r, i) => `<li class="${r.you ? 'you' : ''}"><span>${t(PLACES[i])}</span><b>${t(r.name)}</b>${t('{n} m', { n: Math.floor(r.dist) })}</li>`)
      .join('');
    $('btn-revive').hidden = this.revived || p.bank < REVIVE_COST;
    $('btn-revive').textContent = t('Keep flying · 🥟 {n}', { n: REVIVE_COST });
    this._renderRank($('go-rank'));
    this._renderUnlocked();
    this._renderCarpet();
    this._renderJourney();
  }

  revive() {
    if (this.state !== 'over' || this.revived || this.progress.bank < REVIVE_COST) return;
    this.progress.bank -= REVIVE_COST;
    saveProgress(this.progress);
    this.revived = true;
    this.tries = 1;
    this._respawn();
  }

  // Carry on from where the carpet crashed, with the road ahead cleared
  _respawn() {
    this.obstacles = this.obstacles.filter((o) => {
      if (o.s - this.dist > 45) return true;
      this.world.releaseObstacle(o.type, o.mesh);
      return false;
    });
    Object.assign(this, { y: HOVER_Y, vy: 0, grounded: true, duckLeft: 0, safe: 2.5, stumble: 0, x: this.lane * LANE_W, vx: 0 });
    this.world.heroBody.rotation.set(0, 0, 0);
    this.state = 'playing';
    this._show('hud');
    this._startCountdown();
  }

  // ---------- Course ----------

  // open: lanes in this row an animal may walk across to reach its own
  _place(type, lane, s, open = []) {
    const mesh = this.world.takeObstacle(type);
    if (!mesh) return;
    const { kind, len, top } = mesh.userData;
    let from = 0;
    if (ANIMALS.includes(kind)) {
      from = lane ? lane * 3.6 : (pick(open.filter((l) => l !== 0)) ?? 0) * LANE_W;
      mesh.rotation.y = 0;
    }
    this.obstacles.push({ type, kind, lane, s, len, top, from, mesh, passed: false });
  }

  _spawnRow() {
    const s = this.nextRow;
    const hard = Math.min(1, s / 1700);
    const lanes = [-1, 0, 1];
    let row; // what stands in each lane: 'free' | 'truck' | 'low' | 'high'

    if (this.tutorial && this.rows < 3) {
      row = [['free', 'truck', 'free'], ['low', 'low', 'low'], ['high', 'high', 'high']][this.rows];
    } else {
      const roll = Math.random();
      const wall = 0.03 + hard * 0.05;
      if (roll < wall) row = ['low', 'low', 'low'];
      else if (roll < wall * 2) row = ['high', 'high', 'high'];
      else {
        // One or two things to avoid, and always a completely free lane
        row = ['free', 'free', 'free'];
        const count = Math.random() < 0.6 + hard * 0.05 ? 2 : 1;
        for (const i of shuffle([0, 1, 2]).slice(0, count)) row[i] = pick(['truck', 'low', 'high']);
      }
    }
    this.rows++;

    const hasTruck = row.includes('truck');
    // Trucks extend away from s; everything else sits on the line
    const clear = lanes.filter((_, i) => row[i] === 'free');
    row.forEach((type, i) => {
      if (type !== 'free') this._place(type, lanes[i], type === 'truck' ? s + TRUCK_LEN / 2 : s, clear);
    });

    const v = this._cruise(s);
    const rest = this.tutorial && this.rows <= 3 ? 2 : 1.48 - hard * 0.31;
    const gap = v * rest;

    // Momos mark a line through the row
    const passable = lanes.filter((_, i) => row[i] !== 'truck');
    const lane = passable.includes(this.openLane) && Math.random() < 0.4 ? this.openLane : pick(passable);
    const type = row[lane + 1];
    this.openLane = lane;
    if (Math.random() < 0.78) {
      if (type === 'low') {
        const reach = v * JUMP_TIME;
        for (let i = 0; i <= 6; i++) {
          const k = i / 6;
          this._momo(lane, s + (k - 0.5) * reach, HOVER_Y + 4 * JUMP_HEIGHT * k * (1 - k));
        }
      } else {
        const y = type === 'high' ? DUCK_Y + 0.2 : HOVER_Y + 0.05;
        for (let i = 0; i < 6; i++) this._momo(lane, s - 5 + i * 2.1, y);
      }
    }

    const end = s + (hasTruck ? TRUCK_LEN : 0);
    if (end + gap / 2 > this.nextPower && !this.power) {
      this.power = { type: pick(Object.keys(POWERS)), lane: pick(lanes), s: end + gap * 0.55 };
      this.nextPower = end + 190 + Math.random() * 120;
    } else if (end + gap / 2 > this.nextLetter && !this.letter) {
      this.letter = { index: this.progress.letters, lane: pick(lanes), s: end + gap * 0.55 };
      this.nextLetter = end + LETTER_GAP;
    }
    this.nextRow = end + gap;
  }

  _letters() {
    const l = this.letter;
    if (!l) return;
    const z = this.dist - l.s;
    if (Math.abs(z) < 1 && Math.abs(l.lane * LANE_W - this.x) < 1.3 && this.y < 2.8) {
      const p = this.progress;
      this.letter = null;
      p.letters++;
      this.world.burst(this.x, this.y + 0.5, 0, 16, BRAND.goldHex, 6);
      this.sound.power();
      this._popup(WORD.slice(0, p.letters), 'pop-word');
      if (p.letters === WORD.length) {
        p.letters = 0;
        p.bank += WORD_REWARD;
        this.spelled = true;
        this.toasts.push({ icon: '🏆', title: t('You spelled PRESTIGE!'), note: `+${num(WORD_REWARD)} 🥟` });
        this._achieve('word', 1);
        this._nextToast();
      }
      saveProgress(p);
    } else if (z > 6) this.letter = null;
  }

  _momo(lane, s, y) {
    this.momos.push({ x: lane * LANE_W, y, s, z: this.dist - s, pulled: false });
  }

  _cruise(d) {
    return SPEED_START + SPEED_GAIN * (1 - Math.exp(-d / SPEED_BUILD));
  }

  // ---------- Simulation ----------

  get mult() {
    return Math.min(MAX_MULT, 1 + Math.floor(this.combo / COMBO_STEP));
  }

  _step(dt) {
    const turbo = this.active.turbo > 0;
    // A combo makes the carpet slightly faster, which is how you pull past a rival
    const target = this._cruise(this.dist) * (turbo ? 1.45 : 1) * (1 + (this.mult - 1) * 0.012);
    this.speed += (target - this.speed) * Math.min(1, dt * 3);
    const move = this.speed * dt;
    this.dist += move;
    this._stepRivals(dt);
    this.moved += move;
    this._score(move);

    while (this.nextRow < this.dist + VIEW_AHEAD) this._spawnRow();

    // Lane change
    this.laneAge += dt;
    const dx = this.lane * LANE_W - this.x;
    // A soft spring: the carpet gathers speed, glides across and settles, with no sudden jerk
    this.vx += (dx * GLIDE * GLIDE - this.vx * 2 * GLIDE) * dt;
    this.x += this.vx * dt;
    this.lean += (clamp(dx, -1.4, 1.4) - this.lean) * Math.min(1, dt * 10);

    // Jump and duck
    this.jumpBuffer -= dt;
    this.duckLeft -= dt;
    if (!this.grounded) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= HOVER_Y && this.vy < 0) {
        this.y = HOVER_Y;
        this.vy = 0;
        this.grounded = true;
        if (this.jumpBuffer > 0) this._jump();
      }
    } else {
      const rest = this.duckLeft > 0 ? DUCK_Y : HOVER_Y;
      this.y += (rest - this.y) * (1 - Math.exp(-dt * 26));
    }

    // Timers
    this.safe -= dt;
    this.stumble -= dt;
    for (const k of Object.keys(this.active)) {
      if (this.active[k] <= 0) continue;
      this.active[k] -= dt;
      if (this.active[k] <= 0 && k === 'turbo') this.safe = Math.max(this.safe, 1.2);
    }
    this.comboIdle += dt;
    if (this.comboIdle > COMBO_HOLD && this.combo > 0) {
      this.combo = Math.max(0, (this.mult - 2) * COMBO_STEP);
      this.comboIdle = COMBO_HOLD - 1.2;
    }

    this._obstacles();
    if (this.state !== 'playing') return;
    this._pickups(dt);
    this._letters();
    this._banter();

    this._mission('distance', Math.floor(this.dist));
    this._achieve('score', Math.floor(this.score));
    const zone = Math.floor(this.dist / ZONE_LENGTH);
    if (zone !== this.zone) {
      this.zone = zone;
      const place = ZONES[zone % ZONES.length];
      this._hint(t('Welcome to {place}', { place: t(place.name) }), 3400, t(place.fact));
      this._achieve('places', 1);
      this.sound.achievement();
    }
  }

  _stepRivals(dt) {
    const run = { dist: this.dist, lane: this.lane, cruise: this._cruise(this.dist), obstacles: this.obstacles, rivals: this.rivals };
    for (const b of this.rivals) {
      if (!stepRival(b, dt, run)) continue;
      if (Math.abs(b.dist - this.dist) < 60) this.world.burst(b.x, b.y, this.dist - b.dist, 16, BRAND.crimsonHex, 7);
      const left = this.rivals.some((r) => !r.out);
      this._hint(left ? t('{name} crashed out!', { name: t(b.name) }) : t('Both rivals are out. Keep flying!'), 2200);
    }
  }

  // Everyone in the race, furthest first
  _standings() {
    return [{ name: 'You', dist: this.dist, you: true }, ...this.rivals.map((b) => ({ name: b.name, dist: b.dist, out: b.out }))].sort(
      (a, b) => b.dist - a.dist
    );
  }

  _obstacles() {
    const turbo = this.active.turbo > 0;
    this.obstacles = this.obstacles.filter((o) => {
      const z = this.dist - o.s;
      const half = o.len / 2;
      const touching = Math.abs(z) < half + 0.5 && Math.abs(this.x - o.lane * LANE_W) < 1.55;

      if (touching && this._hits(o)) {
        if (turbo && ANIMALS.includes(o.kind)) {
          // Never smashed: animals dart out of the way
          this._popup(t('Shoo!'), 'pop-blue');
          this.world.releaseObstacle(o.type, o.mesh);
          return false;
        }
        if (turbo) {
          this.world.burst(o.lane * LANE_W, 1.4, -1, 16, BRAND.goldHex, 9);
          this.world.shake = 0.45;
          this.sound.hit();
          this._score(50);
          this._popup(t('SMASH! +50'), 'pop-gold');
          this._mission('smash', 1);
          this.world.releaseObstacle(o.type, o.mesh);
          return false;
        }
        if (this.safe <= 0) {
          const beside = o.type === 'truck' && z + half > 1.4;
          if (beside && this.stumble <= 0 && this.lane === o.lane && this.prevLane !== o.lane) {
            // Clipping the side of a truck knocks you back once instead of ending the run
            [this.lane, this.prevLane] = [this.prevLane, this.lane];
            this.laneAge = 9;
            this.stumble = 3.5;
            this.safe = 0.35;
            this.combo = 0;
            this.speed *= 0.7;
            this.world.shake = 0.6;
            this.sound.duck();
            this._popup(t('Careful!'), 'pop-red');
            this._shout(o);
          } else if (this.active.shield > 0) {
            this.active.shield = 0;
            this.safe = 1.3;
            this.world.shake = 0.6;
            this.world.burst(this.x, this.y, 0, 22, 0x7fe0ff, 8);
            this.sound.hit();
            this._popup(t('Shield saved you!'), 'pop-blue');
            this.world.releaseObstacle(o.type, o.mesh);
            return false;
          } else {
            this.crashedInto = o.kind;
            this.crash();
            return true;
          }
        }
      }

      if (!o.passed && z > 0 - half) {
        const mine = this.lane === o.lane;
        if (!mine && !turbo) this._pinch(o);
        if (mine && z > half && o.type !== 'truck') {
          o.passed = true;
          if (this.safe <= 0 && !turbo) {
            this._mission(o.type === 'low' ? 'jumps' : 'ducks', 1);
            this._addCombo(2);
          }
        } else if (!mine) {
          o.passed = true;
          if (this.prevLane === o.lane && this.laneAge < 0.36 && !turbo) {
            this._score(50 * this.mult);
            this._addCombo(5);
            this._mission('close', 1);
            this.sound.closeCall();
            this._popup(`${t(pick(CLOSE_LINES))} +${num(50 * this.mult)}`, 'pop-gold');
            this._shout(o);
          }
        }
      }

      if (z > 14) {
        this.world.releaseObstacle(o.type, o.mesh);
        return false;
      }
      return true;
    });
  }

  _hits(o) {
    if (o.type === 'low') return this.y < 1.2;
    if (o.type === 'high') return this.y > 0.68;
    return this.y < o.top;
  }

  _pickups(dt) {
    const magnet = this.active.magnet > 0 || this.active.turbo > 0;
    this.momos = this.momos.filter((m) => {
      m.z = this.dist - m.s;
      if (magnet && m.z > -13 && m.z < 3) m.pulled = true;
      if (m.pulled) {
        const k = 1 - Math.exp(-dt * 13);
        m.x += (this.x - m.x) * k;
        m.y += (this.y - m.y) * k;
      }
      if (Math.abs(m.z) < 0.9 && Math.abs(m.x - this.x) < 1.1 && Math.abs(m.y - this.y) < 1.05) {
        this.runMomos++;
        this._score(10 * this.mult);
        this._addCombo(1);
        this.sound.coin(this.coinStep++);
        this.world.burst(m.x, m.y, -0.2, 3, BRAND.goldHex, 3);
        this._mission('momos', 1);
        return false;
      }
      return m.z < 8;
    });

    const p = this.power;
    if (!p) return;
    const z = this.dist - p.s;
    if (Math.abs(z) < 1 && Math.abs(p.lane * LANE_W - this.x) < 1.3 && this.y < 2.6) {
      this.active[p.type] = POWERS[p.type].time;
      this.power = null;
      this.sound.power();
      this.world.burst(this.x, this.y, 0, 18, BRAND.goldHex, 6);
      this._popup(`${POWERS[p.type].icon} ${t(POWERS[p.type].name)}`, 'pop-gold');
      this._mission('powers', 1);
    } else if (z > 8) this.power = null;
  }

  _score(points) {
    this.score += points * (this.active.double > 0 ? 2 : 1);
  }

  _addCombo(n) {
    const before = this.mult;
    this.combo = Math.min(MAX_MULT * COMBO_STEP - 1, this.combo + n);
    this.comboIdle = 0;
    if (this.mult > before) {
      this._mission('combo', this.mult);
      this._achieve('climbs', 1);
      this.sound.tick(true);
    }
  }

  _mission(kind, amount) {
    this._achieve(kind, amount);
    for (const m of trackMission(this.progress, kind, amount)) {
      this._achieve('missions', 1);
      const d = describeMission(m);
      this.toasts.push({ icon: d.icon, title: d.text, note: t('Mission done · +{n} 🥟', { n: m.reward }) });
      this.sound.achievement();
      saveProgress(this.progress);
    }
    this._nextToast();
  }

  _achieve(kind, amount) {
    const earned = trackAchievement(this.progress, kind, amount);
    if (!earned.length) return;
    this.unlocked.push(...earned);
    if (this.state !== 'over') {
      for (const a of earned) {
        this.toasts.push({ icon: a.icon, title: `${t(a.name)}: ${WORD.slice(0, a.tier)}`, note: t('Letter {a} of {b} · +{n} 🥟', { a: a.tier, b: WORD.length, n: a.reward }) });
      }
    }
    this.sound.achievement();
    saveProgress(this.progress);
    this._nextToast();
  }

  // Momos caught on the loading screen are yours to keep
  _welcomeGift() {
    const n = Math.min(40, window.momosCaught || 0);
    if (!n) return;
    this.progress.bank += n;
    saveProgress(this.progress);
    this.toasts.push({ icon: '🥟', title: t('You caught {n} momos while waiting!', { n }), note: `+${num(n)} 🥟` });
    this._nextToast();
  }

  // Credit levels already reached in a save from before achievements existed
  _catchUp() {
    const earned = Object.keys(ACHIEVEMENTS).flatMap((kind) => trackAchievement(this.progress, kind, 0));
    if (!earned.length) return;
    const momos = earned.reduce((sum, a) => sum + a.reward, 0);
    saveProgress(this.progress);
    this.toasts.push({ icon: '🏆', title: t('{n} achievement letters from past flights', { n: earned.length }), note: `+${num(momos)} 🥟` });
    this._nextToast();
  }

  // ---------- Interface ----------

  _closeModals() {
    for (const id of MODALS) $(id).hidden = true;
  }

  _show(id) {
    for (const el of ['hud', 'overlay-menu', 'overlay-pause', 'overlay-over']) $(el).hidden = el !== id;
    $('btn-pause').hidden = id !== 'hud';
  }

  _syncHud(force = false) {
    const set = (id, text) => {
      const el = $(id);
      if (force || el.textContent !== text) el.textContent = text;
    };
    set('hud-score', num(Math.floor(this.score)));
    set('hud-momos', num(this.runMomos));
    set('hud-tries', '❤️'.repeat(this.tries));
    set('hud-dist', t('{n} m', { n: Math.floor(this.dist) }));
    set('hud-mult', `x${num(this.mult)}`);
    if (force || this.lettersShown !== this.progress.letters) {
      this.lettersShown = this.progress.letters;
      $('hud-word').innerHTML = wordHtml(this.lettersShown);
    }
    $('hud-mult').dataset.level = this.mult;
    const race = this._standings().map((r, i) => {
      const gap = Math.round(r.dist - this.dist) || 0; // never -0
      const note = r.you ? '' : r.out ? t('out') : `${gap > 0 ? '+' : ''}${t('{n} m', { n: gap })}`;
      return `<li class="${r.you ? 'you' : r.out ? 'out' : ''}"><span>${num(i + 1)}</span><b>${t(r.name)}</b><span>${note}</span></li>`;
    }).join('');
    if (force || race !== this.raceShown) $('hud-race').innerHTML = this.raceShown = race;
    const fill = this.mult === MAX_MULT ? 1 : (this.combo % COMBO_STEP) / COMBO_STEP;
    $('hud-combo-fill').style.transform = `scaleX(${fill})`;
    for (const [k, p] of Object.entries(POWERS)) {
      const el = $(`power-${k}`);
      el.hidden = this.active[k] <= 0;
      if (!el.hidden) el.style.setProperty('--left', `${(this.active[k] / p.time) * 360}deg`);
    }
  }

  _hint(text, ms, note = '') {
    const el = $('hint');
    el.textContent = text;
    if (note) el.append(Object.assign(document.createElement('small'), { textContent: note }));
    el.hidden = false;
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => (el.hidden = true), ms);
  }

  _popup(text, cls) {
    const pt = this.world.project(this.x, this.y + 1.9, 0);
    const el = document.createElement('div');
    el.className = `pop ${cls}`;
    el.textContent = text;
    el.style.left = `${clamp(pt.x, 90, window.innerWidth - 90)}px`;
    el.style.top = `${clamp(pt.y, 130, window.innerHeight - 90)}px`;
    $('floating-layer').replaceChildren(el);
    setTimeout(() => el.remove(), 1100);
  }

  // A speech bubble from the driver, with a blast of the horn
  _shout(o) {
    if (VEHICLES.includes(o.kind)) {
      this._say(t(DRIVER_SHOUT), o.lane * LANE_W, 3.1, -2.5);
      this.sound.horn();
    } else if (QUIPS[o.kind]) this._say(t(pick(QUIPS[o.kind])), o.lane * LANE_W, 2.3, -2.5);
  }

  // A speech bubble over something in the street
  _say(text, x, y, z) {
    const pt = this.world.project(x, y, z);
    const el = $('shout');
    el.textContent = text;
    el.hidden = false;
    // Keep all of it on the screen, whatever its length
    const half = el.offsetWidth / 2 + 10;
    el.style.left = `${clamp(pt.x, half, Math.max(half, window.innerWidth - half))}px`;
    el.style.top = `${clamp(pt.y, 150, window.innerHeight - 120)}px`;
    clearTimeout(this.shoutTimer);
    this.shoutTimer = setTimeout(() => (el.hidden = true), 1500);
  }

  // Monkeys help themselves to a momo now and then as you squeeze past
  _pinch(o) {
    if (!['monkey', 'langur'].includes(o.kind) || this.runMomos < 5 || this.dist < this.nextPinch || Math.abs(this.lane - o.lane) !== 1) return false;
    this.nextPinch = this.dist + 260;
    this.runMomos--;
    this._say(t('Thanks for the momo!'), o.lane * LANE_W, 2.3, -2.5);
    this._popup('-1 🥟', 'pop-red');
    return true;
  }

  // Whoever has just gone past has something to say about it
  _banter() {
    for (const b of this.rivals) {
      const ahead = b.dist > this.dist;
      if (b.wasAhead === false && ahead && !b.out && this.dist > 60 && this.dist > this.nextBanter) {
        this.nextBanter = this.dist + 200;
        this._say(`${t(b.name)}: ${t(pick(BANTER))}`, b.x, 3, -3);
      }
      b.wasAhead = ahead;
    }
  }

  _nextToast() {
    if (this.toastBusy || !this.toasts.length) return;
    this.toastBusy = true;
    const t = this.toasts.shift();
    $('toast-icon').textContent = t.icon;
    $('toast-title').textContent = t.title;
    $('toast-note').textContent = t.note;
    // Away from the buttons on menus, away from the HUD in play
    $('toast').classList.toggle('high', this.state !== 'playing');
    $('toast').hidden = false;
    setTimeout(() => {
      $('toast').hidden = true;
      this.toastBusy = false;
      this._nextToast();
    }, 2600);
  }

  _toggleMute() {
    this.sound.toggleMute();
    this._syncSound();
  }

  _syncLang() {
    translatePage();
    // The button offers the other language, in its own script
    $('btn-lang').textContent = getLang() === 'ne' ? 'EN' : 'ने';
    if (this.state === 'menu') this._renderMenu();
    if (this.state === 'over') this._renderOver();
    if (this.state === 'paused' || this.state === 'playing') this._syncHud(true);
    if (!$('modal-shop').hidden) this._renderShop();
    if (!$('modal-awards').hidden) this.openAwards();
  }

  _syncSound() {
    // SVG elements have no .hidden property, so set the attribute itself
    $('icon-sound-on').toggleAttribute('hidden', this.sound.muted);
    $('icon-sound-off').toggleAttribute('hidden', !this.sound.muted);
  }

  _renderMissions(el) {
    el.innerHTML = this.progress.missions
      .map((m) => {
        const d = describeMission(m);
        const pct = Math.min(100, (m.value / m.target) * 100);
        return `<li><span class="m-icon">${d.icon}</span><div class="m-body"><div class="m-text">${d.text}</div>
          <div class="m-bar"><i style="width:${pct}%"></i></div></div><span class="m-reward">+${num(m.reward)} 🥟</span></li>`;
      })
      .join('');
  }

  _renderMenu() {
    $('menu-best').textContent = num(this.progress.best);
    $('menu-bank').textContent = num(this.progress.bank);
    this._renderMissions($('menu-missions'));
    this._renderRank($('menu-rank'));
  }

  _renderRank(el) {
    const r = getRank(this.progress);
    el.innerHTML = `<span class="rank-level">${num(r.level)}</span><span class="m-body">
      <span class="rank-top"><b>${t(r.name)}</b><span>${r.next}</span></span>
      <span class="m-bar"><i style="width:${r.pct}%"></i></span></span><span class="rank-link">${t('Achievements ›')}</span>`;
  }

  _renderJourney() {
    const reached = Math.floor(this.dist / ZONE_LENGTH);
    const seen = [...new Set(ZONES.slice(0, reached + 1).map((z) => t(z.name)))];
    const next = ZONES[(reached + 1) % ZONES.length];
    $('go-trip').textContent = t('Your journey: {places}', { places: seen.join(' → ') });
    $('go-next').textContent = t('Next stop: {place}, {m} m away', {
      place: t(next.name),
      m: Math.ceil((reached + 1) * ZONE_LENGTH - this.dist),
    });
  }

  // The end screen shows off the carpet you flew, finished in full
  _renderCarpet() {
    const canvas = $('go-carpet');
    const skin = getSkin(this.progress.skin);
    paintCarpet(canvas.getContext('2d'), canvas.width, canvas.height, richDesign(skin), this.world.logo);
    canvas.setAttribute('aria-label', t(skin.name));
    $('go-design').textContent = t(skin.name);
    $('go-design-note').textContent = t('Your carpet');
    const n = this.spelled ? WORD.length : this.progress.letters;
    $('go-word').innerHTML = wordHtml(n);
    $('go-word').setAttribute('aria-label', `${n} of ${WORD.length} letters of PRESTIGE collected`);
  }

  _renderUnlocked() {
    const el = $('go-unlocked');
    const shown = this.unlocked.slice(-2).reverse();
    const more = this.unlocked.length - shown.length;
    el.hidden = !shown.length;
    el.innerHTML =
      shown.map((a) => `<span class="chip">${a.icon} ${t(a.name)} <span class="word">${wordHtml(a.tier)}</span></span>`).join('') +
      (more ? `<span class="chip">${t('+{n} more', { n: more })}</span>` : '');
  }

  openAwards() {
    const p = this.progress;
    $('awards-level').textContent = `${num(getRank(p).level)} / ${num(MAX_LEVEL)}`;
    $('awards-list').innerHTML = Object.entries(ACHIEVEMENTS)
      .map(([kind, a]) => {
        const tier = p.tiers[kind] || 0;
        const done = tier === WORD.length;
        const goal = a.goals[Math.min(tier, WORD.length - 1)];
        const value = Math.min(goal, p.stats[kind] || 0);
        return `<li><span class="m-icon">${a.icon}</span><div class="m-body">
          <div class="award-top"><b>${t(a.name)}</b><span class="word" role="img" aria-label="${tier} of ${WORD.length} letters">${wordHtml(tier)}</span></div>
          <div class="award-goal"><span>${a.text(goal)}</span><span>${num(value)} / ${num(goal)}</span></div>
          <div class="m-bar"><i style="width:${(value / goal) * 100}%"></i></div>
          <div class="award-next">${done ? t('PRESTIGE complete') : t('Next letter {c} · +{n} 🥟', { c: WORD[tier], n: letterReward(tier) })}</div>
        </div></li>`;
      })
      .join('');
    $('modal-awards').hidden = false;
    $('awards-list').scrollTop = 0;
  }

  openShop() {
    this._renderShop();
    $('modal-shop').hidden = false;
  }

  _renderShop() {
    const p = this.progress;
    $('shop-bank').textContent = num(p.bank);
    $('shop-grid').replaceChildren(
      ...SKINS.map((skin) => {
        const owned = p.owned.includes(skin.id);
        const equipped = p.skin === skin.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `skin-card${equipped ? ' selected' : ''}`;
        btn.disabled = !owned && p.bank < skin.price;
        const label = equipped ? t('Flying now') : owned ? t('Use this') : `🥟 ${num(skin.price)}`;
        btn.innerHTML = `<div class="skin-swatch" style="--a:${skin.primary};--b:${skin.accent};--c:${skin.trim}"></div>
          <div class="skin-name">${t(skin.name)}</div><div class="skin-status">${label}</div>`;
        btn.addEventListener('click', () => {
          if (!owned) {
            p.bank -= skin.price;
            p.owned.push(skin.id);
            this.sound.power();
          }
          p.skin = skin.id;
          saveProgress(p);
          this.world.setSkin(skin);
          this._renderShop();
          this._renderMenu();
        });
        return btn;
      })
    );
  }

  // ---------- Frame ----------

  // Screens refresh evenly but report slightly uneven times. Moving by the average, and paying back
  // any difference little by little, keeps the street gliding instead of trembling.
  _evenly(raw) {
    this.beatTime = Math.abs(raw - (this.beatTime || raw)) > 0.012 ? raw : (this.beatTime || raw) * 0.9 + raw * 0.1;
    this.owed = (this.owed || 0) + raw - this.beatTime;
    const back = clamp(this.owed * 0.1, -this.beatTime * 0.1, this.beatTime * 0.1);
    this.owed -= back;
    return this.beatTime + back;
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const raw = (now - this.last) / 1000;
    // Phones that cannot fill every screen refresh show every second one instead, evenly
    if (this.world.every > 1 && ++this.beat % this.world.every) return;
    this.last = now;
    if (this.state === 'playing') this.world.watchPace(raw);
    const dt = this._evenly(clamp(raw, 0, 0.05));
    this.moved = 0;

    if (this.state === 'playing' && this.countdown > 0) {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown / 0.6);
      if (n !== this.countShown) {
        this.countShown = n;
        this._hint(n > 0 ? num(n) : t('Go!'), 600);
        this.sound.tick(n <= 0);
      }
    } else if (this.state === 'playing') {
      const steps = Math.max(1, Math.ceil(dt / STEP));
      for (let i = 0; i < steps && this.state === 'playing'; i++) this._step(dt / steps);
      if (this.tutorial) this._coach();
      this.sound.music((this.speed - SPEED_START) / SPEED_GAIN);
    } else if (this.state === 'menu') {
      this.moved = 7 * dt;
    } else if (this.state === 'crashing') {
      this._stepRivals(dt);
      this.vy -= GRAVITY * dt;
      this.y = Math.max(0.35, this.y + this.vy * dt);
      this.crashLeft -= dt;
      if (this.crashLeft <= 0) {
        this.tries--;
        if (this.tries > 0) {
          this._respawn();
          this._popup(this.tries === 1 ? t('Last try!') : t('{n} tries left', { n: this.tries }), 'pop-red');
        } else this._gameOver();
      }
    } else if (this.state === 'over') {
      this.overFor += dt;
    }

    // Ten score updates a second read just as well, and leave phones more time to draw
    if (this.state === 'playing' && (!LIGHT || now - (this.hudAt || 0) > 100)) {
      this.hudAt = now;
      this._syncHud();
    }
    this.world.update(this.state === 'paused' ? 0 : dt, {
      moved: this.moved,
      dist: this.dist,
      speed: this.state === 'playing' ? this.speed : 0,
      zone: this.zone,
      x: this.x,
      y: this.y,
      vy: this.vy,
      lean: this.lean,
      ducking: this.duckLeft > 0,
      crashed: this.state === 'crashing',
      menu: this.state === 'menu',
      turbo: this.active.turbo > 0,
      magnet: this.active.magnet > 0,
      shield: this.active.shield > 0,
      safe: this.safe > 0,
      paused: this.state !== 'playing',
      obstacles: this.obstacles,
      momos: this.momos,
      power: this.power,
      rivals: this.rivals,
      letter: this.letter,
    });
  }

  // First run only: name the move just before each of the first three rows
  _coach() {
    const next = this.obstacles.find((o) => o.s > this.dist);
    if (!next || next === this.coached || next.s - this.dist > 24) return;
    if (next.type === 'low') this._hint(t('Swipe up or ↑ to jump'), 1500);
    if (next.type === 'high') this._hint(t('Swipe down or ↓ to duck'), 1500);
    this.coached = next;
    if (this.dist > 170) this.tutorial = false;
  }
}

const loading = window.gameLoading || (() => {});
const savedProgress = loadProgress();
await loadPhotos();
loading(0.2);
const world = new GameWorld($('game-canvas'), getSkin(savedProgress.skin));
await world.build((share) => loading(0.2 + share * 0.8));
new CarpetRush(world, savedProgress);
window.gameReady();
