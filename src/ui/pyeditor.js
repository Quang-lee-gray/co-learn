// Trình soạn Python (CodeMirror 6): tô màu, số dòng, tự thụt lề, gợi ý lệnh (mô tả tiếng Việt),
// báo lỗi khi đang gõ (dùng parser của bộ thực thi) kèm nút sửa nhanh, tô sáng dòng đang chạy / dòng lỗi.
import { EditorState, StateField, StateEffect, Compartment } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, Decoration,
  ViewPlugin, MatchDecorator, dropCursor,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo } from '@codemirror/commands';
import { indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle, indentUnit, syntaxTree } from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, snippetCompletion } from '@codemirror/autocomplete';
import { linter, lintGutter, lintKeymap, forceLinting } from '@codemirror/lint';
import { tags } from '@lezer/highlight';
import { lintPython } from '../lang/lint.js';
import { friendlyDiagnostic } from '../lang/friendly.js';
import { ROBOT_DOCS } from '../runtime/robotDocs.js';
import { TURTLE_API } from '../pylab/turtle.js';
import { richText, escapeHtml } from './dialogs.js';

// ------------------------------------------------------------------ tô màu
const highlight = HighlightStyle.define([
  { tag: tags.keyword, class: 'tk-kw' },
  { tag: [tags.string, tags.special(tags.string)], class: 'tk-str' },
  { tag: [tags.number, tags.bool, tags.null], class: 'tk-num' },
  { tag: tags.comment, class: 'tk-com' },
  { tag: [tags.function(tags.variableName)], class: 'tk-builtin' },
  { tag: [tags.function(tags.definition(tags.variableName)), tags.definition(tags.className)], class: 'tk-def' },
  { tag: [tags.propertyName, tags.function(tags.propertyName)], class: 'tk-attr' },
  { tag: tags.escape, class: 'tk-num' },
]);

// "robot" luôn có màu riêng cho dễ nhận ra (trừ khi nằm trong chú thích # hoặc trong chuỗi)
const robotMark = Decoration.mark({ class: 'tk-robot' });
const robotWord = ViewPlugin.fromClass(class {
  constructor(view) {
    this.decorator = new MatchDecorator({
      regexp: /\brobot\b/g,
      decoration: (m, v, pos) => (/Comment|String/.test(syntaxTree(v.state).resolveInner(pos, 1).name) ? null : robotMark),
    });
    this.decorations = this.decorator.createDeco(view);
  }
  update(u) {
    // cây cú pháp đổi (vd mở một chuỗi nhiều dòng) có thể làm đổi cả những dòng không bị sửa -> tính lại phần đang hiện
    if (syntaxTree(u.startState) !== syntaxTree(u.state)) this.decorations = this.decorator.createDeco(u.view);
    else this.decorations = this.decorator.updateDeco(u, this.decorations);
  }
}, { decorations: (v) => v.decorations });

// ------------------------------------------------------------------ dòng đang chạy / dòng lỗi
const setRunLine = StateEffect.define();
const setErrLine = StateEffect.define();

function lineField(effect, cls, clearOnEdit) {
  return StateField.define({
    create: () => Decoration.none,
    update(deco, tr) {
      if (clearOnEdit && tr.docChanged) deco = Decoration.none;
      else deco = deco.map(tr.changes);
      for (const e of tr.effects) {
        if (!e.is(effect)) continue;
        const n = e.value;
        if (!n || n < 1 || n > tr.state.doc.lines) deco = Decoration.none;
        else deco = Decoration.set([Decoration.line({ class: cls }).range(tr.state.doc.line(n).from)]);
      }
      return deco;
    },
    provide: (f) => EditorView.decorations.from(f),
  });
}
const runLineField = lineField(setRunLine, 'cm-runLine', false);
const errLineField = lineField(setErrLine, 'cm-errLine', true);

