# One Way Ticket · 本地票面 UI 演示（PWA）

一个纯前端、离线可用的 iPhone PWA 演示，用来练习和测试票面式界面的布局、配色和倒计时交互。设置页保留演示说明；二维码只编码演示数据，不连接任何交通系统，也不能用于乘车。

## 预览

| 设置页 | 票面页 |
| --- | --- |
| ![设置页](preview-setup.png) | ![票面页](preview-ticket.png) |

## 功能

- **票种切换**：`INTRASTATE`（黑色字体，30 分钟） / `INTERSTATE`（红色字体，60 分钟）。
- **Zone 自定义**：1–99，数字显示在 `ZONE RIDE` 上方。
- **截图自动取色**：
  - 上传参考截图后，自动识别二维码外框颜色；
  - 自动识别底部三段色条颜色；
  - 提取结果会立即填入 4 个颜色样本，仍可手动微调；
  - 上传的图片只在浏览器本地用 Canvas 处理，不会发送到服务器。
- **倒计时**：点击“确定生成”后从整点开始倒计时，Interstate 为 60:00，Intrastate 为 30:00；进度条随已用时间填充。
- **色条闪烁**：底部三段颜色约每 2.5 秒从原色缓慢淡出到纯白，再缓慢恢复原色。
- **票面背景**：票面页只有上半部分为蓝色，下半部分为白色，与参考截图一致。
- **票面交互**：点击二维码或 “Tap to enlarge” 可放大演示二维码；点击 “View Onboard Validator Instructions” 会打开说明弹窗。
- **本地记忆**：票种、Zone、配色和正在进行的倒计时会保存在 `localStorage`；停留在票面页刷新或重新打开后会继续，返回设置页则会结束当前倒计时。
- **PWA**：包含 manifest、Service Worker、iOS 主屏幕图标，首次访问后可离线打开。
- **响应式**：针对 iPhone 安全区域（刘海/灵动岛、底部 Home 指示条）处理；也适配桌面浏览器中的手机尺寸预览。

## 本地运行

PWA 的 Service Worker 需要 `localhost` 或 HTTPS。直接双击 `index.html` 可以打开界面，但无法注册离线缓存。

```bash
cd /path/to/this/folder
python3 -m http.server 8080
```

然后打开：

```text
http://localhost:8080
```

也可以使用附带的脚本：

```bash
./serve.sh          # 默认 8080 端口
./serve.sh 9000     # 自定义端口
```

在桌面 Chrome / Edge 的开发者工具中切换到 iPhone 尺寸，或直接把地址发给同一局域网内的设备预览。注意：局域网 HTTP 地址不是安全上下文，Service Worker 可能不可用；真正安装 PWA 请使用 HTTPS。

## 在 iPhone 上安装

1. 将整个文件夹部署到任意 HTTPS 静态托管（GitHub Pages、Cloudflare Pages、Netlify、Vercel 等），确保 `index.html` 位于站点根目录或子目录均可。
2. 用 iPhone 的 **Safari** 打开该地址。
3. 点击 Safari 工具栏的 **分享** → **添加到主屏幕** → **添加**。
4. 从主屏幕图标启动，即以全屏 PWA 模式运行。

### GitHub Pages 示例

把本目录中的静态文件提交到仓库，在仓库 Settings → Pages 中选择对应分支和目录即可。所有资源路径都是相对路径，放在子目录也能工作。

## 截图取色规则

1. **二维码边框**：在截图上半部分寻找面积最大的明显色块，包含绿色、蓝色以及中性灰色边框。
2. **三段色条**：在截图下半部分寻找横向最连续的高饱和色带，按从左到右切成三段，分别取中位色。
3. 如果某一部分识别失败，会保留示例配色，并在界面上提示；仍可手动点击色块调整。

示例默认配色（取自参考截图）：

| 部位 | 默认色 |
| --- | --- |
| 二维码边框 | `#349a34` |
| 色条 1 | `#de1a4f` |
| 色条 2 | `#966fb5` |
| 色条 3 | `#2e4536` |

## 目录结构

```text
.
├── index.html              # 设置页 + 票面页 + 弹窗
├── app.css                 # iPhone 优先的样式与安全区域适配
├── app.js                  # 状态、倒计时、取色、二维码、PWA 逻辑
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # 离线缓存
├── serve.sh                # 本地静态服务器脚本
├── vendor/
│   └── qrcode.js           # qrcode-generator（MIT）
└── icons/
    ├── apple-touch-icon-180.png
    ├── favicon.svg
    ├── icon-192.png
    ├── icon-512.png
    └── icon-maskable-512.png
```

## 隐私与使用边界

- 所有逻辑都在浏览器本地执行；没有后端、账号、埋点或第三方请求。
- 上传的截图仅用于本地取色，不会被上传或持久化保存。
- 二维码内容以 `DEMO-ONLY` 开头，并包含 `NOT-VALID-FOR-TRAVEL`，仅用于界面演示。
- 此项目不是票务产品，不能用于实际乘车或任何需要有效票证的场景。

## 第三方

二维码生成使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)，MIT License，作者 Kazuhiko Arase。
