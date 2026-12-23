// Bộ phân tích cú pháp (recursive descent) cho tập con Python 3 -> AST.
import { tokenize, KEYWORDS } from './lexer.js';
import { syntaxError, indentError, suggest } from './errors.js';

const AUG_OPS = new Set(['+=', '-=', '*=', '/=', '//=', '%=', '**=', '>>=', '<<=', '&=', '|=', '^=', '@=']);
const COMPARE_OPS = new Set(['<', '>', '==', '>=', '<=', '!=']);
const STMT_KEYWORDS = ['if', 'elif', 'else', 'while', 'for', 'def', 'return', 'import', 'from', 'pass',
  'break', 'continue', 'global', 'try', 'except', 'finally', 'print', 'True', 'False', 'None', 'and', 'or', 'not', 'in'];

export function parse(source) {
  const tokens = tokenize(source);
  return new Parser(tokens).parseModule();
}

// Phân tích một biểu thức đơn (dùng cho phần {...} của f-string).
export function parseExpression(source, line, col) {
  const tokens = tokenize('(' + source + '\n)');
  for (const t of tokens) {
    if (t.line === 1) { t.col += col - 1; t.endCol += col - 1; }
    t.line += line - 1;
  }
  const p = new Parser(tokens);
  const e = p.parseTestListStarExpr();
  return e;
}

function tokText(t) {
  if (!t) return '';
  switch (t.type) {
    case 'NAME': return t.value;
    case 'NUMBER': return t.raw != null ? t.raw : String(t.value);
    case 'STRING': return '"' + (t.value || '').slice(0, 20) + '"';
    case 'OP': return t.value;
    case 'NEWLINE': return '\\n';
    case 'INDENT': return 'INDENT';
    case 'DEDENT': return 'DEDENT';
    case 'EOF': return 'EOF';
  }
  return String(t.value);
}

class Parser {
  constructor(tokens) {
    this.toks = tokens;
    this.pos = 0;
  }

  peek(k = 0) { return this.toks[Math.min(this.pos + k, this.toks.length - 1)]; }
  prev() { return this.toks[this.pos - 1]; }
  next() { return this.toks[this.pos++]; }
  isOp(v, k = 0) { const t = this.peek(k); return t.type === 'OP' && t.value === v; }
  isKw(v, k = 0) { const t = this.peek(k); return t.type === 'NAME' && t.value === v; }
  isName(k = 0) { const t = this.peek(k); return t.type === 'NAME' && !KEYWORDS.has(t.value); }
  matchOp(v) { return this.isOp(v) ? this.next() : null; }
  matchKw(v) { return this.isKw(v) ? this.next() : null; }
  atStmtEnd() {
    const t = this.peek();
    return t.type === 'NEWLINE' || t.type === 'EOF' || (t.type === 'OP' && t.value === ';');
  }
  node(type, tok, props) {
    const n = { type, line: tok.line, col: tok.col };
    return Object.assign(n, props);
  }

  err(code, params, tok) {
    tok = tok || this.peek();
    return syntaxError(code, params || {}, tok);
  }

  expectOp(v, code, params) {
    if (this.isOp(v)) return this.next();
    const t = this.peek();
    throw this.err(code || 'expected_token', Object.assign({ expected: v, found: tokText(t) }, params), t);
  }

  expectName(code, params) {
    const t = this.peek();
    if (t.type === 'NAME' && !KEYWORDS.has(t.value)) return this.next();
    if (t.type === 'NAME') throw this.err('keyword_as_name', { name: t.value }, t);
    throw this.err(code || 'expected_name', Object.assign({ found: tokText(t) }, params), t);
  }

  // ---------------------------------------------------------------- câu lệnh
  parseModule() {
    const body = [];
    while (this.peek().type !== 'EOF') {
      const t = this.peek();
      if (t.type === 'NEWLINE') { this.next(); continue; }
      if (t.type === 'INDENT') throw indentError('unexpected_indent', {}, t.line, t.col);
      if (t.type === 'DEDENT') { this.next(); continue; }
      body.push(...this.parseStatement());
    }
    return { type: 'Module', body, line: 1, col: 0 };
  }

