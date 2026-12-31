// Gói riêng cho góc nhìn 3D (Three.js) — chỉ tải khi học sinh bật 3D lần đầu (file dist/view3d.js),
// để ứng dụng mở nhanh như cũ trên máy yếu. Xem loader.js.
import { REVISION } from 'three';
import { RobotView3D } from './robotView.js';
import { StageView3D } from './stageView.js';
import { BuildView3D } from './buildView3d.js';
import { ArenaView3D } from './arenaView3d.js';
import { FreeBuild3D } from './freeBuild3d.js';

window.RoboNhi3D = { RobotView3D, StageView3D, BuildView3D, ArenaView3D, FreeBuild3D, revision: REVISION };
