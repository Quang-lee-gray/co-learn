// Trình biên dịch AST -> bytecode cho máy ảo (vm.js).
// Mỗi lệnh bytecode có (op, arg, line). Không đệ quy JS khi chạy chương trình,
// nhờ đó máy ảo có thể dừng/tiếp tục ở bất kỳ lệnh nào.
import { syntaxError } from './errors.js';

let opIndex = 0;
export const OP = {};
for (const name of [
  'NOP', 'POP_TOP', 'DUP_TOP', 'DUP_TOP_TWO', 'ROT_TWO', 'ROT_THREE',
  'LOAD_CONST', 'LOAD_FAST', 'STORE_FAST', 'DELETE_FAST', 'LOAD_DEREF', 'STORE_DEREF',
  'LOAD_GLOBAL', 'STORE_GLOBAL', 'DELETE_GLOBAL',
  'LOAD_ATTR', 'STORE_ATTR', 'DELETE_ATTR', 'LOAD_SUBSCR', 'STORE_SUBSCR', 'DELETE_SUBSCR', 'BUILD_SLICE',
  'BINARY_OP', 'INPLACE_OP', 'UNARY_OP', 'COMPARE_OP',
  'JUMP', 'POP_JUMP_IF_FALSE', 'POP_JUMP_IF_TRUE', 'JUMP_IF_FALSE_OR_POP', 'JUMP_IF_TRUE_OR_POP',
  'GET_ITER', 'FOR_ITER',
  'BUILD_LIST', 'BUILD_TUPLE', 'BUILD_SET', 'BUILD_DICT', 'BUILD_STRING',
  'LIST_APPEND', 'SET_ADD', 'MAP_ADD', 'LIST_EXTEND', 'SET_UPDATE', 'DICT_UPDATE', 'LIST_TO_TUPLE',
  'UNPACK_SEQUENCE', 'UNPACK_EX',
  'CALL', 'CALL_KW', 'CALL_EX', 'MAKE_FUNCTION', 'RETURN_VALUE',
  'SETUP_EXCEPT', 'SETUP_FINALLY', 'POP_BLOCK', 'POP_EXCEPT', 'RERAISE', 'RAISE', 'EXC_MATCH',
  'IMPORT_NAME', 'IMPORT_FROM', 'IMPORT_STAR', 'FORMAT_VALUE',
]) OP[name] = opIndex++;

export const BIN_OPS = ['+', '-', '*', '/', '//', '%', '**', '<<', '>>', '&', '|', '^', '@'];
export const UNARY_OPS = ['-', '+', '~', 'not'];
export const CMP_OPS = ['<', '<=', '==', '!=', '>', '>=', 'in', 'not in', 'is', 'is not'];

export class Code {
  constructor(name, kind) {
    this.name = name;
    this.kind = kind; // 'module' | 'function' | 'lambda' | 'comprehension'
    this.ops = [];
    this.args = [];
    this.lines = [];
    this.consts = [];
    this.names = [];
    this.varnames = [];
    this.argcount = 0;
    this.kwonlyCount = 0;
    this.varargIndex = -1;
    this.kwargIndex = -1;
    this.paramIndex = new Map();
    this.nlocals = 0;
    this.firstLine = 1;
  }
}

// ------------------------------------------------------------------ phạm vi
class Scope {
  constructor(kind, parent) {
    this.kind = kind;
    this.parent = parent;
    this.locals = new Map(); // tên -> chỉ số
    this.globals = new Set();
    this.nonlocals = new Set();
  }
  addLocal(name) {
    if (!this.locals.has(name)) this.locals.set(name, this.locals.size);
    return this.locals.get(name);
  }
}

