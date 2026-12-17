const canvas = document.getElementById("gameCanvas");

const scoreValue = document.getElementById("scoreValue");
const coinValue = document.getElementById("coinValue");
const speedValue = document.getElementById("speedValue");
const muteButton = document.getElementById("muteButton");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const restartButton = document.getElementById("restartButton");

const LANE_COUNT = 3;
const ROAD_LENGTH = 600; // Simulation coordinates never depend on screen size.
const BASE_SPEED = 405; // simulation pixels per second
const MAX_SPEED_MULTIPLIER = 1.65;
const MAX_SPEED = BASE_SPEED * MAX_SPEED_MULTIPLIER;
const DOUBLE_BLOCK_RAMP_END = 35;
const PIXELS_PER_METER = 20;
const MAX_DELTA_SECONDS = 0.05;
const SPAWN_DELAY_SECONDS = 0.20;
const DOUBLE_BLOCK_START_SECONDS = 6;
const COIN_TRAIL_CHANCE = 0.50;
const JUMP_SPEED = 560; // pixels per second upward
const GRAVITY = 1500; // pixels per second squared downward
const SLIDE_DURATION_SECONDS = 0.6;
const STANDING_BODY_HEIGHT = 56;
const SLIDE_BODY_HEIGHT = 26;
const SLIDE_ROAD_HITBOX_HEIGHT = 36;
const COIN_SIZE = 22;
const COIN_SPACING = 44;
const COIN_TRAIL_MIN = 3;
const COIN_TRAIL_MAX = 4;
const SWIPE_THRESHOLD = 28; // minimum pixels before a drag counts as a swipe

const OBSTACLE_TYPES = {
  low: {
    type: "low",
    width: 72,
    height: 24,
    bottomZ: 0,
    topZ: 45,
    color: "#f97316",
    accentColor: "#fde047"
  },
  tall: {
    type: "tall",
    width: 60,
    height: 64,
    bottomZ: 0,
    topZ: Infinity,
    color: "#38bdf8",
    accentColor: "#0284c7"
  },
  overhead: {
    type: "overhead",
    width: 84,
    height: 28,
    bottomZ: 34,
    topZ: Infinity,
    color: "#a855f7",
    accentColor: "#fde047"
  }
};
const SINGLE_BLOCK_PATTERNS = [
  ["tall"],
  ["low"],
  ["overhead"]
];

const DOUBLE_BLOCK_PATTERNS = [
  ["tall", "tall"],
  ["tall", "low"],
  ["tall", "overhead"],
  ["low", "overhead"]
];

// Lane indices: 0 = left, 1 = middle, 2 = right
let currentLane = 1;
let lanePosition = 1, laneFrom = 1, laneTime = 0;

function changeLane(direction) {
  laneFrom = lanePosition;
  laneTime = 0;
  currentLane += direction;
}

