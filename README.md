# 四川大学江安校区 — 测绘级 3D 全景可视化

基于真实 OpenStreetMap WGS-84 地理矢量与 **10 大精细 LOD3 地标建筑**构建的四川大学江安校区 1:1（`1u = 1m`）Three.js r128 离线 3D 校园场景。

> 当前分支：`feat/swarm-jiangan-upgrade`（所有核心运行依赖已本地化，零外部 CDN，仅在手动点击「开启 Google Maps 卫星实景联动对照」时按需加载 Google Maps API）。

---

## 一、快速启动

- **方式一（Windows）**：双击 [一键启动预览.bat](一键启动预览.bat)
- **方式二（命令行）**：
  ```bash
  node server.js
  ```
- 浏览器访问：`http://127.0.0.1:8080`
- 如需开启 Google Maps 卫星实景分屏联动，在本地 `.env` 中配置 `GOOGLE_MAPS_API_KEY`（`.env` 已被 `.gitignore` 忽略，`server.js` 仅向 `127.0.0.1` 提供 `/api/config`）。

---

## 二、核心特性

1. **四季风物 × 三套天光正交系统（12 种实时氛围）**
   - 四季：**春樱 / 夏荷 / 秋杏 / 冬雪**（草地、树冠、紫叶李/海棠/晚樱、三色灌木花境、时令草花丛、明远湖立体荷塘、飘落氛围粒子与银杏落叶平滑切换）
   - 天光：**晴白 / 暮瓷 / 月夜**（低仰角雕塑性日光阴影、琥珀夕阳长阴影、星空月夜 + **6 盏真实暖金 `THREE.PointLight` 光池** + 全校 `emissiveMap` 夜间亮窗与路灯）
2. **极简暗色毛玻璃建筑展板 UI 与漫游控制**
   - 地标搜索（基于只读 `data/campus_ledger.json`，支持 `↑/↓/Enter/Esc`）+ 平滑阻尼运镜聚焦
   - 极简 **3 元素信息卡**：地标名称 + 一句话简介 + 关闭按钮 `×`（支持 `Esc` 关闭）
   - **飞行巡航**（10 节点闭合 `CatmullRomCurve3` 航线）、**长桥漫步**（桥面以上约 `4.5m` 人眼视角往返）、**自动环绕**
   - 键盘自由漫游：`WASD` / 方向键水平漫游、`Q/E` 升降、`Shift` 加速（聚焦搜索框时自动屏蔽）；任何手动操作立即释放巡航/漫步控制权
   - 保留已校准正北指南针（`▲ N (-Z)`）、图层控制、视角预设、射线拾取与 Google Maps 分屏对照
3. **生态、灯景与真实校园文字标识**
   - 明远湖 3 处立体荷花塘（208 片荷叶 + 荷花/花苞/莲蓬 + 芦苇）与原木赏荷栈桥
   - 14 只振翅盘旋白鹭 + 5 只立岸白鹭 + 8 只带动态水波环游鸭 + 长桥桥墩水波环
   - 银杏大道 1.35m 防虫涂白树干、17 株湖畔垂柳、12 株雪松、20 株海棠/晚樱、15 株紫叶李与三色灌木花境
   - 道路深青铜路灯、景观水道 36 组日历造型校史碑与经典五球古典灯、运动场 12 座高杆投光灯与足球门
   - 东门「海纳百川 有容乃大」校训石、不高山红字景石碑、9 座川大 VIS 双语导视牌，以及 **83 栋 OSM 建筑外墙高清中文铭牌**

---

## 三、项目目录与模块职责

```text
antigrativity/
├── index.html                  # 主入口：场景、相机、渲染器、控制器装配与动画循环
├── server.js                   # 本地静态服务器与本机专用 /api/config 代理
├── 一键启动预览.bat             # Windows 一键启动脚本
├── README.md                   # 项目说明与模块索引
├── CAMPUS_CORRECTION_SPEC.md   # 测绘级重建记录文档
├── .gitignore                  # 忽略 .env、node_modules 等
├── css/
│   └── ui.css                  # 暗色毛玻璃建筑展板 UI 样式（无外部字体/CDN）
├── vendor/
│   ├── three.min.js            # 本地化 Three.js r128
│   └── OrbitControls.js        # 本地化 OrbitControls
├── data/
│   ├── campus_ledger.json      # 只读核心地标/桥梁/节点坐标与简介契约
│   ├── campusData.js           # 自动生成的 WGS-84 OSM 建筑/水系/道路/运动场矢量
│   └── osm_raw.json            # 原始 OpenStreetMap 测绘数据
├── scripts/
│   └── build_campus_data.js    # 从 osm_raw.json 构建 campusData.js 的脚本
└── js/
    ├── sharedMaterials.js      # 共享程序化 PBR 纹理、天空盒与几何辅助工具
    ├── lightingEnv.js          # 四季 × 三天光环境系统、光池、水体/粒子/生态动画驱动
    ├── campusInfra.js          # 基准地坪、水系、路网、运动场、不高山、林木花境、荷塘栈桥、石碑与导视
    ├── osmBuildings.js         # 114 栋在用实测 OSM 建筑（15 套彩绘立面 + 夜间亮窗 + 83 栋外墙铭牌）
    ├── uiNav.js                # 搜索运镜、3 元素信息卡、四季/天光切换、飞行/漫步/自由漫游
    ├── googleMapsSync.js       # 可选 Google Maps 卫星实景分屏联动
    └── lod3/                   # 10 大精细 LOD3 建筑与桥梁模块
        ├── heroAdapter.js      # 统一挂载、缩放、旋转适配层（严格对齐 campus_ledger.json）
        ├── library.js          # 江安图书馆
        ├── teaching1.js        # 第一教学楼组团与水上报告厅（迁自 scu_index）
        ├── plaza.js            # 青春广场与西园一餐厅（迁自 scu_index）
        ├── artCollege.js       # 艺术学院与美术馆（翰雅楼）
        ├── comprehensive.js    # 综合楼 B/C 座（逸夫教学楼）
        ├── eastGate.js         # 东门（国立四川大学三拱牌坊）
        ├── southGate.js        # 南门（双石塔与金色「四川大學」照壁）
        ├── interdisciplinary.js  # 重建 55m 多学科交叉融合平台及艺术教育中心
        ├── bridge.js           # 418m 长桥
        └── baishiBridge.js     # 白石桥（4+1+4 镂空石拱桥）
```

---

## 四、只读契约说明

- `data/campus_ledger.json` 为全项目坐标与简介只读契约，所有 LOD3 地标严格以 `Y = 0`（`480m ASL`）与 `-Z` 为正北对齐。
- `js/osmBuildings.js` 自动跳过已被 LOD3 精模替换的 OSM 建筑（包括一教 A/B/C/D 与西园一餐厅、小吃城），杜绝任何双重重叠。
