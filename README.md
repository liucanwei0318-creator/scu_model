# 四川大学江安校区 3D 校园场景（SCU Jiang'an Campus 3D）

基于真实 **WGS-84 OpenStreetMap 测绘矢量**（`1 unit = 1 meter`）与 **10 大精雕 LOD3 地标建筑**构建的交互式 Web 3D 校园，升级至 **Three.js r170** 现代写实渲染管线，零外部 CDN 离线运行。

## 核心特性

- **单一数据源校准（SSOT）**：全部 10 大 LOD3 地标、2 座桥梁与关键景观由 [`data/campus_ledger.json`](data/campus_ledger.json) 统一驱动（坐标、朝向、`[sx, sy, sz]` 非等比真实米制缩放、替换 OSM ID 与道路裁剪范围），并通过 `scripts/build_campus_data.js` 与 `scripts/verify_ledger.js` 自动同步校验。
- **现代渲染管线（Three.js r170）**：
  - `AgXToneMapping` + `SRGBColorSpace` 线性光照工作流
  - 可切换三档画质（**极高 / 均衡 / 流畅**）：`EffectComposer` + `GTAOPass` + `UnrealBloomPass` + `OutputPass` + `SMAAPass`（流畅档旁路直出渲染，支持动态切换 `shadowMapSize` `2048/1024` 与灯池上限 `10/8/6`）
  - 6 套本地化 1K CC0 PBR 贴图（`assets/pbr/`，含 `Grass004` 真实草坪、花岗岩广场、沥青道路、石板步道、红砖与清水混凝土），明确区分天然绿草坪与水泥/花岗岩硬化地坪
  - 平面实时反射水面（明远湖 + 知识广场圆池 `Reflector`）与单 Pass 轻量化江安河/景观水道着色器
  - 成都北纬 `30.559°N` 天文太阳轨迹 + 瑞利/米氏散射与 4-octave FBM 多层云层 + 四季三光（春樱/夏荷/秋杏/冬雪 × 晴白/暮瓷/月夜）
- **交互与体验**：动态指北针（点击回正正北）、一键复制当前机位/四季天光分享链接、10 节点飞行导览、长桥漫步、360° 环绕、地标目录与检索、可选 Google Maps 卫星对照分屏（含手动重试）及移动端适配。

## 目录结构

```text
.
├── index.html                  # r170 ES Module 入口与 HUD 布局
├── server.js                   # 本地静态服务（含静态缓存、路径安全校验与 /api/config）
├── 一键启动预览.bat            # Windows 一键启动预览
├── assets/pbr/                 # 6 套 1K CC0 PBR 贴图（24 张 .jpg）
├── css/ui.css                  # 双主题毛玻璃 HUD 与移动端响应式样式
├── data/
│   ├── campus_ledger.json      # 全校地标坐标/朝向/缩放单一数据源 (SSOT)
│   ├── osm_raw.json            # OpenStreetMap 原始测绘数据
│   └── campusData.js           # 编译生成的全校矢量与锚点数据
├── js/
│   ├── campusInfra.js          # 地面、硬化地坪、水系、路网、地形与植被
│   ├── lightingEnv.js          # 天文光照、FBM 天空云、物理积雪、动态灯池与地标洗墙池
│   ├── osmBuildings.js         # 123 栋 OSM 挤出建筑与三档夜景窗光
│   ├── pbrTextureFactory.js    # PBR 贴图缓存复用与细分夜景窗光生成器
│   ├── postProcess.js          # HDR EffectComposer 后处理与画质档位控制
│   ├── waterShader.js          # Reflector 镜面水体与轻量化江安河/水道着色器
│   ├── sharedMaterials.js      # 共享工具与材质辅助
│   ├── uiNav.js                # 镜头导航、导览、动态指北针与 3D 标注投影
│   ├── googleMapsSync.js       # Google Maps 卫星对照分屏（可选）
│   └── lod3/                   # 10 大 LOD3 地标模块与 heroAdapter.js
├── scripts/
│   ├── build_campus_data.js    # 由 osm_raw.json + campus_ledger.json 生成 campusData.js
│   └── verify_ledger.js        # SSOT 一致性、真实高度与碰撞校验脚本
└── vendor/three/               # 本地化 Three.js r170 与 addons
```

## 快速启动与校验

```bash
# 1. 启动本地预览服务（默认 http://127.0.0.1:8080）
node server.js

# 2. 重新编译 OSM 数据与 SSOT 锚点
node scripts/build_campus_data.js

# 3. 校验单一数据源一致性
node scripts/verify_ledger.js
```

> 如需启用「卫星对照」分屏，请在项目根目录创建 `.env` 并写入 `GOOGLE_MAPS_API_KEY=你的密钥`（`.env` 已被 `.gitignore` 忽略，不会上传至仓库）。

## 历史版本快照

- Tag `v1.0-pre-calibration` 完整保留了全校空间校准与工程修复前的代码快照。
