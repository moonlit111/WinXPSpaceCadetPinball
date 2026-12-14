# 3D 弹球 · 太空军校生

[在浏览器中启动](https://moonlit111.github.io/WinXPSpaceCadetPinball/)

等弹球落入发射槽，按住空格蓄力，松开发射。也可以直接从“游戏”菜单选择“发射弹球”。开局送球时点击会等弹球落稳后再发射。

| 操作 | 默认键 |
| --- | --- |
| 左、右挡板 | Z、/ |
| 晃动左侧、右侧、底部 | X、.、↑ |
| 新游戏、暂停或继续 | F2、F3 |
| 全屏、音效、音乐 | F4、F5、F6 |
| 操作说明、玩家控制 | F1、F8 |
| 打开游戏、选项、帮助菜单 | Alt+G、Alt+O、Alt+H |

在 **选项 → 音量** 中，可以分别调整总音量、音效和音乐。打开窗口时球台会暂时停住，可实时调节背景音乐，点击“试听音效”检查挡板的声音。选择“确定”保存到本浏览器，选择“取消”放弃更改。音效和音乐开关会保留各自的音量设置。

鼠标左右键控制挡板，中键发射。触屏可按住球台下方的控制按钮。选项中可以设置 1 至 4 人轮流游戏，更改人数会重新开局。前五名、按键、玩家人数、显示和声音设置保存在当前浏览器的本地存储中。浏览器拒绝全屏时会将游戏窗口最大化。

## 本地运行

在仓库根目录运行 `python3 -m http.server 8080`，打开 [本地页面](http://127.0.0.1:8080/)。需要 WebAssembly 和 WebGL 支持。直接双击 HTML 文件可能导致浏览器阻止加载数据。

## 构建和测试

仓库包含已编译的 Web 版本。要重编译，请先激活 Emscripten SDK，并安装 Git、CMake 和 Ninja。本次构建使用 Emscripten 7.0.5。

```sh
./engine/build.sh
```

脚本检出 [alula 的 Web 移植](https://github.com/alula/SpaceCadetPinball/tree/0bc12d3ca97a30a61e1e325cfde1eeec379bb9b9)，应用 [Web 补丁](engine/xp-web.patch)，生成 JS 和 WebAssembly。页面直接调用 C++ 接口，画布只渲染 600 × 416 球台。浏览器端使用原有数据包，通过 [文件索引](scripts/resources.json) 在内存中加载 67 个文件。重新发布引擎时请同步更新 HTML 和 boot.js 的版本参数。

启动本地服务器后，使用安装了 Playwright 和 Chromium 的 Python 环境运行 `python3 tests/menus.py`。测试在独立的临时浏览器上下文中执行。

## 来源

- [SpaceCadetPinball](https://github.com/k4zmu2a/SpaceCadetPinball) 提供 C++ 引擎，源码包中的图标、启动图、字体和截图保存在 assets/source。
- [alula 的 Web 版本](https://github.com/alula/SpaceCadetPinball/tree/gh-pages) 提供已有的球台与音频数据包。
- 窗口按钮和菜单视觉参考了 [Windows XP 蜘蛛纸牌](https://github.com/moonlit111/WinXPThemeSpiderSolitaire)。
- [详细来源与许可说明](third-party/NOTICE.txt)。
