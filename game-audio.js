// Procedural mono sources, positioned in stereo. Independent noise seed keeps
// audio synthesis out of the game's random obstacle and coin sequence.
class DashEffects {
  constructor(context) {
    this.ctx = context;
    this.master = context.createGain();
    this.master.connect(context.destination);
    this.trains = new Map();
    this.impacts = new Set();
    this.seed = 17467;
    this.steps = [-1, 1].map(side => this.impact(false, side));
    this.landing = this.impact(true, 0);
    this.rail = this.railLoop();
  }

  noise() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 2147483648 - 1;
  }

  impact(landing, side) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.round(rate * (landing ? .235 : .115)), rate);
    const out = buffer.getChannelData(0);
    let grit = 0, body = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      const n = this.noise();
      grit += .38 * (n - grit);
      body += .072 * (grit - body);
      const base = landing ? 87 : 133 + side * 7;
      const thump = Math.sin(2 * Math.PI * (base * t + .44 * (1 - Math.exp(-115*t))));
      const sole = (.46 * thump + 2.4 * body) * Math.exp(-(landing ? 25 : 48) * t);
      const tap = (grit - body) * (.64 * Math.exp(-110*t) + .29 * Math.exp(-((t-.027)**2)/.00014));
      out[i] = (sole + tap) * Math.min(1,t*850,(out.length-i)/160);
    }
    return buffer;
  }

  railLoop() {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, rate * 4, rate);
    const out = buffer.getChannelData(0);
    let low = 0, mid = 0, air = 0;
    for (let i = 0; i < out.length; i++) out[i] = this.noise();
    // Warm the filters from the end so the wheel noise loops cleanly.
    for (let i = -Math.floor(rate/8); i < out.length; i++) {
      const t = i/rate, phase = 2*Math.PI*t;
      air += .29*(out[(i+out.length)%out.length]-air);
      mid += .064*(air-mid);
      low += .019*(mid-low);
      if (i < 0) continue;
      const clack = Math.exp(-37*(t%.4)) + .65*Math.exp(-40*((t+.32)%.4));
      const motor = .145*Math.sin(58*phase) + .073*Math.sin(116.25*phase) + .035*Math.sin(173*phase);
      out[i] = motor + 1.65*low + .56*mid + (.09+.52*clack)*(air-mid);
    }
    return buffer;
  }

  contact(side, landing) {
    const source = this.ctx.createBufferSource();
    source.buffer = landing ? this.landing : this.steps[side < 0 ? 0 : 1];
    source.playbackRate.value = 1 + .04*this.noise();
    const gain = this.ctx.createGain();
    gain.gain.value = landing ? .24 : .159;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = landing ? 0 : side*.085;
    source.connect(gain).connect(pan).connect(this.master);
    this.impacts.add(source);
    source.onended = () => this.impacts.delete(source);
    source.start();
  }

  stopContacts() {
    for (const source of this.impacts) source.stop();
    this.impacts.clear();
  }

  newTrain() {
    const source = this.ctx.createBufferSource();
    source.buffer = this.rail;
    source.loop = true;
    const gain = this.ctx.createGain(), pan = this.ctx.createStereoPanner();
    gain.gain.value = 0;
    source.connect(gain).connect(pan).connect(this.master);
    source.start(0, 2 + this.noise());
    return {source, gain, pan};
  }

  updateTrains(row, passing, getTail, listenerLane, listenerY, speed, depthPerUnit) {
    const now = this.ctx.currentTime;
    const seen = new Set();
    const laneWidth = 3.95;
    const cameraHeight = laneWidth * 1.5 / Math.min(1.45, innerWidth/innerHeight*1.32);
    const metresPerUnit = .88 * cameraHeight * depthPerUnit;
    const position = (item, tail) => {
      seen.add(item);
      if (!this.trains.has(item)) this.trains.set(item,this.newTrain());
      const {source,gain,pan} = this.trains.get(item);
      // Distance to the closest point along the carriage, including its rear.
      const front = tail + item.height;
      const along = (listenerY - Math.max(tail, Math.min(listenerY, front))) * metresPerUnit;
      const across = (item.lane - listenerLane) * laneWidth;
      const distance = Math.hypot(along, across);
      const volume = .55 / (1 + (distance / 6)**2);
      gain.gain.setTargetAtTime(volume,now,along < 0 ? .14 : .038);
      pan.pan.setTargetAtTime(.91*across/Math.hypot(distance,1.6),now,.04);
      source.playbackRate.setTargetAtTime(.91 + .13*speed/270 + .073*Math.tanh(along/3),now,.07);
    };
    if (row.active) for (const item of row.obstacles) {
      if (item.type === "tall") position(item,getTail(item));
    }
    for (const pass of passing) position(pass.item,pass.tail);
    for (const [item,voice] of this.trains) {
      if (!seen.has(item)) this.release(item,voice,.18);
    }
  }

  release(item,voice,seconds) {
    const now = this.ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0,now,seconds);
    voice.source.stop(now + 7*seconds);
    this.trains.delete(item);
  }

  reset() {
    this.stopContacts();
    for (const [item,voice] of this.trains) this.release(item,voice,.012);
  }

  silence(muted) {
    this.master.gain.value = muted ? 0 : 1;
    if (muted) this.reset();
  }
}
