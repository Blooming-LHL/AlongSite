---
title: DBStack 售前资源规划
slug: dbstack-planning
category: 阿里云 · 数据库产品部
description: DBStack 是面向政企客户的混合云数据库管控平台，集成了多种数据库引擎和数据库工具。客户在订购数据库产品前，可以用现有服务器的配置模拟部署，提前了解平台需要多少资源、还缺什么。
status: 实习项目 · 2025
stack: [Kubernetes, KWOK, kube-scheduler-simulator, MCP]
featured: true
weight: 10
case_study:
  month: "2025-09"
  en:
    context: Alibaba Cloud · Infrastructure Engineering Intern
    title: DBStack Pre-Sales Capacity Planning
    summary: DBStack is a hybrid cloud database management platform that brings together multiple database engines and tools for government agencies and enterprises.
    work: We built a multi-agent assistant that helps customers check whether their existing servers can support a deployment before they buy.
    workflow:
      steps: [Requirements, AI assistant, Capacity check, Assessment report]
      product: Database engine
      question: How many sites?
      reply: One site. Enable backups.
      confirm: Plan confirmed
      checks: [Validate the plan, Simulate scheduling, Check resource limits]
      verdict: No extra server needed
    before: Hours
    after: ~3 min
    comparison: Trial installation → scheduling simulation
    link: Read case study (Chinese)
    show: Show details
    hide: Hide details
    input: One server
    capacity: 32 cores · 128 GB
    components: [Metadata DB, Control API, Monitoring, Backup]
    output: All 4 scheduled
    cpu: CPU
    memory: Memory
    remaining: "Free: 8 cores · 48 GB"
    caption: Example · Based on resource requests, not live usage.
  zh:
    context: 阿里云 · 基础架构研发实习
    title: DBStack 售前资源规划
    summary: DBStack 是混合云数据库管控平台，集成了多种数据库引擎和数据库工具，主要面向政企客户。
    work: 我们开发了多智能体助手，帮助客户在订购前确认现有服务器能否满足部署需求。
    workflow:
      steps: [客户需求, 智能体助手, 资源评估服务, 评估报告]
      product: 数据库引擎
      question: 计划部署在几个机房？
      reply: 单机房，启用备份。
      confirm: 已确认部署方案
      checks: [校验部署配置, 模拟组件调度, 核对资源余量]
      verdict: 无需新增服务器
    before: 数小时
    after: 约 3 分钟
    comparison: 评估耗时 · 实际试装 → 模拟调度
    link: 阅读完整案例
    show: 展开评估流程
    hide: 收起评估流程
    input: 现有服务器 × 1
    capacity: 32 核 · 128 GB
    components: [元数据库, 管控 API, 监控, 备份]
    output: 4 个组件全部调度成功
    cpu: CPU
    memory: 内存
    remaining: 剩余 8 核 · 48 GB
    caption: 示例配置 · 按组件申请量计算，非运行时实测用量。
---

## 订购前，现有机器够用吗？

DBStack 把 PolarDB-X 等数据库引擎和 DAS 等运维工具集成在一个平台里，客户可以在自己的机房部署和管理这些产品。平台运行在 Kubernetes 上，除数据库实例本身外，还需要元数据库以及负责管理、监控等工作的组件。

售前沟通时，客户往往已经有一批服务器。他们想知道，选定产品和部署方式后，哪些机器能用，还需不需要添购设备？这次项目先解决其中的**管控平台部署**问题。产品组合、版本和实例规模都会影响要安装哪些组件，以及每个组件要申请多少资源。

以一台可分配 **32 核 CPU、128 GB 内存**的服务器为例。假设四个组件都允许部署在同一台机器上，按下表依次调度。数字仅用于演示。

| 组件 | 申请的 CPU | 申请的内存 | 调度后剩余资源 |
| --- | ---: | ---: | ---: |
| 元数据库 | 12 核 | 40 GB | 20 核 / 88 GB |
| 管控 API | 6 核 | 16 GB | 14 核 / 72 GB |
| 监控 | 4 核 | 16 GB | 10 核 / 56 GB |
| 备份 | 2 核 | 8 GB | 8 核 / 48 GB |

四个组件合计申请 **24 核、80 GB**，都能放下。如果只把机器换成 32 核、72 GB，前三个组件就会用完内存，最后的备份组件还缺 8 GB。此时客户能看到具体的缺口，也知道再加 CPU 解决不了问题。

## 系统架构：复用安装流程，模拟调度

最直接的办法是试装一次，但每种产品组合都要等上数小时。团队也试过把组件配置提前导出，用 Java 模拟调度。版本一变，配置需要重新生成，模拟器也得跟着 Kubernetes 的调度规则更新。

最终方案把安装程序和调度器都保留下来，只模拟节点和 Pod 的生命周期。下图展开了一次评估任务，其他方案可以在独立的任务中并行运行。

```mermaid
flowchart TB
    UI["客户配置 · 产品与机器"] <-->|提交方案 / 查看报告| API["资源评估服务"]
    API <--> DB[("版本与历史报告")]
    subgraph job["ACK · 单次评估任务"]
      direction TB
      Init["安装程序 · Dry run"] -->|节点与组件清单| K["Kubernetes API"]
      K <--> KW["虚拟节点与 Pod 状态"]
      K <--> S["kube-scheduler-simulator"]
      K -->|调度结果| R["报告生成 · 共享卷"]
      R --> Web["任务 HTTP 服务"]
    end
    API -->|创建 Job| Init
    Web -->|状态与报告| API
    classDef key fill:#574290,color:#fff,stroke:#574290
    class API,S key
```