// ------------------------------------------------------------------ gợi ý lệnh
const TXT = {
  vi: {
    for: 'Lặp lại một số lần', while: 'Lặp khi điều kiện còn đúng', if: 'Nếu điều kiện đúng thì…', ifelse: 'Nếu … không thì …',
    elif: 'Nếu không thì xét điều kiện khác', else: 'Không thì…', def: 'Tạo một hàm (khối của em)', print: 'In ra Bảng thông báo',
    input: 'Hỏi và chờ người dùng nhập chữ', range: 'Dãy số 0, 1, 2… dùng trong vòng lặp for', len: 'Độ dài của chuỗi / danh sách',
    robot: 'Robot của em — gõ dấu chấm để xem các lệnh', returns: 'Trả về', example: 'Ví dụ',
    cond: 'điều_kiện', name: 'tên_hàm', value: 'giá_trị',
  },
  en: {
    for: 'Repeat a number of times', while: 'Repeat while a condition is true', if: 'If the condition is true…', ifelse: 'If … else …',
    elif: 'Otherwise check another condition', else: 'Otherwise…', def: 'Create a function (your own block)', print: 'Show in the Messages panel',
    input: 'Ask the user to type something', range: 'Numbers 0, 1, 2… used in for loops', len: 'Length of a string / list',
    robot: 'Your robot — type a dot to see its commands', returns: 'Returns', example: 'Example',
    cond: 'condition', name: 'function_name', value: 'value',
  },
};

const MATH_DOCS = {
  sqrt: ['Căn bậc hai', 'Square root', 'x'], pi: ['Số pi ≈ 3.14159', 'The number pi ≈ 3.14159', null],
  floor: ['Làm tròn xuống', 'Round down', 'x'], ceil: ['Làm tròn lên', 'Round up', 'x'],
  sin: ['Sin của góc (radian)', 'Sine of an angle (radians)', 'x'], cos: ['Cos của góc (radian)', 'Cosine of an angle (radians)', 'x'],
  tan: ['Tan của góc (radian)', 'Tangent (radians)', 'x'], radians: ['Đổi độ sang radian', 'Degrees to radians', 'deg'],
  degrees: ['Đổi radian sang độ', 'Radians to degrees', 'rad'], atan2: ['Góc từ (dy, dx), đơn vị radian', 'Angle from (dy, dx) in radians', 'y, x'],
  hypot: ['Độ dài cạnh huyền: căn(x² + y²)', 'Hypotenuse: sqrt(x² + y²)', 'x, y'], fabs: ['Giá trị tuyệt đối (số thực)', 'Absolute value (float)', 'x'],
  pow: ['Lũy thừa x mũ y', 'x to the power y', 'x, y'], log: ['Logarit', 'Logarithm', 'x'], factorial: ['Giai thừa', 'Factorial', 'n'],
  gcd: ['Ước chung lớn nhất', 'Greatest common divisor', 'a, b'], e: ['Số e ≈ 2.71828', 'The number e ≈ 2.71828', null],
  trunc: ['Bỏ phần thập phân', 'Drop the decimal part', 'x'], isclose: ['Hai số gần bằng nhau?', 'Are two numbers close?', 'a, b'],
};
const RANDOM_DOCS = {
  randint: ['Số nguyên ngẫu nhiên từ a đến b (tính cả b)', 'Random whole number from a to b (inclusive)', 'a, b'],
  random: ['Số thực ngẫu nhiên từ 0 đến 1', 'Random float from 0 to 1', ''],
  choice: ['Chọn ngẫu nhiên một phần tử', 'Pick a random item', 'danh_sách'],
  shuffle: ['Xáo trộn danh sách', 'Shuffle a list', 'danh_sách'],
  uniform: ['Số thực ngẫu nhiên từ a đến b', 'Random float from a to b', 'a, b'],
  seed: ['Đặt hạt giống để kết quả ngẫu nhiên lặp lại được', 'Set the seed so random results repeat', 'n'],
  randrange: ['Số ngẫu nhiên trong range(...)', 'Random number from range(...)', 'start, stop'],
  sample: ['Lấy ngẫu nhiên k phần tử khác nhau', 'k different random items', 'danh_sách, k'],
};
const TIME_DOCS = {
  sleep: ['Chờ một số giây (giống robot.wait)', 'Wait some seconds (like robot.wait)', 'giây'],
  time: ['Thời gian đã chạy (giây, theo đồng hồ mô phỏng)', 'Seconds since the start (simulation clock)', ''],
};