// Thu thập tên được gán trong thân hàm (không đi vào hàm con).
function collectAssigned(stmts, scope) {
  const add = (name) => {
    if (!scope.globals.has(name) && !scope.nonlocals.has(name)) scope.addLocal(name);
  };
  const addTarget = (t) => {
    if (!t) return;
    switch (t.type) {
      case 'Name': add(t.id); break;
      case 'Tuple': case 'List': t.elts.forEach(addTarget); break;
      case 'Starred': addTarget(t.value); break;
    }
  };
  // lần 1: khai báo global/nonlocal (Python cho phép đặt ở bất kỳ đâu trong hàm)
  const findDecl = (body) => {
    for (const s of body) {
      if (s.type === 'Global') s.names.forEach((n) => scope.globals.add(n));
      else if (s.type === 'Nonlocal') s.names.forEach((n) => scope.nonlocals.add(n));
      for (const sub of subBodies(s)) findDecl(sub);
    }
  };
  findDecl(stmts);
  const walk = (body) => {
    for (const s of body) {
      switch (s.type) {
        case 'Assign': s.targets.forEach(addTarget); break;
        case 'AugAssign': addTarget(s.target); break;
        case 'For': addTarget(s.target); break;
        case 'FunctionDef': add(s.name); break;
        case 'Import':
          for (const a of s.names) add(a.asname || a.name.split('.')[0]);
          break;
        case 'ImportFrom':
          if (s.names !== '*') for (const a of s.names) add(a.asname || a.name);
          break;
        case 'Delete': s.targets.forEach(addTarget); break;
        case 'Try':
          for (const h of s.handlers) if (h.name) add(h.name);
          break;
      }
      for (const sub of subBodies(s)) walk(sub);
    }
  };
  walk(stmts);
}

function subBodies(s) {
  switch (s.type) {
    case 'If': case 'While': case 'For': return [s.body, s.orelse];
    case 'Try': return [s.body, ...s.handlers.map((h) => h.body), s.orelse, s.finalbody];
    default: return [];
  }
}

// ------------------------------------------------------------------ trình dịch
class FunctionCompiler {
  constructor(code, scope, compiler) {
    this.code = code;
    this.scope = scope;
    this.c = compiler;
    this.line = code.firstLine;
    this.loops = [];
    this.fblocks = [];
    this.constKeys = new Map();
    this.nameKeys = new Map();
  }

  emit(op, arg = 0) {
    const c = this.code;
    c.ops.push(op); c.args.push(arg); c.lines.push(this.line);
    return c.ops.length - 1;
  }
  label() { return { pos: -1, refs: [] }; }
  jump(op, lbl) {
    const i = this.emit(op, lbl.pos);
    if (lbl.pos < 0) lbl.refs.push(i);
    return i;
  }
  mark(lbl) {
    lbl.pos = this.code.ops.length;
    for (const r of lbl.refs) this.code.args[r] = lbl.pos;
  }
  constIdx(v) {
    let key = null;
    if (v === null) key = 'none';
    else if (typeof v === 'number') key = 'n' + (Object.is(v, -0) ? '-0' : v);
    else if (typeof v === 'string') key = 's' + v;
    else if (typeof v === 'boolean') key = 'b' + v;
    else if (typeof v === 'bigint') key = 'g' + v;
    if (key !== null && this.constKeys.has(key)) return this.constKeys.get(key);
    this.code.consts.push(v);
    const idx = this.code.consts.length - 1;
    if (key !== null) this.constKeys.set(key, idx);
    return idx;
  }
  nameIdx(s) {
    if (this.nameKeys.has(s)) return this.nameKeys.get(s);
    this.code.names.push(s);
    const i = this.code.names.length - 1;
    this.nameKeys.set(s, i);
    return i;
  }
  loadConst(v) { this.emit(OP.LOAD_CONST, this.constIdx(v)); }

  err(code, params, node) { return syntaxError(code, params, node.line, node.col); }

  // ---- tên biến
  resolve(name) {
    const s = this.scope;
    if (s.kind === 'module') return { kind: 'global' };
    if (s.globals.has(name)) return { kind: 'global' };
    if (!s.nonlocals.has(name) && s.locals.has(name)) return { kind: 'fast', idx: s.locals.get(name) };
    let depth = 0;
    for (let p = s.parent; p && p.kind !== 'module'; p = p.parent) {
      depth++;
      if (p.locals.has(name) && !p.globals.has(name) && !p.nonlocals.has(name)) {
        return { kind: 'deref', arg: (depth << 16) | p.locals.get(name) };
      }
      if (p.globals.has(name)) return { kind: 'global' };
    }
    return { kind: 'global' };
  }
  loadName(name) {
    const r = this.resolve(name);
    if (r.kind === 'fast') this.emit(OP.LOAD_FAST, r.idx);
    else if (r.kind === 'deref') this.emit(OP.LOAD_DEREF, r.arg);
    else this.emit(OP.LOAD_GLOBAL, this.nameIdx(name));
  }
  storeName(name) {
    const r = this.resolve(name);
    if (r.kind === 'fast') this.emit(OP.STORE_FAST, r.idx);
    else if (r.kind === 'deref') this.emit(OP.STORE_DEREF, r.arg);
    else this.emit(OP.STORE_GLOBAL, this.nameIdx(name));
  }
  deleteName(name, node) {
    const r = this.resolve(name);
    if (r.kind === 'fast') this.emit(OP.DELETE_FAST, r.idx);
    else if (r.kind === 'global') this.emit(OP.DELETE_GLOBAL, this.nameIdx(name));
    else throw this.err('cannot_delete', {}, node);
  }

