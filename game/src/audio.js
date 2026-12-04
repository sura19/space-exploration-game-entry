// All sound is synthesised here with WebAudio — no audio files, no network.
// A soft thruster hum while thrusting, a blip for pickups, a two-note chime
// when a scan lands, a low thud for asteroid hits and a small fanfare on win.
// Everything starts on the first user gesture, so browsers allow it.
export function createAudio() {
  let ctx = null;
  let master = null;
  let humOsc = null;
  let humGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      humOsc = ctx.createOscillator();
      humOsc.type = 'sawtooth';
      humOsc.frequency.value = 52;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      humOsc.connect(filter);
      filter.connect(humGain);
      humGain.connect(master);
      humOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  /** Call on any gesture (click/key) so the context is allowed to start. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.2, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function setThrust(on) {
    if (!ctx || muted) {
      if (humGain) humGain.gain.value = 0;
      return;
    }
    humGain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.08);
  }

  function blip() { tone(880, 0.12, 'sine', 0.18, 0, 1320); }
  function chime() { tone(523, 0.25, 'sine', 0.22); tone(784, 0.4, 'sine', 0.2, 0.09); }
  function thud() { tone(90, 0.25, 'triangle', 0.3, 0, 45); }
  function fanfare() {
    tone(523, 0.22, 'triangle', 0.22);
    tone(659, 0.22, 'triangle', 0.22, 0.14);
    tone(784, 0.3, 'triangle', 0.24, 0.28);
    tone(1047, 0.55, 'triangle', 0.24, 0.44);
  }
  function scanTick() { tone(1200, 0.05, 'square', 0.05); }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { unlock, setThrust, blip, chime, thud, fanfare, scanTick, toggleMute, isMuted: () => muted };
}
