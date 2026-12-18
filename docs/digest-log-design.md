# Windy 摘要日志（Digest Log）设计

> 状态：设计基线（按 Access 入口流程定稿）
> 范围：所有业务流量入口（HTTP API、MQ、定时任务、内部事件、windy-client 回调）

## 1. 背景与目标

Windy 的业务操作分散在各模块的调试日志里，缺少统一、可聚合、可检索的事件级记录。本设计定义一套覆盖所有业务的摘要日志：

- 每个业务事务产出**一条**结构化摘要（Canonical Log Line 形态），包含上下文、结果、耗时与动态指标；
- 业务可在流程任意节点**动态新增指标**（key-value），无需改 schema、枚举或注册；
- 格式对日志框架中立，可被采集层转换为 ES / Loki 可查询的数据；
- 同时支撑日志查询、监控聚合、指标统计三种消费方式。

## 2. 设计原则

1. **一事务一条宽事件**：在入口开启上下文，事务结束（finally）统一发射一次。
2. **字段分三层**：监控层（聚合白名单，固定枚举）、上下文层（只做检索）、扩展层（`attrs` 自由 kv；`metrics` 动态数值指标）。
3. **入口统一**：所有流量入口走同一套 `Access` 包装模型；嵌套入口复用 root 上下文，不重复发射。
4. **动态指标**：`metrics` 容器固定，指标名完全动态（`DigestMetrics.increment/set` 随时添加）。
5. **格式中立、失败隔离**：应用只输出扁平 JSON Lines；发射异常绝不影响业务。

## 3. 总体架构

```
业务流量入口
 ├─ HTTP API        → DigestHandlerInterceptor（@DigestEvent）
 ├─ MQ / 定时任务    → DigestAccess.execute(...) 编程式包装
 ├─ 内部事件        → DigestAccess.execute(...)
 └─ client 回调      → HTTP Interceptor 或编程式包装
        │
        ▼
 DigestAccess.open(spec) → DigestContext 绑定 ThreadLocal
        │  ├─ 前置处理 / BizHandler：DigestMetrics.increment/set(...)
        │  ├─ 同事务异步子线程：DigestExecutors.wrap 传播共享同一 ctx
        │  └─ 长异步新入口：新开 ctx，trace_id / biz_key 关联
        ▼
 DigestLogger.emit(ctx) → 独立 logger "DIGEST" → 一行 JSON（digest.log / stdout）
        │
        ▼
 采集层（Vector 等）
   ├─→ 明细出口：ES（windy-digest-*）/ Loki（查询、排障）
   └─→ 指标出口：展开 metrics map → ES 指标索引（windy-digest-metrics-*）/ Prometheus
```

## 4. 日志格式规范

### 4.1 输出形态

- JSON Lines：一行一条、扁平对象、UTF-8、无换行符，单条 ≤ 4KB；
- 字段名 snake_case；单行由 `DigestLogger` 序列化完成，logback 只输出 `%msg%n`；
- 输出通道：独立 logger `DIGEST`（additivity=false），独立 appender 写 `digest.log`。

### 4.2 字段字典

**监控层（聚合白名单，固定枚举，每行必填）**

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `timestamp` | string | 是 | ISO-8601 UTC 毫秒，如 `2026-12-17T10:24:01.456Z` |
| `level` | enum | 是 | `INFO` / `WARN` / `ERROR` |
| `app` | string | 是 | 应用名，如 `windy-master` / `windy-client` |
| `env` | enum | 是 | `dev` / `test` / `prod` |
| `module` | enum | 是 | `workitem` / `pipeline` / `service` / `user` / `auth` / `system` |
| `event` | string | 是 | 事件字典注册项，命名 `module.domain.action[.phase]` |
| `outcome` | enum | 是 | `success` / `failure` / `reject` |
| `error_code` | string | 条件 | `failure`/`reject` 必填，复用现有错误码 `Module.NNNNNN`；成功为空串 |
| `duration_ms` | long | 是 | 入口统一计时，`duration_ms = emit 时刻 - open 时刻` |

