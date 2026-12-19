export const MIN_SPEED = 100;
export const MAX_SPEED = 800;
export const SPEED_STEP = 10;

export const jobs = [
  { id: 'postcards', name: 'Coated postcards', mode: 'High-coverage color', paper: '220 gsm gloss', limit: 420, length: 840 },
  { id: 'catalog', name: 'Retail catalog', mode: 'Full color', paper: '115 gsm silk', limit: 490, length: 1120 },
  { id: 'statements', name: 'Monthly statements', mode: 'Mono', paper: '80 gsm uncoated', limit: 720, length: 1340 }
];

const productionScale = 4;
const repairs = { torn: 'open', open: 'cleared', cleared: 'ready' };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createRun(job = jobs[0]) {
  return { job, phase: 'ready', speed: job.limit, actual: 0, good: 0, waste: 0, tears: 0, strain: 0, footage: 0, tearSpeed: 0 };
}

export function setSpeed(run, value) {
  if (Number.isFinite(value)) run.speed = clamp(Math.round(value / SPEED_STEP) * SPEED_STEP, MIN_SPEED, MAX_SPEED);
}

export function start(run) {
  if (run.phase === 'complete') {
    Object.assign(run, createRun(run.job), { speed: run.speed });
  }
  if (run.phase === 'ready' || run.phase === 'stopped') run.phase = 'running';
}

export function stop(run) {
  if (run.phase === 'running') run.phase = 'stopped';
}

export function wreckPress(run) {
  if (run.phase === 'destroyed') return false;
  run.phase = 'destroyed';
  run.actual = 0;
  run.strain = 0;
  return true;
}

export function repair(run) {
  if (run.actual === 0 && repairs[run.phase]) {
    run.phase = repairs[run.phase];
    run.strain = 0;
  }
}

export function advance(run, dt) {
  const running = run.phase === 'running';
  const goal = running ? run.speed : 0;
  const ramp = running ? (goal < run.actual ? 650 : 400) : 1600;
  run.actual += clamp(goal - run.actual, -ramp * dt, ramp * dt);
  const distance = run.actual / 60 * dt * productionScale;
  run.footage += distance;

  if (running && run.actual > run.job.limit) {
    const overspeed = run.actual - run.job.limit;
    run.strain += dt * (.90 + overspeed / 160);
    run.waste += distance;
    if (run.strain >= 1) {
      run.strain = 1;
      run.phase = 'torn';
      run.tearSpeed = Math.round(run.actual);
      run.tears += 1;
      run.waste += 24;
    }
    return;
  }

  run.strain = Math.max(0, run.strain - dt * 1.5);
  if (running) {
    run.good = Math.min(run.job.length, run.good + distance);
    if (run.good === run.job.length) run.phase = 'complete';
  }
}

export function tension(run) {
  if (run.phase === 'torn' || run.phase === 'open' || run.phase === 'cleared') return 0;
  return Math.round(Math.min(100, run.actual / run.job.limit * 62 + run.strain * 39));
}
