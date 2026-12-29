<template>
  <div class="page feature-page">
    <!-- 页面头部：测试集信息 -->
    <header class="feature-head">
      <div class="feature-head__left">
        <button
          type="button"
          class="feature-head__back"
          title="返回测试集列表"
          @click="goBack"
        >
          <i class="el-icon-arrow-left"></i>
        </button>
        <div class="feature-head__title-wrap">
          <div class="feature-head__title-row">
            <span class="feature-head__title" :title="caseName">{{
              caseName || '测试集'
            }}</span>
            <i
              class="el-icon-edit-outline feature-head__edit"
              title="编辑测试集"
              @click="startEditCase"
            ></i>
          </div>
          <div class="feature-head__sub">
            功能测试集 · 应用服务 {{ serviceName || '-' }}
          </div>
        </div>
      </div>
      <div class="feature-head__meta">
        <span class="feature-head__pill">
          <i class="el-icon-collection-tag"></i>
          功能用例
        </span>
        <span class="feature-head__total">
          共 <b>{{ caseCount }}</b> 条用例
        </span>
      </div>
    </header>

    <div class="feature-body">
      <!-- 左侧：用例列表 -->
      <data-card flush class="case-side">
        <template #header>
          <span class="side-title">用例列表</span>
          <span class="side-count">{{ caseCount }}</span>
        </template>
        <template #actions>
          <el-dropdown trigger="click" @command="clickCommand">
            <el-button type="text" size="mini" class="side-op-btn"
              >操作<i class="el-icon-arrow-down"></i
            ></el-button>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item command="newItem" icon="el-icon-document-add"
                >新增用例</el-dropdown-item
              >
              <el-dropdown-item command="newFolder" icon="el-icon-folder-add"
                >新增目录</el-dropdown-item
              >
              <el-dropdown-item
                command="deleteItems"
                icon="el-icon-delete"
                divided
                >批量删除</el-dropdown-item
              >
            </el-dropdown-menu>
          </el-dropdown>
        </template>

        <div class="side-tools">
          <button type="button" class="tool-btn" @click="startDebug">
            <i class="el-icon-video-play"></i>
            <span>批量调试</span>
          </button>
          <el-tooltip
            effect="dark"
            content="设置当前测试集的全局变量"
            placement="top"
          >
            <button type="button" class="tool-btn" @click="showGlobalEnv">
              <i class="el-icon-setting"></i>
              <span>全局变量</span>
            </button>
          </el-tooltip>
          <button type="button" class="tool-btn" @click="showBatchHistory">
            <i class="el-icon-tickets"></i>
            <span>历史记录</span>
          </button>
        </div>

        <div class="side-search">
          <el-input
            v-model="filterText"
            size="small"
            clearable
            prefix-icon="el-icon-search"
            placeholder="搜索用例名称"
          ></el-input>
        </div>

        <div class="side-tree">
          <el-tree
            draggable
            show-checkbox
            highlight-current
            node-key="featureId"
            @node-click="treeNodeClick"
            @node-drop="dragNodeEvent"
            :allow-drop="allowDrop"
            :default-expanded-keys="expendList"
            :data="caseFeatures"
            :filter-node-method="filterNode"
            ref="tree"
          >
            <div class="custom-tree-node" slot-scope="{ data }" :key="uuid">
              <span
                class="node-main"
                :class="{ 'is-folder': data.featureType == 2 }"
              >
                <i
                  class="node-icon"
                  :class="{
                    'el-icon-tickets': data.featureType == 1,
                    'el-icon-folder-opened': data.featureType == 2,
                  }"
                ></i>
                <span
                  class="node-name"
                  :class="{ 'disable-feature': data.status == 2 }"
                  :title="data.featureName"
                  >{{ data.featureName }}</span
                >
                <span v-if="data.status == 2" class="node-off-chip"
                  >已禁用</span
                >
              </span>
              <span class="node-actions" @click.stop>
                <el-dropdown
                  trigger="click"
                  @command="(val) => clickCommand(val, data)"
                >
                  <i class="el-icon-more node-more"></i>
                  <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item
                      command="newItem"
                      v-if="data.featureType == 2"
                      icon="el-icon-tickets"
                      >新增用例</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="newFolder"
                      v-if="data.featureType == 2"
                      icon="el-icon-folder-add"
                      >新增目录</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="copyFeature"
                      icon="el-icon-document-copy"
                      >复制</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="disable"
                      v-if="data.status == 1 && data.featureType == 1"
                      icon="el-icon-warning-outline"
                      >禁用</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="open"
                      v-if="data.status == 2 && data.featureType == 1"
                      icon="el-icon-circle-check"
                      >开启</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="pasteFeature"
                      v-if="data.featureType == 2"
                      icon="el-icon-document-checked"
                      >粘贴</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="delete"
                      icon="el-icon-delete"
                      divided
                      >删除</el-dropdown-item
                    >
                  </el-dropdown-menu>
                </el-dropdown>
              </span>
            </div>
          </el-tree>
          <div v-if="!caseFeatures.length" class="side-empty">
            <i class="el-icon-folder-opened"></i>
            <p>暂无用例</p>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              @click="clickCommand('newItem')"
              >新增用例</el-button
            >
          </div>
        </div>
      </data-card>

      <!-- 右侧：用例详情 -->
      <data-card
        flush
        class="case-main"
        :class="{ 'is-fullscreen': detailFullscreen }"
      >
        <template v-if="infoForm">
          <div class="detail-head">
            <div class="detail-head__main">
              <div class="detail-title-row">
                <span class="detail-title" :title="infoForm.featureName">{{
                  infoForm.featureName
                }}</span>
                <span
                  v-if="infoForm.featureType == 1"
                  class="status-chip"
                  :class="infoForm.status == 2 ? 'is-off' : 'is-on'"
                >
                  <i class="status-dot"></i>
                  {{ infoForm.status == 2 ? '已禁用' : '启用中' }}
                </span>
                <span v-else class="status-chip is-folder">
                  <i class="el-icon-folder-opened"></i>
                  目录
                </span>
              </div>
              <div class="detail-sub">
                <span class="detail-sub__service">
                  <i class="el-icon-office-building"></i>
                  {{ serviceName || '未关联服务' }}
                </span>
                <span class="detail-sub__sep"></span>
                <span>用例 ID</span>
                <span class="text-mono">{{ infoForm.featureId }}</span>
              </div>
            </div>
            <div class="detail-head__actions">
              <el-button
                v-if="detailFullscreen"
                size="small"
                icon="el-icon-setting"
                @click="showGlobalEnv"
                >全局变量</el-button
              >
              <el-button
                size="small"
                class="detail-fullscreen-btn"
                :type="detailFullscreen ? 'primary' : ''"
                :plain="detailFullscreen"
                :icon="detailFullscreen ? 'el-icon-close' : 'el-icon-full-screen'"
                @click="toggleDetailFullscreen"
                >{{ detailFullscreen ? '退出全屏' : '全局展示' }}</el-button
              >
              <el-button
                size="small"
                icon="el-icon-edit"
                @click="startEditFeature"
                >编辑</el-button
              >
              <el-button
                size="small"
                type="danger"
                plain
                icon="el-icon-delete"
                @click="deleteFeature"
                >删除</el-button
              >
            </div>
          </div>

          <el-tabs
            v-model="activeName"
            class="detail-tabs"
            :class="{ 'is-config-tab': activeName === 'config' }"
            @tab-click="tabChange"
          >
            <el-tab-pane label="用例信息" name="desc">
              <div class="info-pane">
                <div class="meta-grid">
                  <div class="meta-item">
                    <span class="meta-label">应用服务</span>
                    <span v-if="serviceName" class="meta-value">
                      <i class="meta-service-icon el-icon-office-building"></i>
                      {{ serviceName }}
                    </span>
                    <span v-else class="meta-value is-empty">未关联服务</span>
                  </div>
                  <div class="meta-item">
                    <span class="meta-label">创建人</span>
                    <span v-if="infoForm.author" class="meta-value">
                      <span class="meta-avatar">{{ authorInitial }}</span>
                      {{ infoForm.author }}
                    </span>
                    <span v-else class="meta-value is-empty">未记录</span>
                  </div>
                  <div class="meta-item">
                    <span class="meta-label">创建时间</span>
                    <span class="meta-value">{{
                      infoForm.createTime | dateFormat
                    }}</span>
                  </div>
                  <div class="meta-item">
                    <span class="meta-label">最近修改</span>
                    <span class="meta-value">{{
                      infoForm.updateTime | dateFormat
                    }}</span>
                  </div>
                  <div class="meta-item meta-item--full">
                    <span class="meta-label">标签</span>
                    <span
                      v-if="dynamicTags && dynamicTags.length"
                      class="meta-value meta-tags"
                    >
                      <span
                        v-for="tag in dynamicTags"
                        :key="tag"
                        class="tag-chip"
                        >{{ tag }}</span
                      >
                    </span>
                    <span v-else class="meta-value is-empty">暂无标签</span>
                  </div>
                </div>

                <section class="info-section">
                  <div class="section-head">
                    <span class="section-title">用例描述</span>
                  </div>
                  <div
                    class="desc-box"
                    :class="{ 'is-empty': !infoForm.description }"
                  >
                    {{ infoForm.description || '暂无描述' }}
                  </div>
                </section>

                <section
                  v-if="infoForm.featureType == 1"
                  class="info-section"
                >
                  <div class="section-head">
                    <span class="section-title">步骤速览</span>
                    <span class="section-count">
                      {{ stepOverviewTotal }} 个执行点
                    </span>
                    <span class="section-hint"
                      >按用例编排的预置 / 执行 / 清理三个阶段汇总</span
                    >
                  </div>
                  <div v-if="stepOverviewLoading" class="ov-state">
                    <i class="el-icon-loading"></i>
                    <span>正在加载步骤速览…</span>
                  </div>
                  <div v-else class="ov-grid">
                    <div
                      v-for="stage in stageOverview"
                      :key="stage.value"
                      class="ov-stage"
                    >
                      <div class="ov-stage__head">
                        <span class="ov-stage__label">{{ stage.label }}</span>
                        <span class="ov-stage__count">{{
                          stage.points.length
                        }}</span>
                      </div>
                      <ol v-if="stage.points.length" class="ov-stage__list">
                        <li
                          v-for="point in stage.points"
                          :key="point.uid"
                          class="ov-point"
                          :class="[
                            ovMeta(point).cls,
                            {
                              'is-script': point.executeType === 6,
                              'is-flow': !!point.flow,
                            },
                          ]"
                        >
                          <div class="ov-point__head">
                            <span class="ov-point__icon">
                              <i :class="ovMeta(point).icon"></i>
                            </span>
                            <span class="ov-point__title" :title="point.title">
                              {{ point.title }}
                            </span>
                            <span class="ov-point__badge">
                              {{ ovMeta(point).label }}
                            </span>
                          </div>

                          <!-- 脚本步骤：语法高亮 + 行号，可展开查看完整代码 -->
                          <template v-if="point.executeType === 6">
                            <div class="ov-point__meta">
                              <span class="ov-tag ov-tag--cyan">
                                <i class="el-icon-document"></i>
                                JavaScript
                              </span>
                              <span class="ov-count">
                                {{
                                  point.script.lineCount
                                    ? point.script.lineCount + ' 行脚本'
                                    : '空脚本'
                                }}
                              </span>
                              <span
                                v-if="point.script.coverGlobal"
                                class="ov-chip"
                              >
                                覆盖全局变量
                              </span>
                            </div>
                            <template v-if="point.script.lineCount">
                              <div class="ov-code">
                                <div
                                  v-for="line in visibleScriptLines(point)"
                                  :key="line.no"
                                  class="ov-code__line"
                                >
                                  <span class="ov-code__no">{{ line.no }}</span>
                                  <code class="ov-code__text"><span v-for="(tk, tkIndex) in line.tokens" :key="tkIndex" :class="tk.cls">{{ tk.text }}</span></code>
                                </div>
                              </div>
                              <div class="ov-script__bar">
                                <button
                                  v-if="
                                    point.script.lineCount >
                                    point.script.previewCount
                                  "
                                  type="button"
                                  class="ov-text-btn"
                                  @click="toggleScript(point)"
                                >
                                  <i
                                    :class="
                                      isScriptExpanded(point)
                                        ? 'el-icon-arrow-up'
                                        : 'el-icon-arrow-down'
                                    "
                                  ></i>
                                  {{
                                    isScriptExpanded(point)
                                      ? '收起代码'
                                      : '展开全部 ' +
                                        point.script.lineCount +
                                        ' 行'
                                  }}
                                </button>
                                <span
                                  v-if="
                                    isScriptExpanded(point) &&
                                    point.script.truncated
                                  "
                                  class="ov-script__tip"
                                >
                                  代码较长，仅展示前 {{ point.script.hlLimit }} 行
                                </span>
                              </div>
                            </template>
                            <div v-else class="ov-empty-block">
                              <i class="el-icon-document"></i>
                              <span>脚本内容为空，可在用例编排中补充代码</span>
                            </div>
                          </template>

                          <!-- 流程 / 等待步骤：结构化展示控制参数与分支内步骤 -->
                          <template v-else-if="point.flow">
                            <div class="ov-flow" :class="'is-' + point.flow.kind">
                              <template v-if="point.flow.kind === 'loop'">
                                <div class="ov-flow__figure">
                                  <span class="ov-flow__cap">循环次数</span>
                                  <span class="ov-flow__num">{{
                                    point.flow.count
                                  }}</span>
                                  <span class="ov-flow__unit">次</span>
                                </div>
                                <div class="ov-flow__hint">
                                  {{ point.flow.hint }}
                                </div>
                              </template>
                              <template
                                v-else-if="point.flow.kind === 'condition'"
                              >
                                <div
                                  v-if="
                                    point.flow.condition.mode === 'structured'
                                  "
                                  class="ov-cond"
                                >
                                  <span
                                    class="ov-cond__key"
                                    :title="point.flow.condition.compareKey"
                                  >{{
                                    point.flow.condition.compareKey ||
                                      '未设置比较参数'
                                  }}</span>
                                  <span class="ov-cond__op">
                                    {{
                                      point.flow.condition.operatorText ||
                                        point.flow.condition.operator ||
                                        '未设置运算符'
                                    }}
                                  </span>
                                  <span
                                    v-if="point.flow.condition.propertyKey"
                                    class="ov-cond__prop"
                                    >属性 {{ point.flow.condition.propertyKey }}</span
                                  >
                                  <span
                                    v-if="
                                      point.flow.condition.operator !==
                                        'not_null' &&
                                        point.flow.condition.expectValue
                                    "
                                    class="ov-cond__val"
                                    :title="point.flow.condition.expectValue"
                                    >{{ point.flow.condition.expectValue }}</span
                                  >
                                </div>
                                <code
                                  v-else-if="
                                    point.flow.condition.mode === 'custom'
                                  "
                                  class="ov-cond ov-cond--custom"
                                  :title="point.flow.condition.expression"
                                  >{{ point.flow.condition.expression }}</code
                                >
                                <div
                                  v-else
                                  class="ov-cond ov-cond--empty"
                                >
                                  未设置条件
                                </div>
                                <div class="ov-flow__hint">
                                  {{ point.flow.hint }}
                                </div>
                              </template>
                              <template v-else-if="point.flow.kind === 'async'">
                                <div class="ov-flow__figure">
                                  <span class="ov-flow__cap">异步最长等待</span>
                                  <span class="ov-flow__num">{{
                                    point.flow.timeout
                                  }}</span>
                                  <span class="ov-flow__unit">秒</span>
                                </div>
                                <div class="ov-flow__hint">
                                  {{ point.flow.hint }}
                                </div>
                              </template>
                              <template v-else-if="point.flow.kind === 'wait'">
                                <div class="ov-flow__figure">
                                  <span class="ov-flow__cap">阻塞等待</span>
                                  <span class="ov-flow__num">{{
                                    point.flow.seconds
                                  }}</span>
                                  <span class="ov-flow__unit">秒</span>
                                </div>
                                <div class="ov-flow__hint">
                                  {{ point.flow.hint }}
                                </div>
                              </template>
                            </div>

                            <div
                              v-if="point.flow.kind !== 'wait'"
                              class="ov-branch-wrap"
                            >
                              <div class="ov-branch__head">
                                <span class="ov-branch__label">{{
                                  point.flow.branchLabel
                                }}</span>
                                <span class="ov-branch__count">
                                  {{ point.children.length }} 个步骤
                                </span>
                              </div>
                              <ol
                                v-if="point.children.length"
                                class="ov-branch"
                              >
                                <li
                                  v-for="(child, cIndex) in point.children"
                                  :key="child.uid"
                                  class="ov-branch__item"
                                  :class="ovMeta(child).cls"
                                >
                                  <div class="ov-branch__row">
                                    <span class="ov-branch__no">{{
                                      cIndex + 1
                                    }}</span>
                                    <span class="ov-branch__icon">
                                      <i :class="ovMeta(child).icon"></i>
                                    </span>
                                    <span
                                      class="ov-branch__title"
                                      :title="child.title"
                                    >
                                      {{ child.title }}
                                    </span>
                                    <span class="ov-branch__badge">
                                      {{ ovMeta(child).label }}
                                    </span>
                                  </div>

                                  <template v-if="child.executeType === 6">
                                    <div class="ov-branch__meta">
                                      <span>
                                        {{
                                          child.script.lineCount
                                            ? child.script.lineCount +
                                              ' 行脚本'
                                            : '空脚本'
                                        }}
                                      </span>
                                      <span
                                        v-if="child.script.coverGlobal"
                                        class="ov-chip ov-chip--xs"
                                      >
                                        覆盖全局变量
                                      </span>
                                      <button
                                        v-if="child.script.lineCount > 3"
                                        type="button"
                                        class="ov-text-btn ov-text-btn--xs"
                                        @click.stop="toggleScript(child)"
                                      >
                                        {{
                                          isScriptExpanded(child)
                                            ? '收起'
                                            : '查看代码'
                                        }}
                                      </button>
                                    </div>
                                    <div
                                      v-if="child.script.lineCount"
                                      class="ov-code ov-code--child"
                                    >
                                      <div
                                        v-for="line in visibleScriptLines(
                                          child,
                                          3
                                        )"
                                        :key="line.no"
                                        class="ov-code__line"
                                      >
                                        <span class="ov-code__no">{{
                                          line.no
                                        }}</span>
                                        <code class="ov-code__text"><span v-for="(tk, tkIndex) in line.tokens" :key="tkIndex" :class="tk.cls">{{ tk.text }}</span></code>
                                      </div>
                                    </div>
                                  </template>
                                  <template v-else-if="child.flow">
                                    <div class="ov-branch__summary">
                                      {{ child.flow.summary || child.summary }}
                                    </div>
                                  </template>
                                  <div
                                    v-else-if="child.summary"
                                    class="ov-branch__summary"
                                  >
                                    {{ child.summary }}
                                  </div>
                                </li>
                              </ol>
                              <div v-else class="ov-branch__empty">
                                分支内暂无步骤
                              </div>
                            </div>
                          </template>

                          <!-- 业务模版步骤：展示请求与参数摘要 -->
                          <template v-else>
                            <div v-if="point.template" class="ov-point__meta">
                              <span
                                v-if="point.template.method"
                                class="ov-tag ov-tag--mono"
                                :title="point.template.method"
                                >{{ point.template.method }}</span
                              >
                              <span
                                v-if="point.template.service"
                                class="ov-tag"
                                :title="point.service"
                                >{{ point.template.service }}</span
                              >
                              <span
                                v-if="point.template.paramsCount"
                                class="ov-count"
                              >
                                {{ point.template.paramsCount }} 个参数
                              </span>
                              <span
                                v-if="point.template.assertCount"
                                class="ov-count"
                              >
                                {{ point.template.assertCount }} 条断言
                              </span>
                              <span
                                v-if="point.template.variableCount"
                                class="ov-count"
                              >
                                {{ point.template.variableCount }} 个变量
                              </span>
                              <span
                                v-if="!hasTemplateDetail(point)"
                                class="ov-count"
                                >暂无参数与断言</span
                              >
                            </div>
                            <div
                              v-else-if="point.summary"
                              class="ov-point__summary"
                            >
                              {{ point.summary }}
                            </div>
                          </template>
                        </li>
                      </ol>
                      <div v-else class="ov-stage__empty">
                        <span>暂无{{ stage.label }}阶段执行点</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </el-tab-pane>
            <!-- 用例编写开始 -->
            <el-tab-pane
              label="用例编排"
              name="config"
              v-if="infoForm.featureType == 1"
            >
              <div class="config-pane">
                <FeatureConfig
                  ref="featureConfig"
                  :feature="selectFeatureId"
                  :service="serviceId"
                  :case="caseId"
                  :key="uuid"
                />
              </div>
            </el-tab-pane>
            <!-- 用例编写结束 -->
            <el-tab-pane
              label="执行历史"
              name="history"
              v-if="infoForm.featureType == 1"
            >
              <div class="history-pane">
                <history ref="historyComp" :feature="infoForm.featureId" />
              </div>
            </el-tab-pane>
          </el-tabs>
        </template>
        <div v-else class="detail-empty">
          <span class="detail-empty__icon">
            <i class="el-icon-document-add"></i>
          </span>
          <p class="detail-empty__title">尚未选择用例</p>
          <p class="detail-empty__desc">
            从左侧用例列表选择一条用例，或新建一条开始编写
          </p>
          <el-button
            type="primary"
            size="small"
            icon="el-icon-plus"
            @click="clickCommand('newItem')"
            >新增用例</el-button
          >
        </div>
      </data-card>
    </div>
    <!-- 用例 / 目录编辑弹窗 -->
    <el-dialog
      :title="featureTitle"
      :visible.sync="showFeatureDialog"
      class="feature-dialog"
      :width="isFolderForm ? '460px' : '560px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :destroy-on-close="true"
      @close="closeFeatureDialog"
    >
      <div class="dialog-context">
        <span class="dialog-context__label">所属测试集</span>
        <span class="dialog-context__value" :title="caseName">
          <i class="el-icon-collection"></i>
          {{ caseName || '-' }}
        </span>
        <span class="dialog-context__type">
          <i
            :class="
              isFolderForm ? 'el-icon-folder-opened' : 'el-icon-tickets'
            "
          ></i>
          {{ isFolderForm ? '目录' : '用例' }}
        </span>
      </div>
      <el-form
        :model="featureForm"
        :rules="featureRule"
        ref="featureForm"
        size="small"
        label-position="top"
        @submit.native.prevent
      >
        <div class="feature-form-grid">
          <div class="form-col">
            <el-form-item
              :label="isFolderForm ? '目录名称' : '用例名称'"
              prop="featureName"
            >
              <el-input
                v-model="featureForm.featureName"
                clearable
                :placeholder="
                  isFolderForm ? '例如：账户模块' : '例如：用户登录主流程'
                "
                @keyup.enter.native="submitFeatureForm('featureForm')"
              ></el-input>
              <p v-if="isFolderForm" class="field-hint">
                目录可用于按业务模块归类用例，支持拖拽调整层级与顺序
              </p>
            </el-form-item>

            <template v-if="!isFolderForm">
              <el-form-item label="用例描述" prop="description">
                <el-input
                  type="textarea"
                  :autosize="{ minRows: 3, maxRows: 6 }"
                  maxlength="256"
                  show-word-limit
                  v-model="featureForm.description"
                  placeholder="补充业务场景、前置条件等说明，便于团队理解用例目标"
                />
              </el-form-item>

              <el-form-item label="用例标签">
                <div class="tag-editor">
                  <span
                    v-for="(tag, index) in dynamicTags"
                    :key="index"
                    class="tag-chip tag-chip--closable"
                  >
                    {{ tag }}
                    <i
                      class="el-icon-close tag-chip__close"
                      @click="handleClose(tag)"
                    ></i>
                  </span>
                  <el-input
                    class="tag-editor__input"
                    v-if="inputVisible"
                    v-model="inputValue"
                    ref="saveTagInput"
                    size="small"
                    maxlength="20"
                    placeholder="输入标签后回车"
                    @keyup.enter.native="handleInputConfirm"
                    @blur="handleInputConfirm"
                  ></el-input>
                  <button
                    v-else
                    type="button"
                    class="tag-editor__add"
                    @click="showInput"
                  >
                    <i class="el-icon-plus"></i>
                    添加标签
                  </button>
                </div>
                <p class="field-hint">
                  用于按场景、优先级等维度标记用例，可添加多个
                </p>
              </el-form-item>
            </template>
          </div>

        </div>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button @click="cancelFeatureDialog">取消</el-button>
        <el-button
          type="primary"
          :loading="featureSubmitting"
          @click="submitFeatureForm('featureForm')"
          >{{ featureSubmitText }}</el-button
        >
      </div>
    </el-dialog>
    <!-- 用例添加结束 -->
    <!-- 全局环境变量开始 -->
    <el-dialog
      title="全局变量配置"
      class="feature-dialog global-var-dialog"
      :visible.sync="showDebugDialog"
      width="880px"
      :destroy-on-close="true"
    >
      <div class="dialog-context">
        <span class="dialog-context__label">所属测试集</span>
        <span class="dialog-context__value" :title="caseName">
          <i class="el-icon-collection"></i>
          {{ caseName || '-' }}
        </span>
        <span class="dialog-context__type">
          <i class="el-icon-collection-tag"></i>
          全局变量 {{ variableCount }} 个
        </span>
      </div>
      <div class="gv-tip">
        <i class="el-icon-info"></i>
        <span
          >全局环境变量：测试集是由多个用例组合在一起的集合，在当前集合内针对于不同的用例可能需要相同的配置信息(比如
          HTTP 请求的域名等信息)，针对相同的配置信息不用在每个用例里面声明，只需要在全局设置然后在每个用例里声明引用即可。</span
        >
      </div>
      <div class="gv-body">
        <el-table
          :data="configData"
          size="small"
          :row-class-name="configRowClass"
          :span-method="configSpanMethod"
          @row-click="handleConfigRowClick"
          @row-dblclick="(row) => startEditParam(row)"
        >
          <el-table-column prop="paramKey" label="参数名" width="190">
            <template slot-scope="scope">
              <button
                v-if="isConfigAddRow(scope.$index)"
                type="button"
                class="gv-add-btn"
                @click.stop="startEditParam(scope.row)"
              >
                <i class="el-icon-plus"></i>
                <span>新增变量</span>
              </button>
              <el-input
                v-else-if="scope.row.isEdit"
                v-model="scope.row.paramKey"
                size="mini"
                placeholder="参数名，如 domain"
              />
              <span v-else class="gv-key" :title="scope.row.paramKey">{{
                scope.row.paramKey || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="paramType" label="参数类型" width="140">
            <template slot-scope="scope">
              <el-select
                v-if="scope.row.isEdit"
                v-model="scope.row.paramType"
                size="mini"
                class="gv-select"
                placeholder="请选择参数类型"
              >
                <el-option
                  v-for="item in paramTypeList"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                >
                </el-option>
              </el-select>
              <span v-else class="gv-type-chip">{{ scope.row.paramType }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="value" label="参数值" min-width="200">
            <template slot-scope="scope">
              <el-input
                v-if="scope.row.isEdit"
                v-model="scope.row.value"
                size="mini"
                placeholder="参数值"
              />
              <span
                v-else
                class="gv-value"
                :class="{ 'is-empty': !scope.row.value }"
                :title="scope.row.value"
                >{{ scope.row.value || '-' }}</span
              >
            </template>
          </el-table-column>
          <el-table-column prop="description" label="描述" min-width="180">
            <template slot-scope="scope">
              <el-input
                v-if="scope.row.isEdit"
                v-model="scope.row.description"
                size="mini"
                placeholder="用途说明（可选）"
              />
              <span
                v-else
                class="gv-desc"
                :class="{ 'is-empty': !scope.row.description }"
                :title="scope.row.description"
                >{{ scope.row.description || '-' }}</span
              >
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120">
            <template slot-scope="scope">
              <div v-if="scope.row.isEdit" class="gv-ops">
                <el-button type="text" size="mini" @click="handleSave(scope.row)"
                  >保存</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  @click="cancelEditParam(scope.row)"
                  >取消</el-button
                >
              </div>
              <div v-else-if="!isConfigAddRow(scope.$index)" class="gv-ops">
                <el-button
                  type="text"
                  size="mini"
                  @click="startEditParam(scope.row)"
                  >编辑</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  class="danger-link"
                  @click="handleDelete(scope.row)"
                  >删除</el-button
                >
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>
    <!-- 全局环境变量结束 -->
    <!-- 开始编辑测试集 -->
    <el-dialog title="编辑测试集" :visible.sync="showCaseDialog" width="60%">
      <el-form
        :model="caseDetail"
        ref="caseForm"
        size="mini"
        :rules="caseRule"
        label-width="120px"
      >
        <el-form-item label="测试集名称" prop="testCaseName">
          <el-input
            v-model="caseDetail.testCaseName"
            placeholder="请输入测试集名称"
          />
        </el-form-item>
        <el-form-item label="测试集描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 4, maxRows: 10 }"
            v-model="caseDetail.description"
            placeholder="请输入测试描述"
          ></el-input>
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button size="mini" @click="showCaseDialog = !showCaseDialog"
          >取 消</el-button
        >
        <el-button size="mini" type="primary" @click="submitCase('caseForm')"
          >确 定</el-button
        >
      </span>
    </el-dialog>
    <!-- 编辑测试集结束 -->
    <!-- 查看批量执行历史开始 -->
    <el-dialog
      :visible.sync="batchHistoryVisiable"
      width="60%"
      title="批量执行任务"
    >
      <el-table :data="taskRecordList" :height="$tableHeight" size="mini">
        <el-table-column label="执行名称" prop="taskName"></el-table-column>
        <el-table-column label="执行状态" prop="status">
          <template slot-scope="scope">
            <el-tag :type="scope.row.status | statusFormat">{{
              scope.row.status | statusName
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="执行时间">
          <template slot-scope="scope">
            {{ scope.row.createTime | dateFormat }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template slot-scope="scope">
            <el-button
              @click="queryFeatureHistoryies(scope.row)"
              type="text"
              size="small"
              icon="el-icon-view"
              >查看详情</el-button
            >
            <el-button
              @click="deleteRecord(scope.row)"
              type="text"
              size="small"
              icon="el-icon-delete"
              >删除</el-button
            >
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        hide-on-single-page
        @size-change="handleRecordSizeChange"
        @current-change="handleRecordPageChange"
        :current-page.sync="recordPage"
        :page-sizes="[10, 20, 50, 100]"
        :page-size="recordSize"
        layout="sizes, prev, pager, next"
        :total="recordTotal"
      >
      </el-pagination>
    </el-dialog>
    <!-- 查看批量执行历史结束 -->
    <!-- 查询任务的用例历史开始 -->
    <el-dialog :visible.sync="historyVisiable" title="用例执行历史">
      <history :task="selectRecordId" />
    </el-dialog>
    <!-- 查询任务的用例历史结束 -->
  </div>
</template>
<script>
import history from './history.vue'
import FeatureConfig from './comp/feature-config.vue'
import DataCard from '../../components/data-card.vue'
import featureApi from '../../http/Feature'
import serviceApi from '../../http/Service'
import taskApi from '../../http/Task'
import testCaseApi from '../../http/TestCase'
import { resetAuthRedirect } from '../../lib/http'
import { getNodeMeta } from './comp/canvas/node-meta'

const WAIT_INVOKER_SERVICE =
  'com.zj.client.handler.feature.ability.wait.WaitInvoker'

export default {
  components: {
    history,
    FeatureConfig,
    DataCard,
  },
  watch: {
    filterText(val) {
      this.$refs.tree.filter(val)
    },
  },
  computed: {
    caseCount() {
      let count = 0
      const walk = (nodes) => {
        if (!nodes) {
          return
        }
        nodes.forEach((node) => {
          if (node.featureType == 1) {
            count++
          }
          if (node.children && node.children.length) {
            walk(node.children)
          }
        })
      }
      walk(this.caseFeatures)
      return count
    },
    authorInitial() {
      let author = String((this.infoForm && this.infoForm.author) || '')
      return author.trim().charAt(0).toUpperCase()
    },
    variableCount() {
      return this.configData.filter((item) => item && item.paramKey).length
    },
    stepOverviewTotal() {
      return this.stepOverviewPoints.length
    },
    stageOverview() {
      const stages = [
        { value: 1, label: '预置' },
        { value: 2, label: '执行' },
        { value: 3, label: '清理' },
      ]
      return stages.map((stage) =>
        Object.assign({}, stage, {
          points: this.stepOverviewPoints
            .filter((point) => point.testStage === stage.value)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        })
      )
    },
    isFolderForm() {
      if (this.isEditFeature) {
        return this.featureForm.featureType == 2
      }
      return this.createData.type == 2
    },
    featureSubmitText() {
      if (this.isFolderForm) {
        return this.isEditFeature ? '保存目录' : '创建目录'
      }
      return this.isEditFeature ? '保存用例' : '创建用例'
    },
    isFeatureDialogDirty() {
      if (!this.showFeatureDialog) {
        return false
      }
      if (!this.featureFormSnapshot) {
        return true
      }
      let current = JSON.stringify({
        featureForm: this.featureForm,
        dynamicTags: this.dynamicTags,
        inputValue: this.inputValue,
      })
      return current != this.featureFormSnapshot
    },
    isCaseDialogDirty() {
      if (!this.showCaseDialog) {
        return false
      }
      if (!this.caseDetailSnapshot) {
        return true
      }
      return JSON.stringify(this.caseDetail) != this.caseDetailSnapshot
    },
    isGlobalConfigDirty() {
      if (!this.showDebugDialog || !this.configSnapshot) {
        return false
      }
      return JSON.stringify(this.configData) != this.configSnapshot
    },
  },
  data() {
    return {
      recordTotal: 0,
      recordSize: 10,
      recordPage: 1,
      showCaseDialog: false,
      caseDetail: {},
      infoForm: null,
      activeName: 'desc',
      filterText: '',
      caseFeatures: [],
      showDebugDialog: false,
      detailFullscreen: false,
      serviceId: '',
      serviceName: '',
      showFeatureDialog: false,
      featureForm: {},
      featureSubmitting: false,
      isEditFeature: false,
      featureTitle: '',
      caseId: '',
      stepOverviewPoints: [],
      stepOverviewLoading: false,
      stepOverviewSeq: 0,
      overviewUidSeq: 0,
      expandedScripts: {},
      configData: [],
      paramTypeList: [
        { label: 'String', value: 'String' },
        { label: 'Integer', value: 'Integer' },
        { label: 'Long', value: 'Long' },
        { label: 'Float', value: 'Float' },
        { label: 'Double', value: 'Double' },
        { label: 'Boolean', value: 'Boolean' },
        { label: 'Map', value: 'Map' },
        { label: 'Array', value: 'Array' },
        { label: 'Object', value: 'Object' },
      ],
      uuid: 0,
      dynamicTags: [],
      inputVisible: false,
      inputValue: '',
      createData: {},
      caseName: '',
      selectFeatureId: '',
      featureRule: {
        featureName: [
          { required: true, message: '请输入名称', trigger: 'blur' },
        ],
        description: [
          { max: 256, message: '用例描述最多256个字符', trigger: 'blur' },
        ],
      },
      expendList: [],
      caseRule: {
        testCaseName: [
          { required: true, message: '请输入测试集名称', trigger: 'blur' },
        ],
        description: [
          { required: true, message: '请输入详细描述', trigger: 'blur' },
        ],
      },
      batchHistoryVisiable: false,
      taskRecordList: [],
      historyVisiable: false,
      selectRecordId: '',
      featureFormSnapshot: '',
      caseDetailSnapshot: '',
      configSnapshot: '',
      pageDraftRestored: false,
      pendingDetailTab: '',
    }
  },
  methods: {
    hasUnsavedChanges() {
      let featureConfig = this.$refs.featureConfig
      if (featureConfig && featureConfig.hasUnsavedChanges()) {
        return true
      }
      return (
        this.isFeatureDialogDirty ||
        this.isCaseDialogDirty ||
        this.isGlobalConfigDirty
      )
    },
    getPageDraftKey() {
      return `windy:feature-page-draft:${this.caseId}`
    },
    saveDraft() {
      let hasDraftContent = false
      let saveFailed = false
      let featureConfig = this.$refs.featureConfig
      if (featureConfig && featureConfig.hasUnsavedChanges()) {
        hasDraftContent = true
        if (!featureConfig.saveDraft()) {
          saveFailed = true
        }
      }

      let draft = {}
      if (this.isFeatureDialogDirty) {
        hasDraftContent = true
        draft.featureDialog = {
          featureForm: this.featureForm,
          dynamicTags: this.dynamicTags,
          inputVisible: this.inputVisible,
          inputValue: this.inputValue,
          createData: this.createData,
          isEditFeature: this.isEditFeature,
          featureTitle: this.featureTitle,
        }
      }
      if (this.isCaseDialogDirty) {
        hasDraftContent = true
        draft.caseDialog = this.caseDetail
      }
      if (this.isGlobalConfigDirty) {
        hasDraftContent = true
        draft.globalConfig = this.configData
      }

      if (hasDraftContent) {
        if (this.selectFeatureId) {
          draft.featureId = this.selectFeatureId
        }
        try {
          sessionStorage.setItem(this.getPageDraftKey(), JSON.stringify(draft))
        } catch (e) {
          saveFailed = true
        }
      }
      return hasDraftContent && !saveFailed
    },
    restorePageDraft() {
      if (this.pageDraftRestored) {
        return
      }
      this.pageDraftRestored = true

      let draft = null
      try {
        let draftString = sessionStorage.getItem(this.getPageDraftKey())
        draft = draftString ? JSON.parse(draftString) : null
      } catch (e) {
        draft = null
      }

      if (!draft) {
        return
      }
      if (
        draft.featureId &&
        this.$route.query.featureId &&
        draft.featureId != this.$route.query.featureId
      ) {
        sessionStorage.removeItem(this.getPageDraftKey())
        return
      }

      if (draft.featureId && this.selectFeatureId != draft.featureId) {
        let feature = this.findFeatureById(this.caseFeatures, draft.featureId)
        if (feature) {
          this.selectFeature(feature, false)
        }
      }
      if (draft.featureId && !this.$route.query.featureId) {
        this.$router.replace({
          query: {
            ...this.$route.query,
            featureId: draft.featureId,
          },
        })
      }

      if (draft.featureDialog) {
        this.featureForm = draft.featureDialog.featureForm || {}
        this.dynamicTags = draft.featureDialog.dynamicTags || []
        this.inputVisible = !!draft.featureDialog.inputVisible
        this.inputValue = draft.featureDialog.inputValue || ''
        this.createData = draft.featureDialog.createData || {}
        this.isEditFeature = !!draft.featureDialog.isEditFeature
        this.featureTitle =
          draft.featureDialog.featureTitle || '修改用例'
        this.featureFormSnapshot = '{}'
        this.showFeatureDialog = true
      }
      if (draft.caseDialog) {
        this.caseDetail = draft.caseDialog
        this.caseDetailSnapshot = '{}'
        this.showCaseDialog = true
      }
      if (draft.globalConfig) {
        this.configData = draft.globalConfig
        this.configSnapshot = '{}'
        this.showDebugDialog = true
      }
      sessionStorage.removeItem(this.getPageDraftKey())
    },
    updateFeatureFormSnapshot() {
      this.featureFormSnapshot = JSON.stringify({
        featureForm: this.featureForm,
        dynamicTags: this.dynamicTags,
        inputValue: this.inputValue,
      })
    },
    handleBeforeUnload(event) {
      if (!this.hasUnsavedChanges()) {
        return
      }
      event.preventDefault()
      event.returnValue =
        '当前用例存在未保存的修改，确定要刷新或离开吗？'
      return event.returnValue
    },
    findFeatureById(list, featureId) {
      if (!Array.isArray(list)) {
        return null
      }
      for (let item of list) {
        if (item.featureId == featureId) {
          return item
        }
        if (Array.isArray(item.children) && item.children.length > 0) {
          let result = this.findFeatureById(item.children, featureId)
          if (result) {
            return result
          }
        }
      }
      return null
    },
    handleRecordSizeChange(size) {
      this.recordSize = size
      this.getCaseBatchHistories()
    },
    handleRecordPageChange(page) {
      this.recordPage = page
      this.getCaseBatchHistories()
    },
    deleteRecord(row) {
      taskApi.deleteTaskRecord(row.recordId).then((res) => {
        if (res.data) {
          this.$notify.success('删除记录成功')
          this.getCaseBatchHistories()
        } else {
          this.$notify.error('删除记录失败')
        }
      })
    },
    queryFeatureHistoryies(row) {
      this.historyVisiable = true
      this.selectRecordId = row.recordId
    },
    showBatchHistory() {
      this.batchHistoryVisiable = true
      this.getCaseBatchHistories()
    },
    getCaseBatchHistories() {
      taskApi
        .getTriggerTaskRecords(this.caseId, this.recordPage, this.recordSize)
        .then((res) => {
          this.taskRecordList = res.data.data
          this.recordTotal = res.data.total
        })
    },
    submitCase(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }
        testCaseApi.updateTestCase(this.caseDetail).then((res) => {
          if (res.data) {
            this.$notify.success('修改测试集成功')
            this.getCaseDetail()
            this.showCaseDialog = false
            this.caseDetailSnapshot = ''
            return
          }
          this.$notify.error('修改测试集失败')
        })
      })
    },
    startEditCase() {
      this.caseDetail = JSON.parse(JSON.stringify(this.caseDetail))
      this.caseDetailSnapshot = JSON.stringify(this.caseDetail)
      this.showCaseDialog = true
    },
    allowDrop(draggingNode, dropEndNode, type) {
      if (type === 'inner' && dropEndNode.data.featureType == 1) {
        return false
      } else {
        return true
      }
    },
    dragNodeEvent(node, endNode, position) {
      if (position == 'inner' && endNode.data.featureType != 1) {
        node.data.parentId = endNode.data.featureId
      }
      if (position != 'inner' && node.data.parentId != endNode.data.parentId) {
        node.data.parentId = endNode.data.parentId
      }
      let array = []
      this.loadItemFromTree(this.caseFeatures, array)

      let index = 0
      array.forEach((e) => {
        e.sortOrder = index
        index++
      })
      featureApi.batchUpdateFeatures({ featureOrders: array }).then((res) => {
        if (res) {
          this.$notify({
            title: '成功',
            dangerouslyUseHTMLString: true,
            message: `用例<strong>[${node.data.featureName}]</strong>排序成功`,
            type: 'success',
          })
        } else {
          this.$notify({
            title: '失败',
            dangerouslyUseHTMLString: true,
            message: `用例<strong>[${node.data.featureName}]</strong>排序失败`,
            type: 'error',
          })
        }
      })
    },
    loadItemFromTree(list, array) {
      if (!Array.isArray(list)) {
        return
      }
      list.forEach((e) => {
        array.push(e)
        if (Array.isArray(e.children)) {
          this.loadItemFromTree(e.children, array)
        }
      })
    },
    clickCommand(command, data) {
      if (command == 'open') {
        featureApi
          .updateFeature({
            featureId: data.featureId,
            parentId: data.parentId,
            status: 1,
          })
          .then((res) => {
            if (res.data) {
              this.$notify({
                title: '成功',
                message: '用例开启成功!',
                type: 'success',
              })
              this.expendList = [data.featureId]
              this.requestCaseFeatures(this.caseId)
            } else {
              this.$notify({
                title: '失败',
                message: '用例开启失败',
                type: 'danger',
              })
            }
          })
      }
      if (command == 'disable') {
        featureApi
          .updateFeature({
            featureId: data.featureId,
            parentId: data.parentId,
            status: 2,
          })
          .then((res) => {
            if (res.data) {
              this.$notify({
                title: '成功',
                message: '用例禁用成功!',
                type: 'success',
              })
              this.expendList = [data.featureId]
              this.requestCaseFeatures(this.caseId)
            } else {
              this.$notify({
                title: '失败',
                message: '用例禁用失败',
                type: 'danger',
              })
            }
          })
      }
      if (command == 'newItem') {
        this.startAddFeature()
        this.createData.type = 1
        if (data) {
          this.createData.parentId = data.featureId
        }
      }

      if (command == 'newFolder') {
        this.startAddFeature()
        this.createData.type = 2
        this.featureTitle = '添加目录'
        if (data) {
          this.createData.parentId = data.featureId
        }
      }

      if (command == 'deleteItems') {
        let featureIds = this.$refs.tree.getCheckedKeys()
        featureApi.batchDeleteFeature({ features: featureIds }).then(() => {
          this.requestCaseFeatures(this.caseId)
          this.uuid = this.$utils.randomString(20)
        })
      }
      if (command == 'delete') {
        featureApi
          .deleteFeature(data.featureId)
          .then(() => {
            this.$notify.success('删除用例成功')
            this.expendList = []
            this.requestCaseFeatures(this.caseId)
            this.uuid = this.$utils.randomString(20)
          })
          .catch((e) => {
            this.$notify.error(e.response.data.message)
          })
      }
      if (command == 'copyFeature') {
        let featureIds = []
        if (data.featureType == 2) {
          let checkedFeatures = this.$refs.tree.getCheckedKeys()
          if (checkedFeatures.length < 1) {
            this.$notify({
              title: '未选中用例',
              dangerouslyUseHTMLString: true,
              message: `请先选择用例，才可复制`,
              type: 'error',
            })
            return
          }
          data.children.forEach((e) => {
            let index = checkedFeatures.indexOf(e.featureId)
            if (index != -1 && e.featureType == 1) {
              featureIds.push(e.featureId)
            }
          })
        } else {
          featureIds.push(data.featureId)
        }
        localStorage.setItem(
          'copyFeature',
          JSON.stringify({
            featureIds: featureIds,
            featureType: data.featureType,
          })
        )
        this.$notify({
          title: '成功',
          dangerouslyUseHTMLString: true,
          message: `执行点<strong>[${data.featureName}]</strong>已复制`,
          type: 'success',
        })
      }
      if (command == 'pasteFeature') {
        let copyString = localStorage.getItem('copyFeature')
        if (copyString == null || copyString == '' || copyString == undefined) {
          this.$notify({
            title: '粘贴失败',
            dangerouslyUseHTMLString: true,
            message: `粘贴用例为空，请复制之后重新尝试`,
            type: 'warning',
          })
          return
        }
        let item = JSON.parse(copyString)
        item.targetFeature = data.featureId
        featureApi.pasteFeature(item).then((res) => {
          if (res.data) {
            this.expendList = [data.featureId]
            localStorage.removeItem('copyItem')
            this.requestCaseFeatures(this.caseId)
          }
        })
      }
    },
    handleClose(tag) {
      this.dynamicTags.splice(this.dynamicTags.indexOf(tag), 1)
    },
    showInput() {
      this.inputVisible = true
      this.$nextTick(() => {
        this.$refs.saveTagInput.$refs.input.focus()
      })
    },
    handleInputConfirm() {
      let inputValue = this.inputValue
      if (inputValue) {
        this.dynamicTags.push(inputValue)
      }
      this.inputVisible = false
      this.inputValue = ''
    },
    getTestCaseConfigs() {
      this.configData = []
      return testCaseApi.getTestCaseConfigs(this.caseId).then((res) => {
        let array = Array.isArray(res.data) ? res.data : []
        array.forEach((e) => {
          if (e && e.paramType == 'List') {
            e.paramType = 'Array'
          }
        })
        array.push({ paramType: 'String' })
        this.configData = array
        this.configSnapshot = JSON.stringify(this.configData)
        let contextKeys = []
        array.forEach((e) => {
          if (e && e.paramKey) {
            contextKeys.push(e.paramKey)
          }
        })
        this.$store.commit('UPDATE_CASE_CONTEXT', {
          key: this.caseId,
          value: contextKeys,
        })
      })
    },
    isSentinelRow(row) {
      if (!row || !this.configData.length) {
        return false
      }
      return (
        row === this.configData[this.configData.length - 1] && !row.configId
      )
    },
    isConfigAddRow(index) {
      const row = this.configData[index]
      return !!row && this.isSentinelRow(row) && !row.isEdit
    },
    configRowClass({ row }) {
      return this.isSentinelRow(row) && !row.isEdit ? 'is-add-row' : ''
    },
    configSpanMethod({ rowIndex, columnIndex }) {
      if (this.isConfigAddRow(rowIndex)) {
        return columnIndex === 0 ? [1, 5] : [0, 0]
      }
      return [1, 1]
    },
    handleConfigRowClick(row) {
      if (this.isSentinelRow(row) && !row.isEdit) {
        this.startEditParam(row)
      }
    },
    startEditParam(row) {
      if (!row || row.isEdit) {
        return
      }
      row._original = JSON.stringify(row)
      this.$set(row, 'isEdit', true)
    },
    cancelEditParam(row) {
      if (row._original) {
        Object.assign(row, JSON.parse(row._original))
      }
      delete row._original
      this.$set(row, 'isEdit', false)
    },
    handleSave(row) {
      const paramKey = (row.paramKey || '').trim()
      if (!paramKey) {
        this.$message.warning('请输入参数名')
        return
      }
      if (!row.paramType) {
        this.$message.warning('请选择参数类型')
        return
      }
      const duplicate = this.configData.some(
        (item) =>
          item !== row &&
          item.configId &&
          (item.paramKey || '').trim() === paramKey
      )
      if (duplicate) {
        this.$message.warning('参数名已存在')
        return
      }
      row.paramKey = paramKey
      delete row._original
      if (row.configId) {
        testCaseApi.updateConfig(row).then(() => {
          this.$notify.success('修改配置成功')
          this.getTestCaseConfigs()
        })
        return
      }

      row.unionId = this.caseId
      testCaseApi.addConfigs([row]).then(() => {
        this.$notify.success('添加配置成功')
        this.getTestCaseConfigs()
      })
    },
    handleDelete(row) {
      this.$confirm(`确认删除变量「${row.paramKey || ''}」？`, '提示', {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
      })
        .then(() => {
          testCaseApi.deleteConfig(row.configId).then(() => {
            this.$notify.success('删除配置成功')
            this.getTestCaseConfigs()
          })
        })
        .catch(() => {})
    },
    loadStepOverview(featureId) {
      const seq = ++this.stepOverviewSeq
      this.stepOverviewPoints = []
      this.expandedScripts = {}
      if (!featureId) {
        this.stepOverviewLoading = false
        return
      }
      this.stepOverviewLoading = true
      featureApi
        .getExecutePoints(featureId)
        .then((res) => {
          if (seq !== this.stepOverviewSeq) {
            return
          }
          const list = Array.isArray(res && res.data) ? res.data : []
          this.stepOverviewPoints = list.map((item) =>
            this.normalizeOverviewPoint(item)
          )
        })
        .catch(() => {
          if (seq !== this.stepOverviewSeq) {
            return
          }
          this.stepOverviewPoints = []
        })
        .then(() => {
          if (seq !== this.stepOverviewSeq) {
            return
          }
          this.stepOverviewLoading = false
        })
    },
    normalizeOverviewPoint(item) {
      const unit = (item && item.executorUnit) || {}
      const executeType = Number(item && item.executeType) || 1
      const compareDefine = Array.isArray(item && item.compareDefine)
        ? item.compareDefine
        : Array.isArray(item && item.compareDefines)
          ? item.compareDefines
          : []
      const variableDefine = Array.isArray(item && item.variableDefine)
        ? item.variableDefine
        : Array.isArray(item && item.variableDefines)
          ? item.variableDefines
          : []
      this.overviewUidSeq += 1
      const point = {
        uid: 'ov-' + this.overviewUidSeq,
        pointId: item && item.pointId,
        testStage: Number(item && item.testStage),
        sortOrder: Number(item && item.sortOrder) || 0,
        executeType,
        title:
          (item && item.description) ||
          unit.description ||
          unit.name ||
          '未命名执行点',
        name: unit.name || '',
        method:
          unit.method === undefined || unit.method === null ? '' : unit.method,
        service:
          unit.service === undefined || unit.service === null
            ? ''
            : unit.service,
        params: Array.isArray(unit.params) ? unit.params : [],
        compareDefine,
        variableDefine,
        children: (Array.isArray(unit.executePoints)
          ? unit.executePoints
          : []
        ).map((child) => this.normalizeOverviewPoint(child)),
      }
      if (executeType === 6) {
        point.script = this.buildScriptInfo(point.service, point.method)
        point.summary = ''
      } else if (this.isFlowPoint(point) || this.isWaitPoint(point)) {
        point.flow = this.buildFlowInfo(point)
        point.summary = point.flow
          ? point.flow.summary
          : this.buildTemplateSummary(point)
      } else {
        point.template = this.buildTemplateDetail(point)
        point.summary = this.buildTemplateSummary(point)
      }
      return point
    },
    isFlowPoint(point) {
      const type = Number(point && point.executeType)
      return type === 2 || type === 3 || type === 7
    },
    isWaitPoint(point) {
      if (!point) {
        return false
      }
      return (
        point.method === 'waitTimeout' ||
        point.name === '等待执行' ||
        point.service === WAIT_INVOKER_SERVICE
      )
    },
    pointText(value) {
      if (value === undefined || value === null) {
        return ''
      }
      return String(value).trim()
    },
    buildScriptInfo(service, method) {
      const source = service === undefined || service === null ? '' : String(service)
      const normalized = source.replace(/\r\n?/g, '\n')
      const rawLines = normalized === '' ? [] : normalized.split('\n')
      const hlLimit = 120
      const previewCount = 6
      let coverGlobal = false
      if (method) {
        try {
          const parsed = typeof method === 'string' ? JSON.parse(method) : method
          coverGlobal = !!(parsed && parsed.global)
        } catch (e) {
          coverGlobal = false
        }
      }
      return {
        lineCount: rawLines.length,
        lines: rawLines.slice(0, hlLimit).map((line, index) => ({
          no: index + 1,
          tokens: this.highlightJsText(line),
        })),
        previewCount,
        hlLimit,
        truncated: rawLines.length > hlLimit,
        coverGlobal,
      }
    },
    highlightJsText(text) {
      const source = text === undefined || text === null ? '' : String(text)
      const pattern = /(\/\/.*$|\/\*.*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|try|catch|finally|throw|new|typeof|instanceof|in|of|undefined|null|true|false|this|async|await|delete|void)\b|\b\d+(?:\.\d+)?\b)/g
      const tokens = []
      let lastIndex = 0
      let match
      while ((match = pattern.exec(source)) !== null) {
        if (match.index > lastIndex) {
          tokens.push({ text: source.slice(lastIndex, match.index), cls: '' })
        }
        const token = match[0]
        let cls = 'is-keyword'
        if (token.indexOf('//') === 0 || token.indexOf('/*') === 0) {
          cls = 'is-comment'
        } else if (
          token.charAt(0) === '"' ||
          token.charAt(0) === "'" ||
          token.charAt(0) === '`'
        ) {
          cls = 'is-string'
        } else if (/^\d/.test(token)) {
          cls = 'is-number'
        }
        tokens.push({ text: token, cls })
        lastIndex = match.index + token.length
      }
      if (lastIndex < source.length) {
        tokens.push({ text: source.slice(lastIndex), cls: '' })
      }
      if (!tokens.length) {
        tokens.push({ text: ' ', cls: '' })
      }
      return tokens
    },
    scriptKey(point) {
      return (point && (point.uid || point.pointId || point.title)) || 'point'
    },
    isScriptExpanded(point) {
      return !!this.expandedScripts[this.scriptKey(point)]
    },
    toggleScript(point) {
      const key = this.scriptKey(point)
      this.$set(this.expandedScripts, key, !this.expandedScripts[key])
    },
    visibleScriptLines(point, collapsedCount) {
      if (!point || !point.script || !Array.isArray(point.script.lines)) {
        return []
      }
      const script = point.script
      const limit = this.isScriptExpanded(point)
        ? script.hlLimit
        : collapsedCount || script.previewCount
      return script.lines.slice(0, limit)
    },
    buildFlowInfo(point) {
      if (!point) {
        return null
      }
      if (this.isWaitPoint(point)) {
        const seconds = this.waitTimeoutOf(point)
        return {
          kind: 'wait',
          seconds,
          summary: '阻塞等待 ' + seconds + ' 秒',
          hint: '阻塞当前用例，等待结束后自动继续下一个执行点',
          branchLabel: '',
        }
      }
      const type = Number(point.executeType)
      if (type === 2) {
        const count = this.pointText(point.method) || '-'
        return {
          kind: 'loop',
          count,
          summary: '循环 ' + count + ' 次',
          hint: '按次数重复执行分支内步骤，每轮注入 $index（从 0 开始）',
          branchLabel: '循环体',
        }
      }
      if (type === 3) {
        const condition = this.parseFlowCondition(point)
        let summary = '条件'
        if (condition.mode === 'structured' && condition.summaryText) {
          summary = '条件：' + condition.summaryText
        } else if (condition.mode === 'custom' && condition.expression) {
          summary = '条件：' + condition.expression
        }
        return {
          kind: 'condition',
          condition,
          summary,
          hint: '满足条件时执行分支内步骤，不满足则跳过分支',
          branchLabel: '条件分支',
        }
      }
      if (type === 7) {
        const timeout = this.pointText(point.method) || '-'
        return {
          kind: 'async',
          timeout,
          summary: timeout === '-' ? '异步执行' : '最长等待 ' + timeout + ' 秒',
          hint: '分支提交到独立线程执行，不阻塞主流程',
          branchLabel: '异步分支',
        }
      }
      return null
    },
    parseFlowCondition(point) {
      const serviceText = this.pointText(point && point.service)
      const methodText = this.pointText(point && point.method)
      if (!serviceText) {
        if (methodText) {
          return {
            mode: 'custom',
            expression: methodText,
            summaryText: methodText,
          }
        }
        return { mode: 'empty', summaryText: '' }
      }
      let parsed = null
      try {
        parsed = JSON.parse(serviceText)
      } catch (e) {
        parsed = null
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          mode: 'custom',
          expression: serviceText || methodText,
          summaryText: serviceText || methodText,
        }
      }
      const compareKey = parsed.compareKey || ''
      const operator = parsed.operator || ''
      const operatorText = this.operatorLabel(operator)
      let propertyKey = parsed.propertyKey || ''
      let expectValue = this.pointText(parsed.expectValue)
      if (expectValue) {
        const match = expectValue.match(/^\{(.*?)\}([\s\S]*)$/)
        if (match) {
          if (!propertyKey) {
            propertyKey = match[1]
          }
          expectValue = match[2]
        }
      }
      const parts = []
      if (compareKey) {
        parts.push(compareKey)
      }
      if (operatorText || operator) {
        parts.push(operatorText || operator)
      }
      if (propertyKey) {
        parts.push('属性 ' + propertyKey)
      }
      if (operator !== 'not_null' && expectValue) {
        parts.push('期望 ' + expectValue)
      }
      return {
        mode: 'structured',
        compareKey,
        operator,
        operatorText,
        propertyKey,
        expectValue,
        summaryText: parts.join(' '),
      }
    },
    operatorLabel(operator) {
      const map = {
        equal: '等于',
        not_equal: '不等于',
        not_null: '不为空',
        array_item_match: '数组包含',
        none_item_match: '数组不包含',
        enum_match: '枚举匹配',
        json_equal: 'JSON 相等',
        json_list_equal: 'JSON 列表相等',
        '>': '大于',
        '>=': '大于等于',
        '<': '小于',
        '<=': '小于等于',
        '=': '等于',
      }
      return map[operator] || ''
    },
    buildTemplateDetail(point) {
      const params = Array.isArray(point && point.params) ? point.params : []
      const compares = Array.isArray(point && point.compareDefine)
        ? point.compareDefine
        : []
      const variables = Array.isArray(point && point.variableDefine)
        ? point.variableDefine
        : []
      return {
        method: this.pointText(point && point.method),
        service: this.shortServiceName(point && point.service),
        paramsCount: params.length,
        assertCount: compares.filter(
          (item) =>
            item &&
            (item.compareKey ||
              item.operator ||
              item.expectValue ||
              item.propertyKey)
        ).length,
        variableCount: variables.filter(
          (item) => item && (item.variableKey || item.variableValue)
        ).length,
      }
    },
    hasTemplateDetail(point) {
      const detail = point && point.template
      return !!(
        detail &&
        (detail.method ||
          detail.service ||
          detail.paramsCount ||
          detail.assertCount ||
          detail.variableCount)
      )
    },
    buildTemplateSummary(point) {
      if (this.isWaitPoint(point)) {
        return '阻塞等待 ' + this.waitTimeoutOf(point) + ' 秒'
      }
      const detail = (point && point.template) || this.buildTemplateDetail(point)
      const parts = []
      if (detail.method) {
        parts.push(detail.method)
      }
      if (detail.service) {
        parts.push(detail.service)
      }
      if (detail.paramsCount) {
        parts.push(detail.paramsCount + ' 个参数')
      }
      if (detail.assertCount) {
        parts.push(detail.assertCount + ' 条断言')
      }
      if (detail.variableCount) {
        parts.push(detail.variableCount + ' 个变量')
      }
      return parts.length ? parts.join(' · ') : '暂无参数与断言'
    },
    waitTimeoutOf(point) {
      const params = Array.isArray(point && point.params) ? point.params : []
      const target = params.find(
        (item) => item && (item.paramKey || item.key) === 'timeout'
      )
      const value = target ? target.value : ''
      return this.pointText(value) || '-'
    },
    shortServiceName(service) {
      const text = this.pointText(service)
      if (!text) {
        return ''
      }
      const index = text.lastIndexOf('.')
      return index >= 0 ? text.slice(index + 1) : text
    },
    ovMeta(point) {
      if (this.isWaitPoint(point)) {
        return { label: '等待', icon: 'el-icon-time', cls: 'is-info' }
      }
      return getNodeMeta(point && point.executeType)
    },
    cancelFeatureDialog() {
      this.showFeatureDialog = false
    },
    closeFeatureDialog() {
      this.showFeatureDialog = false
      this.featureFormSnapshot = ''
      this.featureForm = {}
      this.dynamicTags = []
      this.inputVisible = false
      this.inputValue = ''
      this.createData = {}
      this.featureSubmitting = false
      if (!this.infoForm) {
        return
      }
      featureApi.getFeatureDetail(this.infoForm.featureId).then((res) => {
        this.infoForm = res.data
      })
    },
    startAddFeature() {
      this.showFeatureDialog = !this.showFeatureDialog
      this.isEditFeature = false
      this.featureForm = {}
      this.featureTitle = '添加用例'
      this.dynamicTags = []
      this.inputVisible = false
      this.inputValue = ''
      this.createData = {}
      this.featureSubmitting = false
      this.updateFeatureFormSnapshot()
    },
    startEditFeature() {
      this.showFeatureDialog = !this.showFeatureDialog
      this.isEditFeature = true
      this.featureForm = JSON.parse(JSON.stringify(this.infoForm))
      this.inputVisible = false
      this.inputValue = ''
      this.featureSubmitting = false
      if (this.infoForm.featureType == 2) {
        this.featureTitle = '修改目录'
        this.dynamicTags = []
      } else {
        this.featureTitle = '修改用例'
      }
      this.$nextTick(() => {
        if (this.$refs.featureForm) {
          this.$refs.featureForm.clearValidate()
        }
      })
      this.updateFeatureFormSnapshot()
    },
    deleteFeature() {
      this.$confirm('用例删除后执行点、标签及执行历史记录都会删除, 是否继续?', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }).then(() => {
        featureApi.deleteFeature(this.infoForm.featureId).then(() => {
          this.$message('删除用例成功')
          this.requestCaseFeatures(this.caseId)
        })
      })
    },
    submitFeatureForm(featureForm) {
      this.$refs[featureForm].validate((valid) => {
        if (!valid) {
          return false
        }

        let request = JSON.parse(JSON.stringify(this.featureForm))
        request.testCaseId = this.caseId
        request.testFeatures = []
        if (this.isFolderForm) {
          request.featureType = 2
          request.tags = []
        } else {
          request.featureType = 1
          request.tags = JSON.parse(JSON.stringify(this.dynamicTags))
        }
        this.featureSubmitting = true
        if (this.isEditFeature) {
          featureApi
            .updateFeature(request)
            .then(() => {
              this.featureSubmitting = false
              this.$notify.success(`修改成功`)
              this.showFeatureDialog = false
              this.featureFormSnapshot = ''
              this.requestCaseFeatures(this.caseId)
            })
            .catch(() => {
              this.featureSubmitting = false
            })
          return
        }
        request.parentId = this.createData.parentId
        featureApi
          .createFeature(request)
          .then(() => {
            this.featureSubmitting = false
            this.$notify.success(`添加成功`)
            this.showFeatureDialog = false
            this.featureFormSnapshot = ''
            this.requestCaseFeatures(this.caseId)
          })
          .catch(() => {
            this.featureSubmitting = false
          })
      })
    },
    startDebug() {
      let res = this.$refs.tree.getCheckedNodes()
      if (res.length == 0) {
        this.$message.warning('请选择要执行的用例～')
        return
      }

      if (res.length > 10) {
        this.$notify.warning('批量执行的用例个数不能超过10个')
        return
      }
      let array = []
      res.forEach((e) => {
        if (e.featureType == 1) {
          array.push(e.featureId)
        }
      })

      testCaseApi
        .startBatchFeatures(this.caseId, {
          featureIds: array,
        })
        .then((res) => {
          if (res.data) {
            this.$notify.success('开始执行，请查看运行日志')
          } else {
            this.$notify.error('执行失败')
          }
        })
    },
    tabChange() {
      this.saveDetailTab(this.activeName)
      if (this.activeName == 'history') {
        this.$refs.historyComp.getFeatureHistory(this.infoForm.featureId)
      }
      if (
        this.activeName == 'desc' &&
        this.infoForm &&
        this.infoForm.featureType == 1
      ) {
        this.loadStepOverview(this.infoForm.featureId)
      }
    },
    treeNodeClick(data) {
      if (this.selectFeatureId == data.featureId) {
        return
      }
      if (this.hasUnsavedChanges()) {
        this.$confirm(
          '当前用例编辑内容尚未保存，切换后将丢失，是否继续？',
          '提示',
          {
            confirmButtonText: '切换用例',
            cancelButtonText: '继续编辑',
            type: 'warning',
          }
        )
          .then(() => {
            if (this.$refs.featureConfig) {
              this.$refs.featureConfig.clearDraft()
            }
            this.selectFeature(data)
          })
          .catch(() => {})
        return
      }
      this.selectFeature(data)
    },
    selectFeature(data, updateRoute = true) {
      this.activeName = 'desc'
      if (!this.pendingDetailTab) {
        this.saveDetailTab('desc')
      }
      this.infoForm = data
      this.dynamicTags = []
      this.selectFeatureId = data.featureId
      if (data.featureType == 1) {
        this.loadStepOverview(data.featureId)
      } else {
        this.stepOverviewSeq++
        this.stepOverviewPoints = []
        this.expandedScripts = {}
        this.stepOverviewLoading = false
      }
      this.expendList = [data.featureId]
      if (updateRoute && this.$route.query.featureId != data.featureId) {
        this.$router.replace({
          query: {
            ...this.$route.query,
            featureId: data.featureId,
          },
        })
      }
      featureApi
        .getFeatureDetail(data.featureId)
        .then((res) => {
          const detail = (res && res.data) || {}
          this.dynamicTags = Array.isArray(detail.tags) ? detail.tags : []
          this.uuid = this.$utils.randomString(20)
        })
        .catch(() => {})
    },
    filterNode(value, data) {
      if (!value) return true
      return data.featureName.indexOf(value) !== -1
    },
    showGlobalEnv() {
      this.showDebugDialog = !this.showDebugDialog
      this.configSnapshot = ''
      this.getTestCaseConfigs()
    },
    toggleDetailFullscreen() {
      this.setDetailFullscreen(!this.detailFullscreen)
    },
    getFullscreenKey() {
      return `windy:feature-detail-fullscreen:${this.caseId || ''}`
    },
    getDetailTabKey() {
      return `windy:feature-detail-tab:${this.caseId || ''}`
    },
    readDetailTab() {
      try {
        return sessionStorage.getItem(this.getDetailTabKey()) || ''
      } catch (e) {
        return ''
      }
    },
    saveDetailTab(tab) {
      if (!this.caseId) {
        return
      }
      const value = tab || this.activeName
      if (value !== 'desc' && value !== 'config' && value !== 'history') {
        return
      }
      try {
        sessionStorage.setItem(this.getDetailTabKey(), value)
      } catch (e) {
        // sessionStorage 不可用时不影响标签切换。
      }
    },
    applyDetailTab(tab) {
      if (tab !== 'desc' && tab !== 'config' && tab !== 'history') {
        return
      }
      if (
        (tab === 'config' || tab === 'history') &&
        (!this.infoForm || this.infoForm.featureType != 1)
      ) {
        return
      }
      this.activeName = tab
    },
    restoreDetailFullscreen() {
      try {
        this.detailFullscreen =
          sessionStorage.getItem(this.getFullscreenKey()) === '1'
      } catch (e) {
        this.detailFullscreen = false
      }
    },
    setDetailFullscreen(value) {
      this.detailFullscreen = value
      try {
        if (value) {
          sessionStorage.setItem(this.getFullscreenKey(), '1')
        } else {
          sessionStorage.removeItem(this.getFullscreenKey())
        }
      } catch (e) {
        // sessionStorage 不可用时不影响全屏切换。
      }
    },
    handleFullscreenKeydown(event) {
      if (event.key === 'Escape' && this.detailFullscreen) {
        this.setDetailFullscreen(false)
      }
    },
    goBack() {
      this.$router.push('/case')
    },
    requestCaseFeatures(caseId) {
      return featureApi.getFeatureTree(caseId).then((res) => {
        this.caseFeatures = Array.isArray(res && res.data) ? res.data : []
        let featureId = this.$route.query.featureId
        if (featureId) {
          let feature = this.findFeatureById(this.caseFeatures, featureId)
          if (feature) {
            this.selectFeature(feature, false)
            this.$nextTick(() => {
              if (this.$refs.tree) {
                this.$refs.tree.setCurrentKey(featureId)
              }
            })
          }
        }
      })
    },
    getCaseDetail() {
      return testCaseApi.getTestCaseDetail(this.caseId).then((res) => {
        this.caseName = res.data.testCaseName
        this.serviceId = res.data.serviceId
        this.serviceName = res.data.serviceName || ''
        this.caseDetail = res.data
        if (!this.serviceName && this.serviceId) {
          return this.loadServiceName()
        }
      })
    },
    loadServiceName() {
      return serviceApi
        .getServicesByIds(this.serviceId)
        .then((res) => {
          let list = res.data || []
          let hit = list.find((item) => item.serviceId == this.serviceId)
          if (hit) {
            this.serviceName = hit.serviceName
          }
        })
        .catch(() => {
          this.serviceName = ''
        })
    },
  },
  beforeRouteLeave(to, from, next) {
    if (!this.hasUnsavedChanges()) {
      next()
      return
    }

    let isLoginRedirect = to.path == '/login'
    this.$confirm(
      isLoginRedirect
        ? '登录已失效，当前用例编辑内容尚未保存。是否临时保存编辑内容并前往登录？'
        : '当前用例编辑内容尚未保存，确认离开页面？',
      '提示',
      {
        confirmButtonText: isLoginRedirect ? '保存并登录' : '离开页面',
        cancelButtonText: '继续编辑',
        type: 'warning',
      }
    )
      .then(() => {
        if (isLoginRedirect && !this.saveDraft()) {
          this.$message.error('临时保存编辑内容失败，请清理浏览器存储后重试')
          resetAuthRedirect()
          next(false)
          return
        }
        next()
      })
      .catch(() => {
        if (isLoginRedirect) {
          resetAuthRedirect()
        }
        next(false)
      })
  },
  mounted() {
    window.addEventListener('beforeunload', this.handleBeforeUnload)
    window.addEventListener('keydown', this.handleFullscreenKeydown)
  },
  beforeDestroy() {
    window.removeEventListener('beforeunload', this.handleBeforeUnload)
    window.removeEventListener('keydown', this.handleFullscreenKeydown)
  },
  created() {
    this.caseId = this.$route.query.caseId
    this.pendingDetailTab = this.readDetailTab()
    this.restoreDetailFullscreen()
    Promise.all([
      this.getTestCaseConfigs(),
      this.getCaseDetail(),
      this.requestCaseFeatures(this.caseId),
    ]).then(() => {
      this.restorePageDraft()
      this.applyDetailTab(this.pendingDetailTab)
      this.pendingDetailTab = ''
    })
  },
}
</script>
<style lang="less" scoped>
/* ================================================================ 页面骨架 */
.feature-page {
  height: calc(100vh - var(--wd-topbar-height));
  overflow: hidden;
}