function updateLane(dt) {
  laneTime += dt;
  const duration = .15 * Math.max(.45, Math.abs(currentLane - laneFrom));
  const t = Math.min(1, laneTime / duration);
  lanePosition = laneFrom + (currentLane - laneFrom) * t * t * (3 - 2 * t);
}
// Use the device clock. Local preview links work on loopback and LAN dev servers.
function localPreview(key) {
  const host = location.hostname;
  const dev = /^(localhost|\[::1\]|[a-z0-9.-]+\.local)$/.test(host) ||
    /^(127\.\d+|10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(host);
  return dev && new URLSearchParams(location.search).get(key);
}
function selectTimeOfDay() {
  const preview = localPreview("time");
  if (["morning", "day", "night"].includes(preview)) return preview;
  return "morning";
}

// Cubic Hermite segments share endpoint slopes (multiplier per second).
// The final tangent is flat so acceleration eases continuously into the cap.
const speedKeys = [
  [0, 1, .018],
  [15, 1.25, .014],
  [45, 1.52, .006],
  [90, MAX_SPEED_MULTIPLIER, 0]
];
const speedSegments = [];
let capDistance = 0;
for (let i = 1; i < speedKeys.length; i++) {
  const [start, a, slope] = speedKeys[i-1];
  const [end, target, nextSlope] = speedKeys[i];
  const duration = end - start;
  const b = slope * duration;
  const c = 3 * (target - a) - 2 * b - nextSlope * duration;
  const d = 2 * (a - target) + b + nextSlope * duration;
  speedSegments.push({ start, end, duration, offset: capDistance, a, b, c, d });
  capDistance += BASE_SPEED * duration * (a + b/2 + c/3 + d/4);
}
const capTime = speedKeys[speedKeys.length - 1][0];

function speedAt(seconds) {
  for (const {start,end,duration,a,b,c,d} of speedSegments) {
    if (seconds >= end) continue;
    const u = (seconds - start) / duration;
    return BASE_SPEED * (a + u * (b + u * (c + u * d)));
  }
  return MAX_SPEED;
}

// Exact integral of the same curve, including travel after 90 seconds.
function distanceAt(seconds) {
  for (const {start,end,duration,offset,a,b,c,d} of speedSegments) {
    if (seconds >= end) continue;
    const u = (seconds - start) / duration;
    return offset + BASE_SPEED * duration * u * (a + u * (b/2 + u * (c/3 + u*d/4)));
  }
  return capDistance + (seconds - capTime) * MAX_SPEED;
}

// Only needed at Daily row boundaries. Never use a frame's overshoot as
// the next row's seed position or difficulty time.
function secondsAtDistance(distance) {
  if (distance >= capDistance) return capTime + (distance - capDistance) / MAX_SPEED;
  let low = 0, high = capTime;
  for (let i = 0; i < 42; i++) {
    const mid = (low + high) / 2;
    if (distanceAt(mid) < distance) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

const stationDistance = distanceAt(25);
const previewSeconds = localPreview("start") === "station" ? 20 : 0;
let timeOfDay = selectTimeOfDay();
let ready = true;
let lastTimestamp = null;
let spawnTimer = 0;
let elapsedRunSeconds = previewSeconds;
let currentSpeed = speedAt(previewSeconds);
let distancePixels = distanceAt(previewSeconds);
let coinCount = 0;
const powers = ["Magnet", "Shield", "Double", "Board"];
function newRewards() {
  return {clock:0, chase:0, chaseCooldown:0, copLane:1, grace:0, revived:false,
    nextEvent:8, eventTime:0, eventCount:0,
    bonus:0, streak:0, combo:1, trainCount:0, row:0, nextPickup:4, powerIndex:0, Magnet:0, Shield:0, Double:0, Board:0,
    fever:0, notice:"", flash:0, dodge:null, pickup:null};
}
let rewards = newRewards();
function startPursuit() {
  rewards.chase = 7;
  rewards.chaseCooldown = 25;
  rewards.combo = 1;
  rewards.streak = 0;
  announce("POLICE CHASE!");
}
function updateAdventure(dt) {
  const r = rewards;
  r.clock += dt;
  r.copLane += (lanePosition-r.copLane)*(1-Math.exp(-dt*4));
  if (r.chase && r.chase <= dt) {
    announce("ESCAPED  +50");
    r.bonus += 50;
  }
  for (const key of ["chase","chaseCooldown","grace","eventTime"]) r[key]=Math.max(0,r[key]-dt);
  if (r.clock >= r.nextEvent) {
    // Cosmetic randomness must never change Daily obstacle generation.
    const roll = daily ? (Number(daily.date.replaceAll("-","")) + 17*r.eventCount)%31/31 : Math.random();
    const options = ["Monsoon","Gold rush","Kite parade"].filter(x=>x!==r.event);
    r.event = options[Math.floor(roll*options.length)];
    if (r.event==="Monsoon" && club.state.weather!=="Auto") r.event="Gold rush";
    r.eventTime = 7;
    r.nextEvent += 16+roll*5;
    r.eventCount++;
    announce(r.event==="Gold rush" ? "DOUBLE COINS!" : r.event.toUpperCase());
  }
  if (club.state.target && !r.beaten && runScore()>club.state.target) {
    r.beaten=true;
    announce("TARGET BEATEN!");
  }
}
function reviveRun() {
  if (!isGameOver || rewards.revived || !club.spend(50)) return;
  rewards.revived=true;
  rewards.grace=3;
  rewards.chase=0;
  rewards.chaseCooldown=20;
  rewards.streak=0;
  rewards.combo=1;
  isGameOver=false;
  if (activeRow.active) for (const item of activeRow.obstacles) item.hit=true;
  player.jumpHeight=player.jumpVelocity=player.slideTimer=0;
  player.isSliding=downKeyHeld=false;
  activeTouchId=null;
  currentLane=laneFrom=lanePosition=Math.round(lanePosition);
  muteButton.inert=false;
  gameOverOverlay.classList.add("hidden");
  document.getElementById("confetti").replaceChildren();
  lastTimestamp=null;
  ensureAudioContext();
  syncMusic();
  announce("BACK IN  ·  3s SAFE");
  render();
}

function multiplier() {
  return rewards.combo * (rewards.Double > 0 ? 2 : 1);
}
function runScore() {
  return Math.floor(distancePixels / PIXELS_PER_METER + rewards.bonus);
}
function announce(label) {
  rewards.notice = label;
  rewards.flash = 1.25;
}
function collectCoin() {
  const count = rewards.eventTime && rewards.event==="Gold rush" ? 2 : 1;
  coinCount+=count;
  club.earn("coins",count);
  playCoinSound();
  if (coinCount % 50 < count) {
    rewards.fever = 10;
    announce("FEVER  ·  10s");
  }
}
function placePickup() {
  rewards.row++;
  if (rewards.row < rewards.nextPickup || !activeRow.openLanes.length) return;
  rewards.nextPickup = rewards.row + 7;
  const n = rewards.powerIndex++;
  const lane = activeRow.openLanes[n % activeRow.openLanes.length];
  rewards.pickup = {lane, y:activeRow.y + activeRow.height + 120, kind:powers[n % powers.length]};
}
function updatePickup(distance) {
  const p = rewards.pickup;
  if (!p) return;
  p.y += distance;
  if (p.y >= player.y && p.y <= player.y+player.height && Math.round(lanePosition) === p.lane) {
    rewards[p.kind] = p.kind === "Shield" ? 1 : p.kind === "Board" ? 8 : 10;
    announce(({Double:"DOUBLE SCORE",Board:"HOVERBOARD",Magnet:"COIN MAGNET",Shield:"SHIELD"})[p.kind]);
    playCoinSound();
    rewards.pickup = null;
  } else if (p.y > ROAD_LENGTH) rewards.pickup = null;
}
function absorbHit() {
  if (rewards.fever > 0 || rewards.grace > 0) return true;
  if (!rewards.Board && !rewards.Shield) return false;
  if (rewards.Board) rewards.Board = 0;
  else rewards.Shield = 0;
  rewards.streak = 0;
  rewards.combo = 1;
  announce("SAVED!");
  return true;
}
function finishRow() {
  if (activeRow.obstacles.some(item => item.hit)) return;
  const clear = activeRow.obstacles.find(item => item.cleared);
  if (clear) {
    club.earn("clears");
    rewards.streak++;
    rewards.combo = [1,1,2,3,5][Math.min(4,rewards.streak)];
    const points = 25 * multiplier();
    rewards.bonus += points;
    announce((clear.type === "low" ? "JUMP" : "SLIDE") + "  +" + points);
  } else if (activeRow.obstacles.some(item => item.type !== "tall")) {
    rewards.streak = 0;
    rewards.combo = 1;
  }
  if (activeRow.obstacles.includes(rewards.dodge)) {
    club.earn("dodge");
    const points = 50 * multiplier();
    rewards.bonus += points;
    announce("NEAR MISS  +" + points);
  }
}

let lastDisplayedScore = -1;
let lastDisplayedCoins = -1;
let lastDisplayedSpeed = "";
let downKeyHeld = false;
let activeTouchId = null;
let touchStartX = 0;
let touchStartY = 0;
let swipeTriggered = false;
let isMuted = false;
let music, playLoop;
function syncMusic() {
  if (isMuted || document.hidden || isGameOver || ready) {
    music?.stop();
    music = null;
  } else if (audioContext && effects && !music) {
    playLoop ??= folkLoop(audioContext, effects.master);
    music = playLoop();
  }
}
let audioContext = null;
let effects = null;
let plantedFoot = 0;
let isGameOver = false;
let coins = [];

const player = {
  width: 56,
  height: 56,
  y: ROAD_LENGTH - 96,
  jumpHeight: 0,
  jumpVelocity: 0,
  isSliding: false,
  slideDuration: SLIDE_DURATION_SECONDS,
  slideTimer: 0,
  color: "#e85d75"
};

const activeRow = {
  lead: 0,
  active: false,
  y: 0,
  height: 0,
  openLanes: [0, 1, 2],
  obstacles: []
};

const dailyButton = document.getElementById("dailyButton");
const dailyDate = document.getElementById("dailyDate");
let daily = null;

function localDay() {
  const override = localPreview("dailyDate");
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
    const check = new Date(override + "T00:00:00Z");
    if (Number.isFinite(check.getTime()) && check.toISOString().startsWith(override)) return override;
  }
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  return [now.getFullYear(), pad(now.getMonth()+1), pad(now.getDate())].join("-");
}

function newDaily() {
  const date = localDay();
  return { date, seed: Number(date.replaceAll("-", "")), rowStart: 0 };
}

// Mulberry32. Only layout decisions advance this sequence.
function layoutRandom() {
  if (!daily) return Math.random();
  daily.seed = (daily.seed + 0x6D2B79F5) >>> 0;
  let n = daily.seed;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

// Integrate the speed curve over the row cooldown at the
// exact row boundary. A late frame must never shift the next spawn.
function nextDailyStart(end) {
  return distanceAt(secondsAtDistance(end) + SPAWN_DELAY_SECONDS);
}

/**
 * Returns a shuffled copy of the lane indices [0, 1, 2].
 */
function getShuffledLanes() {
  const lanes = [0, 1, 2];
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(layoutRandom() * (i + 1));
    const temp = lanes[i];
    lanes[i] = lanes[j];
    lanes[j] = temp;
  }
  return lanes;
}

/**
 * Picks a row pattern based on current difficulty: 1 blocked lane early, adding 2 blocked lanes later.
 */
function pickRowPattern(seconds) {
  if (seconds < DOUBLE_BLOCK_START_SECONDS) {
    return SINGLE_BLOCK_PATTERNS[Math.floor(layoutRandom() * SINGLE_BLOCK_PATTERNS.length)];
  }

  const rampProgress = Math.min(
    (seconds - DOUBLE_BLOCK_START_SECONDS) / (DOUBLE_BLOCK_RAMP_END - DOUBLE_BLOCK_START_SECONDS),
    1
  );
  const doubleBlockChance = 0.60 + 0.32 * rampProgress;

  if (layoutRandom() < doubleBlockChance) {
    return DOUBLE_BLOCK_PATTERNS[Math.floor(layoutRandom() * DOUBLE_BLOCK_PATTERNS.length)];
  }

  return SINGLE_BLOCK_PATTERNS[Math.floor(layoutRandom() * SINGLE_BLOCK_PATTERNS.length)];
}

/**
 * Spawns an occasional trail of 3-5 coins in one of the open lanes to hint at a safe route.
 */
function spawnCoinTrail(openLanes, lead = 0) {
  if (openLanes.length === 0 || layoutRandom() >= COIN_TRAIL_CHANCE) {
    return;
  }

  const lane = openLanes[Math.floor(layoutRandom() * openLanes.length)];
  const count = COIN_TRAIL_MIN + Math.floor(layoutRandom() * (COIN_TRAIL_MAX - COIN_TRAIL_MIN + 1));

  for (let i = 0; i < count; i++) {
    coins.push({
      lane,
      y: -lead - COIN_SIZE - i * COIN_SPACING
    });
  }
}

// Rails, trains and barriers share the same inverse-depth scale.
const ROAD_SPAWN_DEPTH = 1 / .181;
const DEPTH_PER_UNIT = (ROAD_SPAWN_DEPTH - 1 / .446) / (player.y + player.height / 2);
const departingTrains = [];
const ONCOMING_RATE = 1.26;

// Reuse the same deck geometry every 300 metres. Retire each ramp
// only after its downhill end has passed behind the camera.
const RAMP_PERIOD = 300 * PIXELS_PER_METER;
function rampAt(distance) {
  const offset = Math.max(0, Math.floor((distance - 3120) / RAMP_PERIOD) + 1) * RAMP_PERIOD;
  return {
    lane: 2, start: offset + 1300, nose: offset + 1620,
    tail: offset + 2100, end: offset + 2720,
    riding: false, level: 0, collected: 0,
    trail: [1680,1770,1860,1950,2040].map(position => position + offset)
  };
}
let rooftop = rampAt(distancePixels);
// Preserve a clear ground approach and landing even at the speed cap.
const RAMP_ENTRANCE_BUFFER = Math.ceil(MAX_SPEED * 1.1);
const RAMP_EXIT_BUFFER = Math.ceil(MAX_SPEED * 1.1);
const APPROACH_SECONDS = 2.25;
function approachTime(seconds) {
  return APPROACH_SECONDS - 1.0 * Math.min(1, seconds / 55);
}

/**
 * Returns the world-distance span reserved for the ramp, parked train roof, and landing exit.
 */
function getRooftopReservation() {
  return {
    lane: rooftop.lane,
    start: rooftop.start - RAMP_ENTRANCE_BUFFER,
    end: rooftop.end + RAMP_EXIT_BUFFER
  };
}

/**
 * Computes the world-distance interval an obstacle occupies from spawn/approach through road exit.
 */
function getObstaclePathInterval(spawnDistance, obstacleTop, height) {
  const obstacleBottom = obstacleTop + height;
  return {
    start: Math.min(spawnDistance, spawnDistance + (player.y - obstacleBottom)),
    end: Math.max(
      spawnDistance + (ROAD_LENGTH - obstacleTop),
      spawnDistance + (player.y + player.height - obstacleTop)
    )
  };
}

/**
 * Returns true if placing an obstacle in the given lane overlaps the reserved rooftop section.
 */
function isLaneReservedAt(lane, spawnDistance, obstacleTop, height) {
  const reservation = getRooftopReservation();
  if (lane !== reservation.lane) {
    return false;
  }

  const interval = getObstaclePathInterval(spawnDistance, obstacleTop, height);
  return interval.start < reservation.end && interval.end > reservation.start;
}

/**
 * Checks whether a moving train can spawn without conflicting with the reserved rooftop route.
 */
function canSpawnMovingTrain(lane, spawnDistance = distancePixels, obstacleTop = -OBSTACLE_TYPES.tall.height) {
  return !isLaneReservedAt(lane, spawnDistance, obstacleTop, OBSTACLE_TYPES.tall.height);
}

/**
 * Attempts to spawn a moving train in a specific lane, rejecting any conflict with the reserved route.
 */
function trySpawnMovingTrain(lane, spawnDistance = distancePixels, obstacleTop = -OBSTACLE_TYPES.tall.height) {
  if (!canSpawnMovingTrain(lane, spawnDistance, obstacleTop)) {
    return false;
  }

  const template = OBSTACLE_TYPES.tall;
  activeRow.obstacles = [{
    lane,
    oncoming: true,
    type: template.type,
    width: template.width,
    height: template.height,
    bottomZ: template.bottomZ,
    topZ: template.topZ,
    color: template.color,
    accentColor: template.accentColor
  }];
  activeRow.openLanes = [0, 1, 2].filter((candidate) =>
    candidate !== lane && !isLaneReservedAt(candidate, spawnDistance, obstacleTop, template.height)
  );
  activeRow.height = template.height;
  activeRow.lead = 0;
  activeRow.y = obstacleTop;
  activeRow.active = true;
  spawnTimer = 0;
  return true;
}
function roofLift() {
  // Fit the deck below the existing camera even on wide displays.
  const slope = Math.min(1.45, innerWidth/innerHeight*1.32);
  return Math.min(.51, 3.94*slope/(3.95*1.5)) * .446*900*56/178;
}
function updateRoof(next) {
  if (next >= rooftop.end + 400) rooftop = rampAt(next);
  const r = rooftop;
  if (distancePixels < r.start && next >= r.start && currentLane === r.lane) {
    r.riding = true;
  }
  if (!r.riding) return;
  r.level = Math.max(0, Math.min(1, (next-r.start)/(r.nose-r.start),
    (r.end-next)/(r.end-r.tail)));
  if (next >= r.end) r.riding = false;
  if (r.level === 1 && r.collected < r.trail.length && next >= r.trail[r.collected]) {
    r.collected++;
    collectCoin();
  }
}

function getRowObstacleTopY(item) {
  // A fixed rail position advances only by the distance the runner covers.
  const front = activeRow.y + activeRow.height;
  // Start oncoming trains farther back, then close the gap continuously.
  const offset = item.oncoming ? (ONCOMING_RATE - 1) * (front + activeRow.lead) - .1 * (player.y + activeRow.lead) : 0;
  return front + offset - item.height;
}

/**
 * Spawns a new obstacle row, reserving the rooftop route and keeping at least 1 ground lane open.
 */
function spawnRow(spawnDistance = distancePixels) {
  const seconds = daily ? secondsAtDistance(spawnDistance) : elapsedRunSeconds;
  // Increase spacing only when the existing approach is too short. Leave
  // the collision zone untouched and move the coin trail back with its row.
  const approach = approachTime(seconds);
  const lead = Math.max(0, Math.ceil(speedAt(seconds + approach) * approach - player.y));
  const maxTemplateHeight = OBSTACLE_TYPES.tall.height;
  const eligibleLanes = getShuffledLanes().filter(
    (lane) => !isLaneReservedAt(lane, spawnDistance, -maxTemplateHeight - lead, maxTemplateHeight)
  );

  // Build challenges from the row number, never the player's position.
  // Leave the ramp free and give both ground lanes a valid move on skill rows.
  const row = rewards.row + 1;
  const skillRow = seconds >= 10 && row % (seconds >= 36 ? 3 : 4) === 0;
  let pattern = pickRowPattern(seconds);
  if (skillRow) {
    const jumpFirst = layoutRandom() < .5;
    pattern = jumpFirst ? ["low", "overhead"] : ["overhead", "low"];
    if (eligibleLanes.length === 3) pattern.push("tall");
  } else {
    if (row === 2) {
      // Teach the first dodge before any protective pickup appears.
      eligibleLanes.sort((a,b) => Number(b === 1) - Number(a === 1));
      pattern = ["low"];
    } else if (pattern.length >= eligibleLanes.length) {
      pattern = [pattern[0]];
    }
    // Avoid repeating a single safe lane on consecutive double blocks.
    if (pattern.length === eligibleLanes.length-1 && activeRow.openLanes.length === 1 &&
        eligibleLanes[pattern.length] === activeRow.openLanes[0] && row !== 2) {
      [eligibleLanes[0],eligibleLanes[pattern.length]] = [eligibleLanes[pattern.length],eligibleLanes[0]];
    }
  }

  const blockedLanes = eligibleLanes.slice(0, pattern.length);
  const openLanes = eligibleLanes.slice(pattern.length);

  let maxHeight = 0;
  const rowObstacles = pattern.map((typeKey, index) => {
    const template = OBSTACLE_TYPES[typeKey];
    maxHeight = Math.max(maxHeight, template.height);
    return {
      lane: blockedLanes[index],
      oncoming: typeKey === "tall" && ++rewards.trainCount % 2 === 1,
      type: template.type,
      width: template.width,
      height: template.height,
      bottomZ: template.bottomZ,
      topZ: template.topZ,
      color: template.color,
      accentColor: template.accentColor
    };
  });

  activeRow.obstacles = rowObstacles;
  activeRow.openLanes = openLanes;
  activeRow.height = maxHeight;
  activeRow.lead = lead;
  activeRow.y = -maxHeight - lead;
  activeRow.active = true;
  spawnTimer = 0;

  placePickup();
  spawnCoinTrail(openLanes, lead);
}

/**
 * Returns true when the player is resting on the ground.
 */
function isGrounded() {
  return player.jumpHeight === 0 && player.jumpVelocity === 0;
}

/**
 * Returns the player's current collision hitbox along the road and vertical height.
 */
function getPlayerHitbox() {
  if (player.isSliding) {
    return {
      topY: player.y + (player.height - SLIDE_ROAD_HITBOX_HEIGHT),
      bottomY: player.y + player.height,
      bottomZ: 0,
      topZ: SLIDE_BODY_HEIGHT
    };
  }

  return {
    topY: player.y,
    bottomY: player.y + player.height,
    bottomZ: player.jumpHeight,
    topZ: player.jumpHeight + STANDING_BODY_HEIGHT
  };
}

/**
 * Checks whether the player hitbox collides with any obstacle in the active row.
 */
function isColliding() {
  if (!activeRow.active) {
    return false;
  }

  const hitbox = getPlayerHitbox();

  for (const item of activeRow.obstacles) {
    if (Math.round(lanePosition) !== item.lane) {
      continue;
    }

    const obstacleTop = getRowObstacleTopY(item);
    const obstacleBottom = obstacleTop + item.height;
    const overlapsRoad = obstacleTop < hitbox.bottomY && obstacleBottom > hitbox.topY;

    if (!overlapsRoad || item.hit) continue;
    if (hitbox.topZ > item.bottomZ && hitbox.bottomZ < item.topZ) {
      if (!absorbHit()) {
        if (item.type==="tall" || rewards.chaseCooldown>0) return true;
        startPursuit();
      }
      item.hit = true;
    } else if (obstacleTop <= player.y + player.height/2 && obstacleBottom >= player.y + player.height/2) {
      item.cleared = true;
    }
  }

  return false;
}

const sessionBests = new Map();

function readBest(bestKey) {
  const sessionBest = sessionBests.get(bestKey) ?? null;
  try {
    const saved = localStorage.getItem(bestKey);
    if (saved !== null && /^\d+$/.test(saved) && Number.isSafeInteger(Number(saved))) {
      return Math.max(sessionBest ?? 0, Number(saved));
    }
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return sessionBest;
}

function triggerGameOver() {
  if (isGameOver || ready) return;
  isGameOver = true;
  document.getElementById("revive").hidden=rewards.revived || club.state.wallet<50;
  document.getElementById("resultTitle").textContent=rewards.chase?"Caught!":"Game Over";
  syncMusic();
  const score = runScore();
  const bestKey = daily ? "jaipurDash.daily." + daily.date : "jaipurDash.bestScore";
  const previous = readBest(bestKey);
  const sessionBest = Math.max(previous ?? 0, score);
  sessionBests.set(bestKey, sessionBest);
  dailyDate.hidden = !daily;
  dailyDate.textContent = daily ? "Daily Run · " + daily.date : "";
  document.getElementById("bestLabel").textContent = daily ? "Daily best" : "Best score";
  if (previous === null || score > previous) {
    try {
      localStorage.setItem(bestKey, String(score));
    } catch {
      // Keep the record available during this session.
    }
  }

  document.getElementById("finalScore").textContent = score;
  document.getElementById("runCoins").textContent = coinCount;
  document.getElementById("bestScore").textContent = sessionBest;
  const message = document.getElementById("resultMessage");
  const record = previous !== null && score > previous;
  let note = "";
  club.finish(score,record);
  if (record) {
    note = "New Personal Best";
  } else if (previous !== null) {
    const gap = previous - score;
    if (gap === 0) note = "Personal best matched";
    else if (gap * 10 <= previous) note = gap + (gap === 1 ? " point" : " points") + " short of your best";
  }
  if (club.state.target) {
    const result=score>club.state.target?"Challenge won!":"Beat "+club.state.target+" · "+(club.state.target-score+1)+" to go";
    note=[note,result].filter(Boolean).join(" · ");
  }
  message.textContent = note;
  message.hidden = !note;
  message.classList.toggle("record", record);
  muteButton.inert = true;
  gameOverOverlay.classList.remove("hidden");
  restartButton.focus({ preventScroll: true });
}

/**
 * Lazily initializes and resumes the Web Audio context when permitted by the browser.
 */
function ensureAudioContext() {
  if (isMuted) {
    return null;
  }

  try {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      audioContext = new AudioCtx();
      effects = new DashEffects(audioContext);
    }

    if (audioContext.state === "suspended") {
      const resumePromise = audioContext.resume();
      if (resumePromise && typeof resumePromise.catch === "function") {
        resumePromise.catch(() => {});
      }
    }

    return audioContext;
  } catch (_) {
    return null;
  }
}

/**
 * Plays a short coin pickup chime via Web Audio API, failing safely if audio is blocked.
 */
function playCoinSound() {
  if (isMuted) {
    return;
  }

  try {
    const ctxAudio = ensureAudioContext();
    if (!ctxAudio || ctxAudio.state === "closed") {
      return;
    }

    const now = ctxAudio.currentTime;
    const oscillator = ctxAudio.createOscillator();
    const gainNode = ctxAudio.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, now);
    oscillator.frequency.exponentialRampToValueAtTime(1320, now + 0.08);

    gainNode.gain.setValueAtTime(0.12, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    oscillator.connect(gainNode);
    gainNode.connect(effects.master);

    oscillator.start(now);
    oscillator.stop(now + 0.12);
  } catch (_) {
    // Ignore blocked or unavailable Web Audio contexts so gameplay continues smoothly.
  }
}

/**
 * Toggles sound mute state and updates the HUD button.
 */
function toggleMute() {
  isMuted = !isMuted;
  effects?.silence(isMuted);
  muteButton.textContent = isMuted ? "Sound: Muted" : "Sound: On";
  muteButton.setAttribute("aria-pressed", String(isMuted));
  muteButton.blur();
  syncMusic();

  if (!isMuted) {
    ensureAudioContext();
  }
}

/**
 * Updates the distance score, coin counter, and speed multiplier in the top HUD.
 */
function updateHud() {
  const score = runScore();
  if (score !== lastDisplayedScore) {
    lastDisplayedScore = score;
    scoreValue.textContent = String(score);
  }

  if (coinCount !== lastDisplayedCoins) {
    lastDisplayedCoins = coinCount;
    coinValue.textContent = String(coinCount);
  }

  const speedMultiplier = (currentSpeed / BASE_SPEED).toFixed(2).replace(/(\.\d)0$/, "$1");
  if (speedMultiplier !== lastDisplayedSpeed) {
    lastDisplayedSpeed = speedMultiplier;
    speedValue.textContent = speedMultiplier;
  }
}

/**
 * Resets the player, road, speed, distance, coins, spawn timer, and obstacle for a fresh run.
 */
function resetGame() {
  if (!isGameOver) return;
  isGameOver = false;
  document.getElementById("confetti").replaceChildren();
  syncMusic();
  muteButton.inert = false;
  ensureAudioContext();
  effects?.reset();
  plantedFoot = 0;
  timeOfDay = selectTimeOfDay();
  departingTrains.length = 0;
  currentLane = lanePosition = laneFrom = 1;
  spawnTimer = 0;
  elapsedRunSeconds = daily ? 0 : previewSeconds;
  currentSpeed = speedAt(elapsedRunSeconds);
  distancePixels = distanceAt(elapsedRunSeconds);
  rooftop = rampAt(distancePixels);
  coinCount = 0;
  rewards = newRewards();
  coins = [];
  player.jumpHeight = 0;
  player.jumpVelocity = 0;
  player.isSliding = false;
  player.slideTimer = 0;
  downKeyHeld = false;
  activeTouchId = null;
  touchStartX = touchStartY = 0;
  swipeTriggered = false;
  if (daily) {
    daily = newDaily();
    openingRow();
    placePickup();
    spawnCoinTrail(activeRow.openLanes, activeRow.lead);
  } else {
    spawnRow();
  }
  lastTimestamp = null;
  updateHud();
  gameOverOverlay.classList.add("hidden");
  restartButton.blur();
}

/**
 * Counts down the active ground slide and restores standing height when finished.
 */
function updateSlide(deltaSeconds) {
  if (!player.isSliding) {
    return;
  }

  player.slideTimer -= deltaSeconds;
  if (player.slideTimer <= 0) {
    player.isSliding = false;
    player.slideTimer = 0;
  }
}

/**
 * Updates vertical jump height using upward velocity and gravity.
 */
function updateJump(deltaSeconds) {
  if (isGrounded()) {
    return;
  }

  const previousVelocity = player.jumpVelocity;
  player.jumpVelocity -= GRAVITY * deltaSeconds;
  player.jumpHeight += ((previousVelocity + player.jumpVelocity) / 2) * deltaSeconds;

  if (player.jumpHeight <= 0) {
    player.jumpHeight = 0;
    player.jumpVelocity = 0;
  }
}

function updateSpeed(deltaSeconds) {
  const previous = elapsedRunSeconds;
  elapsedRunSeconds += deltaSeconds;
  currentSpeed = speedAt(elapsedRunSeconds);
  return previous >= capTime ? MAX_SPEED * deltaSeconds :
    distanceAt(elapsedRunSeconds) - distanceAt(previous);
}

/**
 * Moves coins at the current run speed and collects any overlapping the player's hitbox.
 */
function updateCoins(frameDistance) {
  const hitbox = getPlayerHitbox();
  const remainingCoins = [];

  for (const coin of coins) {
    coin.y += frameDistance;

    const coinTop = coin.y;
    const coinBottom = coin.y + COIN_SIZE;
    const overlapsPlayer =
      (rewards.Magnet || coin.lane === Math.round(lanePosition)) &&
      coinTop < hitbox.bottomY &&
      coinBottom > hitbox.topY;

    if (overlapsPlayer) {
      collectCoin();
      continue;
    }

    if (coin.y <= ROAD_LENGTH) {
      remainingCoins.push(coin);
    }
  }

  coins = remainingCoins;
}

/**
 * Advances speed, slide, jump, distance, road markings, obstacle, coins, and spawn timer.
 */
function update(deltaSeconds) {
  for (const key of ["Magnet","Double","Board","flash"]) rewards[key] = Math.max(0,rewards[key]-deltaSeconds);
  const boosted = Math.min(deltaSeconds, rewards.fever);
  const frameDistance = updateSpeed(deltaSeconds + boosted*.4);
  if (boosted) currentSpeed *= 1.4;
  rewards.bonus += frameDistance / PIXELS_PER_METER * (multiplier()-1);
  const priorLane = Math.round(lanePosition);
  updateLane(deltaSeconds);
  updateAdventure(deltaSeconds);
  updateSlide(deltaSeconds);
  updateJump(deltaSeconds);

  const priorFever = rewards.fever;
  updatePickup(frameDistance);
  updateRoof(distancePixels + frameDistance);
  // Keep the trailing edge moving after the row releases its spawn slot.
  // Once it crosses the camera plane every vertex is behind the viewer.
  for (let i = departingTrains.length - 1; i >= 0; i--) {
    const pass = departingTrains[i];
    pass.tail += frameDistance * (pass.item.oncoming ? ONCOMING_RATE : 1);
    if (pass.tail * DEPTH_PER_UNIT >= ROAD_SPAWN_DEPTH) departingTrains.splice(i, 1);
  }

  if (activeRow.active) {
    activeRow.y += frameDistance;

    if (priorLane !== Math.round(lanePosition)) {
      const train = activeRow.obstacles.find(o => o.type === "tall" && o.lane === priorLane);
      if (train) {
        const gap = player.y - getRowObstacleTopY(train) - train.height;
        const rate = train.oncoming ? ONCOMING_RATE : 1;
        if (gap >= -frameDistance*rate && gap <= currentSpeed*rate*.25) rewards.dodge = train;
      }
    }
    if (isColliding()) {
      triggerGameOver();
      return;
    }

    if (activeRow.y > ROAD_LENGTH) {
      finishRow();
      for (const item of activeRow.obstacles) {
        if (item.type === "tall" && !item.hit) departingTrains.push({item, tail: getRowObstacleTopY(item)});
      }
      activeRow.active = false;
      activeRow.obstacles = [];
      spawnTimer = SPAWN_DELAY_SECONDS;
      if (daily) {
        const end = daily.rowStart + ROAD_LENGTH + activeRow.height + activeRow.lead;
        daily.rowStart = nextDailyStart(end);
      }
    }
  } else if (!daily) {
    spawnTimer -= deltaSeconds;
    if (spawnTimer <= 0) {
      spawnRow();
    }
  }

  updateCoins(frameDistance);
  if (rewards.fever === priorFever) rewards.fever -= boosted;
  const before = Math.floor(distancePixels / PIXELS_PER_METER);
  distancePixels += frameDistance;
  const metres = Math.floor(distancePixels / PIXELS_PER_METER) - before;
  if (metres) club.earn("metres", metres);
  if (daily && !activeRow.active && distancePixels >= daily.rowStart) {
    const first = coins.length;
    spawnRow(daily.rowStart);
    const overshoot = distancePixels - daily.rowStart;
    activeRow.y += overshoot;
    if (rewards.pickup) rewards.pickup.y += overshoot;
    for (let i = first; i < coins.length; i++) coins[i].y += overshoot;
  }
}

const startButton = document.getElementById("startButton");
const startLogo = document.getElementById("startLogo");
let startPending = false;
async function startRun(useDaily = false) {
  if (!ready || startPending) return;
  startPending = true;
  // Unlock audio inside the original gesture, even on a slow connection.
  ensureAudioContext();
  try {
    await window.runnerReady;
  } finally {
    startPending = false;
  }
  if (useDaily) {
    daily = newDaily();
    elapsedRunSeconds = distancePixels = 0;
    rooftop = rampAt(0);
    openingRow();
    currentSpeed = BASE_SPEED;
  }
  document.getElementById("weather").hidden=true;
  document.getElementById("festival").hidden=true;
  document.getElementById("homeClub").hidden = true;
  dailyButton.hidden = true;
  timeOfDay = selectTimeOfDay();
  ready = false;
  syncMusic();
  startButton.hidden = true;
  startLogo.hidden = true;
  muteButton.hidden = false;
  placePickup();
  spawnCoinTrail(activeRow.openLanes, activeRow.lead);
  lastTimestamp = null;
}

function render() {
  updateHud();
  return window.drawJaipur({
    timeOfDay, ready, stationDistance, distancePixels, elapsedRunSeconds, coinCount, currentLane, lanePosition, player, coins, activeRow,
    rooftop, roofLift: roofLift(), getRowObstacleTopY, departingTrains, travel: DEPTH_PER_UNIT, spawnDepth: ROAD_SPAWN_DEPTH,
    rewards, coinSize: COIN_SIZE, score: lastDisplayedScore
  });
}

/**
 * Moves the player one lane to the left if not already at the left boundary.
 */
function moveLeft() {
  if (isGameOver || currentLane <= 0) {
    return;
  }
  if (rooftop.riding) {
    // Preserve the foot position when stepping off, then use ordinary gravity.
    player.jumpHeight += rooftop.level * roofLift();
    rooftop.level = 0;
    rooftop.riding = false;
  }
  changeLane(-1);
}

/**
 * Moves the player one lane to the right if not already at the right boundary.
 */
function moveRight() {
  if (isGameOver || currentLane >= LANE_COUNT - 1) {
    return;
  }
  // Closed ramp sides: only the marked toe admits a ground runner.
  if (currentLane + 1 === rooftop.lane &&
      distancePixels >= rooftop.start && distancePixels < rooftop.end) {
    // Resolve side contact before moving the runner inside the carriage.
    if (distancePixels + player.height/2 > rooftop.nose &&
        distancePixels - player.height/2 < rooftop.tail) {
      if (absorbHit()) return;
      effects?.reset();
      triggerGameOver();
    }
    return;
  }
  changeLane(1);
}

/**
 * Starts a single jump if the player is grounded, cancelling any active slide.
 */
function triggerJump() {
  if (isGameOver || !isGrounded()) {
    return;
  }
  player.isSliding = false;
  player.slideTimer = 0;
  effects?.stopContacts();
  player.jumpVelocity = JUMP_SPEED;
}

/**
 * Starts a single ground slide if the player is grounded and not already sliding.
 */
function triggerSlide() {
  if (isGameOver || !isGrounded() || player.isSliding) {
    return;
  }
  player.isSliding = true;
  player.slideTimer = SLIDE_DURATION_SECONDS;
}

/**
 * Handles keyboard lane switching, jumping, and sliding using shared movement rules.
 */
function handleKeyDown(event) {
  if (document.getElementById("club").open || event.target.closest?.("[data-club],#weather,#festival,#challenge,#shareText,#revive")) return;
  if (isGameOver && event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat) resetGame();
    return;
  }
  if (ready) {
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "Enter" || event.code === "Space" || event.key === " ") {
      event.preventDefault();
      startRun(event.target === dailyButton);
    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      startRun();
    }
    return;
  }
  if (isGameOver || event.repeat) {
    return;
  }

  ensureAudioContext();

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    moveLeft();
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    moveRight();
  } else if (event.code === "Space" || event.key === " " || event.key === "ArrowUp") {
    event.preventDefault();
    triggerJump();
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    if (downKeyHeld) {
      return;
    }
    downKeyHeld = true;
    triggerSlide();
  }
}

