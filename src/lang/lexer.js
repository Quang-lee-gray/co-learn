// Bộ tách token cho tập con Python 3.
// Sinh token: NAME, NUMBER, STRING, OP, NEWLINE, INDENT, DEDENT, EOF.
// Mỗi token: { type, value, line, col, endCol } (line bắt đầu từ 1, col từ 0).
import { syntaxError, indentError } from './errors.js';

export const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class',
  'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global',
  'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise',
  'return', 'try', 'while', 'with', 'yield',
]);

const OPERATORS = [
  '**=', '//=', '>>=', '<<=', '...',
  '->', ':=', '**', '//', '==', '!=', '<=', '>=', '<<', '>>', '+=', '-=', '*=', '/=',
  '%=', '&=', '|=', '^=', '@=',
  '+', '-', '*', '/', '%', '@', '&', '|', '^', '~', '<', '>', '(', ')', '[', ']',
  '{', '}', ',', ':', '.', ';', '=',
];
const OPEN = { '(': ')', '[': ']', '{': '}' };
const CLOSE = { ')': '(', ']': '[', '}': '{' };

const ID_START = /[\p{L}\p{Nl}_]/u;
const ID_CONT = /[\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}\p{Pc}_]/u;
const SMART_QUOTES = '“”‘’„«»';