**生成与版本一致的部署清单。** 评估服务根据客户选择的版本，在阿里云容器服务 ACK 上启动一个独立的 Job。任务中的安装程序以 dry run 模式生成节点和组件定义，保留节点标签、污点以及组件间的依赖顺序。

### kube-scheduler-simulator 如何解释一次调度？

如果备份组件一直处于 Pending 状态，售前工程师需要知道该加内存、换机器，还是调整部署约束。**kube-scheduler-simulator** 在 Kubernetes 原生调度器的插件外加了一层记录逻辑。它保留插件的调度决策，同时记录每个节点通过或被淘汰的原因，以及各插件给出的分数。KWOK 在这里负责模拟节点和 Pod 状态，省去等待真实容器启动的时间。

沿用上面的备份组件，把两种机器配置分别送入模拟器，差异会出现在第一步。

```mermaid
flowchart TD
  P["备份 Pod · 申请 2 核 / 8 GB"] --> F{"Filter · 剩余资源够吗？"}
  F -->|72 GB 方案 · 剩余 0 GB| N["Pending · 缺 8 GB 内存"]
  F -->|128 GB 方案 · 剩余 56 GB| Y["唯一可用节点"]
  Y --> B["Bind · 绑定节点"]
  classDef fail fill:#fff2e5,stroke:#c57932,color:#863c11
  classDef pass fill:#e3f6ee,stroke:#45957c,color:#155b49
  class N fail
  class B pass
```

- **过滤（Filter）**。调度器逐个检查候选节点。资源检查插件 NodeResourcesFit 会把 Pod 的请求量与节点剩余可分配资源比较。72 GB 的方案中，前三个组件已经申请了全部内存，备份 Pod 因内存不足被拒绝。节点亲和性、污点容忍等条件也会在这一阶段检查。
- **打分（Score）**。如果有多个可行节点，调度器会综合各插件的分数和权重选择节点。模拟器能展示各插件的分数，便于解释某台机器为何胜出。本例只有一台机器，通过过滤后可以直接选中，无需比较分数。
- **绑定（Bind）**。调度器把选中的节点写入 Pod 的绑定关系。评估任务汇总各节点已分配的资源和未调度原因，生成报告。客户据此可以区分资源缺口与部署规则冲突。

## 多智能体如何把需求转成部署方案？

有了模拟器，客户仍要先填完一张专业表单。比如客户说“想在 DBStack 上建 10 个 PolarDB-X 实例”，这句话给出了产品和数量，却没有说明机房布局、节点规格和单个实例的配置。

我们设计了多智能体助手，把表单填写和资源评估分别封装成两个 MCP Server，向智能体提供两组工具。助手采用一个路由智能体配合平台和产品两类专用智能体的结构。

```mermaid
flowchart TB
    UI["React · 对话与表单"] <-->|WebSocket| API["FastAPI · 会话管理"]
    API <--> R["路由智能体 · 分派任务"]
    subgraph agents["共享会话与已确认的配置"]
      A["平台智能体 · 机房与节点"]
      B["产品智能体 · 实例与磁盘"]
    end
    R <--> A
    R <--> B
    A <--> T["MCP 工具调用"]
    B <--> T
    T <--> F["表单填写服务"]
    T <--> E["资源评估服务"]
    F <-->|读取选项 / 写入参数| D[("部署表单")]
    E <-->|提交任务 / 查询报告| K["模拟集群"]
    classDef key fill:#574290,color:#fff,stroke:#574290
    class R,T key
```

1. **路由智能体识别需求。** 从对话中提取 PolarDB-X 和 10 个实例，结合当前表单决定下一步由谁处理。
2. **平台智能体确认公共配置。** 询问单机房还是多机房、每台机器有多少 CPU 和内存，并把已确认的参数写入共享会话。
3. **产品智能体补齐专属参数。** 沿用前面的机房和节点信息，继续确认实例规格和可用磁盘。换一个数据库产品时，可以替换这一部分的提示词和工具。

前端用 React 展示对话和表单，FastAPI 后端通过 WebSocket 同步进度。每个智能体按 ReAct 循环工作，读取已有参数和工具返回值，再决定追问、更新表单还是提交评估。

**表单填写服务**负责读取可选项、写入用户确认的参数。**资源评估服务**提供节点配置校验、资源定义生成、启动评估和查询结果的工具。比如用户补齐机器规格后，助手先调用校验工具，遇到不符合部署规则的选项就继续询问。配置通过后，助手提交任务并取回调度报告。

## 效果与适用范围

实习期间，在原本需要数小时试装的场景中，模拟调度约 **3 分钟**就能给出评估报告。时间主要省在跳过容器启动和等待就绪的环节。多智能体助手解决的是另一件事，让不熟悉产品配置的用户也能提交评估。

报告按 CPU 和内存的申请量计算。它能回答管控组件能否调度，无法预测数据库上线后的峰值负载。依赖真实容器退出码的短期 Job 和 CronJob 也未纳入这次模拟。
