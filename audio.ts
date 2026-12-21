// Процедурный звук: Web Audio API (никаких внешних файлов)
export type Theme = "menu" | "street" | "school" | "metro" | "forest";

type Opt = { vol?: number; pan?: number; lp?: number };

const IN_SCALE = [293.66, 311.13, 392.0, 440.0, 466.16]; // японская скала «ин»

export class GameAudio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  ambBus!: GainNode;
  musBus!: GainNode;
  revIn!: GainNode;
  noiseBuf!: AudioBuffer;
  muted = false;
  lx = 0;
  lf = 0;
  theme: Theme | null = null;
  themeNode: { g: GainNode; stop: () => void } | null = null;
  rainG: GainNode | null = null;
  droneG: GainNode | null = null;
  fear = 0;
  beatT = 0;
  musicT = 2;
  sporadicT = 4;
  musicLevel = 0.6;
  jaVoice: SpeechSynthesisVoice | null = null;
  lastSpeak = 0;

  init() {
    if (typeof window === "undefined") return;
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const w = window as unknown as { webkitAudioContext?: typeof AudioContext };
    const AC = window.AudioContext || w.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 1;
    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = 0.9;
    this.musBus = ctx.createGain();
    this.musBus.gain.value = 0.5;
    this.sfxBus.connect(this.master);
    this.ambBus.connect(this.master);
    this.musBus.connect(this.master);
    // шум
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // реверберация
    const conv = ctx.createConvolver();
    const il = ctx.sampleRate * 2.4;
    const ib = ctx.createBuffer(2, il, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ib.getChannelData(c);
      for (let i = 0; i < il; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / il, 2.6);
    }
    conv.buffer = ib;
    this.revIn = ctx.createGain();
    this.revIn.gain.value = 0.5;
    this.revIn.connect(conv);
    const rg = ctx.createGain();
    rg.gain.value = 0.7;
    conv.connect(rg);
    rg.connect(this.master);
    this.startBase();
    if (this.theme) {
      const th = this.theme;
      this.theme = null;
      this.setTheme(th);
    }
    try {
      const pick = () => {
        const vs = window.speechSynthesis?.getVoices() || [];
        this.jaVoice = vs.find((v) => v.lang.toLowerCase().startsWith("ja")) || null;
      };
      pick();
      window.speechSynthesis?.addEventListener?.("voiceschanged", pick);
    } catch {
      /* no speech */
    }
    void ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  // ---------- низкоуровневые блоки ----------
  private chain(o: Opt = {}): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = o.vol ?? 1;
    let last: AudioNode = g;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = o.lp;
      last.connect(f);
      last = f;
    }
    if (o.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      last.connect(p);
      last = p;
    }
    last.connect(this.sfxBus);
    const send = ctx.createGain();
    send.gain.value = 0.25;
    last.connect(send);
    send.connect(this.revIn);
    return g;
  }

  private nz(out: AudioNode, t0: number, dur: number, p: { type?: BiquadFilterType; f?: number; f2?: number; q?: number; vol?: number; a?: number }) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = p.type || "bandpass";
    fl.frequency.setValueAtTime(p.f || 1000, t0);
    if (p.f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, p.f2), t0 + dur);
    fl.Q.value = p.q ?? 1;
    const g = ctx.createGain();
    const a = p.a ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(p.vol ?? 1, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(out);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
  }

  private osc(out: AudioNode, t0: number, dur: number, p: { type?: OscillatorType; f: number; f2?: number; vol?: number; a?: number; vib?: number }) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = p.type || "sine";
    o.frequency.setValueAtTime(p.f, t0);
    if (p.f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, p.f2), t0 + dur);
    const g = ctx.createGain();
    const a = p.a ?? 0.01;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(p.vol ?? 0.5, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(out);
    if (p.vib) {
      const l = ctx.createOscillator();
      l.frequency.value = 7;
      const lg = ctx.createGain();
      lg.gain.value = p.vib;
      l.connect(lg);
      lg.connect(o.frequency);
      l.start(t0);
      l.stop(t0 + dur + 0.05);
    }
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  // ---------- фон ----------
  private startBase() {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const dg = ctx.createGain();
    dg.gain.value = 0.1;
    this.droneG = dg;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 150;
    const o1 = ctx.createOscillator();
    o1.type = "sawtooth";
    o1.frequency.value = 49;
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = 73.9;
    o1.connect(lp);
    o2.connect(lp);
    lp.connect(dg);
    dg.connect(this.ambBus);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 0.05;
    lfo.connect(lg);
    lg.connect(dg.gain);
    o1.start(t);
    o2.start(t);
    lfo.start(t);
    // ветер
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = "bandpass";
    wf.frequency.value = 380;
    wf.Q.value = 0.7;
    const wg = ctx.createGain();
    wg.gain.value = 0.07;
    wind.connect(wf);
    wf.connect(wg);
    wg.connect(this.ambBus);
    const wl = ctx.createOscillator();
    wl.frequency.value = 0.11;
    const wlg = ctx.createGain();
    wlg.gain.value = 180;
    wl.connect(wlg);
    wlg.connect(wf.frequency);
    const wl2 = ctx.createOscillator();
    wl2.frequency.value = 0.17;
    const wlg2 = ctx.createGain();
    wlg2.gain.value = 0.03;
    wl2.connect(wlg2);
    wlg2.connect(wg.gain);
    wind.start(t);
    wl.start(t);
    wl2.start(t);
    // дождь
    const rain = ctx.createBufferSource();
    rain.buffer = this.noiseBuf;
    rain.loop = true;
    const rh = ctx.createBiquadFilter();
    rh.type = "highpass";
    rh.frequency.value = 1400;
    const rg = ctx.createGain();
    rg.gain.value = 0;
    rain.connect(rh);
    rh.connect(rg);
    rg.connect(this.ambBus);
    rain.start(t);
    this.rainG = rg;
  }

  setWeather(w: string) {
    if (!this.ctx || !this.rainG) return;
    const v = w === "rain" ? 0.1 : w === "storm" ? 0.2 : 0;
    this.rainG.gain.setTargetAtTime(v, this.ctx.currentTime, 0.8);
  }

  setTheme(th: Theme) {
    if (this.ctx && this.theme === th && this.themeNode) return;
    this.theme = th;
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.themeNode) {
      const old = this.themeNode;
      old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      setTimeout(() => old.stop(), 3000);
    }
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(this.ambBus);
    g.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
    const stops: (() => void)[] = [];
    const t = ctx.currentTime;
    const addOsc = (type: OscillatorType, f: number, vol: number, lpf = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = vol;
      let last: AudioNode = o;
      if (lpf) {
        const l = ctx.createBiquadFilter();
        l.type = "lowpass";
        l.frequency.value = lpf;
        last.connect(l);
        last = l;
      }
      last.connect(og);
      og.connect(g);
      o.start(t);
      stops.push(() => o.stop());
      return og;
    };
    const addCricket = (f: number, rate: number, vol: number) => {
      const og = addOsc("sine", f, 0, 0);
      const l = ctx.createOscillator();
      l.type = "square";
      l.frequency.value = rate;
      const lg = ctx.createGain();
      lg.gain.value = vol;
      l.connect(lg);
      lg.connect(og.gain);
      l.start(t);
      stops.push(() => l.stop());
    };
    if (th === "street") {
      addCricket(4300, 9, 0.006);
      addCricket(4700, 11, 0.004);
      addOsc("sine", 60, 0.02);
    } else if (th === "school") {
      addOsc("square", 100, 0.012, 380);
      addOsc("sine", 3150, 0.0015);
      addOsc("sine", 50, 0.03);
    } else if (th === "metro") {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      n.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 110;
      const ng = ctx.createGain();
      ng.gain.value = 0.35;
      n.connect(f);
      f.connect(ng);
      ng.connect(g);
      n.start(t);
      stops.push(() => n.stop());
      addOsc("sawtooth", 41, 0.025, 120);
    } else if (th === "forest") {
      addCricket(3300, 7, 0.007);
      addCricket(3700, 5, 0.005);
    } else {
      addOsc("sine", 55, 0.03);
    }
    this.themeNode = { g, stop: () => { stops.forEach((s) => { try { s(); } catch { /* */ } }); g.disconnect(); } };
  }

  // ---------- периодические звуки ----------
  update(dt: number, fear: number, inGame: boolean) {
    if (!this.ctx) return;
    this.fear += (fear - this.fear) * Math.min(1, dt * 2);
    const f = this.fear;
    if (this.droneG) this.droneG.gain.setTargetAtTime(0.09 + f * 0.18, this.ctx.currentTime, 0.4);
    if (inGame && f > 0.12) {
      this.beatT -= dt;
      if (this.beatT <= 0) {
        this.beatT = 1.05 - f * 0.65;
        this.heart(0.25 + f * 0.55);
      }
    }
    this.musicT -= dt;
    if (this.musicT <= 0) {
      this.musicT = (inGame ? 6 + Math.random() * 9 : 2.5 + Math.random() * 3.5) * (1.4 - f * 0.5);
      if (!inGame || f < 0.3) this.koto(inGame ? 0.55 : 1);
    }
    this.sporadicT -= dt;
    if (this.sporadicT <= 0) {
      this.sporadicT = 4 + Math.random() * 9;
      if (this.theme === "metro") this.play("drip", { vol: 0.5, pan: Math.random() * 2 - 1 });
      if (this.theme === "forest" && Math.random() < 0.5) this.play("owl", { vol: 0.5, pan: Math.random() * 2 - 1 });
      if (this.theme === "street" && Math.random() < 0.3) this.play("dog", { vol: 0.4, pan: Math.random() * 2 - 1 });
      if (this.theme === "school" && Math.random() < 0.4) this.play("creak", { vol: 0.5, pan: Math.random() * 2 - 1 });
    }
  }

  private heart(v: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.chain({ vol: v });
    this.osc(o, t, 0.16, { f: 62, f2: 38, vol: 1, a: 0.005 });
    this.osc(o, t + 0.2, 0.14, { f: 55, f2: 34, vol: 0.7, a: 0.005 });
  }

  koto(level = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = 1 + Math.floor(Math.random() * 3);
    let tt = t;
    for (let i = 0; i < n; i++) {
      const f = IN_SCALE[Math.floor(Math.random() * IN_SCALE.length)] * (Math.random() < 0.3 ? 2 : 1);
      this.pluck(tt, f, 0.16 * level * this.musicLevel);
      tt += 0.35 + Math.random() * 0.5;
    }
  }

  private pluck(t0: number, f: number, vol: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = 1;
    g.connect(this.musBus);
    const rs = ctx.createGain();
    rs.gain.value = 1.2;
    g.connect(rs);
    rs.connect(this.revIn);
    this.osc(g, t0, 2.6, { type: "triangle", f, vol, a: 0.003 });
    this.osc(g, t0, 1.2, { type: "sine", f: f * 2.01, vol: vol * 0.4, a: 0.003 });
    this.nz(g, t0, 0.05, { type: "highpass", f: 3000, vol: vol * 0.5 });
  }

  // ---------- позиционные эффекты ----------
  at(name: string, x: number, f: number, arg?: string, mul = 1) {
    if (!this.ctx) return;
    const dx = x - this.lx;
    const df = f - this.lf;
    const dist = Math.abs(dx) + Math.abs(df) * 240;
    const loud = name === "scream" || name === "thunder" || name === "bell" || name === "train" || name === "quake" || name === "phone";
    const range = loud ? 1500 : 720;
    let vol = Math.max(0, 1 - dist / range);
    vol = vol * vol * mul;
    if (vol < 0.02) return;
    this.play(name, { vol, pan: Math.max(-1, Math.min(1, dx / 350)), lp: dist > 400 || df ? Math.max(500, 4000 - dist * 3) : 0 }, arg);
  }

  step(run: boolean, o: Opt = {}, kind: "shoe" | "geta" | "bare" | "heavy" = "shoe") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const out = this.chain({ vol: (o.vol ?? 1) * (run ? 0.9 : 0.5), pan: o.pan, lp: o.lp });
    if (kind === "geta") {
      this.osc(out, t, 0.06, { type: "square", f: 1100 + Math.random() * 100, f2: 600, vol: 0.4 });
      this.nz(out, t, 0.07, { f: 2500, q: 3, vol: 0.5 });
      this.osc(out, t + 0.07, 0.05, { type: "square", f: 800, f2: 400, vol: 0.25 });
    } else if (kind === "heavy") {
      this.osc(out, t, 0.2, { f: 70, f2: 35, vol: 1 });
      this.nz(out, t, 0.12, { type: "lowpass", f: 400, vol: 0.7 });
    } else if (kind === "bare") {
      this.nz(out, t, 0.08, { type: "lowpass", f: 900, vol: 0.5 });
    } else {
      this.nz(out, t, run ? 0.07 : 0.1, { type: "lowpass", f: run ? 1800 : 1000, f2: 300, vol: 0.9 });
      this.osc(out, t, 0.06, { f: 120, f2: 60, vol: 0.4 });
    }
  }

  ui(kind: "click" | "ok" | "err" | "open") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.chain({ vol: 0.5 });
    if (kind === "click") this.osc(o, t, 0.06, { type: "square", f: 700, f2: 500, vol: 0.2 });
    if (kind === "ok") {
      this.osc(o, t, 0.12, { type: "triangle", f: 520, vol: 0.3 });
      this.osc(o, t + 0.08, 0.2, { type: "triangle", f: 780, vol: 0.3 });
    }
    if (kind === "err") this.osc(o, t, 0.25, { type: "sawtooth", f: 180, f2: 90, vol: 0.3 });
    if (kind === "open") this.osc(o, t, 0.2, { type: "sine", f: 300, f2: 600, vol: 0.2 });
  }

  speak(text: string, pitch = 0.6, rate = 0.8) {
    try {
      const s = window.speechSynthesis;
      if (!s || !this.jaVoice || this.muted) return false;
      if (Date.now() - this.lastSpeak < 600) return false;
      this.lastSpeak = Date.now();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = this.jaVoice;
      u.lang = "ja-JP";
      u.pitch = pitch;
      u.rate = rate;
      u.volume = 0.9;
      s.cancel();
      s.speak(u);
      return true;
    } catch {
      return false;
    }
  }

  private whisper(out: AudioNode, t0: number, syl: number, vol = 1) {
    const forms = [[700, 1200], [500, 2300], [300, 2600], [450, 900], [550, 1700]];
    for (let i = 0; i < syl; i++) {
      const fm = forms[Math.floor(Math.random() * forms.length)];
      const tt = t0 + i * 0.19;
      this.nz(out, tt, 0.17, { f: fm[0], f2: fm[0] * 0.8, q: 6, vol: 0.9 * vol, a: 0.04 });
      this.nz(out, tt, 0.17, { f: fm[1], f2: fm[1] * 1.1, q: 8, vol: 0.5 * vol, a: 0.04 });
    }
  }

  // ---------- каталог звуков ----------
  play(name: string, o: Opt = {}, arg?: string) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this.chain(o);
    switch (name) {
      case "door":
        this.osc(out, t, 0.55, { type: "sawtooth", f: 140, f2: 240, vol: 0.18, a: 0.08 });
        this.nz(out, t, 0.5, { f: 900, f2: 300, q: 4, vol: 0.35, a: 0.1 });
        this.osc(out, t + 0.5, 0.12, { f: 90, f2: 50, vol: 0.7 });
        break;
      case "doorc":
        if (arg === "slam") {
          this.osc(out, t, 0.35, { f: 70, f2: 30, vol: 1 });
          this.nz(out, t, 0.25, { type: "lowpass", f: 800, vol: 1 });
        } else {
          this.osc(out, t, 0.18, { f: 100, f2: 50, vol: 0.7 });
          this.nz(out, t, 0.15, { type: "lowpass", f: 700, vol: 0.6 });
        }
        break;
      case "lock":
        for (let i = 0; i < 3; i++) {
          this.osc(out, t + i * 0.07, 0.05, { type: "square", f: 1500 - i * 200, vol: 0.25 });
          this.nz(out, t + i * 0.07, 0.04, { f: 3000, q: 5, vol: 0.4 });
        }
        break;
      case "bang":
        this.osc(out, t, 0.3, { f: 80, f2: 35, vol: 1 });
        this.nz(out, t, 0.2, { type: "lowpass", f: 600, vol: 0.9 });
        break;
      case "pick":
        if (arg === "note") this.nz(out, t, 0.25, { type: "highpass", f: 3000, vol: 0.4, a: 0.05 });
        else {
          this.osc(out, t, 0.12, { type: "triangle", f: 880, vol: 0.3 });
          this.osc(out, t + 0.07, 0.2, { type: "triangle", f: 1320, vol: 0.3 });
        }
        break;
      case "battery":
        this.osc(out, t, 0.4, { type: "sawtooth", f: 200, f2: 800, vol: 0.15 });
        this.osc(out, t + 0.3, 0.2, { type: "triangle", f: 1200, vol: 0.3 });
        break;
      case "slot":
        this.osc(out, t, 0.1, { type: "square", f: 300, vol: 0.4 });
        this.osc(out, t + 0.1, 0.3, { type: "triangle", f: 700, f2: 900, vol: 0.4 });
        break;
      case "stairs":
        for (let i = 0; i < (arg === "ladder" ? 5 : 4); i++) this.osc(out, t + i * 0.12, 0.08, { f: arg === "ladder" ? 400 : 120, f2: 60, type: arg === "ladder" ? "square" : "sine", vol: arg === "ladder" ? 0.2 : 0.6 });
        break;
      case "hide":
        this.nz(out, t, 0.2, { type: "lowpass", f: 500, vol: 0.7 });
        this.osc(out, t + 0.12, 0.1, { f: 90, f2: 50, vol: 0.6 });
        break;
      case "hideout":
        this.nz(out, t, 0.15, { type: "lowpass", f: 600, vol: 0.5 });
        break;
      case "knock":
        for (let i = 0; i < 3; i++) {
          this.osc(out, t + i * 0.22, 0.12, { f: 180, f2: 90, vol: 1 });
          this.nz(out, t + i * 0.22, 0.06, { f: 800, q: 2, vol: 0.5 });
        }
        break;
      case "hvoice":
        this.whisper(out, t, 5, 0.9);
        this.osc(out, t, 1.2, { type: "sine", f: 880, f2: 820, vol: 0.05, vib: 14, a: 0.3 });
        this.speak("はなこさん、いますか", 1.6, 0.7);
        break;
      case "scream": {
        const k = arg || "";
        const vol = k === "far" ? 0.3 : 1;
        if (k === "hanako") {
          this.osc(out, t, 1.1, { type: "sawtooth", f: 1300, f2: 800, vol: 0.4 * vol, vib: 40, a: 0.02 });
        } else if (k === "teke") {
          this.osc(out, t, 0.9, { type: "sawtooth", f: 420, f2: 160, vol: 0.45 * vol, vib: 25 });
          this.nz(out, t, 0.9, { f: 1800, q: 1, vol: 0.5 * vol });
        } else if (k === "low") {
          this.osc(out, t, 1.4, { type: "sawtooth", f: 90, f2: 40, vol: 0.7 * vol, vib: 10 });
          this.nz(out, t, 1.2, { type: "lowpass", f: 400, vol: 0.8 * vol });
        } else {
          this.osc(out, t, 0.8, { type: "sawtooth", f: 700, f2: 220, vol: 0.5 * vol, vib: 60, a: 0.01 });
          this.osc(out, t, 0.9, { type: "square", f: 1100, f2: 400, vol: 0.18 * vol, vib: 80 });
          this.nz(out, t, 0.8, { f: 2200, f2: 600, q: 0.8, vol: 0.8 * vol });
        }
        this.osc(out, t, 0.7, { f: 60, f2: 28, vol: 1 * vol });
        break;
      }
      case "down":
        this.osc(out, t, 0.6, { type: "sawtooth", f: 300, f2: 60, vol: 0.4 });
        this.nz(out, t, 0.5, { type: "lowpass", f: 900, f2: 120, vol: 0.9 });
        this.osc(out, t, 0.5, { f: 55, f2: 25, vol: 1 });
        break;
      case "death":
        this.osc(out, t, 2.2, { type: "sawtooth", f: 200, f2: 30, vol: 0.3 });
        this.osc(out, t, 1.6, { f: 50, f2: 20, vol: 1 });
        break;
      case "revive":
        [440, 554, 659, 880].forEach((f, i) => this.osc(out, t + i * 0.1, 0.5, { type: "triangle", f, vol: 0.28 }));
        break;
      case "task":
        [392, 494, 587, 784].forEach((f, i) => this.osc(out, t + i * 0.12, 0.7, { type: "triangle", f, vol: 0.3 }));
        break;
      case "power":
        this.osc(out, t, 1.2, { type: "sawtooth", f: 40, f2: 160, vol: 0.4 });
        this.nz(out, t, 1.0, { f: 3000, q: 3, vol: 0.5, a: 0.4 });
        this.osc(out, t + 1, 0.3, { type: "square", f: 120, vol: 0.2 });
        break;
      case "flick":
        for (let i = 0; i < 6; i++) this.nz(out, t + i * 0.07 + Math.random() * 0.03, 0.05, { f: 4500, q: 4, vol: 0.5 });
        this.osc(out, t, 0.5, { type: "square", f: 120, vol: 0.12 });
        break;
      case "blink":
        this.nz(out, t, 0.5, { f: 3000, f2: 200, q: 2, vol: 0.9, a: 0.02 });
        this.osc(out, t, 0.5, { type: "sawtooth", f: 80, f2: 600, vol: 0.2 });
        this.whisper(out, t + 0.1, 3, 0.7);
        break;
      case "vanish":
        this.nz(out, t, 0.9, { f: 500, f2: 3500, q: 3, vol: 0.4, a: 0.3 });
        break;
      case "dialog":
        [293.66, 311.13, 415.3].forEach((f) => this.osc(out, t, 2.5, { type: "sawtooth", f, vol: 0.09, vib: 3, a: 0.4 }));
        this.osc(out, t, 2, { f: 48, vol: 0.6, a: 0.3 });
        this.whisper(out, t + 0.5, 6, 1);
        this.speak("わたし、きれい？", 0.5, 0.75);
        break;
      case "relief":
        this.osc(out, t, 2, { type: "sine", f: 392, f2: 330, vol: 0.2, a: 0.3 });
        this.nz(out, t, 1.5, { f: 300, q: 2, vol: 0.1, a: 0.5 });
        break;
      case "whisper":
        this.whisper(out, t, 7 + Math.floor(Math.random() * 4), 1.2);
        break;
      case "fakevoice":
        for (let i = 0; i < 4; i++) {
          this.osc(out, t + i * 0.45, 0.35, { f: 118, f2: 105, vol: 0.5, a: 0.05, vib: 2 });
          this.osc(out, t + i * 0.45, 0.35, { f: 236, vol: 0.2, a: 0.05 });
        }
        this.speak("ぽぽぽぽぽ", 0.3, 0.6);
        break;
      case "train":
        this.nz(out, t, 4, { type: "lowpass", f: 90, f2: 300, vol: 1, a: 1.5 });
        this.osc(out, t + 1.5, 1.8, { type: "sawtooth", f: 233, vol: 0.12, a: 0.2 });
        this.osc(out, t + 1.5, 1.8, { type: "sawtooth", f: 311, vol: 0.12, a: 0.2 });
        break;
      case "tek":
        for (let i = 0; i < 2; i++) {
          this.nz(out, t + i * 0.12, 0.05, { f: 2800, q: 5, vol: 0.7 });
          this.osc(out, t + i * 0.12, 0.05, { type: "square", f: 900, f2: 500, vol: 0.15 });
        }
        break;
      case "thunder":
        this.nz(out, t, 0.2, { f: 4000, vol: 0.8 });
        this.nz(out, t + 0.15, 3.5, { type: "lowpass", f: 300, f2: 50, vol: 1.2, a: 0.3 });
        break;
      case "bell":
        [220, 332, 441, 563, 702].forEach((f, i) => this.osc(out, t, 4.5 - i * 0.5, { f, vol: 0.3 / (i + 1) * 1.6, a: 0.005 }));
        break;
      case "phone":
        for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) this.osc(out, t + k * 0.6 + i * 0.08, 0.05, { type: "square", f: i % 2 ? 1400 : 1000, vol: 0.12 });
        break;
      case "quake":
        this.nz(out, t, 3, { type: "lowpass", f: 120, f2: 60, vol: 1.3, a: 0.4 });
        break;
      case "round":
        this.whisper(out, t, 5, 1);
        this.osc(out, t, 1.8, { type: "sine", f: 150, f2: 70, vol: 0.4 });
        break;
      case "chapter":
        [261, 329, 392, 523, 659].forEach((f, i) => this.osc(out, t + i * 0.18, 1.4, { type: "triangle", f, vol: 0.25 }));
        this.osc(out, t, 2, { type: "sine", f: 65, vol: 0.4 });
        break;
      case "emote": {
        const pit = Number(arg) || 1;
        this.osc(out, t, 0.12, { type: "triangle", f: 440 * pit, f2: 560 * pit, vol: 0.25 });
        this.osc(out, t + 0.1, 0.12, { type: "triangle", f: 560 * pit, f2: 500 * pit, vol: 0.2 });
        break;
      }
      case "flash":
        this.osc(out, t, 0.05, { type: "square", f: 900, f2: 600, vol: 0.2 });
        this.nz(out, t, 0.03, { f: 4000, vol: 0.2 });
        break;
      case "drip":
        this.osc(out, t, 0.08, { f: 1400, f2: 500, vol: 0.4 });
        break;
      case "owl":
        this.osc(out, t, 0.5, { f: 360, f2: 330, vol: 0.3, a: 0.08 });
        this.osc(out, t + 0.7, 0.8, { f: 320, f2: 270, vol: 0.3, a: 0.1 });
        break;
      case "dog":
        for (let i = 0; i < 2; i++) {
          this.osc(out, t + i * 0.3, 0.18, { type: "sawtooth", f: 420, f2: 260, vol: 0.2 });
          this.nz(out, t + i * 0.3, 0.15, { f: 900, q: 1, vol: 0.2 });
        }
        break;
      case "creak":
        this.osc(out, t, 1.2, { type: "sawtooth", f: 90, f2: 160, vol: 0.06, a: 0.3, vib: 6 });
        this.nz(out, t, 1.1, { f: 700, f2: 350, q: 8, vol: 0.15, a: 0.3 });
        break;
      case "heartbeat":
        this.heart(0.6);
        break;
    }
  }
}

export const audio = new GameAudio();