export function tokenize(source) {
  const src = source.replace(/\r\n?/g, '\n');
  const tokens = [];
  const indents = [0];
  const parens = []; // {ch, line, col}
  let i = 0, line = 1, lineStart = 0;
  let atLineStart = true;
  const n = src.length;

  const push = (type, value, l, c, endCol, extra) => {
    const t = { type, value, line: l, col: c, endCol };
    if (extra) Object.assign(t, extra);
    tokens.push(t);
    return t;
  };
  const lastSignificant = () => tokens.length ? tokens[tokens.length - 1].type : 'NEWLINE';

  while (i < n) {
    // ----- Thụt lề đầu dòng -----
    if (atLineStart && parens.length === 0) {
      let width = 0, j = i;
      while (j < n) {
        const ch = src[j];
        if (ch === ' ' || ch === ' ') width++;
        else if (ch === '\t') width = (Math.floor(width / 4) + 1) * 4;
        else if (ch === '\f') width = 0;
        else break;
        j++;
      }
      // dòng trống hoặc chỉ có chú thích -> bỏ qua
      if (j >= n || src[j] === '\n' || src[j] === '#') {
        while (j < n && src[j] !== '\n') j++;
        if (j < n) { j++; line++; lineStart = j; }
        i = j;
        continue;
      }
      const col = j - lineStart;
      const top = indents[indents.length - 1];
      if (width > top) {
        // Việc thụt lề có hợp lệ không do parser quyết định (để báo đúng lỗi
        // "thiếu dấu hai chấm" thay vì "thụt lề bất ngờ").
        indents.push(width);
        push('INDENT', width, line, col, col + 1);
      } else if (width < top) {
        while (indents.length > 1 && width < indents[indents.length - 1]) {
          indents.pop();
          push('DEDENT', width, line, col, col);
        }
        if (width !== indents[indents.length - 1]) {
          throw indentError('unindent_mismatch', {}, line, col);
        }
      }
      atLineStart = false;
      i = j;
      continue;
    }

    const ch = src[i];
    const col = i - lineStart;

    if (ch === '\n') {
      if (parens.length === 0) {
        const last = lastSignificant();
        if (last !== 'NEWLINE' && last !== 'INDENT' && last !== 'DEDENT') {
          push('NEWLINE', '\n', line, col, col + 1);
        }
        atLineStart = true;
      }
      i++; line++; lineStart = i;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\f' || ch === ' ') { i++; continue; }
    if (ch === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '\\') {
      if (src[i + 1] === '\n') { i += 2; line++; lineStart = i; continue; }
      throw syntaxError('stray_backslash', {}, line, col);
    }

    // ----- Tên / từ khóa / tiền tố chuỗi -----
    if (ID_START.test(ch)) {
      let j = i + 1;
      while (j < n && ID_CONT.test(src[j])) j++;
      const word = src.slice(i, j);
      const q = src[j];
      if ((q === '"' || q === "'") && /^(r|u|f|b|rb|br|fr|rf)$/i.test(word)) {
        const tok = readString(src, j, word.toLowerCase(), line, col, lineStart);
        pushString(tok);
        i = tok.end; line = tok.endLine; lineStart = tok.endLineStart;
        continue;
      }
      const name = word.normalize('NFKC');
      push('NAME', name, line, col, j - lineStart);
      i = j;
      continue;
    }

    // ----- Số -----
    if (isDigit(ch) || (ch === '.' && isDigit(src[i + 1]))) {
      const r = readNumber(src, i, line, col, lineStart);
      push('NUMBER', r.value, line, col, r.end - lineStart, { isFloat: r.isFloat, raw: src.slice(i, r.end) });
      i = r.end;
      continue;
    }

    // ----- Chuỗi -----
    if (ch === '"' || ch === "'") {
      const tok = readString(src, i, '', line, col, lineStart);
      pushString(tok);
      i = tok.end; line = tok.endLine; lineStart = tok.endLineStart;
      continue;
    }

    // ----- Toán tử -----
    let op = null;
    for (const o of OPERATORS) {
      if (src.startsWith(o, i)) { op = o; break; }
    }
    if (op) {
      if (OPEN[op]) parens.push({ ch: op, line, col });
      else if (CLOSE[op]) {
        const open = parens.pop();
        if (!open) throw syntaxError('unmatched_close', { ch: op }, line, col);
        if (open.ch !== CLOSE[op]) {
          throw syntaxError('mismatched_close', { ch: op, open: open.ch, openLine: open.line }, line, col);
        }
      }
      push('OP', op, line, col, col + op.length);
      i += op.length;
      continue;
    }

    // ----- Ký tự lạ -----
    if (SMART_QUOTES.includes(ch)) throw syntaxError('smart_quote', { ch }, line, col);
    if (ch === '!' ) throw syntaxError('bang_not', {}, line, col);
    if (ch === '$' || ch === '?' || ch === '`') throw syntaxError('invalid_char', { ch }, line, col);
    if (ch === '×') throw syntaxError('times_sign', { ch }, line, col);
    if (ch === '÷') throw syntaxError('divide_sign', { ch }, line, col);
    if (/[！-～]/.test(ch)) throw syntaxError('fullwidth_char', { ch }, line, col);
    throw syntaxError('invalid_char', { ch }, line, col);
  }

  if (parens.length) {
    const open = parens[parens.length - 1];
    throw syntaxError('unclosed_paren', { ch: open.ch, close: OPEN[open.ch] }, open.line, open.col);
  }
  const last = lastSignificant();
  if (tokens.length && last !== 'NEWLINE' && last !== 'DEDENT' && last !== 'INDENT') {
    push('NEWLINE', '\n', line, i - lineStart, i - lineStart + 1);
  }
  while (indents.length > 1) {
    indents.pop();
    push('DEDENT', 0, line, 0, 0);
  }
  push('EOF', null, line, i - lineStart, i - lineStart);
  return tokens;

  function pushString(tok) {
    if (tok.isF) {
      push('STRING', tok.value, tok.line, tok.col, tok.endCol, { fparts: tok.parts, isF: true, endLine: tok.endLine });
    } else {
      push('STRING', tok.value, tok.line, tok.col, tok.endCol, { isBytes: tok.isBytes, endLine: tok.endLine });
    }
  }
}

function isDigit(c) { return c >= '0' && c <= '9'; }

function readNumber(src, i, line, col, lineStart) {
  const n = src.length;
  let j = i;
  const lower = (src[i + 1] || '').toLowerCase();
  if (src[i] === '0' && (lower === 'x' || lower === 'b' || lower === 'o')) {
    const base = lower === 'x' ? 16 : lower === 'b' ? 2 : 8;
    j = i + 2;
    const re = base === 16 ? /[0-9a-fA-F_]/ : base === 2 ? /[01_]/ : /[0-7_]/;
    while (j < n && re.test(src[j])) j++;
    const digits = src.slice(i + 2, j).replace(/_/g, '');
    if (!digits) throw syntaxError('invalid_number', { text: src.slice(i, j + 1) }, line, col);
    if (j < n && ID_CONT.test(src[j])) throw syntaxError('invalid_number', { text: src.slice(i, j + 1) }, line, col);
    const big = BigInt((base === 16 ? '0x' : base === 2 ? '0b' : '0o') + digits);
    return { value: normInt(big), isFloat: false, end: j };
  }
  let isFloat = false;
  while (j < n && (isDigit(src[j]) || (src[j] === '_' && isDigit(src[j + 1] || '')))) j++;
  if (src[j] === '.' && src[j + 1] !== '.') {
    // "1." hoặc "1.5"; nhưng không phải "1..2"
    isFloat = true; j++;
    while (j < n && (isDigit(src[j]) || (src[j] === '_' && isDigit(src[j + 1] || '')))) j++;
  }
  if ((src[j] === 'e' || src[j] === 'E') && (isDigit(src[j + 1] || '') || ((src[j + 1] === '+' || src[j + 1] === '-') && isDigit(src[j + 2] || '')))) {
    isFloat = true; j += 2;
    while (j < n && isDigit(src[j])) j++;
  }
  const text = src.slice(i, j).replace(/_/g, '');
  if (j < n && (src[j] === 'j' || src[j] === 'J')) throw syntaxError('complex_unsupported', {}, line, col);
  if (j < n && ID_START.test(src[j])) {
    let k = j; while (k < n && ID_CONT.test(src[k])) k++;
    throw syntaxError('number_then_name', { num: src.slice(i, j), name: src.slice(j, k) }, line, col);
  }
  if (isFloat) return { value: parseFloat(text), isFloat: true, end: j };
  if (text.length > 1 && text[0] === '0' && /[1-9]/.test(text)) {
    throw syntaxError('leading_zero', { text, fixed: String(parseInt(text, 10)) }, line, col);
  }
  const num = Number(text);
  return { value: Number.isSafeInteger(num) ? num : BigInt(text), isFloat: false, end: j };
}

function normInt(big) {
  return (big <= BigInt(Number.MAX_SAFE_INTEGER) && big >= BigInt(Number.MIN_SAFE_INTEGER)) ? Number(big) : big;
}

// Đọc chuỗi bắt đầu từ vị trí dấu nháy. prefix: '', 'r', 'f', 'rf', 'b', 'u'...
function readString(src, i, prefix, line, col, lineStart) {
  const raw = prefix.includes('r');
  const isF = prefix.includes('f');
  const isBytes = prefix.includes('b');
  const q = src[i];
  const triple = src[i + 1] === q && src[i + 2] === q;
  const quote = triple ? q + q + q : q;
  let j = i + quote.length;
  let curLine = line, curLineStart = lineStart;
  let body = '';
  const n = src.length;
  // vị trí (dòng, cột) của từng ký tự trong body - dùng cho f-string
  const startBodyLine = curLine, startBodyCol = j - curLineStart;
  while (true) {
    if (j >= n) {
      throw syntaxError(triple ? 'unterminated_triple_string' : 'unterminated_string', { quote: q }, line, col);
    }
    const ch = src[j];
    if (ch === '\n') {
      if (!triple) throw syntaxError('unterminated_string', { quote: q }, line, col);
      body += ch; j++; curLine++; curLineStart = j;
      continue;
    }
    if (ch === '\\') {
      if (j + 1 >= n) throw syntaxError('unterminated_string', { quote: q }, line, col);
      if (src[j + 1] === '\n') { body += raw ? '\\\n' : (isF ? '\\\n' : ''); j += 2; curLine++; curLineStart = j; continue; }
      body += src[j] + src[j + 1];
      j += 2;
      continue;
    }
    if (src.startsWith(quote, j)) { j += quote.length; break; }
    body += ch; j++;
  }
  const res = {
    end: j, endLine: curLine, endLineStart: curLineStart, line, col,
    endCol: curLine === line ? j - lineStart : j - curLineStart, isBytes, isF,
  };
  if (isF) {
    res.parts = parseFString(body, raw, startBodyLine, startBodyCol, line, col);
    res.value = '';
  } else {
    res.value = raw ? body : unescape(body, line, col);
  }
  return res;
}

export function unescape(s, line, col) {
  if (s.indexOf('\\') < 0) return s;
  let out = '';
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c !== '\\') { out += c; continue; }
    const d = s[++k];
    switch (d) {
      case '\n': break;
      case '\\': out += '\\'; break;
      case "'": out += "'"; break;
      case '"': out += '"'; break;
      case 'n': out += '\n'; break;
      case 't': out += '\t'; break;
      case 'r': out += '\r'; break;
      case 'b': out += '\b'; break;
      case 'f': out += '\f'; break;
      case 'v': out += '\v'; break;
      case 'a': out += '\x07'; break;
      case 'x': {
        const h = s.substr(k + 1, 2);
        if (!/^[0-9a-fA-F]{2}$/.test(h)) throw syntaxError('bad_escape', { esc: '\\x' + h }, line, col);
        out += String.fromCharCode(parseInt(h, 16)); k += 2; break;
      }
      case 'u': {
        const h = s.substr(k + 1, 4);
        if (!/^[0-9a-fA-F]{4}$/.test(h)) throw syntaxError('bad_escape', { esc: '\\u' + h }, line, col);
        out += String.fromCharCode(parseInt(h, 16)); k += 4; break;
      }
      case 'U': {
        const h = s.substr(k + 1, 8);
        if (!/^[0-9a-fA-F]{8}$/.test(h)) throw syntaxError('bad_escape', { esc: '\\U' + h }, line, col);
        out += String.fromCodePoint(parseInt(h, 16)); k += 8; break;
      }
      default:
        if (d >= '0' && d <= '7') {
          let oct = d;
          while (oct.length < 3 && s[k + 1] >= '0' && s[k + 1] <= '7') oct += s[++k];
          out += String.fromCharCode(parseInt(oct, 8));
        } else {
          out += '\\' + d; // giữ nguyên như Python
        }
    }
  }
  return out;
}

