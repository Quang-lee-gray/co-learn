// Bảng thông báo: kết quả print(), thông báo hệ thống, lỗi thân thiện.
// Kết quả được gom lại và chỉ cập nhật DOM mỗi khung hình (an toàn với vòng lặp print vô hạn).
import { t } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml, richText } from './dialogs.js';

const MAX_LINES = 600;
const MAX_PENDING = 60000;

export class ConsolePanel {
  constructor(listEl, opts = {}) {
    this.el = listEl;
    this.opts = opts;
    this.pending = '';
    this.lineCount = 0;
    this.truncated = false;
    this.renderEmpty();
  }

  renderEmpty() {
    this.el.innerHTML = `<div class="console-empty">${escapeHtml(t('console.empty'))}</div>`;
    this.lineCount = 0;
    this.truncated = false;
    this.outEl = null;
  }

  // VEX GO: màu chữ cho các dòng in sau (null = màu mặc định)
  setFontColor(c) {
    const MAP = { red: '#E03131', green: '#2F9E44', blue: '#1C7ED6', black: '#212529', white: '#F8F9FA', yellow: '#E8A400', orange: '#F76707', purple: '#7048E8', cyan: '#1098AD' };
    this.fontColor = MAP[c] || null;
    this.outEl = null;
  }

  clear() {
    this.fontColor = null;
    this.pending = '';
    this.inputRow = null;
    this.renderEmpty();
  }

  refreshLang() {
    const e = this.el.querySelector('.console-empty');
    if (e) e.textContent = t('console.empty');
  }

  atBottom() {
    return this.el.scrollHeight - this.el.scrollTop - this.el.clientHeight < 30;
  }

  removeEmpty() {
    const e = this.el.querySelector('.console-empty');
    if (e) e.remove();
  }

  write(text) {
    this.pending += text;
    if (this.pending.length > MAX_PENDING) {
      this.pending = this.pending.slice(this.pending.length - MAX_PENDING);
      this.truncated = true;
    }
  }

  flush() {
    if (!this.pending) return;
    const stick = this.atBottom();
    this.removeEmpty();
    if (!this.outEl || this.outEl !== (this.inputRow ? this.inputRow.previousElementSibling : this.el.lastElementChild)) {
      this.outEl = document.createElement('div');
      this.outEl.className = 'msg msg-out';
      if (this.inputRow) this.el.insertBefore(this.outEl, this.inputRow); else this.el.appendChild(this.outEl);
    }
    const text = this.pending;
    this.pending = '';
    // màu chữ do khối "đặt màu chữ … on console" (VEX GO) chọn
    if (this.fontColor) { const sp = document.createElement('span'); sp.style.color = this.fontColor; sp.textContent = text; this.outEl.appendChild(sp); } else this.outEl.appendChild(document.createTextNode(text));
    this.lineCount += (text.match(/\n/g) || []).length;
    this.trim();
    if (stick) this.el.scrollTop = this.el.scrollHeight;
  }

  trim() {
    if (this.lineCount <= MAX_LINES) return;
    // bỏ bớt nội dung cũ trong khối output đầu tiên
    while (this.lineCount > MAX_LINES && this.el.firstElementChild) {
      const first = this.el.firstElementChild;
      if (first.classList.contains('msg-out')) {
        const txt = first.textContent;
        const lines = txt.split('\n');
        const remove = Math.min(lines.length - 1, this.lineCount - MAX_LINES);
        if (remove <= 0 || lines.length <= 1) { this.lineCount -= Math.max(1, lines.length - 1); first.remove(); continue; }
        first.textContent = lines.slice(remove).join('\n');
        this.lineCount -= remove;
        this.truncated = true;
      } else {
        first.remove();
        this.lineCount -= 1;
      }
    }
    if (this.truncated && !this.el.querySelector('.msg-trunc')) {
      const n = document.createElement('div');
      n.className = 'msg msg-trunc';
      n.textContent = t('console.truncated');
      this.el.insertBefore(n, this.el.firstChild);
    }
  }

  addMessage(kind, iconName, html) {
    this.flush();
    this.removeEmpty();
    const stick = true;
    const div = document.createElement('div');
    div.className = 'msg msg-' + kind;
    div.innerHTML = `${icon(iconName, 16)}<div class="msg-text">${html}</div>`;
    this.el.appendChild(div);
    this.outEl = null;
    this.lineCount += 1;
    this.trim();
    if (stick) this.el.scrollTop = this.el.scrollHeight;
    return div;
  }

