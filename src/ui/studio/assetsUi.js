// Thẻ "Trang phục" và "Âm thanh" của sân khấu Level 2: vẽ / tải ảnh làm trang phục, nhân vật mới từ ảnh,
// phông nền tải lên, ghi âm / tải file âm thanh. Ảnh và âm thanh lưu ngay trong dự án (project.assets).
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast, confirmDialog, promptDialog, openModal } from '../dialogs.js';
import { costumeList, costumeRefs, customSounds, customBackdrops, ASSET_LIMITS, newAssetId, projectBytes, SND, IMG } from '../../studio/assets.js';
import { SOUND_IDS, SOUNDS, SPRITES, SPRITE_IDS } from '../../studio/library.js';
import { newImageSprite, replaceFieldValues, SPRITE_MAX } from '../../studio/model.js';
import { costumeThumb } from './stageCanvas.js';
import { PaintEditor } from './paint.js';
import { fabHtml } from './fab.js';
import { openRecorder } from './recorder.js';
import { readImageFile, baseName, fileToDataUrl } from './imageTools.js';
import { playStageSound, playDataSound, soundDuration, preloadDataSounds } from '../audio.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const fmtSec = (v) => (Math.round(v * 10) / 10).toLocaleString(getLang() === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 });
const customBackdropCount = (assets) => customBackdrops(assets).length;
const imgErrText = (e) => t('st.imgErr.' + ((e && e.code) || 'decode'));

export class AssetPanels {
  constructor(view) {
    this.view = view;
    this.painting = null;   // (bản cũ) — trình vẽ nay luôn mở ở thẻ Trang phục, xem this.pe
    this.filePurpose = null; // ảnh tải lên dùng làm: 'costume' | 'newSprite' | 'backdrop'
  }

  get project() { return this.view.project; }
  get assets() { return this.project.assets; }

  // ---------------------------------------------------------------- dung lượng
  fits(extra) {
    if (projectBytes(this.project) + extra <= ASSET_LIMITS.projectBytes) return true;
    toast(t('st.projectFull'), 'error');
    return false;
  }

  addImage(kind, c, name) {
    if (Object.keys(this.assets.images).length >= ASSET_LIMITS.images) { toast(t('st.tooManyImages', { n: ASSET_LIMITS.images }), 'error'); return null; }
    if (!this.fits(c.src.length + 200)) return null;
    const id = newAssetId('i');
    this.assets.images[id] = { name: String(name || '').slice(0, 30) || t('st.imageName'), kind, src: c.src, w: c.w, h: c.h, cx: c.cx === undefined ? c.w / 2 : c.cx, cy: c.cy === undefined ? c.h / 2 : c.cy };
    return id;
  }

  // ảnh không còn nhân vật nào dùng thì bỏ khỏi dự án (cho nhẹ)
  dropUnusedImage(id) {
    const im = this.assets.images[id];
    if (!im || im.kind !== 'costume') return;
    if (!this.project.sprites.some((sp) => (sp.costumes || []).some((r) => r.img === id))) delete this.assets.images[id];
  }

  // ---------------------------------------------------------------- tải file
  pickImage(purpose) {
    this.filePurpose = purpose;
    const fi = this.view.el('.st-file-image');
    fi.value = '';
    fi.click();
  }

  pickSound() {
    const fi = this.view.el('.st-file-sound');
    fi.value = '';
    fi.click();
  }

  async onImageFile(file) {
    const purpose = this.filePurpose || 'costume';
    let c;
    try { c = await readImageFile(file, purpose === 'backdrop' ? 'backdrop' : 'costume'); } catch (e) { toast(imgErrText(e), 'error'); return; }
    const name = baseName(file);
    if (purpose === 'backdrop') this.addBackdrop(c, name);
    else if (purpose === 'newSprite') this.addImageSprite(c, name || t('st.imageName'));
    else this.addCostume(c, name || t('st.costumeN', { n: costumeRefs(this.view.sprite()).length + 1 }));
  }

