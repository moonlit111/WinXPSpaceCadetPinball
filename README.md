# 3D 弹球 - 太空军校生（Windows XP 风格网页版）

在线页面使用 MIT 许可的 SpaceCadetPinball 逆向源码移植的 WebAssembly 构建，并加上 Windows XP Luna 风格网页外壳。球台、碰撞、计分、音效与原版快捷键由 WebAssembly 引擎负责。

## 操作

- Z 左挡板
- / 右挡板
- Space 发射弹球
- X、.、↑ 桌面倾斜
- F2 新游戏
- F3 暂停/继续
- F4 全屏
- F5 声音
- F6 音乐

## 目录

- SpaceCadetPinball.wasm、SpaceCadetPinball.js、SpaceCadetPinball.data 是上游 WebAssembly 运行时与资源包。
- assets/source/ 保存你提供的 SpaceCadetPinball 源码压缩包中的图标、启动图、PB_MSGFT.bin、macOS 图标和截图。
- third-party/ 保存许可证和来源说明。

## 本地预览

运行 python3 -m http.server 8080，然后打开 http://127.0.0.1:8080/。直接双击 index.html 会阻止 WebAssembly 数据包加载。
