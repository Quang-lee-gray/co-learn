// Đấu trường Code — đợt 4 (bản 2.21.0-beta.25): rương báu trên thẻ kết quả. Rương đã được tính và lưu khi trận thắng
// kết thúc (main.js finishStage) — ở đây chỉ là hiệu ứng mở: bấm → rương rung, nắp bật, từng món bay ra, thẻ mới phát sáng lâu hơn.
// Máy yếu / người dùng tắt chuyển động: hiện thẳng kết quả. Bấm lại khi đang / đã mở không làm gì.
import { t, getLang } from '../i18n.js';
import { escapeHtml } from '../dialogs.js';
import { UNITS } from '../../arena/units.js';
import { CHESTS } from '../../arena/rewards.js';
import { cardSvg } from './cardArt.js';

const pick = (o) => (o && (o[getLang()] || o.vi)) || '';

// rương tự vẽ: thân gỗ / bạc / vàng, nắp riêng để bật lên
const CHEST_COLORS = { wood: ['#B7791F', '#7C4A12', '#FBBF24'], silver: ['#CBD5E1', '#64748B', '#F8FAFC'], gold: ['#FBBF24', '#B45309', '#FEF3C7'] };
function chestSvg(kind) {
  const [body, dark, shine] = CHEST_COLORS[kind] || CHEST_COLORS.wood;
  return `<svg class="ar-chest-svg" viewBox="0 0 96 80" aria-hidden="true">
    <ellipse cx="48" cy="74" rx="36" ry="5" fill="rgba(15,23,42,.18)"/>
    <rect x="12" y="36" width="72" height="36" rx="6" fill="${body}" stroke="${dark}" stroke-width="3"/>
    <rect x="12" y="46" width="72" height="6" fill="${dark}" opacity=".35"/>
    <rect x="42" y="42" width="12" height="16" rx="3" fill="${shine}" stroke="${dark}" stroke-width="2.5"/>
    <g class="ar-chest-lid"><path d="M10 38 Q10 14 48 14 Q86 14 86 38 Z" fill="${body}" stroke="${dark}" stroke-width="3"/>
      <path d="M22 30 Q26 20 40 19" stroke="${shine}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/></g>
  </svg>`;
}

export class ChestView {
  // chest: { kind, xp, items: [{ id, shards } | { id, isNew }] }; lite: bỏ hiệu ứng; sound(id): phát tiếng (chest / card)
  constructor(chest, { lite = false, sound = () => {} } = {}) {
    this.chest = chest;
    this.lite = lite;
    this.sound = sound;
    this.state = 'closed';   // closed | opening | open
    this.shown = 0;
    this.timers = [];
    this.el = null;
  }

  render(el) {
    this.el = el;
    const c = this.chest;
    const label = t('arena.chest.' + c.kind);
    const items = (c.items || []).slice(0, this.state === 'open' ? c.items.length : this.shown).map((it) => `
      <div class="ar-chest-item${it.isNew ? ' new' : ''}">
        ${cardSvg(it.id)}
        <b>${escapeHtml(pick(UNITS[it.id] && UNITS[it.id].name))}</b>
        <span>${escapeHtml(it.isNew ? t('arena.chest.newCard') : t('arena.chest.shards', { n: it.shards }))}</span>
      </div>`).join('');
    el.innerHTML = `
      <button class="ar-chest ${c.kind} ${this.state}" data-ar="chest" ${this.state === 'closed' ? '' : 'aria-disabled="true"'} aria-label="${escapeHtml(label)}">
        ${chestSvg(c.kind)}
        <span class="ar-chest-name">${escapeHtml(label)}</span>
        <small class="ar-chest-odds">${escapeHtml(t('arena.chest.odds', { p: CHESTS[c.kind].newPct }))}</small>
        ${this.state === 'closed' ? `<span class="ar-chest-tap">${escapeHtml(t('arena.chest.tap'))}</span>` : ''}
      </button>
      <div class="ar-chest-items" aria-live="polite">${items}
        ${this.state === 'open' ? `<div class="ar-chest-xp">+${c.xp} XP</div>` : ''}
        ${this.state === 'open' && !(c.items || []).length ? `<p class="ar-chest-max">${escapeHtml(t('arena.chest.allMax'))}</p>` : ''}
      </div>`;
  }

  open() {
    if (this.state !== 'closed') return false;
    const n = (this.chest.items || []).length;
    this.sound('chest');
    if (this.lite) { this.state = 'open'; this.render(this.el); return true; }
    this.state = 'opening';
    this.render(this.el);
    // rung 0,6 s → nắp bật → từng món cách 0,35 s
    const later = (ms, fn) => this.timers.push(setTimeout(fn, ms));
    for (let i = 0; i < n; i++) later(750 + i * 350, () => { this.shown = i + 1; this.sound('card'); if (this.el) this.render(this.el); });
    later(750 + n * 350, () => { this.state = 'open'; if (this.el) this.render(this.el); });
    return true;
  }

  dispose() { for (const x of this.timers) clearTimeout(x); this.timers = []; this.el = null; }
}