const BUILTINS = ['print', 'input', 'len', 'range', 'int', 'float', 'str', 'bool', 'list', 'dict', 'tuple', 'set', 'abs', 'round',
  'min', 'max', 'sum', 'sorted', 'reversed', 'enumerate', 'zip', 'map', 'filter', 'any', 'all', 'isinstance', 'type', 'chr', 'ord', 'divmod', 'pow'];
const KEYWORDS = ['True', 'False', 'None', 'and', 'or', 'not', 'in', 'is', 'break', 'continue', 'pass', 'return', 'import', 'from',
  'global', 'try', 'except', 'finally', 'lambda', 'del', 'assert', 'raise', 'elif', 'else'];

function infoNode(title, desc, example, lang) {
  const div = document.createElement('div');
  div.className = 'cm-rb-info';
  div.innerHTML = `<div class="cm-rb-sig">${escapeHtml(title)}</div><div class="cm-rb-desc">${richText(desc)}</div>` +
    (example ? `<div class="cm-rb-ex-label">${escapeHtml(TXT[lang].example)}</div><pre class="cm-rb-ex">${escapeHtml(example)}</pre>` : '');
  return div;
}

// pylab: Level 3 (Python thuần) — gợi ý turtle thay cho robot
function buildOptions(lang, pylab = false) {
  const T = TXT[lang];
  const turtle = TURTLE_API.map((d) => {
    const params = (d.sig.match(/\(([^)]*)\)/) || [, ''])[1];
    const names = params ? params.split(',').map((x) => x.trim().replace(/=.*$/, '')) : [];
    const tmpl = names.length ? `${d.name}(${names.map((x) => '${' + x + '}').join(', ')})` : `${d.name}()`;
    return snippetCompletion(tmpl, { label: d.name, detail: `(${params})`, type: 'method', info: () => infoNode('turtle.' + d.sig, d[lang], d.example, lang) });
  });
  const robot = ROBOT_DOCS.map((d) => {
    const params = (d.sig.match(/\(([^)]*)\)/) || [, ''])[1];
    const tmpl = params ? `${d.name}(${params.split(',').map((p) => '${' + p.trim() + '}').join(', ')})` : `${d.name}()`;
    return snippetCompletion(tmpl, { label: d.name, detail: `(${params})`, type: 'method', info: () => infoNode(d.sig, d[lang], d.example, lang) });
  });
  const modOpts = (mod, docs) => Object.entries(docs).map(([name, [vi, en, params]]) => {
    const desc = lang === 'vi' ? vi : en;
    if (params === null) return { label: name, type: 'constant', detail: '', info: () => infoNode(`${mod}.${name}`, desc, '', lang) };
    const tmpl = params ? `${name}(${params.split(',').map((p) => '${' + p.trim() + '}').join(', ')})` : `${name}()`;
    return snippetCompletion(tmpl, { label: name, type: 'function', detail: `(${params})`, info: () => infoNode(`${mod}.${name}(${params})`, desc, '', lang) });
  });
  const snippets = [
    snippetCompletion('for ${i} in range(${4}):\n\t${}', { label: 'for', detail: 'for … in range(…):', type: 'keyword', info: T.for, boost: 5 }),
    snippetCompletion('while ${' + T.cond + '}:\n\t${}', { label: 'while', detail: 'while …:', type: 'keyword', info: T.while, boost: 5 }),
    snippetCompletion('if ${' + T.cond + '}:\n\t${}', { label: 'if', detail: 'if …:', type: 'keyword', info: T.if, boost: 5 }),
    snippetCompletion('if ${' + T.cond + '}:\n\t${}\nelse:\n\t${}', { label: 'ifelse', displayLabel: 'if … else', detail: 'if …: … else: …', type: 'keyword', info: T.ifelse }),
    snippetCompletion('elif ${' + T.cond + '}:\n\t${}', { label: 'elif', detail: 'elif …:', type: 'keyword', info: T.elif }),
    snippetCompletion('else:\n\t${}', { label: 'else', detail: 'else:', type: 'keyword', info: T.else }),
    snippetCompletion('def ${' + T.name + '}(${}):\n\t${}', { label: 'def', detail: 'def …():', type: 'keyword', info: T.def, boost: 4 }),
    snippetCompletion('print(${})', { label: 'print', detail: '(…)', type: 'function', info: T.print, boost: 6 }),
    snippetCompletion('input(${"?"})', { label: 'input', detail: '(…)', type: 'function', info: T.input }),
    snippetCompletion('range(${4})', { label: 'range', detail: '(…)', type: 'function', info: T.range }),
    snippetCompletion('len(${})', { label: 'len', detail: '(…)', type: 'function', info: T.len }),
    pylab
      ? snippetCompletion('import turtle', { label: 'import turtle', type: 'keyword', info: lang === 'vi' ? 'Dùng rùa vẽ (thư viện turtle)' : 'Use the drawing turtle (turtle library)', boost: 8 })
      : { label: 'robot', type: 'variable', info: T.robot, boost: 10 },
  ];
  const used = new Set(snippets.map((s) => s.label));
  const builtins = BUILTINS.filter((b) => !used.has(b)).map((b) => ({ label: b, type: 'function', apply: b + '(' }));
  const keywords = KEYWORDS.filter((k) => !used.has(k)).map((k) => ({ label: k, type: 'keyword' }));
  return {
    robot: pylab ? [] : robot, turtle, math: modOpts('math', MATH_DOCS), random: modOpts('random', RANDOM_DOCS), time: modOpts('time', TIME_DOCS),
    global: [...snippets, ...builtins, ...keywords],
  };
}