.feature-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s4);
}

.feature-head__left {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  min-width: 0;
}

.feature-head__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  padding: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }
}

.feature-head__title-wrap {
  min-width: 0;
}

.feature-head__title-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  min-width: 0;
}

.feature-head__title {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--wd-text-1);
  letter-spacing: 0.2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feature-head__edit {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

.feature-head__sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.feature-head__meta {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  flex-shrink: 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

.feature-head__pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 10px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 12px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);

  i {
    font-size: 12px;
  }
}

.feature-head__total b {
  font-weight: 600;
  color: var(--wd-text-1);
}

/* 两栏主体 */
.feature-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: var(--wd-s4);
}

@media (max-width: 1180px) {
  .feature-body {
    grid-template-columns: 272px minmax(0, 1fr);
  }
}

/* ------------------------------------------------------------ 左侧用例列表 */
.case-side {
  display: flex;
  flex-direction: column;
  min-height: 0;

  ::v-deep .data-card__body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
}

.side-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.side-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11px;
}

.side-op-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  font-size: 12px;
  color: var(--wd-text-2);

  i {
    font-size: 11px;
  }

  &:hover {
    color: var(--wd-brand-hover);
  }
}

.side-tools {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 12px 12px 0;
  flex-shrink: 0;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 4px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.16s ease;

  i {
    font-size: 13px;
  }

  &:hover {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }
}

