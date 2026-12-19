import { advance, createRun, jobs, MAX_SPEED, MIN_SPEED, SPEED_STEP, repair, setSpeed, start, stop, tension, wreckPress } from './simulation.js?v=2';
import { openViewer } from './viewer.js?v=3';

const get = id => document.getElementById(id);
const format = new Intl.NumberFormat('en-US');
const consolePanel = document.querySelector('.console');
const speedPanel = document.querySelector('.speed');
const cameras = [...document.querySelectorAll('[data-station]')];
const jobPicker = get('job');
const slider = get('speed');
const speedNumber = get('speed-number');
const startButton = get('start');
const stopButton = get('stop');
const repairButton = get('repair');
const faultStages = {
  torn: { label: 'Web tear', action: 'Open web guard' },
  open: { label: 'Guard open', action: 'Clear torn web', notice: 'Clear the torn paper from the web path.' },
  cleared: { label: 'Web cleared', action: 'Rethread web', notice: 'Rethread the paper to close the guard and resume the job.' }
};
const phaseNames = { ready: 'Ready', running: 'Printing', stopped: 'Stopped', complete: 'Job complete', destroyed: 'Press destroyed' };
const run = createRun();
let viewer;
let sound;
let station = 'overview';
let bottleHeld = false;

function label(id, text) {
  const node = get(id);
  const value = String(text);
  if (node.textContent !== value) node.textContent = value;
}

function selectView(name) {
  station = name;
  if (station !== 'ink') bottleHeld = false;
  viewer?.select(station);
  for (const button of cameras) button.setAttribute('aria-pressed', String(button.dataset.station === station));
  inkControls();
}

function inkControls() {
  get('ink-action').hidden = station !== 'ink' || run.phase === 'destroyed';
  get('agent').hidden = bottleHeld;
  get('held-actions').hidden = !bottleHeld;
}

function holdBottle(held) {
  if (station !== 'ink' || run.phase === 'destroyed') return;
  bottleHeld = held;
  inkControls();
}

function pourAgent() {
  if (station !== 'ink' || !bottleHeld || !wreckPress(run)) return;
  selectView('overview');
  viewer?.detonate();
  get('blast-flash').dataset.fired = 'true';
  playImpact(true);
  hud();
  startButton.focus({ preventScroll: true });
}

function updateSettings() {
  slider.value = run.speed;
  speedNumber.value = run.speed;
  const limitRatio = (run.job.limit - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  get('speed-track').style.setProperty('--limit-position', limitRatio);
  get('speed-track').style.setProperty('--limit-percent', (100 * limitRatio) + '%');
  speedPanel.dataset.above = String(run.speed > run.job.limit);
  label('limit', run.job.limit);
  label('job-detail', run.job.mode + ' · ' + run.job.paper);
  label('target', format.format(run.job.length));
  get('output-bar').max = run.job.length;
}

function hud() {
  const fault = faultStages[run.phase];
  const destroyed = run.phase === 'destroyed';
  const danger = run.phase === 'running' && run.actual > run.job.limit;
  const phase = fault ? 'fault' : danger ? 'overspeed' : run.phase;
  if (consolePanel.dataset.phase !== phase) consolePanel.dataset.phase = phase;
  label('phase', fault ? fault.label : danger ? 'Overspeed' : phaseNames[phase]);
  label('actual', Math.round(run.actual));
  const load = tension(run);
  label('tension', load);
  get('tension-bar').value = load;
  label('good', format.format(Math.floor(run.good)));
  label('waste', format.format(Math.floor(run.waste)));
  label('tears', run.tears);
  get('output-bar').value = run.good;

  jobPicker.disabled = destroyed || run.phase === 'running' || !!fault || run.actual > 0;
  slider.disabled = speedNumber.disabled = get('suggested').disabled = destroyed;
  startButton.disabled = run.phase === 'running' || !!fault;
  stopButton.disabled = run.phase !== 'running';
  label('start', destroyed ? 'Reset press' : run.phase === 'complete' ? 'Run again' : run.good > 0 ? 'Resume press' : 'Start press');
  get('repair-panel').hidden = !fault;
  if (fault) {
    repairButton.disabled = run.actual > 0;
    if (repairButton.textContent !== fault.action) repairButton.textContent = fault.action;
  }
  let notice;
  if (destroyed) {
    notice = 'That’s going on the maintenance log.';
  } else if (fault) {
    notice = fault.notice ?? 'Web snapped at ' + run.tearSpeed + ' fpm. Open the guard to start recovery.';
  } else if (danger) {
    notice = 'Web tension rising. Lower the speed to avoid a tear.';
  } else if (run.phase === 'complete') {
    notice = 'Job complete. Run it again or choose another print job.';
  } else if (run.speed > run.job.limit) {
    notice = 'Set speed exceeds the suggested limit for this stock.';
  } else if (run.phase === 'running') {
    notice = 'Printing. Stay at or below the suggested speed.';
  } else if (run.phase === 'ready' && run.tears > 0) {
    notice = 'Web rethreaded. Ready to print.';
  } else {
    notice = run.good > 0 ? 'Press stopped. Resume to continue the job.' : 'Set a speed and start the press.';
  }
  label('notice', notice);
  inkControls();
}

function adjustSpeed(value) {
  setSpeed(run, value);
  updateSettings();
  hud();
}
function repairWeb() {
  if (!faultStages[run.phase]) return;
  repair(run);
  hud();
}

function enableSound() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  if (!sound) {
    const context = new Context();
    const motor = context.createOscillator();
    const volume = context.createGain();
    motor.type = 'triangle';
    volume.gain.value = 0;
    motor.connect(volume).connect(context.destination);
    motor.start();
    sound = { context, motor, volume, enabled: false };
  }
  sound.enabled = !sound.enabled;
  if (sound.enabled) sound.context.resume().catch(() => {});
  get('sound').setAttribute('aria-pressed', String(sound.enabled));
  label('sound', sound.enabled ? 'Sound on' : 'Sound off');
}

