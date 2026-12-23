// Thanh kéo để đổi kích thước các khung (chuột và cảm ứng). Lưu tỉ lệ vào cài đặt.
export function makeSplitter(handle, opts) {
  // opts: { container, varName, axis: 'x'|'y' | () => 'x'|'y', min, max, get(), set(ratio) }
  let dragging = false;
  const axisOf = () => (typeof opts.axis === 'function' ? opts.axis() : opts.axis);

  const apply = (ratio) => {
    const r = Math.max(opts.min, Math.min(opts.max, ratio));
    opts.container.style.setProperty(opts.varName, (r * 100).toFixed(2) + '%');
    opts.container.style.setProperty(opts.varName + '-r', r.toFixed(4));
    return r;
  };

  apply(opts.get());

  handle.addEventListener('pointerdown', (e) => {
    dragging = true;
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('dragging');
    document.body.classList.add('resizing-' + axisOf());
    e.preventDefault();
  });
  handle.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const axis = axisOf();
    const rect = opts.container.getBoundingClientRect();
    // measure(): vùng tham chiếu {start, size} (trừ lề, tiêu đề khung...)
    const m = opts.measure ? opts.measure(axis, rect) : (axis === 'x' ? { start: rect.left, size: rect.width } : { start: rect.top, size: rect.height });
    const pos = axis === 'x' ? e.clientX : e.clientY;
    opts.set(apply((pos - m.start) / m.size));
  });
  const end = (e) => {
    if (!dragging) return;
    dragging = false;
    handle.classList.remove('dragging');
    document.body.classList.remove('resizing-x', 'resizing-y');
    try { handle.releasePointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
    if (opts.onEnd) opts.onEnd();
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  handle.addEventListener('keydown', (e) => {
    const step = 0.03;
    const cur = opts.get();
    const horizontal = axisOf() === 'x';
    if ((horizontal && e.key === 'ArrowLeft') || (!horizontal && e.key === 'ArrowUp')) { opts.set(apply(cur - step)); e.preventDefault(); }
    if ((horizontal && e.key === 'ArrowRight') || (!horizontal && e.key === 'ArrowDown')) { opts.set(apply(cur + step)); e.preventDefault(); }
  });
  return { apply };
}