.side-search {
  padding: 10px 12px 6px;
  flex-shrink: 0;
}

.side-tree {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 8px 12px;

  ::v-deep .el-tree {
    background: transparent;
    color: var(--wd-text-2);
    font-size: 13px;
  }

  ::v-deep .el-tree-node__content {
    height: 34px;
    margin: 2px 0;
    padding-right: 4px;
    border-radius: var(--wd-radius-xs);
    transition: background 0.15s ease;
  }

  ::v-deep .el-tree-node__content:hover {
    background: var(--wd-surface-2);
  }

  ::v-deep .el-tree-node.is-current > .el-tree-node__content {
    background: var(--wd-brand-soft);
    box-shadow: inset 2px 0 0 var(--wd-brand);
  }

  ::v-deep .el-tree-node__expand-icon {
    padding: 4px;
    font-size: 12px;
    color: var(--wd-text-3);
  }

  ::v-deep .el-tree-node__expand-icon.is-leaf {
    color: transparent;
  }

  ::v-deep .el-checkbox {
    margin-right: 4px;
  }

  ::v-deep .el-checkbox__inner {
    width: 13px;
    height: 13px;
  }
}

.custom-tree-node {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: 34px;
  padding-right: 2px;
  font-size: 13px;
}

.node-main {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.node-icon {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--wd-text-3);
}

