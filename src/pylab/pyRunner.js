// Bộ chạy chương trình Python của Level 3 (không có robot): print / input / turtle.
// Cùng giao diện với Runner của robot (start, tick, advance, pause, resume, stop, reset, state...).
//   Chạy thử: input() chờ học sinh gõ (onInput / provideInput), rùa đi có hoạt hình.
//   Chấm bài (opts.stdin = mảng các dòng): input() đọc lần lượt từng dòng, hết dòng thì EOFError;
//   câu hỏi trong input("...") KHÔNG in ra (để so kết quả cho công bằng); rùa vẽ ngay (không hoạt hình).
import { compile, createVM } from '../lang/index.js';
import { PyException } from '../lang/objects.js';
import { pyErr, EOFError } from '../lang/types.js';
import { Suspension } from '../lang/vm.js';
import { TurtleWorld, TURTLE_HZ, makeTurtleModule } from './turtle.js';

export const PY_BUDGET_PER_TICK = 20000;
const MAX_OUTPUT = 200_000; // ký tự — chấm bài: in quá nhiều thì dừng

export class PyRunner {
  constructor(opts = {}) {
    this.opts = opts;
    this.budget = opts.budget || PY_BUDGET_PER_TICK;
    this.seed = opts.seed === undefined ? 1 : opts.seed;
    this.judge = Array.isArray(opts.stdin);
    this.world = new TurtleWorld({ animate: opts.animate !== undefined ? opts.animate : !this.judge });
    this.state = 'idle';
    this.vm = null;
    this.error = null;
    this.output = '';
    this.acc = 0;
    this.programFinished = false;
    this.inputRequest = null;
    this.tickHook = null;
  }

  emit(name, ...args) { const fn = this.opts[name]; if (fn) fn(...args); }
  setState(s) { if (this.state === s) return; this.state = s; this.emit('onState', s); }

  check(source) {
    try { compile(source); return null; } catch (e) { if (e && e.isPySyntaxError) return e; throw e; }
  }

  write(text) {
    if (this.output.length < MAX_OUTPUT) this.output += text;
    this.emit('onOutput', text);
  }

  start(source) {
    this.world.reset();
    this.error = null;
    this.output = '';
    this.acc = 0;
    this.programFinished = false;
    this.inputRequest = null;
    const lines = this.judge ? this.opts.stdin.slice() : null;
    let code;
    try { code = compile(source); } catch (e) {
      if (e && e.isPySyntaxError) { this.error = e; this.vm = null; this.setState('error'); this.emit('onError', e); return false; }
      throw e;
    }
    const world = this.world;
    this.vm = createVM(code, {
      seed: this.seed,
      host: {
        write: (t) => this.write(t),
        input: (prompt) => {
          if (lines) {
            if (!lines.length) throw pyErr(EOFError, 'EOF when reading a line', 'eof_input', {});
            return lines.shift();
          }
          if (prompt) this.write(prompt);
          const s = new Suspension('input', { prompt, value: undefined });
          this.inputRequest = s;
          this.emit('onInput', prompt);
          return s;
        },
        helpText: () => (this.opts.helpText ? this.opts.helpText() : ''),
      },
      modules: new Map([['turtle', () => makeTurtleModule(world)]]),
      getTime: () => world.tick / TURTLE_HZ,
      wait: (sec) => {
        if (this.judge) return null; // chấm bài: không phải chờ thật
        const ticks = Math.round(sec * TURTLE_HZ);
        return ticks > 0 ? new Suspension('wait', { until: world.tick + ticks }) : null;
      },
    });
    this.setState('running');
    return true;
  }

  provideInput(text) {
    if (!this.inputRequest) return;
    this.inputRequest.data.value = String(text);
    // câu trả lời em gõ: giao diện hiện ngay sau câu hỏi (onEcho), không in thêm một dòng như kết quả
    if (this.opts.onEcho) {
      if (this.output.length < MAX_OUTPUT) this.output += String(text) + '\n';
      this.emit('onEcho', String(text));
    } else this.write(String(text) + '\n');
    this.inputRequest = null;
  }

  tick() {
    if (this.state !== 'running') return;
    this.programPhase();
    if (this.state !== 'running') return;
    this.world.step();
    if (this.programFinished && !this.world.isBusy()) this.finish();
    if (this.tickHook) this.tickHook(this.world, this);
  }

  programPhase() {
    const vm = this.vm;
    if (!vm || this.programFinished) return;
    if (vm.state === 'suspended') {
      const s = vm.suspension;
      if (s.kind === 'motion') { if (!this.world.isDone(s.data.id)) return; vm.resume(null); }
      else if (s.kind === 'wait') { if (this.world.tick < s.data.until) return; vm.resume(null); }
      else if (s.kind === 'input') { if (s.data.value === undefined) return; vm.resume(s.data.value); }
      else vm.resume(null);
    }
    const status = vm.run(this.budget);
    if (status === 'done') { this.programFinished = true; this.emit('onProgramEnd'); return; }
    if (status === 'error') {
      const e = vm.error;
      if (e instanceof PyException && e.type.name === 'SystemExit') { this.programFinished = true; this.emit('onProgramEnd'); return; }
      this.error = e;
      this.world.flush();
      this.setState('error');
      this.emit('onError', e);
    }
  }

  finish() { this.setState('done'); this.emit('onFinish'); }

  advance(dtMs, speed = 1) {
    if (this.state !== 'running' || this.inputRequest) return 0;
    this.acc += Math.min(dtMs, 100) / 1000 * TURTLE_HZ * speed;
    const n = Math.floor(this.acc);
    this.acc -= n;
    const now = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
    const t0 = now();
    let done = 0;
    while (done < n && this.state === 'running' && !this.inputRequest) {
      this.tick();
      done++;
      if (now() - t0 > 12) { this.acc = 0; break; }
    }
    return done;
  }

  pause() { if (this.state === 'running') this.setState('paused'); }
  resume() { if (this.state === 'paused') { this.acc = 0; this.setState('running'); } }

  stop() {
    if (this.state !== 'running' && this.state !== 'paused') return;
    this.vm = null;
    this.inputRequest = null;
    this.world.queue = []; this.world.cur = null;
    this.setState('stopped');
  }

  reset() {
    this.vm = null;
    this.inputRequest = null;
    this.error = null;
    this.output = '';
    this.world.reset();
    this.setState('idle');
  }

  isActive() { return this.state === 'running' || this.state === 'paused'; }

  currentLine() {
    if (!this.vm || !this.isActive() || this.programFinished) return 0;
    return this.vm.currentLine();
  }

  // Chạy không cần thời gian thực (chấm bài / kiểm thử). maxTicks: giới hạn thời gian (60 nhịp = 1 giây chạy).
  runHeadless(source, maxTicks = TURTLE_HZ * 5) {
    if (!this.start(source)) return this.state;
    let t = 0;
    while (this.state === 'running' && t < maxTicks) {
      this.tick();
      t++;
      if (this.output.length >= MAX_OUTPUT) break;
    }
    if (this.state === 'running') { this.timedOut = true; this.stop(); }
    return this.state;
  }
}