**上下文层（只用于检索，禁止作为聚合维度）**

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `message` | string | 是 | 人读模板文案（变量不拼接），≤200 字；由事件字典生成，可 `ctx.message()` 覆盖 |
| `trace_id` | string | 是 | 来自双键模型 MDC `tid`；无请求上下文可空串 |
| `span_id` | string | 否 | 预留 OTel |
| `biz_key` | string | 否 | 长流程业务键：`historyId:12345` / `executeId:678`；无则空串 |
| `actor_id` / `actor_name` | string | 是 | 操作人；系统动作固定 `system` |
| `subject_type` / `subject_id` | string | 是 | 操作对象类型与 id，如 `pipeline_history` / `12345` |
| `subject_name` | string | 否 | 操作对象名称 |
| `error_msg` | string | 条件 | 失败/拒绝时填，≤200 字 |
| `attrs` | object | 否 | 检索用扩展 kv：扁平、string/number/bool、key snake_case、≤20 个、值 ≤256 字符 |

**扩展容器**

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `metrics` | object\<string, number\> | 否 | **动态数值指标**，key 正则 `^[a-z][a-z0-9_]{1,47}$`，≤20 个；见 4.5 |
| `sample_rate` | number | 是 | 保留概率 (0,1]，默认 1.0；聚合端按 `1/sample_rate` 加权 |

### 4.3 枚举约束

- `outcome`：`success`（正常返回）、`reject`（业务拒绝：校验不通过、权限不足、防重入、终态不可变等）、`failure`（未预期异常、依赖/执行失败）；
- `level`：默认 `INFO`；`reject` 为 `WARN`；`failure` 为 `ERROR`；
- `error_code`：优先取异常携带的 `Module.NNNNNN` 业务码；兜底系统码由错误码体系统一分配。

### 4.4 event 命名

`module.domain.action[.phase]`，全小写、点分段，并登记到事件字典（`EventDictionary`）：

- 变更类：`workitem.demand.create`、`workitem.demand.status.change`、`workitem.bug.assign`、`workitem.iteration.finish`、`pipeline.template.save`、`service.env.update`、`user.role.bind`
- 执行类：`pipeline.execute.start`、`pipeline.execute.finish`、`pipeline.node.finish`、`pipeline.artifact.register`、`pipeline.deploy.finish`、`pipeline.approval.decide`
- 集成类：`pipeline.git.bind`、`system.notify.send`、`system.schedule.trigger`
- 认证类：`auth.login`、`auth.logout`、`auth.token.create`、`auth.token.revoke`

### 4.5 动态指标 metrics

- 业务方只关心“加一个 key-value 数值”，不需要注册、不改枚举、不改日志结构；
- 写入方式见第 5 节 `DigestMetrics`：`increment(key[, delta])` 累加（counter），`set(key, value)` 覆盖（gauge）；
- 只接受数值，Boolean 由 SDK 转 1/0，字符串/对象丢弃；
- 聚合维度**固定**为监控层字段（`app/env/module/event/outcome`），`metrics` 的 key 动态扩展，但值不作为维度；
- 同一事务内多个节点重复 `increment` 同一 key 会累加；`set` 以最后一次为准。

### 4.6 示例

失败（带动态指标）：

```json
{"timestamp":"2026-12-17T10:24:01.456Z","level":"ERROR","app":"windy-master","env":"prod","module":"pipeline","event":"pipeline.execute.finish","outcome":"failure","error_code":"Pipeline.000231","duration_ms":43210,"message":"流水线执行结束：制品校验失败","trace_id":"c9d8e7f6a5b4","span_id":"","biz_key":"historyId:12345","actor_id":"system","actor_name":"system","subject_type":"pipeline_history","subject_id":"12345","subject_name":"订单服务-开发流水线","error_msg":"制品校验失败","sample_rate":1.0,"attrs":{"stage":"DEV","node_id":"n7","artifact_digest":"sha256:3f2a9c..."},"metrics":{"retry_count":1,"queue_wait_ms":230,"artifact_size_bytes":102400}}
```

成功（无指标时 `metrics` 可省略或为空对象）：