  // ---- câu lệnh
  body(stmts) { for (const s of stmts) this.stmt(s); }

  stmt(s) {
    this.line = s.line;
    switch (s.type) {
      case 'Expr':
        this.expr(s.value);
        this.emit(OP.POP_TOP);
        break;
      case 'Assign': {
        this.expr(s.value);
        for (let i = 0; i < s.targets.length; i++) {
          if (i < s.targets.length - 1) this.emit(OP.DUP_TOP);
          this.store(s.targets[i]);
        }
        break;
      }
      case 'AugAssign': this.augAssign(s); break;
      case 'Pass': break;
      case 'If': this.ifStmt(s); break;
      case 'While': this.whileStmt(s); break;
      case 'For': this.forStmt(s); break;
      case 'Break': this.breakStmt(s); break;
      case 'Continue': this.continueStmt(s); break;
      case 'FunctionDef': this.functionDef(s); break;
      case 'Return': this.returnStmt(s); break;
      case 'Global': break;
      case 'Nonlocal':
        if (this.scope.kind === 'module') throw this.err('nonlocal_at_module', {}, s);
        for (const n of s.names) {
          let found = false;
          for (let p = this.scope.parent; p && p.kind !== 'module'; p = p.parent) {
            if (p.locals.has(n)) { found = true; break; }
          }
          if (!found) throw this.err('nonlocal_not_found', { name: n }, s);
        }
        break;
      case 'Import':
        for (const a of s.names) {
          this.emit(OP.IMPORT_NAME, this.nameIdx(a.name));
          this.storeName(a.asname || a.name.split('.')[0]);
        }
        break;
      case 'ImportFrom':
        this.emit(OP.IMPORT_NAME, this.nameIdx(s.module));
        if (s.names === '*') {
          if (this.scope.kind !== 'module') throw this.err('import_star_in_function', {}, s);
          this.emit(OP.IMPORT_STAR);
        } else {
          for (const a of s.names) {
            this.emit(OP.IMPORT_FROM, this.nameIdx(a.name));
            this.storeName(a.asname || a.name);
          }
          this.emit(OP.POP_TOP);
        }
        break;
      case 'Try': this.tryStmt(s); break;
      case 'Raise':
        if (s.exc) {
          this.expr(s.exc);
          this.emit(OP.RAISE, 1);
        } else this.emit(OP.RAISE, 0);
        break;
      case 'Assert': {
        const ok = this.label();
        this.expr(s.test);
        this.jump(OP.POP_JUMP_IF_TRUE, ok);
        this.emit(OP.LOAD_GLOBAL, this.nameIdx('AssertionError'));
        if (s.msg) { this.expr(s.msg); this.emit(OP.CALL, 1); }
        this.emit(OP.RAISE, 1);
        this.mark(ok);
        break;
      }
      case 'Delete':
        for (const t of s.targets) this.del(t);
        break;
      default:
        throw this.err('feature_unsupported', { name: s.type }, s);
    }
  }

  del(t) {
    this.line = t.line;
    switch (t.type) {
      case 'Name': this.deleteName(t.id, t); break;
      case 'Subscript': this.expr(t.value); this.subscriptIndex(t.slice); this.emit(OP.DELETE_SUBSCR); break;
      case 'Attribute': this.expr(t.value); this.emit(OP.DELETE_ATTR, this.nameIdx(t.attr)); break;
      case 'Tuple': case 'List': t.elts.forEach((e) => this.del(e)); break;
      default: throw this.err('cannot_delete', {}, t);
    }
  }

