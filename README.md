# 南极探境 · POLARIS

双击「南极探境.html」即可在支持 WebGL 的现代浏览器中体验。建议开启硬件加速。这个单文件版本内置三维引擎、字体、贴图和声音代码，无须联网或运行服务。环境音默认关闭，可从右上角开启。

## 取景与互动

- 桌面端拖动视角、滚动缩放。手机单指转动、双指缩放。双击画面或按 R 恢复当前镜头。
- 白色标记可直接靠近冰壁或极光号。右下角箭头和方向键切换预设镜头。数字 1 到 5 分别进入天堂湾、蓝冰断崖、极光号、极昼余晖、南极光。
- 按住 Shift 使用左右方向键转动镜头。上下方向键调整俯仰，加减号缩放。
- 按 M 开关环境音，F 切换全屏。浏览器需支持网页全屏。
- 按 P 进入摄影模式，点击快门或按空格保存 JPG，按 Esc 恢复操作界面。定格后仍可调整机位。
- 目录可查看各个场景的背景介绍及影像来源。动画遵循系统“减少动态效果”偏好。

## 作品说明

这是以南极半岛天堂湾为灵感的交互场景。远山使用真实照片，镜头运动时以环形远景显示。近景冰山、海面和科考船使用可从不同角度观察的三维模型。极光号及航行、天气、天象均为艺术模拟。坐标指向摄影作品所示区域。自然声与音乐由 Web Audio API 合成。

摄影作品 [Paradise Harbour, Antarctica](https://commons.wikimedia.org/wiki/File:Paradise_Harbour%2C_Antarctica_%286087257019%29.jpg) © Liam Quinn，2011 年 1 月 25 日。项目中的山脉贴图 assets/range.webp 经裁切、移除天空、压缩并在渲染时调色和镜像，改编影像按 [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) 授权。包含此影像的导出照片再发布时请保留作者署名、原作及许可链接，注明改动并遵守相同方式共享的要求。

三维渲染使用 Three.js r160，MIT 许可证见 vendor/THREE-LICENSE.txt。Barlow 与 Barlow Condensed 字体来源于 Google Fonts，SIL Open Font License 见 assets/OFL.txt。

## 开发

源文件入口为 index.html。所有运行依赖已经包含在目录中。

| 文件 | 内容 |
| --- | --- |
| world.js | 相机轨道、动态光照、反射相机、场景过渡、海鸟及拍照 |
| shaders.js | 水面波纹、船尾流、冰体、天幕、极光片元程序 |
| ship.js | 极光号的船体、甲板、起重机、雷达和驾驶台 |
| ice.js | 参数化冰山、海冰网格、地形高度缓存与遮蔽 |
| ambience.js | 分场景的合成环境音 |
| app.js、style.css | 浏览器交互与响应式界面 |

使用 Node.js 执行 `node tools/bundle.cjs` 重新打包。该命令会从 assets 中生成 textures.js 和单文件版本。可选的 `python3 tools/textures.py` 使用 NumPy 与 Pillow 重建海浪频谱和冰纹噪声。浏览器测试位于 tools/test.cjs，需安装 Playwright 及 Chromium，可用 CHROME 环境变量指定已安装的 Chromium 可执行文件。

## 预览与复测

- 「南极探境-预览.mp4」是从网页三维画布逐帧录制的 15 秒无声预览，包含五个连续机位。网页中的环境音需手动打开。预览中的影像改编与上述照片采用相同的 CC BY-SA 2.0 许可。
- `node tools/touch.cjs` 在移动浏览器模拟中验证拖动、双指缩放、复位和摄影模式。
- `node tools/look.cjs all solo` 截取场景及手机预览。
- `node tools/tour.cjs` 以固定时间步长生成预览，需要本地 FFmpeg。
