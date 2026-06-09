# CPA Pool Console

简体中文 | [English](README.md)

![Node.js](https://img.shields.io/badge/node-%3E%3D18-2ea44f)
![License](https://img.shields.io/badge/license-MIT-f1c40f)
![Status](https://img.shields.io/badge/status-alpha-00d4ff)

![CPA Pool Console 展示图](./assets/hero.png)

CPA Pool Console 是一个面向 CLIProxyAPI 账号池的本地管理面板。它用于查看账号健康度、核验 Codex 额度、按分组导入账号 JSON、查看使用记录，并批量清理异常账号。

这个项目坚持一个原则：只展示真实数据。账号状态来自 CLIProxyAPI 管理接口，额度来自实时账号核验，面板不会伪造额度、用量或健康值。

## 交流群

![CPA 交流群](./assets/community-group.svg)

交流群号：**753488355**

## 功能亮点

- 本地优先的 CLIProxyAPI 账号池控制台
- Codex 5 小时额度、周额度核验
- 异常账号识别：额度空、`401`、`402`、token 失效、核验失败、账号不可用
- 当前页查额和全量账号池核验
- 上传账号 JSON 时强制填写分组名，方便后续批量管理
- 按异常账号、当前分组、当前筛选结果批量删除
- 使用记录分析：Token 总量、成功率、模型分布、账号维度聚合
- 本地使用历史：支持 SQLite；不支持 `node:sqlite` 的 Node 版本会自动使用 JSONL
- 渠道视图：Codex、Claude、Gemini、OpenAI、Kimi、xAI、Antigravity
- 管理密钥只保存在浏览器本地 `localStorage`

## 产品展示

### 仪表盘

在一个本地控制台里观察账号池健康度、平台拆分、Token 趋势和模型分布。

![仪表盘总览](./assets/display-dashboard.png)

### 账号管理

筛选账号、刷新可见账号额度、按分组上传 JSON 凭据，并删除单个账号或批量删除异常/分组账号。

![账号管理展示](./assets/display-accounts.png)

### 使用记录

查看请求事件，按时间或消耗排序，并观察账号维度 Token 用量。

![使用记录展示](./assets/display-usage.png)

### 渠道状态

先看上游平台总览，再进入单个平台查看账号健康度和额度状态。

![渠道状态展示](./assets/display-channels.png)

## 真实界面示例

下面是本地实例截图，账号信息已经遮挡。

![账号管理脱敏截图](./assets/accounts-redacted.png)

![使用记录脱敏截图](./assets/usage-redacted.png)

![渠道状态截图](./assets/channels.png)

## 运行要求

- Node.js 18+
- 如果希望使用原生 SQLite 存储，需要 Node.js 22.5+ 的 `node:sqlite`
- 较旧但仍受支持的 Node 版本会自动降级为 JSONL 本地存储
- 已运行的 CLIProxyAPI 实例
- CLIProxyAPI 已启用 Management API

CPA Pool Console 默认用于本机管理。除非你明确知道自己在做什么，否则请保持绑定到 `127.0.0.1`。

## 快速开始

创建本地配置：

```powershell
copy .env.example .env
notepad .env
```

把 `.env` 指向你的 CLIProxyAPI 项目：

```text
CPA_ROOT=D:\CLIProxyAPI
CPA_CONFIG_PATH=D:\CLIProxyAPI\config.yaml
DASHBOARD_HOST=127.0.0.1
DASHBOARD_PORT=8787
```

启动面板：

```powershell
npm start
```

打开：

```text
http://127.0.0.1:8787/
```

Windows 下也可以用脚本后台启动并自动打开浏览器：

```powershell
.\start.ps1
```

或者运行批处理：

```powershell
.\start.bat
```

停止面板：

```powershell
.\stop.ps1
```

批处理停止脚本：

```powershell
.\stop.bat
```

## 配置说明

环境变量：

```text
CPA_ROOT=D:\CLIProxyAPI
CPA_CONFIG_PATH=D:\CLIProxyAPI\config.yaml
DASHBOARD_HOST=127.0.0.1
DASHBOARD_PORT=8787
```

优先级：

- 如果设置了 `CPA_CONFIG_PATH`，CPA Pool Console 直接读取这个 `config.yaml`
- 如果没有设置 `CPA_CONFIG_PATH`，会尝试读取 `CPA_ROOT/config.yaml`
- 如果两者都没有设置，会默认在本项目的父目录查找 `config.yaml`

更多配置细节见 [docs/CONFIGURATION.md](docs/CONFIGURATION.md)。

## 额度逻辑

对于 Codex 凭据，CPA Pool Console 会通过 CLIProxyAPI 的 management `api-call` 端点请求：

```text
https://chatgpt.com/backend-api/wham/usage
```

面板会在可用时传入账号的 `authIndex` 和 `Chatgpt-Account-Id`。

重要解释：

- CPA/wham 返回的是 `used_percent`
- CPA Pool Console 显示的是剩余额度，即 `100 - used_percent`
- `剩余 0%` 会被视为额度空的异常状态
- `401` 和 `402` 会被视为异常账号

更多额度和健康度规则见 [docs/QUOTA.md](docs/QUOTA.md)。

## 上传账号 JSON

上传凭据前必须填写分组名。这样可以避免混合导入后无法批量管理来源。

上传流程：

1. 将 JSON 文件发送到 CLIProxyAPI 的 auth-file upload 端点。
2. 重新读取 CLIProxyAPI 的账号文件列表。
3. 尝试把上传文件和返回的账号匹配起来。
4. 如果 CLIProxyAPI 接受上传但列表未更新，会回退到直接写入 CLIProxyAPI 配置的 `auth-dir`。
5. 分组映射保存在本地 `data/auth-groups.json`。

这些运行时数据不会进入 Git：

```text
data/
*.log
.env
```

使用历史在支持 `node:sqlite` 时存储到 `data/cpa-pool-console.sqlite`。如果当前 Node 版本不支持 `node:sqlite`，CPA Pool Console 会继续使用 `data/usage-events.jsonl` 作为本地使用记录。

## 开发

运行语法检查：

```powershell
npm run check
```

本地启动：

```powershell
npm start
```

## 路线图

- 定时额度扫描
- 分组导入/导出
- Docker 打包
- 多 CLIProxyAPI 实例管理
- Windows 托盘应用
- 可配置健康度规则

## 安全注意

- 除非确有需要，请保持 `DASHBOARD_HOST=127.0.0.1`
- 不要提交 `.env`、日志、`data/`、账号 JSON 或 SQLite 数据库
- CLIProxyAPI 管理密钥只保存在当前浏览器本地
- 公开截图前请确认账号名、邮箱、路径、密钥已经遮挡

## 参与贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

MIT。见 [LICENSE](LICENSE)。