.node-main.is-folder .node-icon {
  color: var(--wd-success);
  font-size: 15px;
}

.node-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--wd-text-2);
}

.node-main.is-folder .node-name {
  color: var(--wd-text-1);
}

.node-off-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 6px;
  border: 1px solid var(--wd-warning-border);
  border-radius: 9px;
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 10px;
  line-height: 1;
}

.node-actions {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  opacity: 0.4;
  transition: opacity 0.15s ease;
}

::v-deep .el-tree-node__content:hover .node-actions {
  opacity: 1;
}

.node-more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  font-size: 12px;
  transform: rotate(90deg);
  cursor: pointer;
  transition: all 0.15s ease;
}

.node-more:hover {
  background: var(--wd-surface-3);
  color: var(--wd-text-1);
}

.side-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 36px 12px 20px;
  color: var(--wd-text-3);
  font-size: 12px;

  i {
    font-size: 30px;
    opacity: 0.6;
  }

  p {
    margin: 0 0 2px;
  }
}

/* ------------------------------------------------------------ 右侧详情面板 */
.case-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;

  ::v-deep .data-card__body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}

.detail-head {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--wd-s4);
  padding: 18px 20px 10px;
}

.detail-head__main {
  min-width: 0;
}

.detail-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2);
  min-width: 0;
}