/**
 * Clears the held-down flag when Down Arrow is released.
 */
function handleKeyUp(event) {
  if (event.key === "ArrowDown") {
    downKeyHeld = false;
  }
}

/**
 * Finds the tracked touch object inside a TouchList by identifier.
 */
function findTrackedTouch(touchList) {
  for (let i = 0; i < touchList.length; i++) {
    if (touchList[i].identifier === activeTouchId) {
      return touchList[i];
    }
  }
  return null;
}

/**
 * Triggers at most one movement action once a drag passes SWIPE_THRESHOLD along its dominant axis.
 */
function processSwipe(dx, dy) {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (Math.max(absX, absY) < SWIPE_THRESHOLD) {
    return;
  }

  swipeTriggered = true;

  if (absX >= absY) {
    if (dx > 0) {
      moveRight();
    } else {
      moveLeft();
    }
  } else if (dy > 0) {
    triggerSlide();
  } else {
    triggerJump();
  }
}

/**
 * Starts tracking a single touch gesture inside the play area and prevents play-area scroll.
 */
function handleTouchStart(event) {
  if (ready) return;
  event.preventDefault();
  ensureAudioContext();

  if (activeTouchId !== null || event.changedTouches.length === 0) {
    return;
  }

  const touch = event.changedTouches[0];
  activeTouchId = touch.identifier;
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  swipeTriggered = false;
}