  parseStatement() {
    const t = this.peek();
    if (t.type === 'NAME') {
      switch (t.value) {
        case 'if': return [this.parseIf()];
        case 'while': return [this.parseWhile()];
        case 'for': return [this.parseFor()];
        case 'def': return [this.parseDef([])];
        case 'try': return [this.parseTry()];
        case 'class': throw this.err('class_unsupported', {}, t);
        case 'with': throw this.err('with_unsupported', {}, t);
        case 'async': case 'await': case 'yield': throw this.err('feature_unsupported', { name: t.value }, t);
        case 'elif': case 'else': throw this.err('else_without_if', { kw: t.value }, t);
        case 'except': case 'finally': throw this.err('except_without_try', { kw: t.value }, t);
      }
    }
    if (t.type === 'OP' && t.value === '@') {
      const decorators = [];
      while (this.matchOp('@')) {
        decorators.push(this.parseTest());
        if (this.peek().type !== 'NEWLINE') throw this.err('expected_newline', { found: tokText(this.peek()) });
        this.next();
      }
      if (!this.isKw('def')) throw this.err('decorator_needs_def', {});
      return [this.parseDef(decorators)];
    }
    if (t.type === 'INDENT') throw indentError('unexpected_indent', {}, t.line, t.col);
    return this.parseSimpleLine();
  }

  parseSimpleLine() {
    const stmts = [this.parseSmallStmt()];
    while (this.matchOp(';')) {
      if (this.peek().type === 'NEWLINE' || this.peek().type === 'EOF') break;
      stmts.push(this.parseSmallStmt());
    }
    const t = this.peek();
    if (t.type === 'NEWLINE') { this.next(); return stmts; }
    if (t.type === 'EOF') return stmts;
    throw this.explainUnexpected(stmts[stmts.length - 1], t);
  }

  // Giải thích lỗi khi sau một câu lệnh còn token thừa.
  explainUnexpected(stmt, t) {
    if (stmt && stmt.type === 'Expr') {
      const v = stmt.value;
      if (v.type === 'Name') {
        if (v.id === 'print' && (t.type === 'STRING' || t.type === 'NUMBER' || t.type === 'NAME')) {
          return this.err('print_needs_parens', {}, t);
        }
        if (t.type === 'NAME' || t.type === 'NUMBER' || t.type === 'STRING' || (t.type === 'OP' && t.value === ':')) {
          const s = suggest(v.id, STMT_KEYWORDS);
          if (s && s !== v.id && KEYWORDS.has(s)) {
            return syntaxError('misspelled_keyword', { name: v.id, suggestion: s }, v.line, v.col);
          }
          if (s && s === 'print') return syntaxError('misspelled_keyword', { name: v.id, suggestion: s }, v.line, v.col);
          if (v.id === 'robot' && t.type === 'NAME') return this.err('missing_dot', { name: t.value }, t);
        }
      }
      if (t.type === 'NAME' && KEYWORDS.has(t.value) && t.value !== 'in') {
        return this.err('unexpected_keyword', { kw: t.value }, t);
      }
      if (t.type === 'OP' && t.value === ':' ) return this.err('unexpected_colon', {}, t);
      if (t.type === 'NAME' || t.type === 'NUMBER' || t.type === 'STRING') {
        return this.err('missing_operator', { found: tokText(t) }, t);
      }
    }
    if (t.type === 'INDENT') return indentError('unexpected_indent', {}, t.line, t.col);
    if (t.type === 'OP' && t.value === '=') return this.err('bad_assign_target', {}, t);
    return this.err('unexpected_token', { found: tokText(t) }, t);
  }

  parseSmallStmt() {
    const t = this.peek();
    if (t.type === 'NAME') {
      switch (t.value) {
        case 'pass': this.next(); return this.node('Pass', t, {});
        case 'break': this.next(); return this.node('Break', t, {});
        case 'continue': this.next(); return this.node('Continue', t, {});
        case 'return': {
          this.next();
          const value = this.atStmtEnd() ? null : this.parseTestListStarExpr();
          return this.node('Return', t, { value });
        }
        case 'global': case 'nonlocal': {
          this.next();
          const names = [this.expectName('expected_name').value];
          while (this.matchOp(',')) names.push(this.expectName('expected_name').value);
          return this.node(t.value === 'global' ? 'Global' : 'Nonlocal', t, { names });
        }
        case 'import': return this.parseImport();
        case 'from': return this.parseFromImport();
        case 'raise': {
          this.next();
          let exc = null, cause = null;
          if (!this.atStmtEnd()) {
            exc = this.parseTest();
            if (this.matchKw('from')) cause = this.parseTest();
          }
          return this.node('Raise', t, { exc, cause });
        }
        case 'assert': {
          this.next();
          const test = this.parseTest();
          const msg = this.matchOp(',') ? this.parseTest() : null;
          return this.node('Assert', t, { test, msg });
        }
        case 'del': {
          this.next();
          const target = this.parseExprList();
          const targets = target.type === 'Tuple' && !target.parens ? target.elts : [target];
          for (const tg of targets) this.checkDeletable(tg);
          return this.node('Delete', t, { targets });
        }
        case 'class': throw this.err('class_unsupported', {}, t);
        case 'yield': case 'await': case 'async': case 'with':
          throw this.err('feature_unsupported', { name: t.value }, t);
        case 'if': case 'while': case 'for': case 'def': case 'try':
          throw this.err('compound_on_same_line', { kw: t.value }, t);
      }
    }
    return this.parseExprStatement();
  }