```json
{"timestamp":"2026-12-17T10:21:00.100Z","level":"INFO","app":"windy-master","env":"prod","module":"workitem","event":"workitem.bug.status.change","outcome":"success","error_code":"","duration_ms":35,"message":"缺陷状态变更：处理中 → 已解决","trace_id":"a1b2c3d4e5f6","span_id":"","biz_key":"","actor_id":"u-1001","actor_name":"张三","subject_type":"bug","subject_id":"88231","subject_name":"登录页偶发白屏","error_msg":"","sample_rate":1.0,"attrs":{"from":"处理中","to":"已解决"}}
```

## 5. 运行模型（Access 入口）

### 5.1 生命周期时序

```
DigestAccess.open(spec)            // 绑定 ThreadLocal；root 记录 startNanos
  ├─ 1. 前置处理（鉴权/校验/参数解析）—— 可 add metrics
  ├─ 2. BizHandler.handle(ctx)       // 任意节点 DigestMetrics.increment/set
  │      └─ ctx.event(...) 可细化 event；ctx.subject(...) 可补对象
  ├─ catch 异常：只记录 outcome/error，不发射、不吞异常
  └─ close/finally：ctx.finish() → DigestLogger.emit(ctx) → clear
```

- **root 判定**：入口 `open` 时若当前线程已有 ctx，则复用（嵌套入口不重复发射）；
- **发射唯一性**：`close` 只在 root 时执行；ctx 带 emitted 幂等标记；
- **fail-safe**：emit 全程 try-catch，任何异常吞掉，不影响业务返回。

### 5.2 组件职责

| 组件 | 职责 |
| --- | --- |
| `DigestAccess` | 入口模板：`open/close/execute`；管理 root 判定与生命周期 |
| `DigestContext` | 一次事件的可变上下文：字段、`attrs`、`metrics` 收集器；线程安全 |
| `DigestContextHolder` | ThreadLocal 绑定：`current/bind/clear/propagate` |
| `DigestMetrics` | 业务打点静态门面：`increment/set`，无上下文静默 no-op，校验 key/上限 |
| `DigestLogger` | 组装不可变快照 → 补齐 timestamp/app/env/duration_ms → 单行 JSON 发射到 logger `DIGEST` |
| `DigestExecutors` | 同事务异步传播：`wrap(Runnable/Callable)`、`TaskDecorator` |
| `AccessSpec` | 入口声明：module、event、actor、subjectType、sampleRate 等 |
| `DigestEvent`（注解） | `@DigestEvent(module, event)` 绑定在 HTTP handler 方法/类上 |
| `EventDictionary` | 事件注册表：event 枚举 + message 模板 |
| `SamplePolicy` | 采样策略：failure/reject 强制 1.0；success 按配置 |

### 5.3 核心接口（Java 签名示意）

```java
// 包名以 windy-common 实际 groupId 为准，下文用 windy.common.digest 示意
public final class DigestAccess {
    public static DigestContext open(AccessSpec spec);
    public static void close(DigestContext ctx);
    public static <T> T execute(AccessSpec spec, BizHandler<T> handler);
}

public final class DigestMetrics {
    public static void increment(String key);
    public static void increment(String key, double delta);
    public static void set(String key, double value);
}

public final class DigestContextHolder {
    public static DigestContext current();
    public static void bind(DigestContext ctx);
    public static void clear();
    public static void propagate(DigestContext ctx, Runnable task);
    public static <T> T propagate(DigestContext ctx, Callable<T> task);
}

public final class DigestLogger {
    public static void emit(DigestContext ctx);
}

public final class DigestExecutors {
    public static Runnable wrap(Runnable task);
    public static <T> Callable<T> wrap(Callable<T> task);
    public static TaskDecorator taskDecorator();   // Spring ThreadPoolTaskExecutor 用
}

public final class AccessSpec {
    public static AccessSpec of(Module module, String event);
    public AccessSpec actor(String actorId, String actorName);
    public AccessSpec bizKey(String bizKey);
    public AccessSpec subjectType(String subjectType);
    public AccessSpec sampleRate(double rate);
}

@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface DigestEvent {
    Module module();
    String event();
    double sampleRate() default 1.0;
}
```