function updateSound() {
  if (!sound || sound.context.state !== 'running') return;
  const { context, motor, volume, enabled } = sound;
  const now = context.currentTime;
  motor.frequency.setTargetAtTime(42 + run.actual * .048, now, .08);
  volume.gain.setTargetAtTime(enabled ? (run.actual / MAX_SPEED) * .034 : 0, now, .09);
}

function playImpact(boom = false) {
  if (!sound?.enabled || sound.context.state !== 'running') return;
  const { context } = sound;
  const samples = Math.floor(context.sampleRate * (boom ? .98 : .24));
  const audio = context.createBuffer(1, samples, context.sampleRate);
  const values = audio.getChannelData(0);
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    const rumble = boom ? .33 * Math.sin(2 * Math.PI * (59 * t - 19 * t * t)) : 0;
    values[i] = ((Math.random() * 2 - 1) * .38 + rumble) * Math.exp(-t * 6.7) * Math.min(1, i / 80);
  }
  const burst = context.createBufferSource();
  const filter = context.createBiquadFilter();
  filter.type = boom ? 'lowpass' : 'bandpass';
  filter.frequency.value = boom ? 630 : 1410;
  filter.Q.value = .72;
  burst.buffer = audio;
  burst.connect(filter).connect(context.destination);
  burst.start();
}

for (const job of jobs) jobPicker.add(new Option(job.name, job.id));
for (const input of [slider, speedNumber]) {
  input.min = MIN_SPEED;
  input.max = MAX_SPEED;
  input.step = SPEED_STEP;
}
jobPicker.addEventListener('change', () => {
  const next = jobs.find(job => job.id === jobPicker.value);
  if (next) Object.assign(run, createRun(next));
  updateSettings();
  hud();
});
slider.addEventListener('input', () => adjustSpeed(slider.valueAsNumber));
speedNumber.addEventListener('change', () => adjustSpeed(speedNumber.valueAsNumber));
speedNumber.addEventListener('keydown', event => {
  if (event.key === 'Enter') adjustSpeed(speedNumber.valueAsNumber);
});
get('suggested').addEventListener('click', () => adjustSpeed(run.job.limit));
startButton.addEventListener('click', () => {
  if (run.phase === 'destroyed') {
    Object.assign(run, createRun(run.job));
    viewer?.resetBlast();
    get('blast-flash').dataset.fired = 'false';
    updateSettings();
  } else {
    start(run);
  }
  hud();
});
stopButton.addEventListener('click', () => { stop(run); hud(); });
repairButton.addEventListener('click', repairWeb);
for (const button of cameras) button.addEventListener('click', () => selectView(button.dataset.station));
get('reset-view').addEventListener('click', () => selectView('overview'));
get('specs-button').addEventListener('click', () => get('specs').showModal());
get('sound').addEventListener('click', enableSound);
get('agent').addEventListener('click', () => { holdBottle(true); get('pour-agent').focus(); });
get('return-agent').addEventListener('click', () => { holdBottle(false); get('agent').focus(); });
get('pour-agent').addEventListener('click', pourAgent);

try {
  viewer = openViewer(get('model'), action => {
    if (action === 'guard') repairWeb();
    if (action === 'ink') selectView('ink');
    if (action === 'bottle') holdBottle(true);
    if (action === 'pour') pourAgent();
  });
  get('model-message').hidden = true;
} catch (error) {
  console.warn('3D view unavailable', error);
  label('model-message', 'The 3D view requires WebGL. You can still run the press at the controls.');
  for (const button of [...cameras, get('reset-view')]) button.disabled = true;
}
updateSettings();
hud();

let last = performance.now();
let hudTime = 0;
document.addEventListener('visibilitychange', () => { last = performance.now(); });
function frame(now) {
  const elapsed = Math.min(.50, Math.max(0, (now - last) / 1000));
  last = now;
  const oldPhase = run.phase;
  for (let step = 0; step < elapsed; step += .05) advance(run, Math.min(.05, elapsed - step));
  const tore = run.phase === 'torn' && oldPhase !== 'torn';
  if (tore) {
    selectView('coater');
    playImpact();
  }
  viewer?.render(run, now / 1000, Math.min(.15, elapsed), bottleHeld);
  updateSound();
  if (now - hudTime > 90 || run.phase !== oldPhase) {
    hud();
    hudTime = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
