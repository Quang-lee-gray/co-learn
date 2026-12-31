// Đấu trường Code — đợt 4 (bản 2.21.0-beta.25): màn "Bộ bài" (mở từ bản đồ ải). Hàng trên: 8 ô bộ bài mang vào trận.
// Dưới: cả 10 thẻ — thẻ chưa có xám ("Mở trong rương"), mỗi thẻ có cấp, thanh mảnh, nút "Nâng cấp" khi đủ mảnh.
// Đổi thẻ: bấm một ô rồi bấm một thẻ (hoặc ngược lại); thẻ đã nằm trong bộ bài thì hai ô đổi chỗ. Luật ở src/arena/rewards.js.
import { t, getLang, onLangChange } from '../i18n.js';
import { escapeHtml } from '../dialogs.js';
import { icon } from '../icons.js';
import { UNITS } from '../../arena/units.js';
import { START_CARDS, CHEST_ONLY, MAX_LEVEL, SHARDS_TO_NEXT, ownedCards, deckOf } from '../../arena/rewards.js';
import { cardSvg } from './cardArt.js';

const pick = (o) => (o && (o[getLang()] || o.vi)) || '';
const ALL = [...START_CARDS, ...CHEST_ONLY];

export class DeckView {
  // opts: { getArena() -> arena, onDeck(deck[8]), onUpgrade(id) -> bool, onBack() }
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.slot = null;   // ô đang chọn
    this.card = null;   // thẻ đang chọn
    this.flash = null;  // thẻ vừa lên cấp
    this.offLang = null;
    root.addEventListener('click', (e) => this.onClick(e));
    // thẻ là role=button: Enter / phím cách chọn như bấm chuột
    root.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.ad-card[data-card]')) { e.preventDefault(); this.onClick(e); }
    });
  }

  show() {
    this.slot = this.card = null;
    if (!this.offLang) this.offLang = onLangChange(() => this.render());
    this.root.hidden = false;
    this.render();
  }

  hide() {
    this.root.hidden = true;
    if (this.offLang) { this.offLang(); this.offLang = null; }
  }

  render() {
    // giữ ô đang được chọn bằng bàn phím sau khi vẽ lại
    const act = document.activeElement;
    const focusSel = act && this.root.contains(act) ? (act.dataset.card ? `.ad-card[data-card="${act.dataset.card}"]` : act.dataset.slot ? `[data-slot="${act.dataset.slot}"]` : act.dataset.up ? `[data-up="${act.dataset.up}"]` : null) : null;
    this.draw();
    if (focusSel) { const el = this.root.querySelector(focusSel); if (el) el.focus(); }
  }

  draw() {
    const arena = this.opts.getArena();
    const own = ownedCards(arena);
    const deck = deckOf(arena);
    const slots = deck.map((id, i) => `<button class="ad-slot${this.slot === i ? ' sel' : ''}" data-slot="${i}" aria-pressed="${this.slot === i}" aria-label="${escapeHtml(t('arena.deck.slot', { n: i + 1 }) + ': ' + pick(UNITS[id].name))}">
        ${cardSvg(id)}<span class="ad-cost">${UNITS[id].cost}</span>${own[id].level > 1 ? `<span class="ar-lv">${own[id].level}</span>` : ''}
      </button>`).join('');
    const cards = ALL.map((id) => {
      const u = UNITS[id], c = own[id];
      if (!c) {
        return `<div class="ad-card locked" data-card="${id}" aria-disabled="true">${cardSvg(id)}<b>${escapeHtml(pick(u.name))}</b>
          <small>${icon('lock', 13)}${escapeHtml(t('arena.deck.locked'))}</small></div>`;
      }
      const max = c.level >= MAX_LEVEL;
      const need = max ? 0 : SHARDS_TO_NEXT[c.level - 1];
      const pct = max ? 100 : Math.min(100, Math.round((c.shards / need) * 100));
      const inDeck = deck.includes(id);
      return `<div class="ad-card${inDeck ? ' indeck' : ''}${this.card === id ? ' sel' : ''}${this.flash === id ? ' levelup' : ''}" data-card="${id}" role="button" tabindex="0" aria-pressed="${this.card === id}">
          ${cardSvg(id)}<span class="ad-cost">${u.cost}</span>
          <b>${escapeHtml(pick(u.name))}</b>
          <small class="ad-level">${escapeHtml(t('arena.level', { n: c.level }))}</small>
          <span class="ad-bar" aria-label="${escapeHtml(max ? t('arena.deck.max') : t('arena.deck.shardsOf', { n: c.shards, m: need }))}"><i style="width:${pct}%"></i><em>${max ? escapeHtml(t('arena.deck.max')) : `${c.shards}/${need}`}</em></span>
          ${!max && c.shards >= need ? `<button class="btn btn-run ad-up" data-up="${id}">${icon('arrowUp', 14)}<span>${escapeHtml(t('arena.deck.upgrade'))}</span></button>` : ''}
        </div>`;
    }).join('');
    this.root.innerHTML = `<div class="ad">
      <header class="am-top">
        <button class="btn ad-back" data-ad="back">${icon('chevronLeft', 18)}<span>${escapeHtml(t('arena.map'))}</span></button>
        <div class="am-title"><b>${escapeHtml(t('arena.deck.title'))}</b><small>${escapeHtml(t('arena.deck.hint'))}</small></div>
      </header>
      <section class="ad-deck" aria-label="${escapeHtml(t('arena.deck.title'))}">${slots}</section>
      <section class="ad-cards">${cards}</section>
    </div>`;
  }

  // đặt thẻ id vào ô i: thẻ đã có trong bộ bài thì hai ô đổi chỗ
  place(i, id) {
    const deck = deckOf(this.opts.getArena());
    const j = deck.indexOf(id);
    if (j === i) return;
    if (j >= 0) deck[j] = deck[i];
    deck[i] = id;
    this.opts.onDeck(deck);
  }

  onClick(e) {
    if (e.target.closest('[data-ad="back"]')) { this.opts.onBack(); return; }
    const up = e.target.closest('[data-up]');
    if (up) {
      const id = up.dataset.up;
      if (this.opts.onUpgrade(id)) { this.flash = id; this.render(); setTimeout(() => { if (this.flash === id) this.flash = null; }, 1200); }
      return;
    }
    const s = e.target.closest('[data-slot]');
    if (s) {
      const i = Number(s.dataset.slot);
      if (this.card) { this.place(i, this.card); this.card = null; this.slot = null; } else this.slot = this.slot === i ? null : i;
      this.render();
      return;
    }
    const c = e.target.closest('.ad-card[data-card]:not(.locked)');
    if (c) {
      const id = c.dataset.card;
      if (this.slot !== null) { this.place(this.slot, id); this.slot = null; this.card = null; } else this.card = this.card === id ? null : id;
      this.render();
    }
  }

  dispose() { this.hide(); this.root.innerHTML = ''; }
}