`DigestContext` 关键方法：

```java
public final class DigestContext {
    public DigestContext event(String event);        // handler 内可细化
    public DigestContext subject(String type, String id, String name);
    public DigestContext bizKey(String bizKey);
    public DigestContext actor(String id, String name);
    public DigestContext attr(String key, Object value);
    public DigestContext message(String message);
    public DigestContext reject(String errorCode, String errorMsg);
    public DigestContext fail(String errorCode, String errorMsg);
    // 由 DigestMetrics 调用
    void incrementMetric(String key, double delta);
    void setMetric(String key, double value);
}
```

### 5.4 异常与 outcome 映射

| 情况 | outcome | level | error_code |
| --- | --- | --- | --- |
| 正常返回 | `success` | INFO | 空串 |
| 业务异常（校验拒绝、权限不足、防重入、终态不可变等） | `reject` | WARN | 异常携带的 `Module.NNNNNN` |
| 未预期异常 / 执行失败 | `failure` | ERROR | 异常携带码，无则兜底系统码 |

- catch 块只做记录（`ctx.reject/fail`），不发射；
- 被 `@ExceptionHandler` / `@ControllerAdvice` 处理过的异常不会传进 Interceptor 的 `afterCompletion`（`ex` 为 null），需由全局异常处理器调用桥接方法标记当前上下文（如 `DigestContextHolder.markReject(code, msg)`）；
- 错误码沿用响应体里的 `Module.NNNNNN`。

### 5.5 异步与跨线程

| 场景 | 处理方式 | 结果 |
| --- | --- | --- |
| 同事务内并行子任务（如请求内并行取数） | `DigestExecutors.wrap` / `TaskDecorator` 传播 ctx | 子线程 bind 同一 ctx，只写 `metrics/attrs`（并发 map），随 root 一次发射 |
| 长生命周期异步（流水线提交后节点在别处执行、client 回调等） | 新入口新 ctx：编程式 `DigestAccess.execute` 或回调 HTTP 入口 | 各自一条摘要日志，用 `trace_id` / `biz_key`（historyId、executeId）相互关联 |
| 未包装的裸线程 | `DigestMetrics` 取不到 ctx → 静默 no-op | 不影响业务、不报错 |

> 判断标准：**生命周期不超过主请求、只为主事件补指标** → 传播共享；**生命周期超过主请求、有独立业务语义** → 新入口新事件。
> 事件对象沿用 Windy 现有“对象携带 traceId、入口恢复 MDC”的做法，新入口 spec 从事件对象取 `trace_id`/`biz_key`。

## 6. 入口接入

### 6.1 HTTP API：DigestHandlerInterceptor

```java
public class DigestHandlerInterceptor implements HandlerInterceptor {
    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        if (HttpMethod.OPTIONS.matches(req.getMethod())) return true;
        AccessSpec spec = specResolver.resolve(req, handler);   // 读取 @DigestEvent；无注解/被排除则 null
        if (spec == null) return true;
        DigestContext ctx = DigestAccess.open(spec);            // bind + startNanos
        if (actor 缺失) ctx.actor(从现有登录上下文取);
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest req, HttpServletResponse resp,
                                Object handler, Exception ex) {
        DigestContext ctx = DigestContextHolder.current();
        if (ctx == null) return;
        try {
            if (ex != null && ctx.outcome() == Outcome.SUCCESS) {
                ctx.fail(resolveCode(ex), ex.getMessage());
            }
            DigestAccess.close(ctx);                            // 仅 root：finish + emit + clear
        } finally {
            DigestContextHolder.clear();
        }
    }
}
```

- `specResolver`：`@DigestEvent` 注解优先；可选补充路由规则表；无匹配则不打摘要（避免读接口、健康检查产生噪音）；
- `trace_id` 继续走现有 `REQUEST-TRACE-ID` 头 + MDC `tid`，与现有 `[%X{tid}] [%X{historyId}]` 调试日志保持一致；
- 排除项：`/actuator/health`、`OPTIONS`、静态资源、Swagger 等；
- 异步 Servlet / SSE：按 `AsyncHandlerInterceptor` 处理并发 dispatch，保证 open/close 配对且不提前发射。