  store(t) {
    switch (t.type) {
      case 'Name': this.storeName(t.id); break;
      case 'Attribute':
        this.expr(t.value);
        this.emit(OP.STORE_ATTR, this.nameIdx(t.attr));
        break;
      case 'Subscript':
        this.expr(t.value);
        this.subscriptIndex(t.slice);
        this.emit(OP.STORE_SUBSCR);
        break;
      case 'Tuple': case 'List': {
        const starIdx = t.elts.findIndex((e) => e.type === 'Starred');
        if (starIdx < 0) {
          this.emit(OP.UNPACK_SEQUENCE, t.elts.length);
          for (const e of t.elts) this.store(e);
        } else {
          const before = starIdx, after = t.elts.length - starIdx - 1;
          this.emit(OP.UNPACK_EX, before | (after << 8));
          for (const e of t.elts) this.store(e.type === 'Starred' ? e.value : e);
        }
        break;
      }
      default:
        throw this.err('assign_to_expr', {}, t);
    }
  }

  augAssign(s) {
    const op = BIN_OPS.indexOf(s.op);
    const t = s.target;
    if (t.type === 'Name') {
      this.loadName(t.id);
      this.expr(s.value);
      this.line = s.line;
      this.emit(OP.INPLACE_OP, op);
      this.storeName(t.id);
    } else if (t.type === 'Attribute') {
      this.expr(t.value);
      this.emit(OP.DUP_TOP);
      this.emit(OP.LOAD_ATTR, this.nameIdx(t.attr));
      this.expr(s.value);
      this.line = s.line;
      this.emit(OP.INPLACE_OP, op);
      this.emit(OP.ROT_TWO);
      this.emit(OP.STORE_ATTR, this.nameIdx(t.attr));
    } else if (t.type === 'Subscript') {
      this.expr(t.value);
      this.subscriptIndex(t.slice);
      this.emit(OP.DUP_TOP_TWO);
      this.emit(OP.LOAD_SUBSCR);
      this.expr(s.value);
      this.line = s.line;
      this.emit(OP.INPLACE_OP, op);
      this.emit(OP.ROT_THREE);
      this.emit(OP.STORE_SUBSCR);
    }
  }

  ifStmt(s) {
    const elseL = this.label(), endL = this.label();
    this.expr(s.test);
    this.jump(OP.POP_JUMP_IF_FALSE, elseL);
    this.body(s.body);
    if (s.orelse.length) {
      this.jump(OP.JUMP, endL);
      this.mark(elseL);
      this.body(s.orelse);
      this.mark(endL);
    } else {
      this.mark(elseL);
    }
  }

  whileStmt(s) {
    const start = this.label(), elseL = this.label(), end = this.label();
    this.mark(start);
    this.line = s.line;
    const infinite = s.test.type === 'Constant' && s.test.value === true;
    if (!infinite) {
      this.expr(s.test);
      this.jump(OP.POP_JUMP_IF_FALSE, elseL);
    } else {
      this.emit(OP.NOP);
    }
    this.loops.push({ kind: 'while', start, end, fdepth: this.fblocks.length });
    this.body(s.body);
    this.loops.pop();
    this.line = s.line;
    this.jump(OP.JUMP, start);
    this.mark(elseL);
    this.body(s.orelse);
    this.mark(end);
  }

  forStmt(s) {
    const start = this.label(), elseL = this.label(), end = this.label();
    this.expr(s.iter);
    this.line = s.line;
    this.emit(OP.GET_ITER);
    this.mark(start);
    this.line = s.line;
    this.jump(OP.FOR_ITER, elseL);
    this.store(s.target);
    this.loops.push({ kind: 'for', start, end, fdepth: this.fblocks.length });
    this.body(s.body);
    this.loops.pop();
    this.line = s.line;
    this.jump(OP.JUMP, start);
    this.mark(elseL);
    this.body(s.orelse);
    this.mark(end);
  }

  // Thoát các khối try đang mở (khi break/continue/return)
  unwindFBlocks(downTo, keepTopValue) {
    for (let k = this.fblocks.length - 1; k >= downTo; k--) {
      const fb = this.fblocks[k];
      switch (fb.type) {
        case 'try_except': this.emit(OP.POP_BLOCK); break;
        case 'handler': this.emit(OP.POP_EXCEPT); break;
        case 'finally_handler':
          this.emit(OP.POP_EXCEPT);
          if (keepTopValue) { this.emit(OP.ROT_TWO); this.emit(OP.POP_TOP); } else this.emit(OP.POP_TOP);
          break;
        case 'try_finally': {
          this.emit(OP.POP_BLOCK);
          const saved = this.fblocks;
          this.fblocks = saved.slice(0, k);
          const savedLine = this.line;
          this.body(fb.finalbody);
          this.line = savedLine;
          this.fblocks = saved;
          break;
        }
      }
    }
  }