.detail-title {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--wd-text-1);
  word-break: break-word;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  flex-shrink: 0;
  border-radius: 11px;
  font-size: 11.5px;
  line-height: 1;

  &.is-on {
    border: 1px solid var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-off {
    border: 1px solid var(--wd-warning-border);
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-folder {
    border: 1px solid var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.detail-sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--wd-text-3);

  .text-mono {
    color: var(--wd-text-2);
  }
}

.detail-sub__service {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--wd-text-2);

  i {
    font-size: 12px;
    color: var(--wd-text-3);
  }
}

.detail-sub__sep {
  width: 1px;
  height: 10px;
  background: var(--wd-border-strong);
}

.detail-head__actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--wd-s2);

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

.detail-tabs {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  ::v-deep .el-tabs__header {
    flex-shrink: 0;
    margin: 0;
    padding: 0 20px;
  }

  ::v-deep .el-tabs__item {
    height: 42px;
    line-height: 42px;
    font-size: 13px;
    font-weight: 500;
  }

  ::v-deep .el-tabs__content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
}

.info-pane {
  padding: 18px 20px 28px;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 1180px) {
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.meta-item--full {
  grid-column: 1 / -1;
}

.meta-service-icon {
  font-size: 13px;
  color: var(--wd-text-3);
}

.meta-label {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.meta-value {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--wd-text-1);

  &.is-empty {
    color: var(--wd-text-3);
  }
}

.meta-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  font-weight: 600;
}

