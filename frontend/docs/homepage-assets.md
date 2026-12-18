# 首页资源与按需加载

六张透明 PNG 位于 `public/landing/`：classic、reader、computer、yellow-dress、black-dress、summer。通过内置 imagegen 编辑用户提供的对应图片，未修改原始图片。

统一处理提示词：
> Use case: background-extraction. Edit the attached image into a clean transparent PNG cutout for a website floating decoration. Remove only the white background and floor/shadow (for computer scene remove the tabletop, keep computer keyboard mouse chair and character). Preserve the exact character, pose, clothing, props, colors and existing lettering. Whole subject within canvas, small transparent margin, actual alpha transparency, no checkerboard baked into pixels.

`npm run build` 在 Next 构建后自动生成 `public/asset-manifest.json` 和 `public/asset-worker.js`，部署需一起携带这两个文件。清单包括 public 资源及所有页面的构建代码、样式，排除旧首页截图和 sourcemap。`npm run dev` 只生成 public 清单，开发代码由 Next 按需编译。可通过 NEXT_DIST_DIR 设置独立构建目录。

首页入口不等待资源清单。首屏装饰交给 Next Image 按显示宽度加载，节能模式保留相同的装饰图和头像，关闭动效。两种模式的题目对话附件分别采用小按钮和方形预览。搜题页不加载旧的三张大插图。生产环境在首页挂载后注册静态资源缓存，清单大小不代表首次打开的下载量。界面使用本地托管的 Inter 和 Noto Sans SC，首页主标题保留原有的衬线字体。

缓存按资源内容版本隔离。Service Worker 仅处理清单中的同源静态文件；不缓存 API、登录态、页面 HTML 或 RSC。带版本查询参数的品牌图片命中同一版本缓存。浏览器不支持或禁止 Cache Storage 时降级为普通加载。持久缓存依赖 HTTPS 或 localhost，存储可能被浏览器回收。

验证命令：`npm run build`，`node scripts/test-assets.mjs`。

## 聊天头像

`public/avatars/chat-roles.png` 是一张 240 × 240 透明精灵图。使用内置 imagegen 生成原创图，缩放后以 CSS 背景定位。每格 80 × 80，在气泡旁显示为 40 × 40。题目 ID 和角色共同决定列，用户、商家、路人分行，切换主题时保留角色色。

生成提示词

> 透明背景方形 3×3 聊天头像精灵图。九个原创方块游戏角色，正面半身，每格严格居中，间隔透明。每格仅约 12×12 个大像素，巨大正方形头、矩形肩膀，直角平涂，方砖眼睛，粗颗粒体素风。第一排三个顾客都穿鲜橙色便装、露出头发。第二排三个商家都戴鲜蓝色方块店员帽、穿蓝色围裙白衬衫。第三排三个路人都戴绿色方块毛线帽、穿绿色外套。每排三人发型、肤色、眼镜有区别。无文字、无格线、无圆角、无背景。
