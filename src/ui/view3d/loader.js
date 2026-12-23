// Tải gói 3D (dist/view3d.js, có Three.js) khi cần. Không nhập gì từ Three.js ở đây để gói chính vẫn nhẹ.
let pending = null;

export function webglSupported() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (_) { return false; }
}

// -> Promise<{ RobotView3D, StageView3D }>; lỗi (mất mạng lần đầu, file thiếu) thì lần sau thử lại
export function load3D() {
  if (window.RoboNhi3D) return Promise.resolve(window.RoboNhi3D);
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'view3d.js';
      s.async = true;
      s.onload = () => (window.RoboNhi3D ? resolve(window.RoboNhi3D) : reject(new Error('view3d')));
      s.onerror = () => { s.remove(); reject(new Error('view3d')); };
      document.head.appendChild(s);
    }).catch((e) => { pending = null; throw e; });
  }
  return pending;
}