  parseImport() {
    const t = this.next();
    const names = [];
    do {
      const nm = this.parseDottedName();
      let asname = null;
      if (this.matchKw('as')) asname = this.expectName().value;
      names.push({ name: nm, asname });
    } while (this.matchOp(','));
    return this.node('Import', t, { names });
  }

  parseFromImport() {
    const t = this.next();
    const module = this.parseDottedName();
    if (!this.matchKw('import')) throw this.err('from_needs_import', { module });
    if (this.matchOp('*')) return this.node('ImportFrom', t, { module, names: '*' });
    const paren = this.matchOp('(');
    const names = [];
    do {
      if (paren && this.isOp(')')) break;
      const nm = this.expectName().value;
      let asname = null;
      if (this.matchKw('as')) asname = this.expectName().value;
      names.push({ name: nm, asname });
    } while (this.matchOp(','));
    if (paren) this.expectOp(')');
    return this.node('ImportFrom', t, { module, names });
  }

  parseDottedName() {
    let name = this.expectName('expected_module_name').value;
    while (this.matchOp('.')) name += '.' + this.expectName('expected_module_name').value;
    return name;
  }

  parseExprStatement() {
    const startTok = this.peek();
    const lhs = this.parseTestListStarExpr();
    if (this.isOp('=')) {
      const targets = [lhs];
      while (this.matchOp('=')) {
        if (this.atStmtEnd()) throw this.err('missing_value_after_assign', {}, this.peek());
        targets.push(this.parseTestListStarExpr());
      }
      const value = targets.pop();
      for (const tg of targets) this.checkAssignable(tg);
      return this.node('Assign', startTok, { targets, value });
    }
    const t = this.peek();
    if (t.type === 'OP' && AUG_OPS.has(t.value)) {
      this.next();
      if (lhs.type !== 'Name' && lhs.type !== 'Attribute' && lhs.type !== 'Subscript') {
        throw syntaxError('bad_augassign_target', { op: t.value }, lhs.line, lhs.col);
      }
      if (this.atStmtEnd()) throw this.err('missing_value_after_assign', {}, this.peek());
      const value = this.parseTestList();
      return this.node('AugAssign', startTok, { target: lhs, op: t.value.slice(0, -1), value });
    }
    if (t.type === 'OP' && t.value === ':' && (lhs.type === 'Name' || lhs.type === 'Attribute' || lhs.type === 'Subscript')) {
      // chú thích kiểu: x: int = 5
      this.next();
      this.parseTest();
      if (this.matchOp('=')) {
        const value = this.parseTestListStarExpr();
        return this.node('Assign', startTok, { targets: [lhs], value });
      }
      return this.node('Pass', startTok, {});
    }
    return this.node('Expr', startTok, { value: lhs });
  }

  checkAssignable(e) {
    switch (e.type) {
      case 'Name':
        return;
      case 'Attribute': case 'Subscript': return;
      case 'Tuple': case 'List': {
        let stars = 0;
        for (const el of e.elts) {
          if (el.type === 'Starred') { stars++; this.checkAssignable(el.value); }
          else this.checkAssignable(el);
        }
        if (stars > 1) throw syntaxError('multiple_starred', {}, e.line, e.col);
        return;
      }
      case 'Starred': throw syntaxError('starred_alone', {}, e.line, e.col);
      case 'Constant':
        if (e.kind === 'bool' || e.kind === 'none') throw syntaxError('assign_to_keyword', { name: String(e.raw) }, e.line, e.col);
        throw syntaxError('assign_to_literal', {}, e.line, e.col);
      case 'Call': throw syntaxError('assign_to_call', {}, e.line, e.col);
      case 'Compare': throw syntaxError('assign_to_compare', {}, e.line, e.col);
      default: throw syntaxError('assign_to_expr', {}, e.line, e.col);
    }
  }

  checkDeletable(e) {
    if (e.type === 'Name' || e.type === 'Subscript' || e.type === 'Attribute') return;
    if (e.type === 'Tuple' || e.type === 'List') { e.elts.forEach((x) => this.checkDeletable(x)); return; }
    throw syntaxError('cannot_delete', {}, e.line, e.col);
  }