function docNames(state) {
  const text = state.doc.toString();
  const names = new Map();
  for (const m of text.matchAll(/^[ \t]*([\p{L}_][\p{L}\p{N}_]*)[ \t]*(?:[+\-*/%]?=)(?!=)/gmu)) names.set(m[1], 'variable');
  for (const m of text.matchAll(/\bfor[ \t]+([\p{L}_][\p{L}\p{N}_]*)/gu)) names.set(m[1], 'variable');
  for (const m of text.matchAll(/\bdef[ \t]+([\p{L}_][\p{L}\p{N}_]*)/gu)) names.set(m[1], 'function');
  return [...names].map(([label, type]) => (type === 'function' ? { label, type, apply: label + '(' } : { label, type }));
}

function completionSource(getLang, pylab = false) {
  let cache = null, cacheLang = null;
  return (ctx) => {
    const lang = getLang();
    if (!cache || cacheLang !== lang) { cache = buildOptions(lang, pylab); cacheLang = lang; }
    const node = syntaxTree(ctx.state).resolveInner(ctx.pos, -1);
    if (/String|Comment/.test(node.name)) return null;
    const member = ctx.matchBefore(pylab ? /\b(turtle|math|random|time)\.[\w]*$/ : /\b(robot|math|random|time)\.[\w]*$/);
    if (member) {
      const dot = member.text.indexOf('.');
      const mod = member.text.slice(0, dot);
      return { from: member.from + dot + 1, options: cache[mod], validFor: /^\w*$/ };
    }
    const word = ctx.matchBefore(/[\p{L}_][\p{L}\p{N}_]*/u);
    if (!word || (word.from === word.to && !ctx.explicit)) return null;
    const before = ctx.state.sliceDoc(Math.max(0, word.from - 1), word.from);
    if (before === '.') return null;
    return { from: word.from, options: [...cache.global, ...docNames(ctx.state)], validFor: /^[\p{L}\p{N}_]*$/u };
  };
}