/**
 * Prevents play-area scrolling during drag and fires one swipe action when threshold is crossed.
 */
function handleTouchMove(event) {
  event.preventDefault();

  if (isGameOver || swipeTriggered || activeTouchId === null) {
    return;
  }

  const touch = findTrackedTouch(event.changedTouches);
  if (!touch) {
    return;
  }

  processSwipe(touch.clientX - touchStartX, touch.clientY - touchStartY);
}

/**
 * Finishes the tracked touch gesture, checking quick flicks if not already triggered.
 */
function handleTouchEnd(event) {
  event.preventDefault();

  if (activeTouchId === null) {
    return;
  }

  const touch = findTrackedTouch(event.changedTouches);
  if (!touch) {
    return;
  }

  if (!isGameOver && !swipeTriggered) {
    processSwipe(touch.clientX - touchStartX, touch.clientY - touchStartY);
  }

  activeTouchId = null;
  swipeTriggered = false;
}

/**
 * Resets touch tracking if the gesture is cancelled by the browser.
 */
function handleTouchCancel(event) {
  if (activeTouchId === null) {
    return;
  }

  if (findTrackedTouch(event.changedTouches)) {
    activeTouchId = null;
    swipeTriggered = false;
  }
}

/**
 * Resets the frame timer when leaving the tab so returning never causes a time jump.
 */