  // ---------------------------------------------------------------- trang phục
  // Thẻ Trang phục như Scratch (bản 2.21.0-beta.8): cột trái là danh sách trang phục (số, hình, tên, cỡ; nút xóa ở trang phục
  // đang chọn) + nút tròn "Chọn một Trang phục" bung menu Tải lên · Bất ngờ · Vẽ · Chọn; bên phải là trình vẽ luôn mở cho
  // trang phục đang chọn — vẽ tới đâu tự lưu tới đó.
  renderCostumes() {
    const box = this.view.el('.st-costumes-panel');
    if (!box) return;
    const s = this.view.sprite();
    this.closeEditor();
    if (!s) { box.innerHTML = `<p class="st-empty">${escapeHtml(t('st.noSprites'))}</p>`; return; }
    const L = (k) => t(k);
    box.innerHTML = `<div class="sa-cos">
      <div class="sa-list-col"><div class="sa-list" role="listbox" aria-label="${escapeHtml(t('st.costumes'))}"></div>
        ${fabHtml({ kind: 'costume', attr: 'data-sa', main: ['chooseCostume', 'catPlus', L('fab.chooseCostume')],
          items: [['uploadCostume', 'upload', L('fab.uploadCostume')], ['surpriseCostume', 'sparkle', L('fab.surprise')], ['paintNew', 'brush', L('fab.paint')], ['chooseCostume', 'search', L('fab.chooseCostume')]] })}</div>
      <div class="sa-paint"></div></div>`;
    this.renderCostumeList();
    const list = costumeList(s, this.assets);
    const cur = ((s.costume % list.length) + list.length) % list.length;
    this.editing = { spriteId: s.id, index: cur };
    const pe = new PaintEditor(box.querySelector('.sa-paint'), {
      change: () => this.scheduleSave(),
      rename: (name) => this.renameCostume(cur, name),
    }, { nameLabel: t('pt.costume') });
    this.pe = pe;
    pe.open(list[cur], list[cur].name || t('st.costumeN', { n: cur + 1 }));
  }

  // chỉ vẽ lại danh sách (khi tự lưu — giữ nguyên trình vẽ và lịch sử hoàn tác)
  renderCostumeList() {
    const box = this.view.el('.st-costumes-panel .sa-list');
    const s = this.view.sprite();
    if (!box || !s) return;
    const list = costumeList(s, this.assets);
    const cur = ((s.costume % list.length) + list.length) % list.length;
    box.innerHTML = list.map((c, i) => {
      const name = c.name || t('st.costumeN', { n: i + 1 });
      return `<div class="sa-item ${i === cur ? 'on' : ''}" data-i="${i}">
        <button type="button" class="sa-pick" data-sa="pickCostume" role="option" aria-selected="${i === cur}" title="${escapeHtml(name)}">
          <span class="sa-num">${i + 1}</span>${costumeThumb(c, 64)}<span class="sa-name">${escapeHtml(name)}</span><small>${Math.round(c.w)}×${Math.round(c.h)}</small></button>
        ${i === cur && list.length > 1 ? `<button type="button" class="sa-del" data-sa="deleteCostume" title="${escapeHtml(t('st.deleteCostume'))}" aria-label="${escapeHtml(t('st.deleteCostume'))}">${icon('trash', 14)}</button>` : ''}
      </div>`;
    }).join('');
  }