  breakStmt(s) {
    const loop = this.loops[this.loops.length - 1];
    if (!loop) throw this.err('break_outside_loop', {}, s);
    this.unwindFBlocks(loop.fdepth, false);
    this.line = s.line;
    if (loop.kind === 'for') this.emit(OP.POP_TOP);
    this.jump(OP.JUMP, loop.end);
  }

  continueStmt(s) {
    const loop = this.loops[this.loops.length - 1];
    if (!loop) throw this.err('continue_outside_loop', {}, s);
    this.unwindFBlocks(loop.fdepth, false);
    this.line = s.line;
    this.jump(OP.JUMP, loop.start);
  }

  returnStmt(s) {
    if (this.scope.kind === 'module') throw this.err('return_outside_function', {}, s);
    if (s.value) this.expr(s.value); else this.loadConst(null);
    this.unwindFBlocks(0, true);
    this.line = s.line;
    this.emit(OP.RETURN_VALUE);
  }

  tryStmt(s) {
    if (s.finalbody.length) {
      const finL = this.label(), after = this.label();
      this.jump(OP.SETUP_FINALLY, finL);
      this.fblocks.push({ type: 'try_finally', finalbody: s.finalbody });
      if (s.handlers.length) this.tryExcept(s); else this.body(s.body);
      this.fblocks.pop();
      this.emit(OP.POP_BLOCK);
      this.body(s.finalbody);
      this.jump(OP.JUMP, after);
      this.mark(finL);
      this.fblocks.push({ type: 'finally_handler' });
      this.body(s.finalbody);
      this.fblocks.pop();
      this.emit(OP.RERAISE);
      this.mark(after);
    } else {
      this.tryExcept(s);
    }
  }

  tryExcept(s) {
    const handlerL = this.label(), end = this.label();
    this.line = s.line;
    this.jump(OP.SETUP_EXCEPT, handlerL);
    this.fblocks.push({ type: 'try_except' });
    this.body(s.body);
    this.fblocks.pop();
    this.emit(OP.POP_BLOCK);
    this.body(s.orelse);
    this.jump(OP.JUMP, end);
    this.mark(handlerL);
    s.handlers.forEach((h, i) => {
      if (!h.type && i < s.handlers.length - 1) throw syntaxError('bare_except_not_last', {}, h.line, h.col);
      const next = this.label();
      this.line = h.line;
      if (h.type) {
        this.emit(OP.DUP_TOP);
        this.expr(h.type);
        this.emit(OP.EXC_MATCH);
        this.jump(OP.POP_JUMP_IF_FALSE, next);
      }
      if (h.name) this.storeName(h.name); else this.emit(OP.POP_TOP);
      this.fblocks.push({ type: 'handler' });
      this.body(h.body);
      this.fblocks.pop();
      this.emit(OP.POP_EXCEPT);
      this.jump(OP.JUMP, end);
      this.mark(next);
    });
    this.emit(OP.RERAISE);
    this.mark(end);
  }

  functionDef(s) {
    for (const d of s.decorators) this.expr(d);
    this.line = s.line;
    const code = this.c.compileFunction(s.name, 'function', s.params, s.body, this.scope, s.line);
    this.makeFunction(code, s.params);
    this.line = s.line;
    for (let i = 0; i < s.decorators.length; i++) this.emit(OP.CALL, 1);
    this.storeName(s.name);
  }

  makeFunction(code, params) {
    let nd = 0, nk = 0;
    for (const p of params.args) if (p.default) { this.expr(p.default); nd++; }
    for (const p of params.kwonly) if (p.default) { this.expr(p.default); nk++; }
    this.loadConst(code);
    this.emit(OP.MAKE_FUNCTION, nd | (nk << 8));
  }

