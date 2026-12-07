# ROCKYOU

个人站的 Astro 工作区。当前阶段实现首页布展，并提供两套方案供讨论。首页内容和合成图暂用于预览。

- `src/config/exhibits.ts` 保存布展配置与图片登记。修改 `activeExhibit` 可更换默认布展。
- `src/styles/themes.css` 保存主题配色、字号、字体及共用 ROCKYOU 字标样式。
- `src/components/` 保存首屏、精选、近期更新等可复用模块。
- `src/pages/review/` 提供阶段验收页面。
- `public/images/` 保存首页临时图片。现有参考图来自首页概念图。换用独立图片时，在布展配置登记文件名即可，crop 字段只用于现有参考图。

从工程目录运行 `npm ci` 和 `npm run dev`。访问终端显示的本地地址，在 `/review/rock/` 和 `/review/music/` 之间切换。运行 `npm run build` 可生成 `dist/`。


## 欢迎页

首次从根地址进入会看到欢迎页。点击「进入个人站」后进入 `/home/`，同一浏览器下次访问根地址会直接进入首页。在 `/welcome/dusk/` 和 `/welcome/moon/` 可反复预览两种欢迎场景。通过 `src/config/welcomeEditions.ts` 的 `activeWelcome` 更换首次进入时显示的版本。新版本可登记独立的 Astro 页面组件，自行实现全页布局、效果和交互。像素场景的配色在 `src/config/welcome.ts`，首页布展仍独立设置。