  // Ô nhập cho input(): hiện ở cuối bảng, Enter để gửi
  requestInput(onSubmit) {
    this.flush();
    this.cancelInput();
    this.removeEmpty();
    const row = document.createElement('form');
    row.className = 'msg msg-input';
    row.innerHTML = `${icon('terminal', 16)}<input type="text" autocomplete="off" spellcheck="false" placeholder="${escapeHtml(t('console.inputPlaceholder'))}" aria-label="${escapeHtml(t('console.inputPlaceholder'))}"><button class="btn btn-primary btn-sm" type="submit">${escapeHtml(t('console.inputSend'))}</button>`;
    row.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = row.querySelector('input').value;
      row.remove();
      this.inputRow = null;
      onSubmit(value);
    });
    this.el.appendChild(row);
    this.inputRow = row;
    this.promptEl = this.outEl;   // khung đang có câu hỏi của input("...")
    this.outEl = null;
    this.el.scrollTop = this.el.scrollHeight;
    setTimeout(() => { const i = row.querySelector('input'); if (i) i.focus(); }, 20);
  }

  // Câu trả lời em vừa gõ cho input(): hiện ngay sau câu hỏi, cùng dòng (như cửa sổ Python), tô màu riêng —
  // không thành một dòng kết quả thứ hai (bản 2.21.0-beta.10)
  echoInput(value) {
    this.flush();
    const host = this.promptEl && this.promptEl.isConnected && this.promptEl === this.el.lastElementChild ? this.promptEl : null;
    this.promptEl = null;
    const sp = document.createElement('span');
    sp.className = 'out-answer';
    sp.textContent = value;
    if (host) {
      host.appendChild(sp);
      host.appendChild(document.createTextNode('\n'));
      this.outEl = host;
    } else {
      this.removeEmpty();
      this.outEl = document.createElement('div');
      this.outEl.className = 'msg msg-out';
      this.outEl.appendChild(sp);
      this.outEl.appendChild(document.createTextNode('\n'));
      this.el.appendChild(this.outEl);
    }
    this.lineCount += 1;
    this.el.scrollTop = this.el.scrollHeight;
  }

  cancelInput() {
    if (this.inputRow) { this.inputRow.remove(); this.inputRow = null; }
  }

  // Lưu ý (không chặn chương trình) kèm liên kết tới dòng code
  note(text, line) {
    const link = line ? ` · <button class="msg-link" data-act="line">${escapeHtml(t('console.lineLink', { line }))}</button>` : '';
    const div = this.addMessage('note', 'bulb', `<div class="msg-title">${escapeHtml(t('console.lintNote'))}${link}</div><div class="msg-body">${richText(text)}</div>`);
    const btn = div.querySelector('.msg-link');
    if (btn && this.opts.onLink) btn.addEventListener('click', () => this.opts.onLink({ line }));
    return div;
  }

  info(text) { return this.addMessage('info', 'info', richText(text)); }
  success(text) { return this.addMessage('success', 'check', richText(text)); }
  warn(text) { return this.addMessage('warn', 'alert', richText(text)); }

  // fe: kết quả friendlyError(); target: { line, blockId }
  error(fe, target = {}) {
    let link = '';
    if (target.blockId) link = `<button class="msg-link" data-act="block">${escapeHtml(t('console.showBlock'))}</button>`;
    else if (fe.line) link = `<button class="msg-link" data-act="line">${escapeHtml(t('console.lineLink', { line: fe.line }))}</button>`;
    const hint = fe.hint ? `<div class="msg-hint"><b>${escapeHtml(t('console.hintLabel'))}</b> ${richText(fe.hint)}</div>` : '';
    const where = target.blockLabel ? `<div class="msg-where">${escapeHtml(t('console.atBlock'))} <span class="block-tag">${escapeHtml(target.blockLabel)}</span></div>` : '';
    // đoạn code bị lỗi + dấu ^ chỉ vị trí (chế độ Python)
    let snippet = '';
    if (target.snippet && target.snippet.text !== undefined) {
      const s = target.snippet;
      const raw = s.text.replace(/\t/g, '    ');
      const lead = raw.length - raw.trimStart().length;
      const shown = raw.trim().slice(0, 90);
      const caret = s.col !== undefined && s.col !== null && s.col >= lead ? `\n${' '.repeat(String(s.line).length + 3 + Math.min(s.col - lead, shown.length))}^` : '';
      snippet = `<pre class="msg-code"><span class="ln">${s.line} │</span> ${escapeHtml(shown)}${caret}</pre>`;
    }
    const ctx = target.context ? `<div class="msg-where">${richText(target.context)}</div>` : '';
    const html = `<div class="msg-title">${escapeHtml(fe.title)}${link ? ' · ' + link : ''}</div>${where}${snippet}<div class="msg-body">${richText(fe.message)}</div>${ctx}${hint}`;
    const div = this.addMessage('error', 'alert', html);
    const btn = div.querySelector('.msg-link');
    if (btn && this.opts.onLink) btn.addEventListener('click', () => this.opts.onLink(target, fe));
    return div;
  }
}