  scheduleSave() {
    this.dirty = true;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flushPaint(), 350);
  }

  // ghi bản vẽ đang sửa vào trang phục (tự lưu)
  flushPaint() {
    clearTimeout(this.saveTimer);
    this.saveTimer = 0;
    const ed = this.editing, pe = this.pe;
    if (!ed || !pe || !pe.canvas || !this.dirty) return;   // chưa vẽ gì: không đụng tới trang phục
    this.dirty = false;
    if (ed.spriteId !== this.view.selected) return;
    let c;
    try { c = pe.export(); } catch (_) { toast(t('st.imgErr.tooBig'), 'error'); return; }
    if (!c) return;   // khung trống: giữ trang phục cũ
    this.replaceCostume(ed.index, c, true);
  }

  closeEditor() { clearTimeout(this.saveTimer); this.saveTimer = 0; this.pe = null; this.editing = null; this.dirty = false; }

  // đổi nhân vật / dự án: dừng tự lưu (keep = ghi nốt bản vẽ dở trước khi đổi)
  cancelPaint(keep = false) { if (keep) this.flushPaint(); this.closeEditor(); }

  renameCostume(index, name) {
    const s = this.view.sprite();
    const v = String(name || '').trim().slice(0, 30);
    if (!s || !v) return;
    this.flushPaint();
    const r = costumeRefs(s)[index];
    if (r && r.img && this.assets.images[r.img]) this.assets.images[r.img].name = v;
    else if (r) {
      // trang phục của thư viện: đặt tên thì thành ảnh riêng của nhân vật này
      const c = costumeList(s, this.assets)[index];
      if (c && c.src) { const id = this.addImage('costume', { src: c.src, w: c.w, h: c.h, cx: c.cx, cy: c.cy }, v); if (id) { const refs = costumeRefs(s); refs[index] = { img: id }; s.costumes = refs; } }
      else if (this.pe) { const ex = this.pe.export(); if (ex) { const id = this.addImage('costume', ex, v); if (id) { const refs = costumeRefs(s); refs[index] = { img: id }; s.costumes = refs; } } }
    }
    this.renderCostumeList();
    this.view.changed('assets');
  }

  // trang phục trống để vẽ (nút Vẽ): ảnh trong suốt 2 × 2
  blankCostume() {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    return { src: c.toDataURL('image/png'), w: 1, h: 1, cx: 0.5, cy: 0.5 };
  }

  paintNewCostume() {
    const s = this.view.sprite();
    if (!s) return;
    this.flushPaint();
    this.addCostume(this.blankCostume(), t('st.costumeN', { n: costumeRefs(s).length + 1 }), true);
  }

  // trang phục lấy từ thư viện nhân vật (Chọn / Bất ngờ)
  addLibCostume(lib, i = 0) {
    const s = this.view.sprite();
    if (!s) return;
    this.flushPaint();
    const refs = costumeRefs(s);
    if (refs.length >= 40) { toast(t('st.tooManyCostumes'), 'error'); return; }
    refs.push({ lib, i });
    s.costumes = refs;
    s.costume = refs.length - 1;
    this.view.afterCostumeChange();
  }

  surpriseCostume() {
    const ids = SPRITE_IDS;
    const id = ids[Math.floor(Math.random() * ids.length)];
    this.addLibCostume(id, Math.floor(Math.random() * SPRITES[id].costumes.length));
  }

  // nhân vật mới để vẽ (nút Vẽ ở khung nhân vật): nhân vật một trang phục trống, mở thẻ Trang phục
  paintNewSprite() {
    if (this.addImageSprite(this.blankCostume(), t('st.drawnName'), true)) this.view.setTab('costumes');
  }

  // vẽ phông nền mới: trình vẽ 960 × 720 (= sân khấu 480 × 360) trong hộp thoại, có Lưu / Hủy
  paintBackdrop() {
    let pe = null;
    openModal({
      title: t('pt.backdropTitle'), cls: 'modal-paint', html: '<div class="sa-paint sa-paint-bd"></div>', buttons: [],
      onOpen: (back, close) => {
        pe = new PaintEditor(back.querySelector('.sa-paint'), {
          save: (c) => { close(true); this.addBackdrop(c, t('st.paintedBackdrop', { n: customBackdropCount(this.assets) + 1 })); },
          cancel: () => close(false),
        }, { w: 960, h: 720, modal: true, backdrop: true, title: t('pt.backdropTitle') });
        pe.open(null, '');
      },
    });
  }

  // nhân vật tự vẽ / tải ảnh lên đầu tiên: dùng "Vẽ" ở menu thêm nhân vật — giữ lại cho tương thích (bản cũ mở khung vẽ)
  startPaint(mode) {
    if (mode === 'newSprite') this.paintNewSprite();
    else if (mode === 'new') this.paintNewCostume();
  }

  addCostume(c, name, quiet = false) {
    const s = this.view.sprite();
    if (!s) return;
    const id = this.addImage('costume', c, name);
    if (!id) return;
    const refs = costumeRefs(s);
    refs.push({ img: id });
    s.costumes = refs;
    s.costume = refs.length - 1;
    this.view.afterCostumeChange();
    if (!quiet) toast(t('st.costumeAdded'), 'success');
  }

  replaceCostume(index, c, keepPaint = false) {
    const s = this.view.sprite();
    const refs = costumeRefs(s);
    const r = refs[index];
    if (!r) return;
    const im = r.img && this.assets.images[r.img];
    if (im) {
      if (!this.fits(c.src.length - im.src.length)) return;
      Object.assign(im, { src: c.src, w: c.w, h: c.h, cx: c.cx === undefined ? c.w / 2 : c.cx, cy: c.cy === undefined ? c.h / 2 : c.cy });
    } else {
      // trang phục của thư viện: bản sửa thành ảnh riêng của nhân vật này
      const id = this.addImage('costume', c, t('st.costumeN', { n: index + 1 }));
      if (!id) return;
      refs[index] = { img: id };
      s.costumes = refs;
    }
    s.costume = index;
    this.view.afterCostumeChange({ keepPaint });
  }

  async deleteCostume(index) {
    const s = this.view.sprite();
    const refs = costumeRefs(s);
    if (refs.length <= 1) return;
    if (!(await confirmDialog(t('st.deleteCostumeTitle'), t('st.deleteCostumeBody', { n: index + 1 })))) return;
    this.closeEditor();
    const [r] = refs.splice(index, 1);
    s.costumes = refs;
    if (s.costume > index || s.costume >= refs.length) s.costume = Math.max(0, s.costume - 1);
    if (r.img) this.dropUnusedImage(r.img);
    this.view.afterCostumeChange();
  }

  pickCostume(index) {
    const s = this.view.sprite();
    if (!s) return;
    this.flushPaint();
    s.costume = index;
    this.view.afterCostumeChange();
  }

  addImageSprite(c, name, quiet = false) {
    if (this.project.sprites.length >= SPRITE_MAX) { toast(t('st.tooManySprites', { n: SPRITE_MAX }), 'error'); return false; }
    const id = this.addImage('costume', c, name);
    if (!id) return false;
    this.cancelPaint(true);
    this.view.collect();
    const taken = new Set(this.project.sprites.map((s) => s.name.toLowerCase()));
    const n = this.project.sprites.length;
    const s = newImageSprite(id, { name, taken, lang: getLang(), x: ((n * 60) % 300) - 150, y: 0 });
    this.project.sprites.push(s);
    this.view.selected = s.id;
    this.project.selected = s.id;
    this.view.loadSelected();
    this.view.resetView();
    this.view.renderAll();
    this.view.changed('props');
    if (!quiet) toast(t('st.spriteAdded', { name: s.name }), 'success');
    return true;
  }

  // ---------------------------------------------------------------- phông nền tải lên
  addBackdrop(c, name) {
    const id = this.addImage('backdrop', c, name || t('st.backdropName'));
    if (!id) return;
    this.project.backdrop = IMG + id;
    this.view.resetView();
    this.view.renderSprites();
    this.view.changed('props');
    toast(t('st.backdropAdded'), 'success');
  }

  deleteBackdrop(bid) {
    this.view.collect();
    replaceFieldValues(this.project, 'backdrop', bid, 'blank');
    delete this.assets.images[bid.slice(IMG.length)];
    if (this.project.backdrop === bid) this.project.backdrop = 'blank';
    this.view.loadSelected();
    this.view.resetView();
    this.view.renderSprites();
    this.view.changed('props');
  }

  // ---------------------------------------------------------------- âm thanh
  renderSounds() {
    const box = this.view.el('.st-sounds-panel');
    if (!box) return;
    const lang = getLang();
    const custom = customSounds(this.assets);
    const row = (id, name, dur, own) => `<div class="sa-sound" data-id="${escapeHtml(id)}">
        <button class="btn btn-icon btn-toggle btn-sm" data-sa="playSound" title="${escapeHtml(t('rec.play'))}" aria-label="${escapeHtml(t('rec.play'))} ${escapeHtml(name)}">${icon('play', 16)}</button>
        <span class="sa-sound-name"><b>${escapeHtml(name)}</b><small>${escapeHtml(t('st.soundSecs', { n: fmtSec(dur) }))}${own ? '' : ` · ${escapeHtml(t('st.builtin'))}`}</small></span>
        ${own ? `<button class="btn btn-icon btn-ghost btn-xs" data-sa="renameSound" title="${escapeHtml(t('proj.rename'))}" aria-label="${escapeHtml(t('proj.rename'))}">${icon('edit', 15)}</button>
          <button class="btn btn-icon btn-ghost btn-xs" data-sa="deleteSound" title="${escapeHtml(t('st.deleteSound'))}" aria-label="${escapeHtml(t('st.deleteSound'))}">${icon('trash', 15)}</button>` : ''}
      </div>`;
    box.innerHTML = `<div class="sa-head"><h3>${icon('sound', 18)}<span>${escapeHtml(t('st.soundsTitle'))}</span></h3>
        <span class="sa-actions">
          <button class="btn btn-sm btn-toggle" data-sa="record">${icon('mic', 16)}<span>${escapeHtml(t('st.record'))}</span></button>
          <button class="btn btn-sm btn-toggle" data-sa="uploadSound">${icon('upload', 16)}<span>${escapeHtml(t('st.uploadSound'))}</span></button>
        </span></div>
      <h4 class="sa-h4">${escapeHtml(t('st.mySounds'))}</h4>
      <div class="sa-sounds">${custom.length ? custom.map((x) => row(x.id, x.name, x.dur, true)).join('') : `<p class="sa-empty">${escapeHtml(t('st.noSounds'))}</p>`}</div>
      <h4 class="sa-h4">${escapeHtml(t('st.librarySounds'))}</h4>
      <div class="sa-sounds">${SOUND_IDS.map((id) => row(id, pick(SOUNDS[id].name, lang), SOUNDS[id].dur, false)).join('')}</div>
      <p class="sa-tip">${icon('bulb', 15)}<span>${escapeHtml(t('st.soundsTip'))}</span></p>`;
  }

  playSound(id) {
    if (SOUNDS[id]) { playStageSound(id, true); return; }
    const s = this.assets.sounds[id.slice(SND.length)];
    if (s) playDataSound(s.src, true);
  }

  async record() {
    if (Object.keys(this.assets.sounds).length >= ASSET_LIMITS.sounds) { toast(t('st.tooManySounds', { n: ASSET_LIMITS.sounds }), 'error'); return; }
    const r = await openRecorder({ defaultName: t('st.soundN', { n: Object.keys(this.assets.sounds).length + 1 }) });
    if (r) this.addSound(r);
  }

  async onSoundFile(file) {
    if (!file || !/^audio\//.test(file.type || '')) { toast(t('st.sndErr.notAudio'), 'error'); return; }
    if (file.size > ASSET_LIMITS.soundBytes * 0.74) { toast(t('st.sndErr.tooBig'), 'error'); return; }
    const src = await fileToDataUrl(file);
    const dur = await soundDuration(src);
    if (!dur) { toast(t('st.sndErr.decode'), 'error'); return; }
    if (dur > ASSET_LIMITS.soundSecs + 0.05) { toast(t('st.sndErr.tooLong', { n: ASSET_LIMITS.soundSecs }), 'error'); return; }
    this.addSound({ name: baseName(file) || t('st.soundN', { n: Object.keys(this.assets.sounds).length + 1 }), src, dur });
  }

  addSound({ name, src, dur }) {
    if (Object.keys(this.assets.sounds).length >= ASSET_LIMITS.sounds) { toast(t('st.tooManySounds', { n: ASSET_LIMITS.sounds }), 'error'); return; }
    if (!this.fits(src.length + 200)) return;
    const id = newAssetId('s');
    this.assets.sounds[id] = { name: String(name).slice(0, 30), src, dur: Math.round(dur * 100) / 100 };
    preloadDataSounds([src]);
    this.renderSounds();
    this.view.changed('assets');
    toast(t('st.soundAdded', { name: this.assets.sounds[id].name }), 'success');
  }

  async renameSound(sid) {
    const s = this.assets.sounds[sid.slice(SND.length)];
    if (!s) return;
    const name = await promptDialog(t('st.renameSound'), s.name);
    if (!name || !name.trim()) return;
    this.view.collect();
    s.name = name.trim().slice(0, 30);
    this.view.loadSelected(); // khối "phát âm thanh" hiện tên mới
    this.renderSounds();
    this.view.changed('assets');
  }

  async deleteSound(sid) {
    const s = this.assets.sounds[sid.slice(SND.length)];
    if (!s) return;
    if (!(await confirmDialog(t('st.deleteSoundTitle'), t('st.deleteSoundBody', { name: s.name })))) return;
    this.view.collect();
    replaceFieldValues(this.project, 'sound', sid, 'pop');
    delete this.assets.sounds[sid.slice(SND.length)];
    this.view.loadSelected();
    this.renderSounds();
    this.view.changed('assets');
  }

  // ---------------------------------------------------------------- sự kiện của hai thẻ
  async onClick(b) {
    const act = b.dataset.sa;
    const item = b.closest('[data-i]');
    const idx = item ? Number(item.dataset.i) : -1;
    const sid = (b.closest('[data-id]') || {}).dataset ? b.closest('[data-id]') && b.closest('[data-id]').dataset.id : null;
    switch (act) {
      case 'paintNew': this.paintNewCostume(); return;
      case 'surpriseCostume': this.surpriseCostume(); return;
      case 'chooseCostume': this.view.addSpriteDialog('costume'); return;
      case 'uploadCostume': this.pickImage('costume'); return;
      case 'pickCostume': this.pickCostume(idx); return;
      case 'deleteCostume': await this.deleteCostume(idx); return;
      case 'record': await this.record(); return;
      case 'uploadSound': this.pickSound(); return;
      case 'playSound': this.playSound(sid); return;
      case 'renameSound': await this.renameSound(sid); return;
      case 'deleteSound': await this.deleteSound(sid); return;
      default:
    }
  }
}
