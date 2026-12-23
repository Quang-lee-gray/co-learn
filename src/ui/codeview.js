// Khung xem code Python (chỉ đọc) có tô màu cú pháp, số dòng, tô sáng dòng đang chạy.
import { escapeHtml } from './dialogs.js';

const KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'break', 'class', 'continue', 'def', 'del', 'elif',
  'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or',
  'pass', 'raise', 'return', 'try', 'while', 'with', 'yield']);
const BUILTINS = new Set(['print', 'range', 'len', 'int', 'float', 'str', 'list', 'dict', 'abs', 'min', 'max', 'sum', 'round',
  'input', 'sorted', 'enumerate', 'zip', 'map', 'filter', 'bool', 'type', 'isinstance', 'set', 'tuple']);

const TOKEN_RE = /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_À-ỹ][\wÀ-ỹ]*)|(\s+)|(.)/gmu;

export function highlightPython(line) {
  let out = '';
  let m;
  TOKEN_RE.lastIndex = 0;
  let prevWord = '';
  while ((m = TOKEN_RE.exec(line)) !== null) {
    const [tok, comment, str, num, word] = m;
    if (comment) out += `<span class="tk-com">${escapeHtml(comment)}</span>`;
    else if (str) out += `<span class="tk-str">${escapeHtml(str)}</span>`;
    else if (num) out += `<span class="tk-num">${num}</span>`;
    else if (word) {
      if (KEYWORDS.has(word)) out += `<span class="tk-kw">${word}</span>`;
      else if (word === 'robot') out += `<span class="tk-robot">${word}</span>`;
      else if (prevWord === '.') out += `<span class="tk-attr">${escapeHtml(word)}</span>`;
      else if (BUILTINS.has(word)) out += `<span class="tk-builtin">${word}</span>`;
      else out += escapeHtml(word);
    } else out += escapeHtml(tok);
    if (tok.trim()) prevWord = word ? 'w' : tok;
  }
  return out;
}

export class CodeView {
  constructor(el) {
    this.el = el;
    this.lines = [];
    this.active = 0;
    this.errorLine = 0;
  }

  setCode(code, placeholder) {
    const text = code && code.trim() ? code.replace(/\n$/, '') : placeholder;
    this.lines = text.split('\n');
    this.el.innerHTML = this.lines.map((l, i) =>
      `<div class="cv-line" data-n="${i + 1}"><span class="cv-num">${i + 1}</span><span class="cv-code">${highlightPython(l) || ' '}</span></div>`).join('');
    this.active = 0;
    this.errorLine = 0;
  }

  setActive(n) {
    if (n === this.active) return;
    const prev = this.el.querySelector('.cv-line.active');
    if (prev) prev.classList.remove('active');
    this.active = n;
    if (!n) return;
    const el = this.el.querySelector(`.cv-line[data-n="${n}"]`);
    if (el) {
      el.classList.add('active');
      const top = el.offsetTop, bottom = top + el.offsetHeight;
      if (top < this.el.scrollTop || bottom > this.el.scrollTop + this.el.clientHeight) {
        this.el.scrollTop = Math.max(0, top - this.el.clientHeight / 3);
      }
    }
  }

  setError(n) {
    const prev = this.el.querySelector('.cv-line.error');
    if (prev) prev.classList.remove('error');
    this.errorLine = n;
    if (!n) return;
    const el = this.el.querySelector(`.cv-line[data-n="${n}"]`);
    if (el) el.classList.add('error');
  }
}
