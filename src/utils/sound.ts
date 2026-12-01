let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(freq: number, durationSec: number, type: OscillatorType = 'sine', gainLevel = 0.08, delaySec = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(gainLevel, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec);
  } catch {
    // Ignore audio context errors when autoplay policy blocks
  }
}

export function playScanBeep(enabled: boolean) {
  if (!enabled) return;
  playTone(1046, 0.08, 'sine', 0.09);
}

export function playAlertTone(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.1, 'triangle', 0.08, 0);
  playTone(349, 0.14, 'triangle', 0.08, 0.11);
}

export function playCheckoutChime(enabled: boolean) {
  if (!enabled) return;
  playTone(659, 0.09, 'sine', 0.08, 0);
  playTone(880, 0.14, 'sine', 0.09, 0.09);
}