// ------------------------------------------------------------------ chẩn đoán (lint) -> CodeMirror
function toPos(doc, line, col) {
  const n = Math.max(1, Math.min(doc.lines, line || 1));
  const l = doc.line(n);
  return Math.max(l.from, Math.min(l.to, l.from + (col || 0)));
}

const FIX_TEXT = { vi: (s) => `Sửa thành ${s}`, en: (s) => `Change to ${s}` };

function quickFixes(d, doc, lang) {
  const e = d.err, p = e.params || {};
  const from = toPos(doc, d.line, d.col), to = toPos(doc, d.endLine || d.line, d.endCol);
  const replace = (text) => (view) => view.dispatch({ changes: { from, to, insert: text } });
  switch (e.code) {
    case 'module_no_attr':
      if (p.suggestion) return [{ name: FIX_TEXT[lang](`${p.module}.${p.suggestion}`), apply: replace(p.suggestion) }];
      break;
    case 'lint_undefined':
      if (p.suggestion && !['math', 'random', 'time', 'turtle'].includes(p.name)) return [{ name: FIX_TEXT[lang](p.suggestion), apply: replace(p.suggestion) }];
      if (['math', 'random', 'time', 'turtle'].includes(p.name)) {
        return [{ name: lang === 'vi' ? `Thêm import ${p.name}` : `Add import ${p.name}`, apply: (view) => view.dispatch({ changes: { from: 0, insert: `import ${p.name}\n` } }) }];
      }
      break;
    case 'lint_color_name':
      return [{ name: FIX_TEXT[lang](`"${p.suggestion}"`), apply: replace(`"${p.suggestion}"`) }];
    case 'lint_not_called':
      return [{ name: lang === 'vi' ? 'Thêm ()' : 'Add ()', apply: (view) => view.dispatch({ changes: { from: to, insert: '()' } }) }];
    case 'missing_colon':
      if (!p.found) return [{ name: lang === 'vi' ? 'Thêm dấu :' : 'Add :', apply: (view) => view.dispatch({ changes: { from: doc.line(Math.min(doc.lines, d.line)).to, insert: ':' } }) }];
      break;
    case 'assign_in_condition':
      return [{ name: FIX_TEXT[lang]('=='), apply: (view) => view.dispatch({ changes: { from, to: from + 1, insert: '==' } }) }];
    case 'print_needs_parens': break;
  }
  return [];
}

