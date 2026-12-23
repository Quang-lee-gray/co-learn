// Chạy chương trình của bài học không hiển thị: chấm các sân thử phụ, tính hình mẫu / kết quả mẫu từ lời giải.
import { Runner } from '../runtime/runner.js';
import { TICK_HZ } from '../engine/world.js';
import { attachGrading } from './grader.js';
import { lessonField, trailToPolylines } from './lessonModel.js';

export const LESSON_SEED = 1;

// Môi trường cung cấp cách dịch khối -> Python (trình duyệt dùng Blockly của trang, kiểm thử dùng Blockly headless)
export const env = {
  blocksToPython: null,   // (state) => code
  blockCount: null,       // (state) => số khối của chương trình
};

export function solutionSource(lesson) {
  if (lesson.solution.python) return lesson.solution.python;
  if (lesson.solution.blocks && env.blocksToPython) return env.blocksToPython(lesson.solution.blocks);
  return '';
}

export function solutionMode(lesson) {
  return lesson.solution.python && !lesson.solution.blocks ? 'python' : (lesson.solution.blocks ? 'blocks' : 'python');
}

export function needsReference(lesson) {
  const all = [...lesson.pass, ...lesson.stars2, ...lesson.stars3];
  return all.some((c) => c.type === 'drawShape' || (c.type === 'output' && c.matchSolution)) || !!lesson.illustration.path;
}

// Chạy lời giải mẫu trên một sân thử: nét vẽ, kết quả in ra, đường đi (để vẽ hình minh họa)
export function computeReference(lesson, variant, fieldDefs, source) {
  const src = source === undefined ? solutionSource(lesson) : source;
  const field = lessonField(lesson, variant, fieldDefs);
  let output = '';
  const path = [[field.start.x, field.start.y]];
  const runner = new Runner(field, { seed: LESSON_SEED, onOutput: (t) => { output += t; } });
  if (!src || !runner.start(src)) return { trail: [], output: '', path, ok: false };
  const max = Math.ceil(lesson.timeLimit * TICK_HZ);
  let n = 0;
  while (runner.state === 'running' && n < max) {
    runner.tick();
    n++;
    if (n % 6 === 0) {
      const r = runner.world.robot;
      const last = path[path.length - 1];
      if (Math.hypot(r.x - last[0], r.y - last[1]) > 1.5) path.push([r.x, r.y]);
    }
    if (runner.world.events.length > 500) runner.world.events.length = 0;
  }
  const r = runner.world.robot;
  path.push([r.x, r.y]);
  return {
    trail: runner.world.trail.map((s) => ({ x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 })),
    output,
    path,
    ok: runner.state === 'done',
  };
}

export function guidesFromReference(ref) {
  return trailToPolylines(ref.trail).map((g) => ({ ...g, color: '#059669', width: 2.5 }));
}

function makeRun(lesson, variant, source, { info, reference, fieldDefs, field, sabotage }) {
  const f = field || lessonField(lesson, variant, fieldDefs);
  let ctl = null;
  const runner = new Runner(f, { seed: LESSON_SEED, sabotage: sabotage || null, onOutput: (t) => { if (ctl) ctl.recorder.output += t; } });
  ctl = attachGrading(runner, lesson, { info, reference, variant });
  const started = runner.start(source);
  return { runner, ctl, started, maxTicks: Math.ceil(lesson.timeLimit * TICK_HZ) + 120 };
}

// Chạy đồng bộ (kiểm thử, hoặc chương trình ngắn)
export function runVariantSync(lesson, variant, source, opts) {
  const { runner, ctl, maxTicks } = makeRun(lesson, variant, source, opts);
  let n = 0;
  while (runner.state === 'running' && n < maxTicks) {
    runner.tick();
    n++;
    if (runner.world.events.length > 500) runner.world.events.length = 0;
  }
  if (runner.state === 'running') { ctl.recorder.timedOut = true; runner.finishEarly(); }
  const result = ctl.evaluate();
  ctl.detach();
  return { result, runner };
}

// Chạy từng phần nhỏ để giao diện không bị đứng (mỗi lượt tối đa ~8 ms); có thể hủy.
export function runVariantAsync(lesson, variant, source, opts, onProgress) {
  const { runner, ctl, maxTicks } = makeRun(lesson, variant, source, opts);
  let cancelled = false;
  const promise = new Promise((resolve) => {
    let n = 0;
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const slice = () => {
      if (cancelled) { ctl.detach(); resolve(null); return; }
      const t0 = now();
      while (runner.state === 'running' && n < maxTicks && now() - t0 < 8) {
        runner.tick();
        n++;
        if (runner.world.events.length > 500) runner.world.events.length = 0;
      }
      if (runner.state === 'running' && n < maxTicks) {
        if (onProgress) onProgress(Math.min(1, n / maxTicks));
        setTimeout(slice, 0);
        return;
      }
      if (runner.state === 'running') { ctl.recorder.timedOut = true; runner.finishEarly(); }
      const result = ctl.evaluate();
      ctl.detach();
      resolve(result);
    };
    setTimeout(slice, 0);
  });
  return { promise, cancel: () => { cancelled = true; } };
}