  // ---- biểu thức
  expr(e) {
    if (e.line) this.line = e.line;
    switch (e.type) {
      case 'Constant': {
        if (e.kind === 'float') this.emit(OP.LOAD_CONST, this.constIdx(this.c.makeFloat(e.value)));
        else if (e.kind === 'ellipsis') this.loadConst(null);
        else this.loadConst(e.value);
        break;
      }
      case 'Name': this.loadName(e.id); break;
      case 'BinOp':
        this.expr(e.left);
        this.expr(e.right);
        if (e.opLine) this.line = e.opLine;
        this.emit(OP.BINARY_OP, BIN_OPS.indexOf(e.op));
        break;
      case 'UnaryOp':
        this.expr(e.operand);
        this.emit(OP.UNARY_OP, UNARY_OPS.indexOf(e.op));
        break;
      case 'BoolOp': {
        const end = this.label();
        const op = e.op === 'and' ? OP.JUMP_IF_FALSE_OR_POP : OP.JUMP_IF_TRUE_OR_POP;
        e.values.forEach((v, i) => {
          this.expr(v);
          if (i < e.values.length - 1) this.jump(op, end);
        });
        this.mark(end);
        break;
      }
      case 'Compare': this.compare(e); break;
      case 'Call': this.call(e); break;
      case 'Attribute':
        this.expr(e.value);
        this.line = e.attrLine || e.line;
        this.emit(OP.LOAD_ATTR, this.nameIdx(e.attr));
        break;
      case 'Subscript':
        this.expr(e.value);
        this.subscriptIndex(e.slice);
        this.line = e.line;
        this.emit(OP.LOAD_SUBSCR);
        break;
      case 'List': this.sequence(e.elts, 'list'); break;
      case 'Tuple': this.sequence(e.elts, 'tuple'); break;
      case 'Set': this.sequence(e.elts, 'set'); break;
      case 'Dict': {
        const hasSpread = e.keys.some((k) => k === null);
        if (!hasSpread) {
          for (let i = 0; i < e.keys.length; i++) { this.expr(e.keys[i]); this.expr(e.values[i]); }
          this.emit(OP.BUILD_DICT, e.keys.length);
        } else {
          this.emit(OP.BUILD_DICT, 0);
          for (let i = 0; i < e.keys.length; i++) {
            if (e.keys[i] === null) { this.expr(e.values[i]); this.emit(OP.DICT_UPDATE, 1); }
            else { this.expr(e.keys[i]); this.expr(e.values[i]); this.emit(OP.MAP_ADD, 1); }
          }
        }
        break;
      }
      case 'IfExp': {
        const elseL = this.label(), end = this.label();
        this.expr(e.test);
        this.jump(OP.POP_JUMP_IF_FALSE, elseL);
        this.expr(e.body);
        this.jump(OP.JUMP, end);
        this.mark(elseL);
        this.expr(e.orelse);
        this.mark(end);
        break;
      }
      case 'Lambda': {
        const body = [{ type: 'Return', value: e.body, line: e.line, col: e.col }];
        const code = this.c.compileFunction('<lambda>', 'lambda', e.params, body, this.scope, e.line);
        this.makeFunction(code, e.params);
        break;
      }
      case 'JoinedStr': {
        let n = 0;
        for (const v of e.values) {
          if (v.type === 'Constant') { this.loadConst(v.value); n++; continue; }
          this.expr(v.value);
          let flags = v.conv === 's' ? 1 : v.conv === 'r' ? 2 : v.conv === 'a' ? 3 : 0;
          if (v.spec) { this.expr(v.spec); flags |= 4; }
          this.emit(OP.FORMAT_VALUE, flags);
          n++;
        }
        if (n === 0) this.loadConst('');
        else if (n > 1 || e.values[0].type !== 'Constant') this.emit(OP.BUILD_STRING, n);
        break;
      }
      case 'ListComp': case 'SetComp': case 'DictComp': case 'GeneratorExp':
        this.comprehension(e);
        break;
      case 'Starred':
        throw this.err('starred_here', {}, e);
      case 'Slice':
        throw this.err('slice_here', {}, e);
      default:
        throw this.err('feature_unsupported', { name: e.type }, e);
    }
  }