.meta-tags {
  gap: 5px;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 10px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  line-height: 1;
}

.info-section {
  margin-top: 22px;
}

.section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.section-count {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11px;
}

.section-hint {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.desc-box {
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-size: 13px;
  line-height: 1.7;
  color: var(--wd-text-1);
  white-space: pre-wrap;
  word-break: break-word;

  &.is-empty {
    color: var(--wd-text-3);
  }
}

/* ------------------------------------------------------------ 步骤速览 */
.ov-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 0;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 12px;
}

.ov-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 12px;
  align-items: start;
}

.ov-stage {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  overflow: hidden;
}

.ov-stage__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--wd-border);
}

.ov-stage__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.ov-stage__count {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

.ov-stage__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 10px 12px 12px;
  list-style: none;
}

.ov-point,
.ov-branch__item {
  --ov-accent: var(--wd-brand);
  --ov-soft: var(--wd-brand-soft);
  --ov-border: var(--wd-brand-ring);
}

.ov-point.is-purple,
.ov-branch__item.is-purple {
  --ov-accent: var(--wd-purple);
  --ov-soft: var(--wd-purple-soft);
  --ov-border: var(--wd-purple-border);
}

.ov-point.is-warning,
.ov-branch__item.is-warning {
  --ov-accent: var(--wd-warning);
  --ov-soft: var(--wd-warning-soft);
  --ov-border: var(--wd-warning-border);
}

