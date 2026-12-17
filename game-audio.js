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

// Decode ahead of arrival so a slow fetch cannot play an old station late.
class StationPA {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.effects = output;
    this.output = ctx.destination;
    this.sources = new Set();
    this.decoded = [];
    this.clips = Array.from({length:8}, (_, index) =>
      this.load(index).then(clip => this.decoded[index] = clip));
    this.reset();
  }
  async load(index) {
    for (const format of ['wav','m4a']) {
      try {
        const response = await fetch('assets/stations/stop'+index+'.'+format+'?v=fun4');
        if (response.ok) return await this.ctx.decodeAudioData(await response.arrayBuffer());
      } catch (error) { console.warn('Station audio', index, format, error); }
    }
    return null;
  }
  restore() {
    this.effects.gain.cancelScheduledValues(this.ctx.currentTime);
    this.effects.gain.value = 1;
  }
  speak(index) {
    if (!window.speechSynthesis) return;
    const names = ['चाँदपोल','अजमेरी गेट','सिंधी कैंप','रेलवे स्टेशन','सिविल लाइन्स','राम नगर','श्याम नगर','सोडाला'];
    const jokes = [
      'कचौरी बाद में। पहले कूदो!', 'गेट खुला है, पर ब्रेक कहाँ हैं?',
      'बस पकड़नी थी, तुम तो दौड़ पड़े!', 'ट्रेन पकड़नी है, टकराना नहीं!',
      'ज़रा तमीज़ से भागिए, जनाब!', 'थक गए? हम तो बैठे हैं!',
      'शाम हो गई, तुम अभी भी भाग रहे हो?', 'सो मत जाना, अभी तो सोडाला आया है!'
    ];
    const line = new SpeechSynthesisUtterance(names[index]+' आ गया! '+jokes[index]);
    line.lang = 'hi-IN';
    line.rate = 1.02;
    line.pitch = 1.08;
    this.speech = line;
    line.onend = () => { if (this.speech === line) this.speech = null; };
    window.speechSynthesis.speak(line);
  }

  reset() {
    this.last = this.intro = -1;
    this.stop();
  }
  stop() {
    for (const source of this.sources) source.stop();
    this.sources.clear();
    if (this.speech) {
      window.speechSynthesis.cancel();
      this.speech = null;
    }
    this.restore();
  }
  play(source, at, ...range) {
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
    source.start(at, ...range);
  }
  // The recordings have a silent gap from 1.58 to 1.80 seconds.
  // End the preamble in that gap and start the name on the platform frame.
  approach(number) {
    if (number <= this.intro || number <= this.last) return;
    this.intro = number;
    this.stop();
    const ctx = this.ctx, now = ctx.currentTime;
    if (ctx.state !== 'running') return;
    for (const [delay, hz] of [[0,523.25],[.22,659.25]]) {
      const tone = ctx.createOscillator(), gain = ctx.createGain();
      const at = now + delay;
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(.054,at+.035);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.55);
      tone.connect(gain).connect(this.output);
      this.play(tone, at);
      tone.stop(at+.56);
    }
    const clip = this.decoded[number % this.clips.length];
    if (clip) this.voice(clip, .58, 0, 1.68);
  }
  arrive(number, muted) {
    if (number <= this.last) return;
    this.last = number;
    this.stop();
    if (muted) return;
    const index = number % this.clips.length;
    const clip = this.decoded[index];
    if (!clip || this.ctx.state !== 'running') {
      this.speak(index);
      return;
    }
    this.voice(clip, 0, 1.75, clip.duration - 1.75);
  }
  voice(clip, delay, offset, duration) {
    const ctx = this.ctx, now = ctx.currentTime;
    const voice = ctx.createBufferSource(), volume = ctx.createGain();
    voice.buffer = clip;
    this.effects.gain.setTargetAtTime(.25,now,.05);
    this.effects.gain.setTargetAtTime(1,now+delay+duration,.25);
    volume.gain.value = 1.04;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 2.5;
    voice.connect(compressor).connect(volume).connect(this.output);
    this.play(voice,now+delay,offset,duration);
  }
}

// Original 8-beat groove. Bake a seamless loop once, with low and high drum
// strokes, metallic offbeats and a plucked string answering every two bars.
function folkLoop(ctx,output) {
  const rate=22050, step=.15, length=64*step
  const buffer=ctx.createBuffer(1,Math.round(rate*length),rate)
  const data=buffer.getChannelData(0)
  function note(beat,hz,volume,decay,type){
    const start=Math.round(beat*step*rate)
    for(let i=0;i<rate*decay*6;i++){
      const t=i/rate, phase=2*Math.PI*hz*t
      const wave=type==='drum'?Math.sin(phase+6*(1-Math.exp(-t*65)))+.2*Math.sin(phase*2):
        type==='metal'?Math.sin(phase)+.5*Math.sin(phase*1.47)+.35*Math.sin(phase*2.34):
        Math.sin(phase)+.42*Math.sin(phase*2.003)+.22*Math.sin(phase*3)
      data[(start+i)%data.length]+=volume*Math.min(1,t*400)*Math.exp(-t/decay)*wave
    }
  }
  for(let bar=0;bar<4;bar++){
    const n=bar*16
    for(const i of [0,3,6,10,12])note(n+i,bar%2?95:105,i===0?.12:.082,.08,'drum')
    for(const i of [2,5,8,11,14,15])note(n+i,214,.055,.041,'drum')
    for(const i of [2,6,10,14])note(n+i,1720,.018,.044,'metal')
    const tune=[[0,4,7,9,7],[7,5,4,1,0],[0,4,7,12,11],[9,7,5,4,0]][bar]
    tune.forEach((pitch,i)=>note(n+[0,3,6,10,12][i],293.66*2**(pitch/12),.039,.17,'string'))
  }
  return ()=>{
    const source=ctx.createBufferSource()
    source.buffer=buffer;source.loop=true;source.connect(output);source.start()
    return source
  }
}