function handleVisibilityChange() {
  syncMusic();
  effects?.silence(document.hidden || isMuted);
  lastTimestamp = null;
  if (document.hidden) {
    downKeyHeld = false;
    activeTouchId = null;
    swipeTriggered = false;
  }
}

/**
 * Main animation loop driven by requestAnimationFrame and elapsed time.
 */
function gameLoop(timestamp) {
  // A transient drawing or audio error must not break the frame chain.
  requestAnimationFrame(gameLoop);
  if (lastTimestamp === null) {
    lastTimestamp = timestamp;
  }

  const rawDeltaSeconds = (timestamp - lastTimestamp) / 1000;
  const deltaSeconds = Math.min(Math.max(rawDeltaSeconds, 0), MAX_DELTA_SECONDS);
  lastTimestamp = timestamp;

  if (!ready && !isGameOver && !document.hidden) {
    const wasAirborne = player.jumpHeight > 0 || player.jumpVelocity !== 0;
    // Keep short frames responsive and sample collisions during longer frames.
    const steps = Math.max(1, Math.ceil(deltaSeconds * 120 - 1e-6));
    for (let i = 0; i < steps && !isGameOver; i++) update(deltaSeconds / steps);
    const foot = render();
    if (isGameOver) {
      effects?.reset();
    } else if (effects && !isMuted && !document.hidden) {
      if (wasAirborne && isGrounded()) effects.contact(0, true);
      else if (foot && foot !== plantedFoot && isGrounded() && !player.isSliding) effects.contact(foot, false);
      effects.updateTrains(activeRow, departingTrains, getRowObstacleTopY,
        currentLane, player.y + player.height / 2, currentSpeed, DEPTH_PER_UNIT);
    }
    plantedFoot = foot;
  }
}