  subscriptIndex(sl) {
    if (sl.type === 'Slice') {
      if (sl.lower) this.expr(sl.lower); else this.loadConst(null);
      if (sl.upper) this.expr(sl.upper); else this.loadConst(null);
      if (sl.step) { this.expr(sl.step); this.emit(OP.BUILD_SLICE, 3); } else this.emit(OP.BUILD_SLICE, 2);
    } else if (sl.type === 'Tuple' && sl.elts.some((x) => x.type === 'Slice')) {
      for (const x of sl.elts) this.subscriptIndex(x);
      this.emit(OP.BUILD_TUPLE, sl.elts.length);
    } else {
      this.expr(sl);
    }
  }

  sequence(elts, kind) {
    const hasStar = elts.some((x) => x.type === 'Starred');
    if (!hasStar) {
      for (const x of elts) this.expr(x);
      this.emit(kind === 'list' ? OP.BUILD_LIST : kind === 'tuple' ? OP.BUILD_TUPLE : OP.BUILD_SET, elts.length);
      return;
    }
    if (kind === 'set') {
      this.emit(OP.BUILD_SET, 0);
      for (const x of elts) {
        if (x.type === 'Starred') { this.expr(x.value); this.emit(OP.SET_UPDATE, 1); }
        else { this.expr(x); this.emit(OP.SET_ADD, 1); }
      }
      return;
    }
    this.emit(OP.BUILD_LIST, 0);
    for (const x of elts) {
      if (x.type === 'Starred') { this.expr(x.value); this.emit(OP.LIST_EXTEND, 1); }
      else { this.expr(x); this.emit(OP.LIST_APPEND, 1); }
    }
    if (kind === 'tuple') this.emit(OP.LIST_TO_TUPLE);
  }

  compare(e) {
    if (e.ops.length === 1) {
      this.expr(e.left);
      this.expr(e.comparators[0]);
      this.line = e.line;
      this.emit(OP.COMPARE_OP, CMP_OPS.indexOf(e.ops[0]));
      return;
    }
    const cleanup = this.label(), end = this.label();
    this.expr(e.left);
    for (let i = 0; i < e.ops.length; i++) {
      this.expr(e.comparators[i]);
      if (i < e.ops.length - 1) {
        this.emit(OP.DUP_TOP);
        this.emit(OP.ROT_THREE);
        this.emit(OP.COMPARE_OP, CMP_OPS.indexOf(e.ops[i]));
        this.jump(OP.JUMP_IF_FALSE_OR_POP, cleanup);
      } else {
        this.emit(OP.COMPARE_OP, CMP_OPS.indexOf(e.ops[i]));
      }
    }
    this.jump(OP.JUMP, end);
    this.mark(cleanup);
    this.emit(OP.ROT_TWO);
    this.emit(OP.POP_TOP);
    this.mark(end);
  }

  call(e) {
    this.expr(e.func);
    const hasStar = e.args.some((a) => a.type === 'Starred');
    const hasDStar = e.keywords.some((k) => k.arg === null);
    if (hasStar || hasDStar) {
      this.emit(OP.BUILD_LIST, 0);
      for (const a of e.args) {
        if (a.type === 'Starred') { this.expr(a.value); this.emit(OP.LIST_EXTEND, 1); }
        else { this.expr(a); this.emit(OP.LIST_APPEND, 1); }
      }
      this.emit(OP.LIST_TO_TUPLE);
      if (e.keywords.length) {
        this.emit(OP.BUILD_DICT, 0);
        for (const k of e.keywords) {
          if (k.arg === null) { this.expr(k.value); this.emit(OP.DICT_UPDATE, 1); }
          else { this.loadConst(k.arg); this.expr(k.value); this.emit(OP.MAP_ADD, 1); }
        }
      }
      this.line = e.line;
      this.emit(OP.CALL_EX, e.keywords.length ? 1 : 0);
      return;
    }
    for (const a of e.args) this.expr(a);
    if (e.keywords.length) {
      for (const k of e.keywords) this.expr(k.value);
      this.code.consts.push(e.keywords.map((k) => k.arg));
      const ki = this.code.consts.length - 1;
      this.line = e.line;
      this.emit(OP.LOAD_CONST, ki);
      this.emit(OP.CALL_KW, e.args.length + e.keywords.length);
    } else {
      this.line = e.line;
      this.emit(OP.CALL, e.args.length);
    }
  }

