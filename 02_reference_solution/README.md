# 浦江汇 · 高端置业云图（RiverHaus Pro）参考成品

- 技术栈：原生 HTML5 + CSS3 + ES Modules JavaScript，零外部 CDN、零 API Key 依赖。
- 启动方式（在 `02_reference_solution/` 目录下执行）：
  ```bash
  python -m http.server 8000
  ```
  浏览器访问 `http://127.0.0.1:8000/` 即可离线运行。
- 核心交互：多维筛选/搜索/排序、SVG 交互云图、收藏本地持久化、最多 3 套横向对比、按揭贷款精算器、半年单价 SVG 走势图、带表单校验的看房预约、板块行情指标切换。
- 数据文件 `listings.json`（24 套脱敏模拟房源）与 `market_stats.json`（6 板块行情）均位于本目录与 `01_task_and_materials/materials/`。
