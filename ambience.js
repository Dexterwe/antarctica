// Polar soundscape. The audio thread handles the continuous movement between calls.
(() => {
  'use strict';
  const random = (a, b) => a + Math.random() * (b - a);
  // Wind, surf, strings, ship, seabirds, ice.
  const scenes = [
    [.70, .78, .64, .19, .90, .24],
    [.95, .52, .48, .07, .21, .94],
    [.56, .96, .39, .92, .52, .18],
    [.47, .51, .94, .09, .32, .42],
    [.51, .47, .8, .06, 0, .52]
  ];

  class PolarSound {
    constructor() {
      this.scene = 0;
      this.active = false;
    }

    setScene(index) {
      if (!Number.isInteger(index) || !scenes[index]) return;
      this.scene = index;
      if (this.buses) this.buses.forEach((bus, i) => {
        bus.gain.setTargetAtTime(scenes[index][i], this.ctx.currentTime, .85);
      });
    }

    async play() {
      clearTimeout(this.sleep);
      const Context = window.AudioContext || window.webkitAudioContext;
      const ctx = this.ctx || (this.ctx = new Context());
      this.active = true;
      await ctx.resume();
      if (!this.active) return;
      if (!this.out) this.init(ctx);
      this.out.gain.setTargetAtTime(.84, ctx.currentTime, .39);
      if (!this.callTimer) this.scheduleCall(1200);
    }

    pause() {
      this.active = false;
      clearTimeout(this.callTimer);
      this.callTimer = null;
      if (!this.ctx) return;
      const ctx = this.ctx;
      if (this.out) this.out.gain.setTargetAtTime(0, ctx.currentTime, .063);
      clearTimeout(this.sleep);
      this.sleep = setTimeout(() => {
        if (!this.active) ctx.suspend().catch(() => {});
      }, 480);
    }

    init(ctx) {
      const amp = value => {
        const node = ctx.createGain();
        node.gain.value = value;
        return node;
      };
      const tone = (hz, type = 'sine') => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = hz;
        osc.start();
        return osc;
      };
      const drift = (param, speed, depth) => tone(speed).connect(amp(depth)).connect(param);
      const filter = (type, frequency, q) => {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = frequency;
        f.Q.value = q;
        return f;
      };
      const pan = value => {
        const p = ctx.createStereoPanner();
        p.pan.value = value;
        return p;
      };
      this.out = amp(0);
      this.out.connect(ctx.destination);
      this.buses = scenes[this.scene].map(level => {
        const bus = amp(level);
        bus.connect(this.out);
        return bus;
      });
      const [wind, surf, pad, hull] = this.buses;

      // Unrelated loop lengths on the two sides. Filtering runs continuously
      // across the wrap, so the noise edge is another normal sample.
      for (const side of [-1, 1]) {
        const source = ctx.createBufferSource();
        const data = ctx.createBuffer(1, side < 0 ? 83119 : 104723, 22050);
        const samples = data.getChannelData(0);
        for (let j = 0; j < samples.length; j++) samples[j] = 2 * Math.random() - 1;
        source.buffer = data;
        source.loop = true;
        const air = filter('lowpass', 520, .58);
        const gust = amp(.26);
        drift(air.frequency, side < 0 ? .071 : .095, 233);
        drift(gust.gain, .038 + side * .012, .10);
        source.connect(filter('highpass', 88, .6)).connect(air).connect(gust)
          .connect(pan(side * .71)).connect(wind);
        const spray = filter('lowpass', 1550, .52);
        const wave = amp(.104);
        const rate = side < 0 ? .145 : .178;
        drift(spray.frequency, rate, 790);
        drift(wave.gain, rate, .065);
        drift(wave.gain, .061, .026);
        source.connect(filter('highpass', 230, .51)).connect(spray).connect(wave)
          .connect(pan(side * .84)).connect(surf);
        source.start();
      }

      // Slowly rotating open fifths and ninths; the engine hum shares the bass.
      [73.42, 110, 146.83, 220, 329.63, 369.99].forEach((hz, i) => {
        const v = [.042, .034, .025, .021, .013, .009][i];
        const voice = amp(v);
        drift(voice.gain, .018 + .0073 * i, v * .89);
        tone(hz).connect(voice);
        tone(hz * 1.0021).connect(amp(.35)).connect(voice);
        voice.connect(pan(Math.sin(i * 2.7) * .72)).connect(pad);
      });
      const motor = amp(.044);
      drift(motor.gain, 1.65, .008);
      tone(55, 'triangle').connect(motor);
      tone(110.48).connect(amp(.43)).connect(motor);
      motor.connect(hull);

      // Faint reflections from the opposite ice wall.
      this.echo = ctx.createDelay();
      this.echo.delayTime.value = .46;
      this.echo.connect(filter('lowpass', 2450, .55)).connect(amp(.27)).connect(this.echo);
      this.echo.connect(amp(.26)).connect(this.out);
      this.iceWave = ctx.createPeriodicWave(new Float32Array(7),
        Float32Array.of(0, 1, .45, .18, .12, .05, .08));
    }

    scheduleCall(delay) {
      this.callTimer = setTimeout(() => {
        if (!this.active) return;
        const ctx = this.ctx;
        const type = Math.random() < .54 ? 4 : this.scene === 2 ? 3 : 5;
        const bird = type === 4;
        const freq = bird ? random(830, 1160) : type === 3 ? random(84, 139) : random(239, 453);
        const start = ctx.currentTime + .05;
        const pan = ctx.createStereoPanner();
        pan.pan.value = random(-.8, .8);
        pan.connect(this.buses[type]);
        const send = ctx.createGain();
        send.gain.value = scenes[this.scene][type];
        pan.connect(send).connect(this.echo);
        const notes = bird ? 2 : 4;
        for (let i = 0; i < notes; i++) {
          const osc = ctx.createOscillator(), gain = ctx.createGain();
          const t = start + i * (bird ? .59 : .28);
          const d = bird ? .46 : random(.47, 1.34);
          const hz = freq * (bird ? 1 - .089 * i : random(.89, 1.07));
          if (!bird) osc.setPeriodicWave(this.iceWave);
          osc.frequency.setValueAtTime(hz * .93, t);
          osc.frequency.linearRampToValueAtTime(hz * (bird ? 1.21 : 1.07), t + d * .28);
          for (let j = 1; j <= 16; j++) {
            const u = j / 16;
            osc.frequency.linearRampToValueAtTime(
              hz * ((bird ? 1.21 - u * .46 : 1.07 - u * .26) + random(-.026, .026)),
              t + d * (.28 + u * .72)
            );
          }
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime((bird ? .023 : .035) / (1 + i * .33), t + d * .15);
          gain.gain.exponentialRampToValueAtTime(.00002, t + d);
          osc.connect(gain).connect(pan);
          osc.start(t);
          osc.stop(t + d);
        }
        this.scheduleCall(random(7200, 15500));
      }, delay);
    }
  }
  window.PolarSound = PolarSound;
})();