  comprehension(e) {
    const code = this.c.compileComprehension(e, this.scope);
    this.loadConst(code);
    this.emit(OP.MAKE_FUNCTION, 0);
    this.expr(e.generators[0].iter);
    this.line = e.line;
    this.emit(OP.GET_ITER);
    this.emit(OP.CALL, 1);
  }
}

export class Compiler {
  constructor(options = {}) {
    this.makeFloat = options.makeFloat || ((v) => v);
  }

  compileModule(ast) {
    const code = new Code('<module>', 'module');
    const scope = new Scope('module', null);
    const fc = new FunctionCompiler(code, scope, this);
    fc.body(ast.body);
    fc.loadConst(null);
    fc.emit(OP.RETURN_VALUE);
    return code;
  }

  setupParams(code, scope, params) {
    const names = [];
    for (const p of params.args) names.push(p.name);
    code.argcount = params.args.length;
    for (const p of params.kwonly) names.push(p.name);
    code.kwonlyCount = params.kwonly.length;
    for (const nm of names) scope.addLocal(nm);
    if (params.vararg) code.varargIndex = scope.addLocal(params.vararg);
    if (params.kwarg) code.kwargIndex = scope.addLocal(params.kwarg);
    names.forEach((nm, i) => code.paramIndex.set(nm, i));
    code.argnames = params.args.map((p) => p.name);
    code.kwonlyNames = params.kwonly.map((p) => p.name);
    code.kwonlyHasDefault = params.kwonly.map((p) => !!p.default);
  }

  compileFunction(name, kind, params, body, parentScope, line) {
    const code = new Code(name, kind);
    code.firstLine = line;
    const scope = new Scope(kind, parentScope);
    this.setupParams(code, scope, params);
    collectAssigned(body, scope);
    const fc = new FunctionCompiler(code, scope, this);
    fc.line = line;
    fc.body(body);
    fc.loadConst(null);
    fc.emit(OP.RETURN_VALUE);
    code.varnames = [...scope.locals.keys()];
    code.nlocals = scope.locals.size;
    return code;
  }

  compileComprehension(e, parentScope) {
    const names = { ListComp: '<listcomp>', SetComp: '<setcomp>', DictComp: '<dictcomp>', GeneratorExp: '<genexpr>' };
    const code = new Code(names[e.type], 'comprehension');
    code.firstLine = e.line;
    const scope = new Scope('comprehension', parentScope);
    scope.addLocal('.0');
    code.argcount = 1;
    code.argnames = ['.0'];
    code.kwonlyNames = [];
    code.kwonlyHasDefault = [];
    code.paramIndex.set('.0', 0);
    const addTarget = (t) => {
      if (t.type === 'Name') scope.addLocal(t.id);
      else if (t.type === 'Tuple' || t.type === 'List') t.elts.forEach(addTarget);
      else if (t.type === 'Starred') addTarget(t.value);
    };
    for (const g of e.generators) addTarget(g.target);
    const fc = new FunctionCompiler(code, scope, this);
    fc.line = e.line;
    fc.emit(e.type === 'SetComp' ? OP.BUILD_SET : e.type === 'DictComp' ? OP.BUILD_DICT : OP.BUILD_LIST, 0);
    const gen = (i) => {
      const g = e.generators[i];
      const start = fc.label(), end = fc.label();
      if (i === 0) fc.emit(OP.LOAD_FAST, 0);
      else { fc.expr(g.iter); fc.emit(OP.GET_ITER); }
      fc.mark(start);
      fc.line = e.line;
      fc.jump(OP.FOR_ITER, end);
      fc.store(g.target);
      for (const cond of g.ifs) { fc.expr(cond); fc.jump(OP.POP_JUMP_IF_FALSE, start); }
      if (i + 1 < e.generators.length) gen(i + 1);
      else {
        const depth = e.generators.length + 1;
        if (e.type === 'DictComp') { fc.expr(e.key); fc.expr(e.value); fc.emit(OP.MAP_ADD, depth); }
        else { fc.expr(e.elt); fc.emit(e.type === 'SetComp' ? OP.SET_ADD : OP.LIST_APPEND, depth); }
      }
      fc.jump(OP.JUMP, start);
      fc.mark(end);
    };
    gen(0);
    fc.emit(OP.RETURN_VALUE);
    code.varnames = [...scope.locals.keys()];
    code.nlocals = scope.locals.size;
    return code;
  }
}
