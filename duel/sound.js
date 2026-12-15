// All voices share one mixer and noise buffer, including offline practice.
export class Sound {
  constructor(button) {
    this.button = button;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('breachMuted') === '1';
    } catch {}
    this.paint();
    button.onclick = () => this.toggle();
    window.addEventListener('keydown', (e) => {
      if (
        e.code === 'KeyM' &&
        !e.repeat &&
        !button.closest('[hidden]') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      )
        this.toggle();
    });
  }
  paint() {
    this.button.setAttribute('aria-pressed', String(this.muted));
    this.button.title = this.muted ? 'Enable sound (M)' : 'Mute sound (M)';
  }
  toggle() {
    this.muted = !this.muted;
    this.paint();
    try {
      localStorage.setItem('breachMuted', this.muted ? '1' : '0');
    } catch {}
    if (this.muted) this.stop();
    else {
      this.start();
      this.play('ready');
    }
  }
  start() {
    if (this.muted || !window.AudioContext) return;
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext());

        this.noise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.2), c.sampleRate);
        const channel = this.noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = 2 * Math.random() - 1;
      }
      if (!this.bus) {
        this.bus = this.ctx.createGain();
        this.bus.connect(this.ctx.destination);
      }
      this.ctx.resume().catch(() => {});
      this.bus.gain.value = 0.65;
    } catch {
      this.ctx = null;
    }
  }
  stop() {
    if (this.ctx && this.bus) {
      this.bus.disconnect();
      this.bus = null;
      this.ctx.suspend().catch(() => {});
    }
  }
  play(name, level = 1, pan = 0) {
    const c = this.ctx;
    if (!c || !this.bus || this.muted || c.state !== 'running' || document.hidden || level < 0.02) return;
    const now = c.currentTime;
    let output = this.bus;
    if (pan && c.createStereoPanner) {
      output = c.createStereoPanner();
      output.pan.value = Math.max(-1, Math.min(1, pan));
      output.connect(this.bus);
    }
    const voice = (type, start, end, gain, seconds, delay = 0) => {
      const t = now + delay;
      const envelope = c.createGain();
      envelope.gain.setValueAtTime(0, t);
      envelope.gain.linearRampToValueAtTime(level * gain, t + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      envelope.connect(output);
      let source, tone;
      if (type === 'noise') {
        source = c.createBufferSource();
        source.buffer = this.noise;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 0.85;
        source.connect(filter).connect(envelope);
        tone = filter.frequency;
      } else {
        source = c.createOscillator();
        source.type = type;
        source.connect(envelope);
        tone = source.frequency;
      }
      tone.setValueAtTime(start, t);
      tone.exponentialRampToValueAtTime(end, t + seconds);
      source.start(t);
      source.stop(t + seconds + 0.006);
    };
    switch (name) {
      case 'pulse':
        voice('triangle', 490, 92, 0.14, 0.14);
        voice('noise', 5400, 1300, 0.11, 0.055);
        break;
      case 'wall':
        voice('noise', 3800, 850, 0.23, 0.115, 0.022);
        voice('sine', 1540, 860, 0.04, 0.074, 0.02);
        break;
      case 'floor':
        voice('noise', 960, 240, 0.24, 0.145, 0.024);
        break;
      case 'shield':
        voice('sine', 310, 610, 0.12, 0.18, 0.02);
        break;
      case 'point':
      case 'tag':
        voice('sine', 1060, 1310, 0.14, 0.124, 0.025);
        if (name === 'point') voice('sine', 1570, 1850, 0.13, 0.21, 0.105);
        break;
      case 'hurt':
        voice('triangle', 178, 52, 0.23, 0.21);
        voice('noise', 740, 150, 0.25, 0.18);
        break;
      case 'step':
        voice('noise', 680, 220, 0.15, 0.09);
        voice('sine', 119, 75, 0.07, 0.07);
        break;
      case 'land':
        voice('noise', 1200, 190, 0.25, 0.15);
        voice('sine', 148, 49, 0.15, 0.18);
        break;
      case 'victory':
      case 'defeat':
      case 'draw': {
        const notes =
          name === 'victory' ? [440, 554, 659, 880] : name === 'defeat' ? [330, 294, 220] : [330, 440, 330];
        notes.forEach((note, i) => voice('triangle', note, note * 1.005, 0.16, 0.28, i * 0.105));
        break;
      }
      case 'ready':
        voice('sine', 580, 560, 0.11, 0.11);
        break;
      case 'go':
        voice('sine', 880, 1100, 0.12, 0.19);
        break;
    }
  }
}
