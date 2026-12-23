// Nút tròn "thêm" kiểu Scratch (bản 2.21.0-beta.8): nút chính tím, rê chuột / bấm Tab vào thì bung lên menu dọc
// (Tải lên · Bất ngờ · Vẽ · Chọn), mỗi mục có nhãn nhỏ màu xanh ngọc bên trái. Bấm nút chính = Chọn (mở thư viện) như Scratch.
// attr: 'data-act' (khung nhân vật / sân khấu) hoặc 'data-sa' (thẻ Trang phục); items: [[mã, biểu tượng, nhãn], ...] từ trên xuống;
// main: [mã, biểu tượng, nhãn] — nút chính đứng trước trong mã (menu hiện phía trên nhờ column-reverse)
import { icon } from '../icons.js';
import { escapeHtml } from '../dialogs.js';

export function fabHtml({ kind, attr, items, main }) {
  const b = ([act, ic, label], cls, size) => `<button type="button" class="${cls}" ${attr}="${act}" aria-label="${escapeHtml(label)}"><span class="st-fab-tip">${escapeHtml(label)}</span>${icon(ic, size)}</button>`;
  return `<div class="st-fab st-fab-${kind}">
    ${b(main, 'st-fab-main', 26)}
    <div class="st-fab-menu">${items.map((it) => b(it, 'st-fab-item', 20)).join('')}</div>
  </div>`;
}