// Tách f-string thành các phần: {kind:'lit', value} | {kind:'expr', source, line, col, conv, spec, debug}
function parseFString(body, raw, bodyLine, bodyCol, tokLine, tokCol) {
  const parts = [];
  let lit = '';
  let k = 0;
  const n = body.length;
  // vị trí dòng/cột tương đối
  const posOf = (idx) => {
    let l = bodyLine, c = bodyCol;
    for (let m = 0; m < idx; m++) {
      if (body[m] === '\n') { l++; c = 0; } else c++;
    }
    return { line: l, col: c };
  };
  const flushLit = () => {
    if (lit) { parts.push({ kind: 'lit', value: raw ? lit : unescape(lit, tokLine, tokCol) }); lit = ''; }
  };
  while (k < n) {
    const c = body[k];
    if (c === '{') {
      if (body[k + 1] === '{') { lit += '{'; k += 2; continue; }
      flushLit();
      const r = readFExpr(body, k + 1, tokLine, tokCol);
      const pos = posOf(k + 1);
      let spec = null;
      if (r.spec !== null) {
        spec = parseFString(r.spec, raw, pos.line, pos.col, tokLine, tokCol);
      }
      parts.push({ kind: 'expr', source: r.expr, line: pos.line, col: pos.col, conv: r.conv, spec, debug: r.debug });
      k = r.end;
      continue;
    }
    if (c === '}') {
      if (body[k + 1] === '}') { lit += '}'; k += 2; continue; }
      throw syntaxError('fstring_single_brace', {}, tokLine, tokCol);
    }
    lit += c; k++;
  }
  flushLit();
  return parts;
}