### 6.2 非 HTTP 入口：编程式包装

MQ 监听、定时任务、内部事件处理器（如 `TaskExecutionNotifyEvent`、`UpdateNodeRecordEvent` 一类）、client 回调：

```java
DigestAccess.execute(AccessSpec.of(Module.PIPELINE, "pipeline.node.finish")
        .bizKey("historyId:" + historyId)
        .actor("system", "system")
        .subjectType("pipeline_node"),
    ctx -> {
        // 业务处理；任意处 DigestMetrics.increment/set
        return null;
    });
```

- event 由“监听器/任务 -> 事件名”映射表决定（同事件字典）；
- traceId 从事件对象恢复并同步 MDC（沿用现有做法）。

### 6.3 线程池传播

```java
executor.setTaskDecorator(DigestExecutors.taskDecorator());
// 或手动：executor.submit(DigestExecutors.wrap(() -> { ... DigestMetrics.increment("x"); }));
```

### 6.4 开关与配置

| 配置项 | 说明 | 默认 |
| --- | --- | --- |
| `windy.digest.enabled` | 总开关 | true |
| `windy.digest.sample.default-rate` | 成功事件默认采样率 | 1.0 |
| `windy.digest.max-metrics-per-event` | 单条 metrics 上限 | 20 |
| `windy.digest.max-attrs-per-event` | 单条 attrs 上限 | 20 |
| `windy.digest.exclude-paths` | 排除路径 | 健康检查/静态资源 |

## 7. 事件字典

每个 event 需在 `EventDictionary` 注册（module、event、成功/失败 message 模板）。模板示例：

| event | 成功文案 | 失败文案 |
| --- | --- | --- |
| `pipeline.execute.finish` | 流水线执行结束：成功 | 流水线执行结束：{error_msg} |
| `pipeline.node.finish` | 节点执行结束：成功 | 节点执行结束：{error_msg} |
| `pipeline.artifact.register` | 制品归档成功 | 制品归档失败：{error_msg} |
| `pipeline.deploy.finish` | 部署完成 | 部署失败：{error_msg} |
| `workitem.demand.create` | 需求创建 | 需求创建失败：{error_msg} |
| `workitem.bug.status.change` | 缺陷状态变更 | 缺陷状态变更失败：{error_msg} |
| `auth.login` | 登录成功 | 登录失败：{error_msg} |
| `auth.token.create` | API Token 创建 | API Token 创建失败：{error_msg} |

- 未注册的 event 兜底文案：`{module}.{event} {outcome}`；
- 新增事件走代码评审（注册表变更），禁止同义事件分裂。

## 8. 采集与存储

### 8.1 输出通道

logback 片段：

```xml
<appender name="DIGEST_FILE" class="ch.qos.logback.core.rolling.RollingFileAppender">
  <file>${LOG_PATH}/digest.log</file>
  <rollingPolicy class="ch.qos.logback.core.rolling.TimeBasedRollingPolicy">
    <fileNamePattern>${LOG_PATH}/digest.%d{yyyy-MM-dd}.log</fileNamePattern>
    <maxHistory>7</maxHistory>
  </rollingPolicy>
  <encoder><pattern>%msg%n</pattern></encoder>
</appender>
<logger name="DIGEST" level="INFO" additivity="false">
  <appender-ref ref="DIGEST_FILE"/>
</logger>
```

### 8.2 采集层分流（Vector 示意，语法按实际版本调整）

