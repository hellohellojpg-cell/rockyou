# ROCKYOU

个人站的 Astro 工作区。欢迎页及首页支持按主题配套，默认使用云谷遗迹。

- `src/config/exhibits.ts` 保存布展配置与图片登记。主题与首页的对应关系由 `src/config/welcomeEditions.ts` 管理。
- `src/styles/themes.css` 保存主题配色、字号、字体及共用 ROCKYOU 字标样式。
- `src/components/` 保存首屏、精选、近期更新等可复用模块。
- `src/pages/review/` 提供阶段验收页面。
- `public/images/` 保存首页临时图片。现有参考图来自首页概念图。换用独立图片时，在布展配置登记文件名即可，crop 字段只用于现有参考图。

从工程目录运行 `npm ci` 和 `npm run dev`。访问终端显示的本地地址，在 `/review/rock/` 和 `/review/music/` 之间切换。运行 `npm run build` 可生成 `dist/`。


## 欢迎页

首次从根地址进入会看到欢迎页。点击「进入个人站」后进入 `/home/`，同一浏览器下次访问根地址会直接进入首页。在 `/welcome/` 可返回当前欢迎页，底部可切换云谷遗迹、山谷余晖和蓝色月夜。通过 `src/config/welcomeEditions.ts` 的 `activeWelcome` 更换首次进入时显示的版本。新版本可登记独立的 Astro 页面组件，自行实现全页布局、效果和交互。像素场景的配色在 `src/config/welcome.ts`，每套欢迎场景通过 homeExhibit 关联对应的首页。

## 素材存放

云谷遗迹的公开 WebP 位于 public/images/themes/cloud-valley/。原始 PNG 在本地工程旁的独立素材库 ../rockyou网站素材/云谷遗迹/原始素材/，用于保留原始画质和后续制作。该素材库在当前 Git 仓库之外。

主题音乐在 public/audio/cloud-valley/，由 src/config/themeMusic.ts 配置。原始音乐与图片一同保存在独立素材库。
