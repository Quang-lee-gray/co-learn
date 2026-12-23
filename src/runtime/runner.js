// Bộ điều phối một lần chạy: biên dịch -> chạy máy ảo xen kẽ với bước mô phỏng 60 Hz.
// Mỗi nhịp: (1) chương trình chạy tới khi phải chờ hoặc hết ngân sách lệnh, (2) thế giới tiến 1 bước.
// Kết quả không phụ thuộc tốc độ máy hay tốc độ phát (0.5×…4×) => tất định.
// Bản 2.21 (VEXcode GO): chương trình có thể có nhiều kịch bản chạy song song — thêm "khi bắt đầu", "khi nhận tin",
// "khi đồng hồ > … giây". Mỗi kịch bản là một máy ảo riêng (dùng chung biến toàn cục), chạy xen kẽ trong cùng một nhịp.
import { compile, createVM, createCallVM } from '../lang/index.js';
import { PyException } from '../lang/objects.js';
import { World, TICK_HZ } from '../engine/world.js';
import { makeRobotModule } from './robotApi.js';
import { Suspension } from '../lang/vm.js';

export const BUDGET_PER_TICK = 10000;
const IDLE_FINISH_TICKS = TICK_HZ; // robot bị chặn 1 giây sau khi chương trình xong -> kết thúc

export class Runner {
  constructor(field, opts = {}) {
    this.opts = opts;
    this.budget = opts.budget || BUDGET_PER_TICK;
    this.seed = opts.seed === undefined ? 1 : opts.seed;
    this.setField(field);
  }

  // "Sân bẫy" (bản 2.21.0-beta.13): bật / tắt bẫy cho các lần chạy sau (null = sân bình thường)
  setSabotage(s) {
    this.opts.sabotage = s || null;
    this.world.setSabotage(s || null);
  }

  setField(field) {
    this.field = field;
    this.world = new World(field);
    if (this.opts && this.opts.sabotage) this.world.setSabotage(this.opts.sabotage);
    this.state = 'idle'; // idle | running | paused | done | error | stopped
    this.vm = null;
    this.error = null;
    this.acc = 0;
    this.programFinished = false;
    this.idleTicks = 0;
    this.inputRequest = null;
    this.tasks = [];
    this.handlers = new Map();
    this.timers = [];
    this.lastVm = null;
  }

  emit(name, ...args) {
    const fn = this.opts[name];
    if (fn) fn(...args);
  }

  setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.emit('onState', s);
  }

  // Biên dịch thử, trả về lỗi cú pháp (hoặc null)
  check(source) {
    try { compile(source); return null; } catch (e) {
      if (e && e.isPySyntaxError) return e;
      throw e;
    }
  }

  // keepWorld: chạy tiếp trên sân hiện tại, không đặt lại robot (bấm vào khối như VEXcode GO / Scratch)
  start(source, { keepWorld = false } = {}) {
    if (!keepWorld) this.world.reset();
    this.error = null;
    this.acc = 0;
    this.programFinished = false;
    this.idleTicks = 0;
    this.inputRequest = null;
    let code;
    try {
      code = compile(source);
    } catch (e) {
      if (e && e.isPySyntaxError) {
        this.error = e;
        this.vm = null;
        this.setState('error');
        this.emit('onError', e);
        return false;
      }
      throw e;
    }
    const world = this.world;
    this.tasks = [];
    this.handlers = new Map();
    this.timers = [];
    this.lastVm = null;
    const askInput = (prompt) => {
      if (prompt) this.emit('onOutput', prompt + '\n');
      const s = new Suspension('input', { prompt, value: undefined });
      this.inputRequest = s;
      this.emit('onInput', prompt);
      return s;
    };
    const robot = makeRobotModule(world, {
      warn: (code, params) => this.emit('onWarn', code, params),
      write: (t) => this.emit('onOutput', t),
      clearConsole: () => this.emit('onClearConsole'),
      fontColor: (c) => this.emit('onFontColor', c),
      ask: askInput,
      spawn: (fn) => { this.spawnTask(fn); },
      onEvent: (name, fn) => { if (!this.handlers.has(name)) this.handlers.set(name, []); this.handlers.get(name).push(fn); },
      onTimer: (sec, fn) => { this.timers.push({ sec, fn, fired: false }); },
      timerReset: () => { for (const t of this.timers) t.fired = false; },
      broadcast: (name, wait) => {
        const started = [];
        for (const fn of this.handlers.get(name) || []) {
          // kịch bản đang chạy dở cùng tin này: chạy lại từ đầu (như VEXcode / Scratch)
          for (const t of this.tasks) if (t.fn === fn && !t.done) t.done = true;
          started.push(this.spawnTask(fn));
        }
        return wait && started.length ? new Suspension('broadcast', { tasks: started }) : null;
      },
      stopProject: () => { this.stopAllTasks(); return new Suspension('halt', {}); },
    });
    this.vm = createVM(code, {
      seed: this.seed,
      host: {
        write: (t) => this.emit('onOutput', t),
        input: (prompt) => {
          if (prompt) this.emit('onOutput', prompt);
          const s = new Suspension('input', { prompt, value: undefined });
          this.inputRequest = s;
          this.emit('onInput', prompt);
          return s;
        },
        helpText: () => this.opts.helpText ? this.opts.helpText() : '',
      },
      modules: new Map([['robot', robot]]),
      globals: new Map([['robot', robot]]),
      getTime: () => world.time,
      wait: (sec) => {
        const ticks = Math.round(sec * TICK_HZ);
        return ticks > 0 ? new Suspension('wait', { until: world.tick + ticks }) : null;
      },
    });
    this.tasks = [{ vm: this.vm, fn: null, done: false, main: true }];
    this.setState('running');
    return true;
  }

  // kịch bản mới: máy ảo phụ gọi hàm của chương trình
  spawnTask(fn) {
    const t = { vm: createCallVM(fn, this.vm), fn, done: false };
    this.tasks.push(t);
    return t;
  }

  stopAllTasks() {
    for (const t of this.tasks) t.done = true;
    this.timers = [];
    this.halted = true;
  }

  // Trả lời cho input()
  provideInput(text) {
    if (this.inputRequest) {
      this.inputRequest.data.value = String(text);
      if (this.inputRequest.data.onAnswer) this.inputRequest.data.onAnswer(String(text));
      if (this.opts.onEcho) this.emit('onEcho', String(text));
      else this.emit('onOutput', String(text) + '\n');
      this.inputRequest = null;
    }
  }

  // Một nhịp mô phỏng
  tick() {
    if (this.state !== 'running') return;
    this.programPhase();
    if (this.state !== 'running') return;
    this.world.step();
    if (this.programFinished) {
      const r = this.world.robot;
      if (!r.motion) this.finish();
      else if (r.lastBlocked) {
        if (++this.idleTicks >= IDLE_FINISH_TICKS) { this.world.cmdStop(); this.finish(); }
      } else this.idleTicks = 0;
    }
    // móc theo dõi sau mỗi nhịp (chấm bài học: ghi lại va chạm, vùng đã đi qua, dừng khi về đích…)
    if (this.tickHook) this.tickHook(this.world, this);
    // bộ quan sát chỉ đọc (hộp đen: đường đi, biến, va chạm — bản 2.21.0-beta.10)
    if (this.observers) for (const o of this.observers) o(this.world, this);
  }

  // Kết thúc lần chạy ngay lập tức và coi như đã chạy xong (bài học: robot đã đạt mục tiêu / hết giờ)
  finishEarly() {
    if (this.state !== 'running' && this.state !== 'paused') return;
    this.vm = null;
    this.tasks = [];
    this.inputRequest = null;
    this.programFinished = true;
    this.world.cmdStop();
    this.finish();
  }

  programPhase() {
    if (!this.vm || this.programFinished) return;
    this.halted = false;
    // khi đồng hồ > … giây
    if (this.timers.length) {
      const now = this.world.timerValue();
      for (const tm of this.timers) if (!tm.fired && now > tm.sec) { tm.fired = true; this.spawnTask(tm.fn); }
    }
    for (let i = 0; i < this.tasks.length; i++) {
      const t = this.tasks[i];
      if (t.done) continue;
      this.runTask(t);
      if (this.state !== 'running') return;
      if (this.halted) break;
    }
    this.tasks = this.tasks.filter((t) => !t.done);
    const waitingTimer = this.timers.some((tm) => !tm.fired);
    if (this.halted || (!this.tasks.length && !waitingTimer)) {
      this.programFinished = true;
      if (this.halted) this.world.cmdStop();
      this.emit('onProgramEnd');
    }
  }

  runTask(t) {
    const vm = t.vm;
    if (vm.state === 'suspended') {
      const s = vm.suspension;
      if (s.kind === 'motion') {
        if (!this.world.isDone(s.data.id)) return;
        vm.resume(null);
      } else if (s.kind === 'wait') {
        if (this.world.tick < s.data.until) return;
        vm.resume(null);
      } else if (s.kind === 'input') {
        if (s.data.value === undefined) return;
        vm.resume(s.data.value);
      } else if (s.kind === 'broadcast') {
        if (s.data.tasks.some((x) => !x.done)) return;
        vm.resume(null);
      } else if (s.kind === 'halt') {
        t.done = true;
        return;
      } else {
        vm.resume(null);
      }
    }
    const status = vm.run(this.budget);
    this.lastVm = vm;
    if (status === 'done') {
      t.done = true;
    } else if (status === 'error') {
      const e = vm.error;
      if (e instanceof PyException && e.type.name === 'SystemExit') {
        this.stopAllTasks();
        return;
      }
      this.error = e;
      this.world.cmdStop();
      this.setState('error');
      this.emit('onError', e);
    }
  }

  finish() {
    this.setState('done');
    this.emit('onFinish');
  }

  // Gọi mỗi khung hình: chạy số nhịp tương ứng thời gian thực × tốc độ.
  advance(dtMs, speed = 1) {
    if (this.state !== 'running') return 0;
    if (this.inputRequest) return 0; // đang chờ học sinh nhập
    this.acc += Math.min(dtMs, 100) / 1000 * TICK_HZ * speed;
    const n = Math.floor(this.acc);
    this.acc -= n;
    const now = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
    const t0 = now();
    let done = 0;
    // dừng ngay sau nhịp có input(): thế giới mô phỏng đứng yên trong lúc chờ (luôn giống nhau, không phụ thuộc khung hình)
    while (done < n && this.state === 'running' && !this.inputRequest) {
      this.tick();
      done++;
      // máy yếu: không cố bù nhịp, chấp nhận chạy chậm hơn để giao diện vẫn mượt
      if (now() - t0 > 12) { this.acc = 0; break; }
    }
    return done;
  }

  pause() { if (this.state === 'running') this.setState('paused'); }
  resume() { if (this.state === 'paused') { this.acc = 0; this.setState('running'); } }

  stop() {
    if (this.state === 'running' || this.state === 'paused') {
      this.vm = null;
      this.inputRequest = null;
      this.world.cmdStop();
      this.setState('stopped');
    }
  }

  reset() {
    this.vm = null;
    this.inputRequest = null;
    this.error = null;
    this.world.reset();
    this.setState('idle');
  }

  isActive() { return this.state === 'running' || this.state === 'paused'; }

  currentLine() {
    if (!this.vm || !this.isActive()) return 0;
    if (this.programFinished) return 0;
    return (this.lastVm || this.vm).currentLine();
  }

  // Chạy không cần thời gian thực (dùng cho kiểm thử / chấm bài)
  runHeadless(source, maxTicks = 60 * 600) {
    if (!this.start(source)) return this.state;
    let t = 0;
    while (this.state === 'running' && t < maxTicks) { this.tick(); t++; }
    return this.state;
  }
}