.ov-point.is-cyan,
.ov-branch__item.is-cyan {
  --ov-accent: var(--wd-brand-cyan);
  --ov-soft: var(--wd-brand-cyan-soft);
  --ov-border: var(--wd-brand-cyan-ring);
}

.ov-point.is-info,
.ov-branch__item.is-info {
  --ov-accent: var(--wd-info);
  --ov-soft: var(--wd-info-soft);
  --ov-border: var(--wd-info-border);
}

.ov-point.is-brand,
.ov-branch__item.is-brand {
  --ov-accent: var(--wd-brand);
  --ov-soft: var(--wd-brand-soft);
  --ov-border: var(--wd-brand-ring);
}

.ov-point {
  position: relative;
  min-width: 0;
  padding: 10px 10px 10px 12px;
  border: 1px solid var(--wd-border);
  border-left: 3px solid var(--ov-accent);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
  white-space: normal;
  overflow: hidden;
  transition: border-color 0.16s ease;

  &:hover {
    border-color: var(--ov-border);
    border-left-color: var(--ov-accent);
  }
}

.ov-point__head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  margin-bottom: 6px;
}

.ov-point__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border-radius: 6px;
  background: var(--ov-soft);
  color: var(--ov-accent);
  font-size: 12px;
}

.ov-point__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.ov-point__badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--ov-soft);
  color: var(--ov-accent);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.ov-point__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 6px;
}