// The visible ready-screen train is the first obstacle, on the extended approach.
function openingRow() {
  const lead = Math.ceil(speedAt(elapsedRunSeconds + APPROACH_SECONDS) * APPROACH_SECONDS - player.y);
  const top = -OBSTACLE_TYPES.tall.height - lead;
  const preferredLane = canSpawnMovingTrain(2, distancePixels, top) ? 2 : 0;
  Object.assign(activeRow, {
    active: true, lead, height: OBSTACLE_TYPES.tall.height, y: top,
    openLanes: [0, 1, 2].filter((lane) => lane !== preferredLane && !isLaneReservedAt(lane, distancePixels, top, OBSTACLE_TYPES.tall.height)),
    obstacles: [{ ...OBSTACLE_TYPES.tall, lane: preferredLane }]
  });
}
openingRow();
dailyButton.hidden = false;
dailyButton.addEventListener("click", () => startRun(true));
startButton.addEventListener("click", () => startRun());
canvas.addEventListener("click", () => {
  if (ready) startRun();
});
window.addEventListener("resize", render);
muteButton.addEventListener("click", toggleMute);
document.getElementById("revive").addEventListener("click",reviveRun);
restartButton.addEventListener("click", resetGame);
canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
canvas.addEventListener("touchend", handleTouchEnd, { passive: false });
canvas.addEventListener("touchcancel", handleTouchCancel);
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
document.addEventListener("visibilitychange", handleVisibilityChange);
render();
requestAnimationFrame(gameLoop);
