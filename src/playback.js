// The bar under a drill: play, replay, speed, and a timeline drawn over the
// chart of how many people are out. The simulator and TwinView both use it.
import { formatTime } from './format.js';

const [WIDTH, HEIGHT] = [600, 100];
const SHORTEST_SECONDS = 60;
const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;

export function curvePath(points, longest, people) {
  return points.map(({ seconds, safe }, i) =>
    `${i ? 'L' : 'M'}${((seconds / longest) * WIDTH).toFixed(1)} ${(HEIGHT - (safe / Math.max(people, 1)) * HEIGHT).toFixed(1)}`).join('');
}

export class Playback {
  constructor(box, { lines, keys = true, onPlay, onReplay, onReset, onSeek }) {
    box.classList.add('playback');
    box.innerHTML = `<button id="play" class="play-button magnetic" type="button">${icon('play')}<span></span></button>
      <button id="replay" class="tool" type="button" title="Watch it again from the start">${icon('back')}<span>From the start</span></button>
      <button id="reset" class="tool" type="button" title="Clear this drill">${icon('reset')}<span>Reset</span></button>
      <div class="track"><svg viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" aria-hidden="true"></svg>
        <input type="range" id="timeline" min="0" max="${SHORTEST_SECONDS}" step="0.2" value="0" aria-label="Moment in the drill">
        <p><span>People out over time</span><span id="track-note"></span><span id="track-end"></span></p></div>
      <fieldset class="switch" id="speed"><legend class="visually-hidden">Playback speed</legend>
        ${[1, 4, 12].map((n) => `<label><input type="radio" name="speed" value="${n}"${n === 4 ? ' checked' : ''}><span>${n}×</span></label>`).join('')}</fieldset>`;
    const find = (name) => box.querySelector(name);
    Object.assign(this, { box, play: find('#play'), timeline: find('#timeline'), end: find('#track-end'), note: find('#track-note') });
    this.lines = lines.map((name) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', `curve-${name}`);
      find('svg').append(path);
      return path;
    });
    this.play.addEventListener('click', onPlay);
    find('#replay').addEventListener('click', onReplay);
    find('#reset').addEventListener('click', onReset);
    // Several moves can arrive before the next picture; only the last one matters.
    let wanted = null;
    this.timeline.addEventListener('input', () => {
      if (wanted === null) requestAnimationFrame(() => { onSeek(wanted); wanted = null; });
      wanted = Number(this.timeline.value);
    });
    if (keys) window.addEventListener('keydown', (e) => {
      if (e.key !== ' ' || e.target.closest?.('button, a, input:not([type=range]), select, textarea, summary, dialog')) return;
      e.preventDefault();
      onPlay();
    });
  }

  get speed() {
    return Number(this.box.querySelector('input[name="speed"]:checked').value);
  }

  // `curves` are { points, people }, in the same order as `lines`.
  show({ seconds, length, playing, done, curves, note = '' }) {
    const longest = Math.max(length ?? SHORTEST_SECONDS, seconds, ...curves.map(({ points }) => points.at(-1)?.seconds ?? 0));
    this.timeline.max = longest;
    this.timeline.value = seconds;
    this.timeline.setAttribute('aria-valuetext', `${formatTime(seconds)} of ${formatTime(longest)}`);
    this.timeline.style.setProperty('--done', `${(seconds / longest) * 100}%`);
    this.end.textContent = length === null ? '' : formatTime(length);
    this.note.textContent = note;
    this.lines.forEach((path, i) => path.setAttribute('d', curvePath(curves[i].points, longest, curves[i].people)));
    const name = playing ? 'Pause' : done ? 'Run it again' : seconds > 0 ? 'Resume' : 'Start the drill';
    if (this.play.dataset.name === name) return;
    this.play.dataset.name = name;
    this.play.querySelector('span').textContent = name;
    this.play.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
    this.play.classList.toggle('running', playing);
  }
}
