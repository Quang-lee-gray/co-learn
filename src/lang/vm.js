// Máy ảo ngăn xếp chạy bytecode từ compiler.js.
// - run(budget): chạy tối đa `budget` lệnh rồi trả quyền điều khiển (không bao giờ treo trình duyệt).
// - Hàm có sẵn có thể trả về Suspension để VM đứng chờ (robot đang đi, robot.wait...).
// - Gọi hàm Python không dùng đệ quy JS (khung lệnh nằm trên heap).
import { OP } from './compiler.js';
import {
  PyFloat, PyList, PyTuple, PyDict, PySet, PySlice, PyFunction, PyBuiltin, PyBoundMethod, PyType,
  PyException, PyModule, PyIterator, STOP, pyBool, pyStr, pyRepr, typeName,
} from './objects.js';
import {
  binaryOp, inplaceOp, unaryOp, compareOp, getItem, setItem, delItem, getIter, iterToArray,
  getAttr, setAttr, formatValue, checkHashable,
} from './ops.js';
import {
  pyErr, TypeError_, ValueError, NameError, UnboundLocalError, RecursionError, RuntimeError,
  TimeoutError, ImportError, ModuleNotFoundError, isSubtype, SyntaxError_,
} from './types.js';
import { suggest } from './errors.js';

export class Suspension {
  constructor(kind, data) {
    this.kind = kind;   // 'motion' | 'wait' | 'input' ...
    this.data = data || {};
  }
}

const FRAME_PUSHED = Symbol('FRAME_PUSHED');
const EMPTY = Object.freeze([]);

class Frame {
  constructor(code, func, locals, env, globals) {
    this.code = code;
    this.func = func;
    this.pc = 0;
    this.stack = [];
    this.locals = locals;
    this.env = env;
    this.globals = globals;
    this.blocks = [];
    this.excStack = [];
    this.isBoundary = false;
  }
}

export class VM {
  constructor(code, opts = {}) {
    this.globals = opts.globals || new Map();
    this.builtins = opts.builtins || new Map();
    this.modules = opts.modules || new Map();
    this.host = opts.host || {};
    this.maxDepth = opts.maxDepth || 500;
    this.frames = [];
    this.state = 'ready'; // ready | suspended | done | error
    this.suspension = null;
    this.error = null;
    this.steps = 0;
    this.stepLimit = 0;
    this.boundaryValue = null;
    this.pendingThrow = null;
    this.lastError = null;
    if (!this.globals.has('__name__')) this.globals.set('__name__', '__main__');
    this.frames.push(new Frame(code, null, [], null, this.globals));
  }

  write(text) { if (this.host.write) this.host.write(text); }

  currentLine() {
    const f = this.frames[this.frames.length - 1];
    if (!f) return 0;
    return f.code.lines[Math.max(0, f.pc - 1)] || f.code.firstLine || 0;
  }

  // Ngăn xếp gọi hàm hiện tại: [{name, line}]
  callStack() {
    return this.frames.map((f) => ({ name: f.code.name, line: f.code.lines[Math.max(0, f.pc - 1)] || 0 }));
  }

  resume(value) {
    if (this.state !== 'suspended') return;
    const f = this.frames[this.frames.length - 1];
    f.stack.push(value === undefined ? null : value);
    this.suspension = null;
    this.state = 'ready';
  }

  resumeThrow(exc) {
    if (this.state !== 'suspended') return;
    this.suspension = null;
    this.pendingThrow = exc;
    this.state = 'ready';
  }

  // Chạy tối đa `budget` lệnh. Trả về 'yield' | 'suspended' | 'done' | 'error'.
  run(budget) {
    if (this.state === 'done' || this.state === 'error' || this.state === 'suspended') return this.state;
    this.stepLimit = this.steps + budget;
    if (this.pendingThrow) {
      const e = this.pendingThrow;
      this.pendingThrow = null;
      if (!this.handleError(e, 0)) return this.fail();
    }
    for (;;) {
      let r;
      try {
        r = this.loop();
      } catch (e) {
        if (this.handleError(e, 0)) continue;
        return this.fail();
      }
      if (r === 'boundary') continue; // không xảy ra ở mức ngoài cùng
      return r;
    }
  }

