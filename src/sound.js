// Quiet clicks and a soft two-note finish. Off unless the visitor turns it on,
// and never anything like an alarm.
const LOUDNESS = 0.05;
let audio = null;

export function play(notes) {
  if (document.documentElement.dataset.sound !== 'on') return;
  audio ??= new AudioContext();
  notes.forEach((frequency, i) => {
    const start = audio.currentTime + i * 0.09;
    const tone = new OscillatorNode(audio, { type: 'sine', frequency });
    const volume = new GainNode(audio, { gain: 0 });
    volume.gain.setValueAtTime(LOUDNESS, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.18);
  });
}
export const TAP = [420];
export const DONE = [523, 659];