function toDiagnostic(d, doc, lang) {
  let from = toPos(doc, d.line, d.col);
  let to = toPos(doc, d.endLine || d.line, d.endCol);
  if (to <= from) {
    const l = doc.lineAt(from);
    to = Math.min(l.to, from + 1);
    if (to <= from && from > l.from) from -= 1;
  }
  const fe = friendlyDiagnostic(d, lang);
  return {
    from, to,
    severity: d.severity,
    message: `${fe.title}: ${fe.message.replace(/`/g, '')}`,
    renderMessage: () => {
      const div = document.createElement('div');
      div.className = 'cm-rb-diag';
      div.innerHTML = `<b>${escapeHtml(fe.title)}</b> ${richText(fe.message)}${fe.hint ? `<div class="cm-rb-hint">${richText(fe.hint)}</div>` : ''}`;
      return div;
    },
    actions: quickFixes(d, doc, lang),
  };
}

const PHRASES = {
  vi: {
    Diagnostics: 'Lỗi và lưu ý', 'No diagnostics': 'Không có lỗi', close: 'đóng', 'Control character': 'Ký tự điều khiển',
    Completions: 'Gợi ý lệnh',
    'Selection deletion': 'Xóa vùng chọn', 'Folded lines': 'Các dòng đã thu gọn', 'Unfolded lines': 'Các dòng đã mở rộng',
    to: 'đến', 'folded code': 'code đã thu gọn', unfold: 'mở rộng', 'Fold line': 'Thu gọn dòng', 'Unfold line': 'Mở rộng dòng',
  },
  en: {},
};

// ------------------------------------------------------------------ trình soạn
export class PyEditor {
  constructor(parent, opts) {
    this.parent = parent;
    this.opts = opts;
    this.lang = opts.lang || 'vi';
    this.lastDiagnostics = [];
    this.phrases = new Compartment();
    this.suppress = false;
    const getLang = () => this.lang;
    const state = EditorState.create({
      doc: opts.doc || '',
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        drawSelection(),
        dropCursor(),
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        python(),
        syntaxHighlighting(highlight),
        ...(opts.pylab ? [] : [robotWord]),
        highlightActiveLine(),
        autocompletion({ override: [completionSource(getLang, !!opts.pylab)], activateOnTyping: true, maxRenderedOptions: 40, icons: true }),
        linter((view) => {
          const doc = view.state.doc;
          let list = [];
          try { list = lintPython(doc.toString(), { pylab: !!opts.pylab }); } catch (_) { list = []; }
          this.lastDiagnostics = list;
          if (this.opts.onDiagnostics) this.opts.onDiagnostics(list);
          return list.map((d) => toDiagnostic(d, doc, this.lang));
        }, { delay: 350 }),
        lintGutter(),
        runLineField,
        errLineField,
        this.phrases.of(EditorState.phrases.of(PHRASES[this.lang] || {})),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, ...lintKeymap, indentWithTab]),
        EditorView.contentAttributes.of({ 'aria-label': opts.ariaLabel || 'Python', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged && !this.suppress && this.opts.onChange) this.opts.onChange();
        }),
      ],
    });
    this.view = new EditorView({ state, parent });
  }

  getDoc() { return this.view.state.doc.toString(); }

  setDoc(text) {
    this.suppress = true;
    try {
      this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: text }, selection: { anchor: 0 } });
    } finally { this.suppress = false; }
    forceLinting(this.view);
  }

  setRunLine(n) {
    if (n === this.runLine) return;
    this.runLine = n;
    const effects = [setRunLine.of(n || 0)];
    if (n && n <= this.view.state.doc.lines) effects.push(EditorView.scrollIntoView(this.view.state.doc.line(n).from, { y: 'nearest' }));
    this.view.dispatch({ effects });
  }

  setErrorLine(n) {
    const effects = [setErrLine.of(n || 0)];
    if (n && n <= this.view.state.doc.lines) effects.push(EditorView.scrollIntoView(this.view.state.doc.line(n).from, { y: 'center' }));
    this.view.dispatch({ effects });
  }

  focusLine(n, col = 0) {
    const doc = this.view.state.doc;
    const pos = toPos(doc, n, col);
    this.view.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: 'center' }) });
    this.view.focus();
  }

  insert(text) {
    const { state } = this.view;
    const line = state.doc.lineAt(state.selection.main.head);
    // chèn ở đầu dòng mới nếu dòng hiện tại đã có chữ
    const prefix = line.text.trim() ? '\n' : '';
    this.view.dispatch(state.replaceSelection(prefix + text));
    this.view.focus();
  }

  undo() { undo(this.view); this.view.focus(); }
  redo() { redo(this.view); this.view.focus(); }
  focus() { this.view.focus(); }

  setLang(lang) {
    this.lang = lang;
    this.view.dispatch({ effects: this.phrases.reconfigure(EditorState.phrases.of(PHRASES[lang] || {})) });
    forceLinting(this.view);
  }

  refreshLayout() { this.view.requestMeasure(); }
}