.ov-point__summary {
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
  overflow-wrap: anywhere;
}

.ov-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  max-width: 100%;
  height: 19px;
  padding: 0 7px;
  border: 1px solid var(--wd-border);
  border-radius: 4px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  i {
    font-size: 11px;
  }

  &.ov-tag--mono {
    font-family: var(--wd-font-mono);
    font-size: 10.5px;
  }

  &.ov-tag--cyan {
    border-color: var(--wd-brand-cyan-ring);
    background: var(--wd-brand-cyan-soft);
    color: var(--wd-brand-cyan);
  }
}

.ov-count {
  font-size: 11px;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.ov-chip {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border: 1px solid var(--wd-warning-border);
  border-radius: 9px;
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 10.5px;
  line-height: 1;
  white-space: nowrap;

  &.ov-chip--xs {
    height: 16px;
    padding: 0 5px;
    font-size: 10px;
  }
}

.ov-code {
  margin: 2px 0 0;
  padding: 6px 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  line-height: 1.65;
  overflow-x: auto;
}

.ov-code__line {
  display: flex;
  align-items: flex-start;
  min-width: max-content;
  padding: 0 10px 0 0;
}

.ov-code__no {
  flex: 0 0 30px;
  width: 30px;
  padding-right: 8px;
  text-align: right;
  color: var(--wd-text-3);
  font-size: 10.5px;
  line-height: inherit;
  font-variant-numeric: tabular-nums;
  user-select: none;
  opacity: 0.75;
}

.ov-code__text {
  flex: 1;
  display: inline-block;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--wd-text-1);
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  white-space: pre;

  span.is-keyword {
    color: var(--wd-purple);
    font-weight: 500;
  }

  span.is-string {
    color: var(--wd-success);
  }

  span.is-number {
    color: var(--wd-warning);
  }

  span.is-comment {
    color: var(--wd-text-3);
    font-style: italic;
  }
}

.ov-code--child {
  margin: 4px 0 0 22px;
  padding: 4px 0;
  font-size: 10.5px;
  line-height: 1.55;

  .ov-code__no {
    flex-basis: 22px;
    width: 22px;
    padding-right: 5px;
    font-size: 10px;
  }

  .ov-code__line {
    padding-right: 8px;
  }
}

.ov-script__bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}

.ov-text-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ov-accent);
  font-family: inherit;
  font-size: 11px;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: opacity 0.16s ease;

  i {
    font-size: 10px;
  }

  &:hover {
    opacity: 0.78;
  }

  &.ov-text-btn--xs {
    margin-left: auto;
    font-size: 10.5px;
  }
}

.ov-script__tip {
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.ov-empty-block {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 4px;
  padding: 10px 8px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11.5px;
  text-align: center;

  i {
    flex-shrink: 0;
    font-size: 13px;
  }
}

.ov-flow {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.ov-flow__figure {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  box-sizing: border-box;
  width: fit-content;
  max-width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--ov-border);
  border-radius: var(--wd-radius-xs);
  background: var(--ov-soft);
}

.ov-flow__cap {
  margin-right: 4px;
  font-size: 11px;
  color: var(--wd-text-2);
}

.ov-flow__num {
  font-family: var(--wd-font-mono);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--ov-accent);
}

.ov-flow__unit {
  font-size: 11px;
  color: var(--wd-text-3);
}

.ov-flow__hint {
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.ov-cond {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  box-sizing: border-box;
  max-width: 100%;
  padding: 5px 8px;
  border: 1px solid var(--ov-border);
  border-radius: var(--wd-radius-xs);
  background: var(--ov-soft);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  line-height: 1.5;
  white-space: normal;

  &.ov-cond--custom {
    display: block;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    word-break: break-all;
  }

  &.ov-cond--empty {
    border-style: dashed;
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-3);
    font-family: inherit;
  }
}

.ov-cond__key {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  color: var(--wd-text-1);
}

.ov-cond__op,
.ov-cond__prop,
.ov-cond__val {
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 10.5px;
  line-height: 1;
  white-space: nowrap;
}

.ov-cond__op {
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
}

.ov-cond__prop {
  background: var(--wd-purple-soft);
  color: var(--wd-purple);
}

.ov-cond__val {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  background: var(--wd-success-soft);
  color: var(--wd-success);
}

.ov-branch-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--wd-border);
}

.ov-branch__head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ov-branch__label {
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-text-2);
}

.ov-branch__count {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.ov-branch {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ov-branch__item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 7px 8px;
  border: 1px solid var(--wd-border);
  border-left: 2px solid var(--ov-accent);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}

.ov-branch__row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ov-branch__no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--ov-soft);
  color: var(--ov-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
}

.ov-branch__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 11px;
  color: var(--ov-accent);
}

.ov-branch__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.ov-branch__badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--ov-soft);
  color: var(--ov-accent);
  font-size: 10px;
  line-height: 1;
  white-space: nowrap;
}

.ov-branch__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  padding-left: 22px;
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.ov-branch__summary {
  padding-left: 22px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-2);
  overflow-wrap: anywhere;
}

.ov-branch__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 0;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  font-size: 11px;
}

.ov-stage__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 8px 10px 10px;
  padding: 18px 0;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.config-pane {
  padding: 6px 8px 16px;
}

.history-pane {
  padding: 16px 20px 24px;
}

.detail-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 60px 20px;
  text-align: center;
}

.detail-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: 8px;
  border-radius: 50%;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 24px;
}

.detail-empty__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.detail-empty__desc {
  margin: 0 0 10px;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

/* -------------------------------------------------------------- 用例弹窗 */
.feature-dialog {
  ::v-deep .el-dialog {
    max-width: calc(100vw - 32px);
  }

  ::v-deep .el-dialog__header {
    padding: 16px 44px 14px 20px;
    border-bottom: 1px solid var(--wd-border);
  }

  ::v-deep .el-dialog__title {
    font-size: 15px;
    font-weight: 600;
  }

  ::v-deep .el-dialog__body {
    padding: 18px 20px 4px;
  }

  ::v-deep .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--wd-border);
  }
}

.dialog-context {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 8px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-size: 12px;
}

.dialog-context__label {
  flex-shrink: 0;
  color: var(--wd-text-3);
}

.dialog-context__value {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--wd-text-1);
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dialog-context__type {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 10px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  line-height: 1;
}

.field-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.feature-form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0 20px;
  align-items: start;
}

.form-col {
  min-width: 0;
}

.tag-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  padding: 5px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  transition: border-color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.tag-chip--closable {
  gap: 4px;
  padding-right: 4px;
}

.tag-chip__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  font-size: 10px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    background: var(--wd-danger);
    color: var(--wd-on-danger);
  }
}

.tag-editor__input {
  width: 140px;

  ::v-deep .el-input__inner {
    height: 22px;
    line-height: 22px;
    padding: 0 6px;
    border: none;
    background: transparent;
    font-size: 12px;
  }
}

.tag-editor__add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: 11px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* ------------------------------------------------------------ 全局变量弹窗 */
.global-var-dialog {
  ::v-deep .el-dialog__body {
    padding: 18px 20px 20px;
  }
}

.gv-tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-text-2);
  font-size: 12px;
  line-height: 1.6;

  i {
    flex-shrink: 0;
    margin-top: 2px;
    font-size: 13px;
    color: var(--wd-brand-hover);
  }
}

.gv-body {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;

  ::v-deep .el-table {
    background: transparent;

    &::before {
      display: none;
    }

    th.el-table__cell {
      background-color: var(--wd-surface-2);
    }

    td.el-table__cell {
      padding: 8px 0;
    }
  }

  ::v-deep .el-table__body tr.is-add-row {
    cursor: pointer;

    td.el-table__cell {
      background-color: var(--wd-surface-2);
      border-bottom: none;
    }
  }

  ::v-deep .el-table__body tr.is-add-row:hover > td.el-table__cell {
    background-color: var(--wd-brand-soft) !important;
  }
}

.gv-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-brand-hover);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  i {
    font-size: 12px;
  }

  &:hover {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }
}

.gv-key {
  font-family: var(--wd-font-mono);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.gv-type-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 10px;
  background: var(--wd-info-soft);
  color: var(--wd-info);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  line-height: 1;
}

.gv-value {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);

  &.is-empty {
    color: var(--wd-text-3);
  }
}

.gv-desc {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
  font-size: 12px;
  color: var(--wd-text-2);

  &.is-empty {
    color: var(--wd-text-3);
  }
}

.gv-select {
  width: 100%;
}

.gv-ops {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

.danger-link {
  color: var(--wd-danger) !important;
}

.danger-link:hover {
  color: var(--wd-danger-solid) !important;
}

.disable-feature {
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ 详情全屏展示 */
.case-main.is-fullscreen {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1500;
  width: 100vw;
  height: 100vh;
  border: none;
  border-radius: 0;
  box-shadow: none;
  background: var(--wd-surface);

  .detail-head {
    padding: 20px 28px 12px;
  }

  .detail-tabs {
    ::v-deep .el-tabs__header {
      padding: 0 28px;
    }
  }

  /* 用例编排页签：让画布与组件库撑满全屏剩余高度 */
  .detail-tabs.is-config-tab {
    ::v-deep .el-tabs__content {
      overflow: hidden;
    }

    ::v-deep .el-tab-pane {
      height: 100%;
    }
  }

  .info-pane,
  .history-pane {
    padding-left: 28px;
    padding-right: 28px;
  }

  .config-pane {
    box-sizing: border-box;
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 8px 14px 16px;

    ::v-deep .fc {
      flex: 1;
      height: auto;
      min-height: 0;
    }
  }
}
</style>
