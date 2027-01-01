// Nền studio và lưới bàn lắp cho cảnh 3D của xưởng (tách từ buildView3d.js cũ, bản 2.21.0-beta.31).
import { CanvasTexture, SRGBColorSpace } from 'three';

// nền studio: trắng ở giữa, xám xanh rất nhạt ra rìa (như ảnh chụp sản phẩm)
export function studioBackdrop() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#E8EEF3'); gr.addColorStop(0.55, '#FBFCFD'); gr.addColorStop(1, '#EEF2F5');
  x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

// lưới mảnh (mỗi ô = 1 lỗ, đậm hơn mỗi 5 ô), mờ dần ra rìa
export function gridTexture() {
  const N = 40, px = 1024, c = document.createElement('canvas'); c.width = c.height = px;
  const x = c.getContext('2d');
  for (let i = 0; i <= N; i++) {
    const v = Math.round((i / N) * px) + 0.5;
    x.strokeStyle = i % 5 === 0 ? 'rgba(71,103,138,.28)' : 'rgba(71,103,138,.12)';
    x.lineWidth = i % 5 === 0 ? 2 : 1;
    x.beginPath(); x.moveTo(v, 0); x.lineTo(v, px); x.moveTo(0, v); x.lineTo(px, v); x.stroke();
  }
  x.globalCompositeOperation = 'destination-in';
  const rg = x.createRadialGradient(px / 2, px / 2, px * 0.12, px / 2, px / 2, px / 2);
  rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = rg; x.fillRect(0, 0, px, px);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}