```toml
[sources.digest]
type = "file"
include = ["/var/log/windy/digest.log"]

[transforms.decode]
type = "remap"
inputs = ["digest"]
source = '''
. = parse_json!(.message)
'''

# 展开动态 metrics：每个 key 生成一行指标文档
[transforms.metrics_rows]
type = "remap"
inputs = ["decode"]
source = '''
rows = []
for_each(object(.metrics) ?? {}) -> |value, key| {
  rows = push(rows, {
    "timestamp": .timestamp, "app": .app, "env": .env,
    "module": .module, "event": .event, "outcome": .outcome,
    "sample_rate": .sample_rate, "metric_key": key,
    "metric_value": to_float(value) ?? 0.0
  })
}
.rows = rows
'''

[transforms.metrics_unnest]
type = "unnest"
inputs = ["metrics_rows"]
field = "rows"

[sinks.es_digest]
type = "elasticsearch"
inputs = ["decode"]
index = "windy-digest-%Y.%m"

[sinks.es_metrics]
type = "elasticsearch"
inputs = ["metrics_unnest"]
index = "windy-digest-metrics-%Y.%m"

[sinks.loki]
type = "loki"
inputs = ["decode"]
endpoint = "http://loki:3100"
labels = { app = "{{ app }}", env = "{{ env }}" }
```

### 8.3 ES

**明细索引 `windy-digest-YYYY.MM`**（`dynamic: false`，固定 mapping）：

```json
{
  "mappings": {
    "dynamic": false,
    "properties": {
      "timestamp": {"type": "date"},
      "level": {"type": "keyword"},
      "app": {"type": "keyword"},
      "env": {"type": "keyword"},
      "module": {"type": "keyword"},
      "event": {"type": "keyword"},
      "outcome": {"type": "keyword"},
      "error_code": {"type": "keyword"},
      "duration_ms": {"type": "long"},
      "message": {"type": "match_only_text"},
      "trace_id": {"type": "keyword"},
      "span_id": {"type": "keyword"},
      "biz_key": {"type": "keyword"},
      "actor_id": {"type": "keyword"},
      "actor_name": {"type": "keyword"},
      "subject_type": {"type": "keyword"},
      "subject_id": {"type": "keyword"},
      "subject_name": {"type": "keyword"},
      "error_msg": {"type": "match_only_text"},
      "sample_rate": {"type": "double"},
      "attrs": {"type": "flattened"},
      "metrics": {"type": "flattened"}
    }
  }
}
```

**指标索引 `windy-digest-metrics-YYYY.MM`**（固定 schema，动态指标名放 `metric_key` 取值，mapping 永不膨胀）：

```json
{
  "mappings": {
    "dynamic": false,
    "properties": {
      "timestamp": {"type": "date"},
      "app": {"type": "keyword"},
      "env": {"type": "keyword"},
      "module": {"type": "keyword"},
      "event": {"type": "keyword"},
      "outcome": {"type": "keyword"},
      "metric_key": {"type": "keyword"},
      "metric_value": {"type": "double"},
      "sample_rate": {"type": "double"},
      "trace_id": {"type": "keyword"},
      "biz_key": {"type": "keyword"}
    }
  }
}
```

- ILM：热 7 天 → 温 30 天 → 删除（90 天）；审计长留另走审计存储；
- `attrs`/`metrics` 在明细索引用 `flattened`（只检索不聚合；flattened 不支持聚合）；
- 明细查询示例：

```json
GET windy-digest-*/_search
{
  "query": {"bool": {"filter": [
    {"term": {"event": "pipeline.execute.finish"}},
    {"term": {"outcome": "failure"}}
  ]}},
  "aggs": {"by_error": {"terms": {"field": "error_code"}}}
}
```

- 动态指标查询示例（指标索引，新增 key 零改造）：

```json
GET windy-digest-metrics-*/_search
{
  "size": 0,
  "query": {"bool": {"filter": [
    {"term": {"metric_key": "queue_wait_ms"}},
    {"term": {"event": "pipeline.execute.finish"}}
  ]}},
  "aggs": {
    "p95": {"percentiles": {"field": "metric_value", "percents": [50, 95, 99]}}
  }
}
```

### 8.4 Loki