  fail() {
    this.state = 'error';
    this.error = this.lastError;
    return 'error';
  }

  // Chuyển lỗi JS bất kỳ thành ngoại lệ Python
  toPyException(e) {
    if (e instanceof PyException) return e;
    if (e && e.isPySyntaxError) {
      const x = new PyException(SyntaxError_, [e.code], e.code, e.params);
      x.line = e.line;
      return x;
    }
    if (e instanceof RangeError && /call stack/i.test(e.message)) {
      return pyErr(RecursionError, 'maximum recursion depth exceeded', 'recursion', {});
    }
    const x = pyErr(RuntimeError, 'internal error: ' + (e && e.message), 'internal_error', { message: String(e && e.message) });
    x.internal = e;
    return x;
  }

  captureTraceback() {
    return this.callStack();
  }

  // Tìm khối except/finally gần nhất. floor: không gỡ quá độ sâu này (dùng cho callSync).
  handleError(e, floor) {
    const exc = this.toPyException(e);
    if (!exc.traceback) {
      exc.traceback = this.captureTraceback();
      if (!exc.line) exc.line = this.currentLine();
    }
    while (this.frames.length > floor) {
      const f = this.frames[this.frames.length - 1];
      if (f.blocks.length) {
        const b = f.blocks.pop();
        f.stack.length = b.sp;
        f.stack.push(exc);
        f.excStack.push(exc);
        f.pc = b.handler;
        return true;
      }
      this.frames.pop();
      if (f.isBoundary) break;
    }
    this.lastError = exc;
    return false;
  }

