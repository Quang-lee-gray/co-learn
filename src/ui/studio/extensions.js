// Hộp "Chọn Phần mở rộng" như Scratch (bản 2.21.0-beta.8): thẻ có hình minh họa, biểu tượng tròn góc, tên, mô tả, dòng "Yêu cầu".
// Hình minh họa tự vẽ bằng SVG (không sao chép hình của Scratch).
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, openModal } from '../dialogs.js';

const ART = {
  music: `<rect width="300" height="170" fill="#D65CD6"/>${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${30 + i * 50}" cy="${20 + (i % 2) * 120}" r="26" fill="#E27DE2" opacity=".55"/>`).join('')}
    <rect x="30" y="62" width="150" height="70" rx="8" fill="#3A3F55"/><rect x="38" y="70" width="40" height="8" rx="2" fill="#4C97FF"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${38 + i * 14}" y="88" width="12" height="38" rx="2" fill="#FFFFFF"/>`).join('')}${[0, 1, 3, 4, 5, 7, 8].map((i) => `<rect x="${47 + i * 14}" y="88" width="7" height="22" fill="#2E3140"/>`).join('')}
    <ellipse cx="232" cy="122" rx="42" ry="14" fill="#E8505B"/><rect x="190" y="96" width="84" height="26" fill="#E8505B"/><ellipse cx="232" cy="96" rx="42" ry="14" fill="#F4F6FA" stroke="#C9CCD6" stroke-width="2"/>
    <circle cx="232" cy="52" r="26" fill="#FFD23F" stroke="#E0A800" stroke-width="3"/><circle cx="232" cy="52" r="6" fill="#E0A800"/><path d="M210 86L254 30" stroke="#FFD23F" stroke-width="4" stroke-linecap="round"/>`,
  pen: `<rect width="300" height="170" fill="#13BD8C"/>${['#FF6680', '#FF8C1A', '#FFD23F', '#59C059', '#4C97FF', '#9966FF'].map((c, i) => `<path d="M0 ${70 + i * 9}L200 ${96 + i * 2}L200 ${104 + i * 2}L0 ${79 + i * 9}Z" fill="${c}"/>`).join('')}
    <g transform="rotate(-40 220 90)"><rect x="196" y="80" width="100" height="22" rx="6" fill="#FFFFFF"/><rect x="260" y="80" width="30" height="22" rx="4" fill="#4C97FF"/><path d="M196 80L172 91L196 102Z" fill="#F4D8B0"/><path d="M180 87L172 91L180 95Z" fill="#2E3140"/></g>`,
  tts: `<rect width="300" height="170" fill="#9966FF"/>${[0, 1, 2, 3].map((i) => `<path d="M${i * 90 - 30} 170Q${i * 90 + 15} 120 ${i * 90 + 60} 170" fill="#A47DFF" opacity=".6"/>`).join('')}
    <rect x="122" y="70" width="56" height="80" rx="10" fill="#3A3F55"/><circle cx="150" cy="94" r="10" fill="#C9CCD6"/><circle cx="150" cy="126" r="16" fill="#C9CCD6"/><circle cx="150" cy="126" r="7" fill="#3A3F55"/>
    <rect x="100" y="18" width="100" height="40" rx="20" fill="#FFFFFF"/><path d="M140 56l10 12 8-12z" fill="#FFFFFF"/><rect x="32" y="88" width="66" height="28" rx="14" fill="#FFFFFF"/><rect x="204" y="88" width="66" height="28" rx="14" fill="#FFFFFF"/>`,
  video: `<rect width="300" height="170" fill="#5CB1D6"/>${Array.from({ length: 60 }, (_, i) => `<rect x="${(i % 12) * 25}" y="${Math.floor(i / 12) * 34}" width="25" height="34" fill="#FFFFFF" opacity="${((i * 7) % 5) * 0.04}"/>`).join('')}
    <rect x="86" y="30" width="128" height="110" rx="14" fill="#FFFFFF"/><circle cx="150" cy="88" r="36" fill="#3A3F55"/><circle cx="150" cy="88" r="20" fill="#596079"/><circle cx="140" cy="78" r="6" fill="#8A90A6"/><circle cx="104" cy="46" r="7" fill="#FF6B5B"/>
    <path d="M176 150l-8-48q-2-10 8-10t10 10l4 22 2-34q1-10 10-10t9 10v36l4-26q2-9 10-8t8 10l-4 32 6-14q4-8 11-5t4 12l-16 40q-6 14-22 14h-24q-12 0-12-12z" fill="#4C97FF" stroke="#2E6FD6" stroke-width="3" stroke-linejoin="round"/>`,
  makey: `<rect width="300" height="170" fill="#FF661A"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${i * 60} 0L${i * 60 + 40} 170" stroke="#FF8040" stroke-width="12" opacity=".6"/>`).join('')}
    <g transform="rotate(-6 150 92)"><rect x="40" y="48" width="220" height="92" rx="8" fill="#FFFFFF" stroke="#2E3140" stroke-width="3"/>
    <path d="M78 76h16v-14h14v14h16v14h-16v14h-14v-14h-16z" fill="#E8505B"/><circle cx="190" cy="84" r="14" fill="#E8505B"/><circle cx="226" cy="84" r="14" fill="#E8505B"/><circle cx="190" cy="84" r="6" fill="#FFFFFF"/><circle cx="226" cy="84" r="6" fill="#FFFFFF"/>
    <rect x="58" y="120" width="184" height="10" rx="3" fill="#C9CCD6"/></g><path d="M100 170Q110 140 92 128" stroke="#FFD23F" stroke-width="6" fill="none"/><circle cx="92" cy="126" r="7" fill="#FFD23F"/>`,
};

export const EXT_LIST = [
  { id: 'music', icon: 'note' },
  { id: 'pen', icon: 'pen' },
  { id: 'tts', icon: 'bubble' },
  { id: 'video', icon: 'image', needs: 'camera' },
  { id: 'makey', icon: 'key', with: 'JoyLabz' },
];

// added: các phần mở rộng đã có; onPick(id) khi chọn
export function openExtensionLibrary(added, onPick) {
  const L = (k) => escapeHtml(t(k));
  const cards = EXT_LIST.map((x) => {
    const on = added.includes(x.id);
    return `<button type="button" class="ext-card ${on ? 'on' : ''}" data-ext="${x.id}">
      <span class="ext-art"><svg viewBox="0 0 300 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[x.id]}</svg>
        <span class="ext-badge">${icon(x.icon, 28)}</span>${on ? `<span class="ext-added">${icon('check', 16)}${L('ext.added')}</span>` : ''}</span>
      <span class="ext-body"><b>${L('ext.' + x.id)}</b><span>${L('ext.' + x.id + '.desc')}</span>
        ${x.needs || x.with ? `<span class="ext-meta">${x.needs ? `<span><small>${L('ext.requires')}</small>${icon(x.needs === 'camera' ? 'image' : 'globe', 16)}<em>${L('ext.need.' + x.needs)}</em></span>` : ''}${x.with ? `<span><small>${L('ext.with')}</small><em>${escapeHtml(x.with)}</em></span>` : ''}</span>` : ''}</span>
    </button>`;
  }).join('');
  openModal({
    title: t('ext.title'), cls: 'modal-library',
    html: `<div class="stl"><header class="stl-head"><button type="button" class="stl-back" data-stl-back>${icon('chevronLeft', 20)}<span>${L('stl.back')}</span></button><h2>${L('ext.title')}</h2><div class="stl-tools"></div></header>
      <div class="ext-grid">${cards}</div></div>`,
    buttons: [],
    onOpen: (back, close) => back.addEventListener('click', (e) => {
      if (e.target.closest('[data-stl-back]')) { close(false); return; }
      const c = e.target.closest('[data-ext]');
      if (!c) return;
      close(true);
      onPick(c.dataset.ext);
    }),
  });
}