- **label 只放低基数**：`app`、`env`（`module` 可选，总 label 数 ≤3）；
- `trace_id`、`biz_key`、`event` 放正文过滤，或 Loki ≥2.9 用 structured metadata，禁止进 label；
- retention 30 天（按 stream 配置）；
- 查询：`{app="windy-master", env="prod"} | json | trace_id="c9d8e7f6a5b4"`；
- 日志聚合（辅助，告警主路径走 metrics）：`sum by (module, event, outcome) (count_over_time({app="windy-master", env="prod"} | json | event="pipeline.execute.finish" [5m]))`；
- 动态指标在 Loki 仅作 ad-hoc：`| json m="metrics.queue_wait_ms" | unwrap m`，不做常规聚合。

### 8.5 ECS 重命名（采集层做，应用格式不变）

| Windy 字段 | ECS 字段 |
| --- | --- |
| `app` | `service.name` |
| `env` | `deployment.environment` |
| `event` | `event.action` |
| `outcome` | `event.outcome` |
| `duration_ms` | `event.duration`（或保留原名） |
| `trace_id` | `trace.id` |
| `span_id` | `trace.span_id` |
| `error_code` | `error.code` |
| `actor_id` | `user.id` |

### 8.6 监控双轨

- Micrometer：`windy.digest.events{module,event,outcome,error_code}`（counter）、`windy.digest.duration{module,event}`（timer）；
- 告警与 SLO 看指标，下钻看摘要日志；
- 日志派生指标（`windy-digest-metrics-*` / Prometheus）按 `1/sample_rate` 做计数加权。

## 9. 治理与约束

1. **动态指标治理**：key 正则校验（`^[a-z][a-z0-9_]{1,47}$`）、单条上限 20、只收数值、Boolean 转 1/0；采集层输出“每日新出现 metric_key 清单”，无需注册即可生效，事后纳入指标目录；明显违规 key 可由采集层黑名单丢弃。
2. **聚合维度白名单**：只有监控层字段可聚合；`attrs`/`metrics` 的 key 不作为聚合维度；需要新维度走监控层字段评审。
3. **采样**：failure/reject 强制 1.0；success 可按事件配置采样率并写 `sample_rate`，聚合端加权补偿；默认先全量。
4. **脱敏与截断**：password/token/secret 等敏感字段禁止写入；`error_msg`、`message` ≤200；`attrs` 值 ≤256；单行 ≤4KB。
5. **采样与动态指标的取舍**：若某事件主要作为指标源，采样率需谨慎配置并在指标目录登记其加权口径。
6. **审计边界**：摘要日志不替代合规审计；需要长期留存的审计需求按同字段结构另走审计通道。
7. **质量监控**（采集链路上报）：JSON 解析失败率、必填字段缺失率、日志量、新 key 数量、采样率。

## 10. 落地步骤

1. **windy-common digest 模块**：`DigestAccess / DigestContext / DigestContextHolder / DigestMetrics / DigestLogger / DigestExecutors / AccessSpec / @DigestEvent / EventDictionary / SamplePolicy` + 单元测试；
2. **HTTP 接入**：`DigestHandlerInterceptor` + WebMvc 注册 + 全局异常处理器桥接 + 排除规则；pipeline 域首批 `@DigestEvent` 试点（`execute.finish`、`node.finish`、`artifact.register`、`deploy.finish`）；
3. **非 HTTP 入口接入**：MQ 监听、定时任务、内部事件（`TaskExecutionNotifyEvent` 等）、client 回调的 `DigestAccess.execute` 包装；
4. **采集与存储**：Vector 分流配置 + ES 两个索引模板 + ILM + Loki label/structured metadata 配置 + Kibana/Grafana 面板；
5. **指标与治理**：动态指标展开到指标索引/Prometheus、Micrometer 双轨、新 key 清单巡检、采样率调优；
6. **铺开全业务**：workitem / service / auth / system 事件登记与接入。

## 11. 未决事项（实现前确认）

- 后端仓库路径与 windy-common 包名/groupId；
- 现有登录上下文（actor 解析）的 API；
- 业务异常类型与错误码携带方式（对应 `Module.NNNNNN`）；
- 异步入口所用框架清单（MQ 类型、定时任务框架）以便逐一定位包装点；
- `env` 枚举取值（dev/test/prod 是否需要 staging）。