  currentHandledException() {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const es = this.frames[i].excStack;
      if (es.length) return es[es.length - 1];
    }
    return null;
  }

  pushFrame(frame) {
    if (this.frames.length >= this.maxDepth) {
      throw pyErr(RecursionError, 'maximum recursion depth exceeded', 'recursion', { func: frame.code.name });
    }
    this.frames.push(frame);
  }

  makeFrame(fn, args, kwargs) {
    const code = fn.code;
    const locals = new Array(code.nlocals);
    const n = code.argcount;
    if (kwargs === null && code.varargIndex < 0 && code.kwargIndex < 0 && code.kwonlyCount === 0 && args.length === n) {
      for (let i = 0; i < n; i++) locals[i] = args[i];
    } else {
      this.bindArgs(fn, code, locals, args, kwargs);
    }
    const f = new Frame(code, fn, locals, null, fn.globals);
    f.env = { vars: locals, parent: fn.env, code };
    return f;
  }

  bindArgs(fn, code, locals, args, kwargs) {
    const n = code.argcount;
    const fname = code.name;
    const npos = Math.min(args.length, n);
    for (let i = 0; i < npos; i++) locals[i] = args[i];
    if (args.length > n) {
      if (code.varargIndex >= 0) locals[code.varargIndex] = new PyTuple(args.slice(n));
      else {
        const nd = fn.defaults.length;
        throw pyErr(TypeError_, `${fname}() takes ${n} positional argument${n === 1 ? '' : 's'} but ${args.length} ${args.length === 1 ? 'was' : 'were'} given`,
          'too_many_args', { func: fname, expected: n, min: n - nd, given: args.length });
      }
    } else if (code.varargIndex >= 0) {
      locals[code.varargIndex] = new PyTuple([]);
    }
    let kwdict = null;
    if (code.kwargIndex >= 0) { kwdict = new PyDict(); locals[code.kwargIndex] = kwdict; }
    if (kwargs) {
      for (const [k, v] of kwargs) {
        const idx = code.paramIndex.get(k);
        if (idx === undefined) {
          if (kwdict) { kwdict.setItem(k, v); continue; }
          throw pyErr(TypeError_, `${fname}() got an unexpected keyword argument '${k}'`, 'unexpected_kwarg',
            { func: fname, name: k, suggestion: suggest(k, [...code.paramIndex.keys()]) });
        }
        if (locals[idx] !== undefined) {
          throw pyErr(TypeError_, `${fname}() got multiple values for argument '${k}'`, 'multiple_values', { func: fname, name: k });
        }
        locals[idx] = v;
      }
    }
    const defs = fn.defaults;
    const nd = defs.length;
    const missing = [];
    for (let i = 0; i < n; i++) {
      if (locals[i] === undefined) {
        const di = i - (n - nd);
        if (di >= 0) locals[i] = defs[di];
        else missing.push(code.argnames[i]);
      }
    }
    let kdi = 0;
    for (let j = 0; j < code.kwonlyCount; j++) {
      const idx = n + j;
      const hasDef = code.kwonlyHasDefault[j];
      if (locals[idx] === undefined) {
        if (hasDef) locals[idx] = fn.kwdefaults[kdi];
        else missing.push(code.kwonlyNames[j]);
      }
      if (hasDef) kdi++;
    }
    if (missing.length) {
      const list = missing.map((m) => `'${m}'`).join(' and ');
      throw pyErr(TypeError_, `${fname}() missing ${missing.length} required positional argument${missing.length > 1 ? 's' : ''}: ${list}`,
        'missing_args', { func: fname, names: missing, count: missing.length });
    }
  }

  callNonPy(fn, args, kwargs) {
    if (fn instanceof PyBuiltin) return fn.fn(args, kwargs, this);
    if (fn instanceof PyBoundMethod) {
      const m = fn.fn;
      if (m instanceof PyBuiltin) return m.fn([fn.self, ...args], kwargs, this);
      if (m instanceof PyFunction) return this.invoke(m, [fn.self, ...args], kwargs);
    }
    if (fn instanceof PyType) {
      if (fn.isExc) {
        if (kwargs && kwargs.size) throw pyErr(TypeError_, `${fn.name}() takes no keyword arguments`, 'no_kwargs', { func: fn.name });
        return new PyException(fn, args.slice());
      }
      if (fn.construct) return fn.construct(args, kwargs, this);
      throw pyErr(TypeError_, `cannot create '${fn.name}' instances`, 'cannot_create', { type: fn.name });
    }
    throw pyErr(TypeError_, `'${typeName(fn)}' object is not callable`, 'not_callable', { type: typeName(fn), value: shortRepr(fn) });
  }

  invoke(fn, args, kwargs) {
    if (fn instanceof PyFunction) {
      this.pushFrame(this.makeFrame(fn, args, kwargs));
      return FRAME_PUSHED;
    }
    return this.callNonPy(fn, args, kwargs);
  }

  // Gọi hàm Python một cách đồng bộ (cho sorted(key=...), map, filter...). Không được dừng chờ robot.
  callSync(fn, args, kwargs = null) {
    if (!(fn instanceof PyFunction)) {
      const r = this.callNonPy(fn, args, kwargs);
      if (r instanceof Suspension) throw pyErr(RuntimeError, 'cannot wait here', 'suspend_in_callback', {});
      if (r === FRAME_PUSHED) return this.finishSync(this.frames.length - 1);
      return r;
    }
    const depth = this.frames.length;
    const frame = this.makeFrame(fn, args, kwargs);
    this.pushFrame(frame);
    return this.finishSync(depth);
  }

  finishSync(depth) {
    const frame = this.frames[depth];
    frame.isBoundary = true;
    const savedLimit = this.stepLimit;
    this.stepLimit = this.steps + 3_000_000;
    try {
      for (;;) {
        let r;
        try {
          r = this.loop();
        } catch (e) {
          if (this.handleError(e, depth)) continue;
          throw this.lastError;
        }
        if (r === 'boundary') return this.boundaryValue;
        // bị dừng chờ hoặc chạy quá lâu bên trong hàm gọi lại
        this.frames.length = depth;
        if (r === 'suspended') {
          this.suspension = null;
          throw pyErr(RuntimeError, 'cannot wait here', 'suspend_in_callback', {});
        }
        throw pyErr(TimeoutError, 'callback ran too long', 'callback_too_long', {});
      }
    } finally {
      this.stepLimit = savedLimit;
      if (this.state !== 'error') this.state = 'ready';
    }
  }

  nameError(name, f) {
    const cands = [...this.globals.keys(), ...this.builtins.keys()];
    if (f && f.code.varnames) cands.push(...f.code.varnames.filter((v) => !v.startsWith('.')));
    return pyErr(NameError, `name '${name}' is not defined`, 'name_not_defined', { name, suggestion: suggest(name, cands) });
  }

  importModule(name) {
    let m = this.modules.get(name);
    if (typeof m === 'function') { m = m(this); this.modules.set(name, m); }
    if (!m) {
      throw pyErr(ModuleNotFoundError, `No module named '${name}'`, 'no_module',
        { name, available: [...this.modules.keys()].filter((k) => !k.startsWith('_')) });
    }
    return m;
  }

  // ------------------------------------------------------------------ vòng lặp chính
  loop() {
    let f = this.frames[this.frames.length - 1];
    let code = f.code, ops = code.ops, args = code.args, consts = code.consts, names = code.names;
    let stack = f.stack, locals = f.locals;
    const globals = this.globals, builtins = this.builtins;
    let steps = this.steps;
    const limit = this.stepLimit;

    for (;;) {
      if (steps >= limit) { this.steps = steps; this.state = 'ready'; return 'yield'; }
      steps++;
      const pc = f.pc++;
      const arg = args[pc];
      switch (ops[pc]) {
        case OP.NOP: break;
        case OP.POP_TOP: stack.pop(); break;
        case OP.DUP_TOP: stack.push(stack[stack.length - 1]); break;
        case OP.DUP_TOP_TWO: { const n = stack.length; stack.push(stack[n - 2], stack[n - 1]); break; }
        case OP.ROT_TWO: { const n = stack.length; const t = stack[n - 1]; stack[n - 1] = stack[n - 2]; stack[n - 2] = t; break; }
        case OP.ROT_THREE: {
          const n = stack.length; const c = stack[n - 1];
          stack[n - 1] = stack[n - 2]; stack[n - 2] = stack[n - 3]; stack[n - 3] = c;
          break;
        }
        case OP.LOAD_CONST: stack.push(consts[arg]); break;
        case OP.LOAD_FAST: {
          const v = locals[arg];
          if (v === undefined) {
            this.steps = steps;
            const name = code.varnames[arg];
            throw pyErr(UnboundLocalError, `cannot access local variable '${name}' where it is not associated with a value`,
              'unbound_local', { name, func: code.name, isGlobal: globals.has(name) });
          }
          stack.push(v);
          break;
        }
        case OP.STORE_FAST: locals[arg] = stack.pop(); break;
        case OP.DELETE_FAST:
          if (locals[arg] === undefined) {
            const name = code.varnames[arg];
            throw pyErr(UnboundLocalError, `cannot access local variable '${name}'`, 'unbound_local', { name, func: code.name, isGlobal: false });
          }
          locals[arg] = undefined;
          break;
        case OP.LOAD_DEREF: {
          let e = f.env;
          for (let d = arg >>> 16; d > 0; d--) e = e.parent;
          const v = e.vars[arg & 0xffff];
          if (v === undefined) {
            const name = e.code.varnames[arg & 0xffff];
            throw pyErr(NameError, `cannot access free variable '${name}'`, 'unbound_free', { name });
          }
          stack.push(v);
          break;
        }
        case OP.STORE_DEREF: {
          let e = f.env;
          for (let d = arg >>> 16; d > 0; d--) e = e.parent;
          e.vars[arg & 0xffff] = stack.pop();
          break;
        }
        case OP.LOAD_GLOBAL: {
          const name = names[arg];
          let v = f.globals.get(name);
          if (v === undefined) {
            v = builtins.get(name);
            if (v === undefined) { this.steps = steps; throw this.nameError(name, f); }
          }
          stack.push(v);
          break;
        }
        case OP.STORE_GLOBAL: f.globals.set(names[arg], stack.pop()); break;
        case OP.DELETE_GLOBAL:
          if (!f.globals.delete(names[arg])) throw this.nameError(names[arg], f);
          break;
        case OP.LOAD_ATTR: {
          const n = stack.length - 1;
          stack[n] = getAttr(stack[n], names[arg]);
          break;
        }
        case OP.STORE_ATTR: { const obj = stack.pop(); const v = stack.pop(); setAttr(obj, names[arg], v); break; }
        case OP.DELETE_ATTR: { const obj = stack.pop(); setAttr(obj, names[arg], undefined); break; }
        case OP.LOAD_SUBSCR: { const k = stack.pop(); const n = stack.length - 1; stack[n] = getItem(stack[n], k); break; }
        case OP.STORE_SUBSCR: { const k = stack.pop(); const o = stack.pop(); const v = stack.pop(); setItem(o, k, v); break; }
        case OP.DELETE_SUBSCR: { const k = stack.pop(); const o = stack.pop(); delItem(o, k); break; }
        case OP.BUILD_SLICE: {
          const step = arg === 3 ? stack.pop() : null;
          const stop = stack.pop();
          const start = stack.pop();
          stack.push(new PySlice(start, stop, step));
          break;
        }
        case OP.BINARY_OP: {
          const b = stack.pop();
          const n = stack.length - 1;
          const a = stack[n];
          if (typeof a === 'number' && typeof b === 'number' && arg <= 2) {
            const r = arg === 0 ? a + b : arg === 1 ? a - b : a * b;
            if (Number.isSafeInteger(r)) { stack[n] = r === 0 ? 0 : r; break; }
          }
          stack[n] = binaryOp(arg, a, b);
          break;
        }
        case OP.INPLACE_OP: {
          const b = stack.pop();
          const n = stack.length - 1;
          const a = stack[n];
          if (typeof a === 'number' && typeof b === 'number' && arg <= 1) {
            const r = arg === 0 ? a + b : a - b;
            if (Number.isSafeInteger(r)) { stack[n] = r; break; }
          }
          stack[n] = inplaceOp(arg, a, b);
          break;
        }
        case OP.UNARY_OP: { const n = stack.length - 1; stack[n] = unaryOp(arg, stack[n]); break; }
        case OP.COMPARE_OP: {
          const b = stack.pop();
          const n = stack.length - 1;
          const a = stack[n];
          if (typeof a === 'number' && typeof b === 'number') {
            switch (arg) {
              case 0: stack[n] = a < b; break;
              case 1: stack[n] = a <= b; break;
              case 2: stack[n] = a === b; break;
              case 3: stack[n] = a !== b; break;
              case 4: stack[n] = a > b; break;
              case 5: stack[n] = a >= b; break;
              default: stack[n] = compareOp(arg, a, b);
            }
          } else stack[n] = compareOp(arg, a, b);
          break;
        }
        case OP.JUMP: f.pc = arg; break;
        case OP.POP_JUMP_IF_FALSE: {
          const v = stack.pop();
          if (v === false || (v !== true && !pyBool(v))) f.pc = arg;
          break;
        }
        case OP.POP_JUMP_IF_TRUE: {
          const v = stack.pop();
          if (v === true || (v !== false && pyBool(v))) f.pc = arg;
          break;
        }
        case OP.JUMP_IF_FALSE_OR_POP:
          if (!pyBool(stack[stack.length - 1])) f.pc = arg; else stack.pop();
          break;
        case OP.JUMP_IF_TRUE_OR_POP:
          if (pyBool(stack[stack.length - 1])) f.pc = arg; else stack.pop();
          break;
        case OP.GET_ITER: { const n = stack.length - 1; stack[n] = getIter(stack[n]); break; }
        case OP.FOR_ITER: {
          const it = stack[stack.length - 1];
          this.steps = steps;
          const v = it.next();
          steps = this.steps;
          if (v === STOP) { stack.pop(); f.pc = arg; } else stack.push(v);
          break;
        }
        case OP.BUILD_LIST: stack.push(new PyList(arg ? stack.splice(stack.length - arg, arg) : [])); break;
        case OP.BUILD_TUPLE: stack.push(new PyTuple(arg ? stack.splice(stack.length - arg, arg) : [])); break;
        case OP.BUILD_SET: {
          const s = new PySet();
          const items = arg ? stack.splice(stack.length - arg, arg) : EMPTY;
          for (const x of items) { checkHashable(x); s.add(x); }
          stack.push(s);
          break;
        }
        case OP.BUILD_DICT: {
          const d = new PyDict();
          if (arg) {
            const items = stack.splice(stack.length - 2 * arg, 2 * arg);
            for (let i = 0; i < items.length; i += 2) { checkHashable(items[i]); d.setItem(items[i], items[i + 1]); }
          }
          stack.push(d);
          break;
        }
        case OP.BUILD_STRING: {
          const parts = stack.splice(stack.length - arg, arg);
          stack.push(parts.join(''));
          break;
        }
        case OP.LIST_APPEND: { const v = stack.pop(); stack[stack.length - arg].items.push(v); break; }
        case OP.SET_ADD: { const v = stack.pop(); checkHashable(v); stack[stack.length - arg].add(v); break; }
        case OP.MAP_ADD: {
          const v = stack.pop(); const k = stack.pop();
          checkHashable(k);
          stack[stack.length - arg].setItem(k, v);
          break;
        }
        case OP.LIST_EXTEND: {
          const v = stack.pop();
          const l = stack[stack.length - arg];
          for (const x of iterToArray(v)) l.items.push(x);
          break;
        }
        case OP.SET_UPDATE: {
          const v = stack.pop();
          const s = stack[stack.length - arg];
          for (const x of iterToArray(v)) { checkHashable(x); s.add(x); }
          break;
        }
        case OP.DICT_UPDATE: {
          const v = stack.pop();
          if (!(v instanceof PyDict)) throw pyErr(TypeError_, `'${typeName(v)}' object is not a mapping`, 'not_mapping', { type: typeName(v) });
          const d = stack[stack.length - arg];
          for (const [k, x] of v.entries()) d.setItem(k, x);
          break;
        }
        case OP.LIST_TO_TUPLE: { const n = stack.length - 1; stack[n] = new PyTuple(stack[n].items); break; }
        case OP.UNPACK_SEQUENCE: {
          const seq = stack.pop();
          const items = (seq instanceof PyTuple || seq instanceof PyList) ? seq.items : iterToArray(seq);
          if (items.length !== arg) {
            throw pyErr(ValueError, items.length > arg
              ? `too many values to unpack (expected ${arg})`
              : `not enough values to unpack (expected ${arg}, got ${items.length})`, 'unpack_count', { expected: arg, got: items.length });
          }
          for (let i = arg - 1; i >= 0; i--) stack.push(items[i]);
          break;
        }
        case OP.UNPACK_EX: {
          const items = iterToArray(stack.pop());
          const before = arg & 255, after = arg >> 8;
          if (items.length < before + after) {
            throw pyErr(ValueError, `not enough values to unpack (expected at least ${before + after}, got ${items.length})`,
              'unpack_count', { expected: before + after, got: items.length });
          }
          for (let i = items.length - 1; i >= items.length - after; i--) stack.push(items[i]);
          stack.push(new PyList(items.slice(before, items.length - after)));
          for (let i = before - 1; i >= 0; i--) stack.push(items[i]);
          break;
        }
        case OP.CALL: case OP.CALL_KW: case OP.CALL_EX: {
          let fn, argv, kw = null;
          if (ops[pc] === OP.CALL) {
            argv = arg ? stack.splice(stack.length - arg, arg) : [];
            fn = stack.pop();
          } else if (ops[pc] === OP.CALL_KW) {
            const kwnames = stack.pop();
            const all = stack.splice(stack.length - arg, arg);
            fn = stack.pop();
            const np = arg - kwnames.length;
            argv = all.slice(0, np);
            kw = new Map();
            for (let i = 0; i < kwnames.length; i++) kw.set(kwnames[i], all[np + i]);
          } else {
            if (arg & 1) {
              const d = stack.pop();
              kw = new Map();
              for (const [k, v] of d.entries()) {
                if (typeof k !== 'string') throw pyErr(TypeError_, 'keywords must be strings', 'kw_not_str', {});
                kw.set(k, v);
              }
            }
            argv = stack.pop().items.slice();
            fn = stack.pop();
          }
          this.steps = steps;
          const r = fn instanceof PyFunction ? (this.pushFrame(this.makeFrame(fn, argv, kw)), FRAME_PUSHED) : this.callNonPy(fn, argv, kw);
          steps = this.steps;
          if (r === FRAME_PUSHED) {
            f = this.frames[this.frames.length - 1];
            code = f.code; ops = code.ops; args = code.args; consts = code.consts; names = code.names;
            stack = f.stack; locals = f.locals;
          } else if (r instanceof Suspension) {
            this.suspension = r;
            this.state = 'suspended';
            return 'suspended';
          } else {
            stack.push(r === undefined ? null : r);
          }
          break;
        }
        case OP.MAKE_FUNCTION: {
          const codeObj = stack.pop();
          const nk = arg >> 8, nd = arg & 255;
          const kwdefaults = nk ? stack.splice(stack.length - nk, nk) : EMPTY;
          const defaults = nd ? stack.splice(stack.length - nd, nd) : EMPTY;
          stack.push(new PyFunction(codeObj, f.globals, defaults, kwdefaults, f.env));
          break;
        }
        case OP.RETURN_VALUE: {
          const v = stack.pop();
          this.frames.pop();
          this.steps = steps;
          if (f.isBoundary) { this.boundaryValue = v; return 'boundary'; }
          if (this.frames.length === 0) { this.state = 'done'; this.returnValue = v; return 'done'; }
          f = this.frames[this.frames.length - 1];
          code = f.code; ops = code.ops; args = code.args; consts = code.consts; names = code.names;
          stack = f.stack; locals = f.locals;
          stack.push(v);
          break;
        }
        case OP.SETUP_EXCEPT: case OP.SETUP_FINALLY:
          f.blocks.push({ handler: arg, sp: stack.length });
          break;
        case OP.POP_BLOCK: f.blocks.pop(); break;
        case OP.POP_EXCEPT: f.excStack.pop(); break;
        case OP.RERAISE: {
          const e = stack.pop();
          f.excStack.pop();
          this.steps = steps;
          throw e;
        }
        case OP.RAISE: {
          this.steps = steps;
          if (arg === 0) {
            const cur = this.currentHandledException();
            if (!cur) throw pyErr(RuntimeError, 'No active exception to reraise', 'no_active_exception', {});
            throw cur;
          }
          let e = stack.pop();
          if (e instanceof PyType && e.isExc) e = new PyException(e, []);
          else if (!(e instanceof PyException)) {
            throw pyErr(TypeError_, 'exceptions must derive from BaseException', 'raise_non_exception', { type: typeName(e) });
          }
          e.traceback = null;
          e.line = 0;
          throw e;
        }
        case OP.EXC_MATCH: {
          const t = stack.pop();
          const e = stack.pop();
          stack.push(excMatches(e, t));
          break;
        }
        case OP.IMPORT_NAME: stack.push(this.importModule(names[arg])); break;
        case OP.IMPORT_FROM: {
          const m = stack[stack.length - 1];
          const v = m instanceof PyModule ? m.dict.get(names[arg]) : undefined;
          if (v === undefined) {
            throw pyErr(ImportError, `cannot import name '${names[arg]}' from '${m.name}'`, 'cannot_import_name',
              { name: names[arg], module: m.name, suggestion: suggest(names[arg], [...m.dict.keys()]) });
          }
          stack.push(v);
          break;
        }
        case OP.IMPORT_STAR: {
          const m = stack.pop();
          for (const [k, v] of m.dict) if (!k.startsWith('_')) f.globals.set(k, v);
          break;
        }
        case OP.FORMAT_VALUE: {
          const spec = (arg & 4) ? stack.pop() : '';
          let v = stack.pop();
          const conv = arg & 3;
          if (conv === 1) v = pyStr(v); else if (conv >= 2) v = pyRepr(v);
          stack.push(spec === '' ? pyStr(v) : formatValue(v, spec));
          break;
        }
        default:
          throw new Error('Unknown opcode ' + ops[pc]);
      }
    }
  }
}

function excMatches(e, t) {
  if (t instanceof PyTuple) return t.items.some((x) => excMatches(e, x));
  if (!(t instanceof PyType) || !t.isExc) {
    throw pyErr(TypeError_, 'catching classes that do not inherit from BaseException is not allowed', 'bad_except_type', {});
  }
  return e instanceof PyException && isSubtype(e.type, t);
}

function shortRepr(v) {
  try {
    const s = pyRepr(v);
    return s.length > 30 ? s.slice(0, 27) + '...' : s;
  } catch (_) { return ''; }
}

export { PyIterator, PyFloat };