function readFExpr(body, start, line, col) {
  let depth = 0, k = start;
  const n = body.length;
  let quote = null;
  let exprEnd = -1, conv = null, specStart = -1;
  while (k < n) {
    const c = body[k];
    if (quote) {
      if (c === '\\') { k += 2; continue; }
      if (c === quote) quote = null;
      k++; continue;
    }
    if (c === '"' || c === "'") { quote = c; k++; continue; }
    if (c === '(' || c === '[' || c === '{') { depth++; k++; continue; }
    if ((c === ')' || c === ']' || c === '}') && depth > 0) { depth--; k++; continue; }
    if (depth === 0) {
      if (c === '}') { if (exprEnd < 0) exprEnd = k; break; }
      if (c === '!' && body[k + 1] !== '=') {
        exprEnd = k;
        conv = body[k + 1];
        if (!'rsa'.includes(conv || '')) throw syntaxError('fstring_bad_conversion', {}, line, col);
        k += 2;
        if (body[k] === ':') { specStart = k + 1; k = skipSpec(body, k + 1); }
        if (body[k] !== '}') throw syntaxError('fstring_expected_brace', {}, line, col);
        break;
      }
      if (c === ':') {
        exprEnd = k; specStart = k + 1;
        k = skipSpec(body, k + 1);
        if (body[k] !== '}') throw syntaxError('fstring_expected_brace', {}, line, col);
        break;
      }
    }
    k++;
  }
  if (k >= n) throw syntaxError('fstring_expected_brace', {}, line, col);
  let expr = body.slice(start, exprEnd);
  let debug = null;
  // f"{x=}"
  const m = /^(.*[^=!<>])=(\s*)$/s.exec(expr);
  if (m && !/[=!<>]$/.test(m[1].trimEnd()) ) {
    debug = expr;
    expr = m[1];
    if (conv === null && specStart < 0) conv = 'r';
  }
  if (!expr.trim()) throw syntaxError('fstring_empty_expr', {}, line, col);
  const spec = specStart >= 0 ? body.slice(specStart, k) : null;
  return { expr, conv, spec, end: k + 1, debug };
}

function skipSpec(body, k) {
  let depth = 0;
  while (k < body.length) {
    const c = body[k];
    if (c === '{') depth++;
    else if (c === '}') { if (depth === 0) return k; depth--; }
    k++;
  }
  return k;
}