  // ':' sau phần đầu của câu lệnh ghép
  expectColon(kind, headTok) {
    if (this.isOp(':')) return this.next();
    const t = this.peek();
    if (t.type === 'OP' && t.value === '=' && (kind === 'if' || kind === 'elif' || kind === 'while')) {
      throw this.err('assign_in_condition', { kind }, t);
    }
    if (t.type === 'NEWLINE' || t.type === 'EOF' || t.type === 'INDENT') {
      const p = this.prev();
      throw syntaxError('missing_colon', { kind }, p.line, p.endCol);
    }
    if (kind === 'else' && t.type === 'NAME' && t.value === 'if') throw this.err('else_if', {}, t);
    throw this.err('missing_colon', { kind, found: tokText(t) }, t);
  }

  parseSuite(headTok, kind) {
    if (this.peek().type === 'NEWLINE') {
      this.next();
      const t = this.peek();
      if (t.type !== 'INDENT') {
        throw indentError('expected_indent', { kind, headLine: headTok.line }, t.line, t.col);
      }
      this.next();
      const body = [];
      while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
        if (this.peek().type === 'NEWLINE') { this.next(); continue; }
        body.push(...this.parseStatement());
      }
      if (this.peek().type === 'DEDENT') this.next();
      return body;
    }
    if (this.peek().type === 'EOF') {
      const t = this.peek();
      throw indentError('expected_indent', { kind, headLine: headTok.line }, t.line, t.col);
    }
    return this.parseSimpleLine();
  }

  parseIf() {
    const tok = this.next(); // 'if' hoặc 'elif'
    if (this.isOp(':')) throw this.err('missing_condition', { kind: tok.value });
    const test = this.parseTest();
    this.expectColon(tok.value, tok);
    const body = this.parseSuite(tok, tok.value);
    let orelse = [];
    if (this.isKw('elif')) {
      orelse = [this.parseIf()];
    } else if (this.isKw('else')) {
      const et = this.next();
      this.expectColon('else', et);
      orelse = this.parseSuite(et, 'else');
    }
    return this.node('If', tok, { test, body, orelse });
  }

  parseWhile() {
    const tok = this.next();
    if (this.isOp(':')) throw this.err('missing_condition', { kind: 'while' });
    const test = this.parseTest();
    this.expectColon('while', tok);
    const body = this.parseSuite(tok, 'while');
    let orelse = [];
    if (this.isKw('else')) {
      const et = this.next();
      this.expectColon('else', et);
      orelse = this.parseSuite(et, 'else');
    }
    return this.node('While', tok, { test, body, orelse });
  }

  parseFor() {
    const tok = this.next();
    const target = this.parseExprList();
    this.checkAssignable(target);
    if (!this.matchKw('in')) {
      const t = this.peek();
      throw this.err('for_missing_in', { found: tokText(t) }, t);
    }
    const iter = this.parseTestList();
    this.expectColon('for', tok);
    const body = this.parseSuite(tok, 'for');
    let orelse = [];
    if (this.isKw('else')) {
      const et = this.next();
      this.expectColon('else', et);
      orelse = this.parseSuite(et, 'else');
    }
    return this.node('For', tok, { target, iter, body, orelse });
  }

  parseDef(decorators) {
    const tok = this.next();
    const nameTok = this.expectName('def_needs_name');
    if (!this.isOp('(')) throw this.err('def_needs_parens', { name: nameTok.value });
    this.next();
    const params = this.parseParams(')', false);
    this.expectOp(')', 'expected_close_paren');
    if (this.matchOp('->')) this.parseTest();
    this.expectColon('def', tok);
    const body = this.parseSuite(tok, 'def');
    return this.node('FunctionDef', tok, { name: nameTok.value, params, body, decorators });
  }

  parseParams(closing, isLambda) {
    const params = { args: [], vararg: null, kwonly: [], kwarg: null };
    const seen = new Set();
    let sawDefault = false, sawStar = false;
    const addName = (tok) => {
      if (seen.has(tok.value)) throw this.err('duplicate_param', { name: tok.value }, tok);
      seen.add(tok.value);
    };
    while (!this.isOp(closing)) {
      if (this.matchOp('**')) {
        const t = this.expectName();
        addName(t);
        if (!isLambda && this.matchOp(':')) this.parseTest();
        params.kwarg = t.value;
        this.matchOp(',');
        break;
      }
      if (this.matchOp('*')) {
        sawStar = true;
        if (this.isName()) {
          const t = this.next();
          addName(t);
          if (!isLambda && this.matchOp(':')) this.parseTest();
          params.vararg = t.value;
        }
      } else if (this.matchOp('/')) {
        // tham số chỉ-vị-trí: bỏ qua dấu '/'
      } else {
        const t = this.expectName('expected_param');
        addName(t);
        if (!isLambda && this.matchOp(':')) this.parseTest();
        let def = null;
        if (this.matchOp('=')) { def = this.parseTest(); }
        if (sawStar) params.kwonly.push({ name: t.value, default: def });
        else {
          if (def) sawDefault = true;
          else if (sawDefault) throw this.err('non_default_after_default', { name: t.value }, t);
          params.args.push({ name: t.value, default: def });
        }
      }
      if (!this.matchOp(',')) break;
    }
    return params;
  }

  parseTry() {
    const tok = this.next();
    this.expectColon('try', tok);
    const body = this.parseSuite(tok, 'try');
    const handlers = [];
    while (this.isKw('except')) {
      const et = this.next();
      let type = null, name = null;
      if (!this.isOp(':')) {
        type = this.parseTest();
        if (this.matchKw('as')) name = this.expectName().value;
        else if (this.isOp(',')) throw this.err('except_comma', {});
      }
      this.expectColon('except', et);
      const hbody = this.parseSuite(et, 'except');
      handlers.push({ type, name, body: hbody, line: et.line, col: et.col });
    }
    let orelse = [], finalbody = [];
    if (this.isKw('else')) {
      const et = this.next();
      if (!handlers.length) throw this.err('try_else_without_except', {}, et);
      this.expectColon('else', et);
      orelse = this.parseSuite(et, 'else');
    }
    if (this.isKw('finally')) {
      const ft = this.next();
      this.expectColon('finally', ft);
      finalbody = this.parseSuite(ft, 'finally');
    }
    if (!handlers.length && !finalbody.length) throw this.err('try_without_except', {}, tok);
    return this.node('Try', tok, { body, handlers, orelse, finalbody });
  }

  // ---------------------------------------------------------------- biểu thức
  parseTestListStarExpr() {
    const first = this.peek();
    const e = this.isOp('*') ? this.parseStarExpr() : this.parseTest();
    if (!this.isOp(',')) return e;
    const elts = [e];
    while (this.matchOp(',')) {
      if (this.atStmtEnd() || this.isOp('=') || this.isOp(')') || AUG_OPS.has(this.peek().value)) break;
      elts.push(this.isOp('*') ? this.parseStarExpr() : this.parseTest());
    }
    return this.node('Tuple', first, { elts });
  }

  parseTestList() {
    const first = this.peek();
    const e = this.parseTest();
    if (!this.isOp(',')) return e;
    const elts = [e];
    while (this.matchOp(',')) {
      if (this.atStmtEnd() || this.isOp(':') || this.isOp(')') || this.isOp('=')) break;
      elts.push(this.parseTest());
    }
    return this.node('Tuple', first, { elts });
  }

  // danh sách đích của for / del: dừng trước 'in'
  parseExprList() {
    const first = this.peek();
    const one = () => (this.isOp('*') ? this.parseStarExpr() : this.parseBitOr());
    const e = one();
    if (!this.isOp(',')) return e;
    const elts = [e];
    while (this.matchOp(',')) {
      if (this.isKw('in') || this.atStmtEnd()) break;
      elts.push(one());
    }
    return this.node('Tuple', first, { elts });
  }

  parseStarExpr() {
    const t = this.next(); // '*'
    return this.node('Starred', t, { value: this.parseBitOr() });
  }

  parseTest() {
    if (this.isKw('lambda')) return this.parseLambda();
    const e = this.parseOrTest();
    if (this.isKw('if')) {
      const t = this.next();
      const test = this.parseOrTest();
      if (!this.matchKw('else')) throw this.err('ternary_needs_else', {});
      const orelse = this.parseTest();
      return { type: 'IfExp', line: e.line, col: e.col, test, body: e, orelse };
    }
    return e;
  }

  parseLambda() {
    const t = this.next();
    const params = this.parseParams(':', true);
    this.expectOp(':', 'lambda_needs_colon');
    const body = this.parseTest();
    return this.node('Lambda', t, { params, body });
  }

  parseOrTest() {
    let e = this.parseAndTest();
    if (!this.isKw('or')) return e;
    const values = [e];
    while (this.matchKw('or')) values.push(this.parseAndTest());
    return { type: 'BoolOp', op: 'or', values, line: e.line, col: e.col };
  }

  parseAndTest() {
    let e = this.parseNotTest();
    if (!this.isKw('and')) return e;
    const values = [e];
    while (this.matchKw('and')) values.push(this.parseNotTest());
    return { type: 'BoolOp', op: 'and', values, line: e.line, col: e.col };
  }

  parseNotTest() {
    if (this.isKw('not')) {
      const t = this.next();
      return this.node('UnaryOp', t, { op: 'not', operand: this.parseNotTest() });
    }
    return this.parseComparison();
  }

  parseComparison() {
    const left = this.parseBitOr();
    const ops = [], comparators = [];
    for (;;) {
      const t = this.peek();
      let op = null;
      if (t.type === 'OP' && COMPARE_OPS.has(t.value)) { this.next(); op = t.value; }
      else if (this.isKw('in')) { this.next(); op = 'in'; }
      else if (this.isKw('not') && this.isKw('in', 1)) { this.next(); this.next(); op = 'not in'; }
      else if (this.isKw('is')) { this.next(); op = this.matchKw('not') ? 'is not' : 'is'; }
      else break;
      ops.push(op);
      if (this.atStmtEnd() || this.isOp(':')) throw this.err('missing_operand', { op });
      comparators.push(this.parseBitOr());
    }
    if (!ops.length) return left;
    return { type: 'Compare', left, ops, comparators, line: left.line, col: left.col };
  }

  binLevel(nextFn, ops) {
    let left = nextFn.call(this);
    for (;;) {
      const t = this.peek();
      if (t.type !== 'OP' || !ops.includes(t.value)) return left;
      this.next();
      if (this.atStmtEnd() || this.isOp(')') || this.isOp(':')) throw this.err('missing_operand', { op: t.value });
      const right = nextFn.call(this);
      left = { type: 'BinOp', op: t.value, left, right, line: left.line, col: left.col, opLine: t.line, opCol: t.col };
    }
  }

  parseBitOr() { return this.binLevel(this.parseXor, ['|']); }
  parseXor() { return this.binLevel(this.parseBitAnd, ['^']); }
  parseBitAnd() { return this.binLevel(this.parseShift, ['&']); }
  parseShift() { return this.binLevel(this.parseArith, ['<<', '>>']); }
  parseArith() { return this.binLevel(this.parseTerm, ['+', '-']); }
  parseTerm() { return this.binLevel(this.parseFactor, ['*', '/', '//', '%', '@']); }

  parseFactor() {
    const t = this.peek();
    if (t.type === 'OP' && (t.value === '-' || t.value === '+' || t.value === '~')) {
      this.next();
      const operand = this.parseFactor();
      // gộp hằng số âm: -5
      if (t.value === '-' && operand.type === 'Constant' && (operand.kind === 'int' || operand.kind === 'float')) {
        return { type: 'Constant', kind: operand.kind, value: typeof operand.value === 'bigint' ? -operand.value : -operand.value, line: t.line, col: t.col };
      }
      return this.node('UnaryOp', t, { op: t.value, operand });
    }
    return this.parsePower();
  }

  parsePower() {
    const base = this.parseAtomExpr();
    if (this.isOp('**')) {
      const t = this.next();
      const exp = this.parseFactor();
      return { type: 'BinOp', op: '**', left: base, right: exp, line: base.line, col: base.col, opLine: t.line, opCol: t.col };
    }
    return base;
  }

  parseAtomExpr() {
    let e = this.parseAtom();
    for (;;) {
      if (this.isOp('(')) {
        const t = this.next();
        const { args, keywords } = this.parseCallArgs();
        if (!this.isOp(')')) {
          const f = this.peek();
          if (f.type === 'NAME' || f.type === 'NUMBER' || f.type === 'STRING') throw this.err('missing_comma_in_call', { found: tokText(f) }, f);
          throw this.err('expected_close_paren', { found: tokText(f) }, f);
        }
        this.next();
        e = { type: 'Call', func: e, args, keywords, line: e.line, col: e.col, parenLine: t.line };
      } else if (this.isOp('[')) {
        this.next();
        const slice = this.parseSubscriptList();
        this.expectOp(']', 'expected_close_bracket');
        e = { type: 'Subscript', value: e, slice, line: e.line, col: e.col };
      } else if (this.isOp('.')) {
        this.next();
        const t = this.peek();
        if (t.type !== 'NAME') throw this.err('expected_attr_name', { found: tokText(t) }, t);
        this.next();
        e = { type: 'Attribute', value: e, attr: t.value, line: e.line, col: e.col, attrLine: t.line, attrCol: t.col };
      } else {
        return e;
      }
    }
  }

  parseCallArgs() {
    const args = [], keywords = [];
    while (!this.isOp(')')) {
      if (this.matchOp('*')) {
        const t = this.prev();
        args.push(this.node('Starred', t, { value: this.parseTest() }));
      } else if (this.matchOp('**')) {
        keywords.push({ arg: null, value: this.parseTest() });
      } else if (this.peek().type === 'NAME' && this.isOp('=', 1)) {
        const nt = this.next();
        if (KEYWORDS.has(nt.value)) throw this.err('keyword_as_name', { name: nt.value }, nt);
        this.next();
        if (keywords.some((k) => k.arg === nt.value)) throw this.err('duplicate_keyword_arg', { name: nt.value }, nt);
        keywords.push({ arg: nt.value, value: this.parseTest(), line: nt.line, col: nt.col });
      } else {
        const e = this.parseTest();
        if (this.isKw('for')) {
          args.push(this.parseCompTail('GeneratorExp', e));
        } else {
          if (keywords.length) throw syntaxError('positional_after_keyword', {}, e.line, e.col);
          args.push(e);
        }
      }
      if (!this.matchOp(',')) break;
    }
    return { args, keywords };
  }

  parseSubscriptList() {
    const first = this.peek();
    const s = this.parseSubscript();
    if (!this.isOp(',')) return s;
    const elts = [s];
    while (this.matchOp(',')) {
      if (this.isOp(']')) break;
      elts.push(this.parseSubscript());
    }
    return this.node('Tuple', first, { elts });
  }

  parseSubscript() {
    const t = this.peek();
    let lower = null, upper = null, step = null;
    if (!this.isOp(':')) {
      lower = this.parseTest();
      if (!this.isOp(':')) return lower;
    }
    this.next(); // ':'
    if (!this.isOp(']') && !this.isOp(':') && !this.isOp(',')) upper = this.parseTest();
    if (this.matchOp(':')) {
      if (!this.isOp(']') && !this.isOp(',')) step = this.parseTest();
    }
    return this.node('Slice', t, { lower, upper, step });
  }

  parseAtom() {
    const t = this.peek();
    switch (t.type) {
      case 'NUMBER':
        this.next();
        return this.node('Constant', t, { value: t.value, kind: t.isFloat ? 'float' : 'int' });
      case 'STRING': return this.parseStrings();
      case 'NAME': {
        if (t.value === 'None') { this.next(); return this.node('Constant', t, { value: null, kind: 'none', raw: 'None' }); }
        if (t.value === 'True') { this.next(); return this.node('Constant', t, { value: true, kind: 'bool', raw: 'True' }); }
        if (t.value === 'False') { this.next(); return this.node('Constant', t, { value: false, kind: 'bool', raw: 'False' }); }
        if (KEYWORDS.has(t.value)) {
          if (t.value === 'yield' || t.value === 'await') throw this.err('feature_unsupported', { name: t.value }, t);
          throw this.err('unexpected_keyword', { kw: t.value }, t);
        }
        this.next();
        return this.node('Name', t, { id: t.value });
      }
      case 'OP':
        switch (t.value) {
          case '(': return this.parseParen();
          case '[': return this.parseListDisplay();
          case '{': return this.parseBraceDisplay();
          case '...': this.next(); return this.node('Constant', t, { value: null, kind: 'ellipsis' });
        }
        break;
      case 'NEWLINE': case 'EOF':
        throw this.err('unexpected_eol', {}, t);
      case 'INDENT':
        throw indentError('unexpected_indent', {}, t.line, t.col);
      case 'DEDENT':
        throw this.err('unexpected_eol', {}, t);
    }
    throw this.err('unexpected_token', { found: tokText(t) }, t);
  }

  parseStrings() {
    const first = this.peek();
    const toks = [];
    while (this.peek().type === 'STRING') toks.push(this.next());
    if (toks.some((x) => x.isBytes)) throw syntaxError('bytes_unsupported', {}, first);
    if (!toks.some((x) => x.isF)) {
      return this.node('Constant', first, { value: toks.map((x) => x.value).join(''), kind: 'str' });
    }
    // JoinedStr
    const parts = [];
    const addLit = (s) => {
      if (!s) return;
      const last = parts[parts.length - 1];
      if (last && last.type === 'Constant') last.value += s;
      else parts.push({ type: 'Constant', kind: 'str', value: s, line: first.line, col: first.col });
    };
    for (const tk of toks) {
      if (!tk.isF) { addLit(tk.value); continue; }
      for (const p of this.convertFParts(tk.fparts)) {
        if (p.type === 'Constant') addLit(p.value); else parts.push(p);
      }
    }
    return this.node('JoinedStr', first, { values: parts });
  }

  convertFParts(fparts) {
    const out = [];
    for (const p of fparts) {
      if (p.kind === 'lit') {
        out.push({ type: 'Constant', kind: 'str', value: p.value, line: p.line || 0, col: 0 });
      } else {
        if (p.debug) out.push({ type: 'Constant', kind: 'str', value: p.debug, line: p.line, col: p.col });
        const value = parseExpression(p.source, p.line, p.col);
        let spec = null;
        if (p.spec) spec = { type: 'JoinedStr', values: this.convertFParts(p.spec), line: p.line, col: p.col };
        out.push({ type: 'FormattedValue', value, conv: p.conv, spec, line: p.line, col: p.col });
      }
    }
    return out;
  }

  parseParen() {
    const t = this.next(); // '('
    if (this.matchOp(')')) return this.node('Tuple', t, { elts: [], parens: true });
    if (this.isKw('yield')) throw this.err('feature_unsupported', { name: 'yield' });
    const first = this.isOp('*') ? this.parseStarExpr() : this.parseTest();
    if (this.isKw('for')) {
      const g = this.parseCompTail('GeneratorExp', first);
      this.expectOp(')', 'expected_close_paren');
      return g;
    }
    if (this.isOp(',')) {
      const elts = [first];
      while (this.matchOp(',')) {
        if (this.isOp(')')) break;
        elts.push(this.isOp('*') ? this.parseStarExpr() : this.parseTest());
      }
      this.expectOp(')', 'expected_close_paren');
      return this.node('Tuple', t, { elts, parens: true });
    }
    if (this.isOp(':=')) throw this.err('feature_unsupported', { name: ':=' });
    this.expectOp(')', 'expected_close_paren');
    if (first.type === 'Tuple') first.parens = true;
    return first;
  }

  parseListDisplay() {
    const t = this.next(); // '['
    if (this.matchOp(']')) return this.node('List', t, { elts: [] });
    const first = this.isOp('*') ? this.parseStarExpr() : this.parseTest();
    if (this.isKw('for')) {
      const c = this.parseCompTail('ListComp', first);
      this.expectOp(']', 'expected_close_bracket');
      return c;
    }
    const elts = [first];
    while (this.matchOp(',')) {
      if (this.isOp(']')) break;
      elts.push(this.isOp('*') ? this.parseStarExpr() : this.parseTest());
    }
    if (!this.isOp(']')) {
      const f = this.peek();
      if (f.type === 'NAME' || f.type === 'NUMBER' || f.type === 'STRING') throw this.err('missing_comma_in_list', { found: tokText(f) }, f);
    }
    this.expectOp(']', 'expected_close_bracket');
    return this.node('List', t, { elts });
  }

  parseBraceDisplay() {
    const t = this.next(); // '{'
    if (this.matchOp('}')) return this.node('Dict', t, { keys: [], values: [] });
    if (this.matchOp('**')) {
      const keys = [null], values = [this.parseBitOr()];
      return this.finishDict(t, keys, values);
    }
    const first = this.isOp('*') ? this.parseStarExpr() : this.parseTest();
    if (this.matchOp(':')) {
      const value = this.parseTest();
      if (this.isKw('for')) {
        const c = this.parseCompTail('DictComp', first, value);
        this.expectOp('}', 'expected_close_brace');
        return c;
      }
      return this.finishDict(t, [first], [value]);
    }
    if (this.isKw('for')) {
      const c = this.parseCompTail('SetComp', first);
      this.expectOp('}', 'expected_close_brace');
      return c;
    }
    const elts = [first];
    while (this.matchOp(',')) {
      if (this.isOp('}')) break;
      elts.push(this.isOp('*') ? this.parseStarExpr() : this.parseTest());
    }
    this.expectOp('}', 'expected_close_brace');
    return this.node('Set', t, { elts });
  }

  finishDict(t, keys, values) {
    while (this.matchOp(',')) {
      if (this.isOp('}')) break;
      if (this.matchOp('**')) { keys.push(null); values.push(this.parseBitOr()); continue; }
      keys.push(this.parseTest());
      this.expectOp(':', 'dict_needs_colon');
      values.push(this.parseTest());
    }
    this.expectOp('}', 'expected_close_brace');
    return this.node('Dict', t, { keys, values });
  }

  parseCompTail(type, elt, value) {
    const generators = [];
    while (this.isKw('for')) {
      this.next();
      const target = this.parseExprList();
      this.checkAssignable(target);
      if (!this.matchKw('in')) throw this.err('for_missing_in', { found: tokText(this.peek()) });
      const iter = this.parseOrTest();
      const ifs = [];
      while (this.isKw('if')) { this.next(); ifs.push(this.parseOrTest()); }
      generators.push({ target, iter, ifs });
    }
    const n = { type, generators, line: elt.line, col: elt.col };
    if (type === 'DictComp') { n.key = elt; n.value = value; } else n.elt = elt;
    return n;
  }
}
