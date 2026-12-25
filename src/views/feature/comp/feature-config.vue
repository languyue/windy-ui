<template>
  <div class="fc">
    <div class="fc-toolbar">
      <div class="fc-stages">
        <button
          v-for="stage in stages"
          :key="stage.value"
          type="button"
          class="fc-stage"
          :class="{ 'is-active': menuType == stage.value }"
          @click="selectStage(stage.value)"
        >
          <i :class="stage.icon"></i>
          <span>{{ stage.label }}</span>
          <span v-if="stageCount(stage.value)" class="fc-stage__count">
            {{ stageCount(stage.value) }}
          </span>
        </button>
      </div>

      <div class="fc-actions">
        <span v-if="isEdit" class="fc-editing">
          <span class="fc-editing__dot"></span>
          配置中
        </span>
        <template v-if="!isEdit">
          <el-button
            ref="editHintBtn"
            class="fc-edit-btn"
            :class="{ 'is-hinting': editHintActive }"
            size="small"
            icon="el-icon-edit"
            @click="clickEdit"
          >
            用例配置
          </el-button>
          <el-button
            size="small"
            icon="el-icon-video-play"
            :loading="debugging"
            @click="startDebug"
          >
            调试
          </el-button>
        </template>
        <template v-else>
          <el-button size="small" icon="el-icon-close" @click="cancelEdit">
            取消
          </el-button>
          <el-button
            size="small"
            type="primary"
            icon="el-icon-check"
            :loading="saving"
            @click="saveConfig"
          >
            保存
          </el-button>
        </template>
        <el-button
          size="small"
          icon="el-icon-tickets"
          @click="showHistoryDrawer = true"
        >
          历史日志
        </el-button>
        <el-button
          size="small"
          icon="el-icon-reading"
          @click="showGuide = !showGuide"
        >
          说明
        </el-button>
      </div>
    </div>

    <div class="fc-body">
      <section class="fc-canvas">
        <div class="fc-canvas__bar">
          <div class="fc-canvas__title">
            <i :class="currentStage.icon"></i>
            <span class="fc-canvas__name">{{ currentStage.label }}阶段</span>
            <span class="fc-canvas__desc">{{ currentStage.desc }}</span>
          </div>
          <div class="fc-canvas__tools">
            <span class="fc-canvas__hint">
              <template v-if="isEdit"
                >拖拽排序 · 双击头部收起/展开 · 右键或 Ctrl+V 粘贴</template
              >
              <template v-else
                >双击头部收起/展开 · 点击「用例配置」后可调整流程</template
              >
            </span>
            <button
              v-if="isEdit"
              type="button"
              class="fc-paste-btn"
              title="粘贴已复制的组件到当前阶段"
              @click="pasteExecutePoint"
            >
              <i class="el-icon-document-add"></i>
              粘贴
            </button>
          </div>
        </div>

        <div class="fc-canvas__scroll" @contextmenu.prevent="onContextmenu">
          <div v-if="pointsLoading" class="fc-loading">
            <i class="el-icon-loading"></i>
            <span>正在加载执行点...</span>
          </div>

          <template v-else>
            <div v-if="isShowEmpty" class="fc-empty">
              <span class="fc-empty__icon">
                <i class="el-icon-plus"></i>
              </span>
              <div class="fc-empty__title">画布还是空的</div>
              <div class="fc-empty__desc">
                从右侧组件库拖拽业务模版或工具到此处，开始编排{{
                  currentStage.label
                }}流程
              </div>
            </div>

            <draggable
              v-show="!isShowEmpty"
              v-model="displayList"
              class="fc-list"
              v-bind="dragOptions"
              @end="dragEnd"
              @add="addItem"
            >
              <div
                v-for="(executePoint, index) in displayList"
                :key="executePoint.randomId || index"
                class="fc-step"
              >
                <div class="fc-step__rail">
                  <span class="fc-step__index">{{ index + 1 }}</span>
                  <span
                    v-if="index < displayList.length - 1"
                    class="fc-step__line"
                  ></span>
                </div>

                <div
                  class="fc-card"
                  :class="[
                    metaOf(executePoint).cls,
                    { 'is-expanded': executePoint.isActive },
                  ]"
                >
                  <div
                    class="fc-card__head"
                    @dblclick="onCardHeadDblClick($event, executePoint)"
                  >
                    <span
                      v-if="isEdit"
                      class="fc-step__handle"
                      title="拖拽排序"
                    >
                      <i class="el-icon-rank"></i>
                    </span>
                    <span
                      class="fc-type-icon"
                      :class="metaOf(executePoint).cls"
                    >
                      <i :class="metaOf(executePoint).icon"></i>
                    </span>

                    <div class="fc-card__main">
                      <div class="fc-card__title-row">
                        <template v-if="!executePoint.editDesc">
                          <span
                            class="fc-card__title"
                            :title="displayTitle(executePoint)"
                            @dblclick.stop="startEditDesc(executePoint)"
                          >
                            {{ displayTitle(executePoint) }}
                          </span>
                          <button
                            v-if="isEdit"
                            type="button"
                            class="fc-title-op"
                            title="编辑功能描述"
                            @click="startEditDesc(executePoint)"
                          >
                            <i class="el-icon-edit-outline"></i>
                          </button>
                        </template>
                        <template v-else>
                          <el-input
                            size="mini"
                            class="fc-card__title-input"
                            v-model="executePoint.desc"
                            placeholder="输入功能描述"
                            @pointerdown.stop.native
                            @keyup.enter.native="saveEditDesc(executePoint)"
                            @keyup.esc.native="cancelEditDesc(executePoint)"
                          />
                          <button
                            type="button"
                            class="fc-title-op is-ok"
                            title="保存"
                            @click="saveEditDesc(executePoint)"
                          >
                            <i class="el-icon-check"></i>
                          </button>
                          <button
                            type="button"
                            class="fc-title-op"
                            title="取消"
                            @click="cancelEditDesc(executePoint)"
                          >
                            <i class="el-icon-close"></i>
                          </button>
                        </template>
                        <span
                          class="fc-type-badge"
                          :class="metaOf(executePoint).cls"
                        >
                          {{ metaOf(executePoint).label }}
                        </span>
                      </div>
                      <div class="fc-card__meta">
                        {{ summaryOf(executePoint) }}
                      </div>
                    </div>

                    <div class="fc-card__ops">
                      <el-popover
                        v-if="
                          executePoint.variableDefine &&
                          executePoint.variableDefine.length
                        "
                        placement="bottom-end"
                        width="200"
                        trigger="hover"
                      >
                        <div class="fc-var-pop">
                          <div class="fc-var-pop__title">变量列表</div>
                          <ul class="fc-var-pop__list">
                            <li
                              v-for="(item, vIndex) in executePoint.variableDefine"
                              :key="vIndex"
                            >
                              <i class="el-icon-caret-right"></i>
                              <span>{{ item.variableKey || '-' }}</span>
                            </li>
                          </ul>
                        </div>
                        <span slot="reference" class="fc-var-chip">
                          <i class="el-icon-collection-tag"></i>
                          <span>{{ executePoint.variableDefine.length }}</span>
                        </span>
                      </el-popover>

                      <el-popover
                        v-if="isShowTemplate(executePoint)"
                        placement="bottom-end"
                        title="关联模版信息"
                        width="380"
                        trigger="click"
                        @show="showExecutePoint(executePoint)"
                        @hide="hideTemplate"
                      >
                        <el-descriptions
                          v-if="executePoint.templateId"
                          :column="1"
                          size="mini"
                          border
                        >
                          <el-descriptions-item label="所属服务">
                            {{ pointTemplate.service }}
                          </el-descriptions-item>
                          <el-descriptions-item label="请求信息">
                            {{ pointTemplate.request }}
                          </el-descriptions-item>
                          <el-descriptions-item label="请求方法">
                            {{ pointTemplate.method }}
                          </el-descriptions-item>
                          <el-descriptions-item label="模版描述">
                            {{ pointTemplate.description }}
                          </el-descriptions-item>
                        </el-descriptions>
                        <div v-else class="fc-template-empty">
                          该组件未关联模版信息，可重新从组件库拖入并配置模版
                        </div>
                        <button
                          slot="reference"
                          type="button"
                          class="fc-icon-btn"
                          title="关联模版信息"
                        >
                          <i class="el-icon-info"></i>
                        </button>
                      </el-popover>

                      <button
                        type="button"
                        class="fc-icon-btn"
                        title="复制执行点"
                        @click="copyExecutePoint(executePoint)"
                      >
                        <i class="el-icon-document-copy"></i>
                      </button>

                      <el-popconfirm
                        v-if="isEdit"
                        title="确认删除该执行点？"
                        icon-color="var(--wd-danger)"
                        @confirm="
                          deleteExecutePoint(index, executePoint.pointId)
                        "
                      >
                        <button
                          slot="reference"
                          type="button"
                          class="fc-icon-btn is-danger"
                          title="删除执行点"
                        >
                          <i class="el-icon-delete"></i>
                        </button>
                      </el-popconfirm>

                      <button
                        type="button"
                        class="fc-icon-btn"
                        :title="executePoint.isActive ? '收起' : '展开'"
                        @click="toggleActive(executePoint)"
                      >
                        <i
                          :class="
                            executePoint.isActive
                              ? 'el-icon-arrow-down'
                              : 'el-icon-arrow-right'
                          "
                        ></i>
                      </button>
                    </div>
                  </div>

                  <div v-show="executePoint.isActive" class="fc-card__body">
                    <feature-template-panel
                      v-if="isTemplatePoint(executePoint.executeType)"
                      :case="caseId"
                      :data="executePoint"
                      :isEdit="isEdit"
                      :type="executePoint.writeType || '1'"
                      @refreshData="refreshValue"
                    />
                    <feature-tool-panel
                      v-else
                      :data="executePoint"
                      :isEdit="isEdit"
                      :case="caseId"
                      @refreshData="refreshValue"
                    />
                  </div>
                </div>
              </div>
            </draggable>
          </template>
        </div>
      </section>

      <aside class="fc-library">
        <div class="fc-library__head">
          <div class="fc-library__title">
            <i class="el-icon-s-grid"></i>
            <span>组件库</span>
          </div>
          <button
            type="button"
            class="fc-icon-btn"
            title="刷新组件库"
            :disabled="templatesLoading"
            @click="refreshLibrary"
          >
            <i
              class="el-icon-refresh"
              :class="{ 'is-loading': templatesLoading }"
            ></i>
          </button>
        </div>

        <div class="fc-library__search">
          <el-input
            size="mini"
            clearable
            v-model="filterName"
            prefix-icon="el-icon-search"
            placeholder="搜索模版 / 组件"
          />
        </div>

        <div class="fc-library__scroll">
          <div class="fc-group">
            <button
              type="button"
              class="fc-group__head"
              @click="toolOpen = !toolOpen"
            >
              <i
                class="el-icon-caret-right"
                :class="{ 'is-open': toolOpen }"
              ></i>
              <span class="fc-group__name">基础工具</span>
              <span class="fc-group__count">{{ visibleTools.length }}</span>
            </button>
            <draggable
              v-show="toolOpen"
              class="fc-lib-list"
              :list="visibleTools"
              :group="{ name: 'api', pull: 'clone', put: false }"
              :animation="120"
              :sort="false"
              :clone="cloneLibraryItem"
              @start="startDrag($event, { list: visibleTools })"
              @end="libraryDragEnd"
            >
              <div
                v-for="(element, index) in visibleTools"
                :key="index"
                class="fc-lib-item"
              >
                <span
                  class="fc-lib-item__icon"
                  :class="metaOf(element).cls"
                >
                  <i :class="metaOf(element).icon"></i>
                </span>
                <div class="fc-lib-item__main">
                  <div class="fc-lib-item__name">{{ element.name }}</div>
                  <div class="fc-lib-item__desc">
                    {{ element.description || '拖拽到画布添加' }}
                  </div>
                </div>
                <i class="el-icon-rank fc-lib-item__grip"></i>
              </div>
            </draggable>
            <div
              v-if="toolOpen && !visibleTools.length"
              class="fc-lib-empty"
            >
              暂无匹配的基础工具
            </div>
          </div>

          <div class="fc-group">
            <button
              type="button"
              class="fc-group__head"
              @click="flowToolOpen = !flowToolOpen"
            >
              <i
                class="el-icon-caret-right"
                :class="{ 'is-open': flowToolOpen }"
              ></i>
              <span class="fc-group__name">流程与脚本</span>
              <span class="fc-group__count">{{ visibleFlowTools.length }}</span>
            </button>
            <draggable
              v-show="flowToolOpen"
              class="fc-lib-list"
              :list="visibleFlowTools"
              :group="{ name: 'api', pull: 'clone', put: false }"
              :animation="120"
              :sort="false"
              :clone="cloneLibraryItem"
              @start="startDrag($event, { list: visibleFlowTools })"
              @end="libraryDragEnd"
            >
              <div
                v-for="(element, index) in visibleFlowTools"
                :key="index"
                class="fc-lib-item"
              >
                <span
                  class="fc-lib-item__icon"
                  :class="metaOf(element).cls"
                >
                  <i :class="metaOf(element).icon"></i>
                </span>
                <div class="fc-lib-item__main">
                  <div class="fc-lib-item__name">{{ element.name }}</div>
                  <div class="fc-lib-item__desc">
                    {{ element.description || '拖拽到画布添加' }}
                  </div>
                </div>
                <i class="el-icon-rank fc-lib-item__grip"></i>
              </div>
            </draggable>
            <div
              v-if="flowToolOpen && !visibleFlowTools.length"
              class="fc-lib-empty"
            >
              暂无匹配的流程与脚本工具
            </div>
          </div>

          <div class="fc-group">
            <div class="fc-group__head fc-group__head--static">
              <i class="el-icon-caret-right is-open"></i>
              <span class="fc-group__name">业务模版</span>
              <button
                type="button"
                class="fc-link-btn"
                title="关联其他服务模版"
                @click="startShowRelated"
              >
                <i class="el-icon-share"></i>
                <span>关联服务</span>
              </button>
            </div>

            <div
              v-for="(group, gIndex) in templateGroups"
              :key="gIndex"
              class="fc-service"
            >
              <button
                type="button"
                class="fc-service__head"
                @click="toggleGroup(group.name)"
              >
                <i
                  class="el-icon-caret-right"
                  :class="{ 'is-open': isGroupOpen(group.name) }"
                ></i>
                <span class="fc-service__name" :title="group.name">
                  {{ group.name }}
                </span>
                <span class="fc-service__count">
                  {{ group.list.length }}
                </span>
              </button>
              <draggable
                v-show="isGroupOpen(group.name)"
                class="fc-lib-list"
                :list="group.list"
                :group="{ name: 'api', pull: 'clone', put: false }"
                :animation="120"
                :sort="false"
                :clone="cloneLibraryItem"
                @start="startDrag($event, group)"
                @end="libraryDragEnd"
              >
                <div
                  v-for="(element, index) in group.list"
                  :key="index"
                  class="fc-lib-item"
                >
                  <span
                    class="fc-lib-item__icon"
                    :class="metaOf(element).cls"
                  >
                    <i :class="metaOf(element).icon"></i>
                  </span>
                  <div class="fc-lib-item__main">
                    <div class="fc-lib-item__name" :title="element.name">
                      {{ element.name }}
                    </div>
                    <div class="fc-lib-item__desc">
                      {{ element.description || '拖拽到画布添加' }}
                    </div>
                  </div>
                  <i class="el-icon-rank fc-lib-item__grip"></i>
                </div>
              </draggable>
            </div>

            <div v-if="!templateGroups.length" class="fc-lib-empty">
              {{ filterName ? '没有匹配的业务模版' : '暂无可用业务模版' }}
            </div>
          </div>
        </div>
      </aside>
    </div>

    <el-drawer
      title="用例历史日志"
      size="50%"
      class="history-log-drawer"
      :visible.sync="showHistoryDrawer"
      :append-to-body="true"
      :destroy-on-close="true"
    >
      <history ref="historyComp" :feature="featureId" />
    </el-drawer>

    <feature-guide-panel :visible.sync="showGuide" />

    <el-dialog
      :visible.sync="showRelatedTemplate"
      title="关联服务模版"
      width="680px"
      :append-to-body="true"
      @close="cancelRelatedService"
    >
      <div class="fc-related">
        <div class="fc-related__bar">
          <el-input
            v-model="filterText"
            size="small"
            clearable
            prefix-icon="el-icon-search"
            placeholder="输入服务名称关键字搜索"
          />
          <el-button
            size="small"
            icon="el-icon-refresh"
            :loading="servicesLoading"
            @click="refreshServices"
          >
            刷新服务
          </el-button>
        </div>
        <el-table
          :data="relatedServiceOptions"
          size="mini"
          max-height="380"
          @selection-change="selectServices"
          ref="relatedTemplateTable"
        >
          <el-table-column type="selection" width="48"></el-table-column>
          <el-table-column
            label="服务名称"
            prop="serviceName"
            min-width="160"
            show-overflow-tooltip
          ></el-table-column>
          <el-table-column
            label="服务ID"
            prop="serviceId"
            width="120"
            show-overflow-tooltip
          ></el-table-column>
          <el-table-column
            label="服务描述"
            prop="description"
            min-width="180"
            show-overflow-tooltip
          ></el-table-column>
        </el-table>
      </div>
      <div slot="footer" class="fc-related__footer">
        <span class="fc-related__tip">
          已选 {{ relatedServices.length }} 个服务
        </span>
        <div class="fc-related__btns">
          <el-button size="small" @click="cancelRelatedService">
            取消
          </el-button>
          <el-button
            size="small"
            type="primary"
            :loading="relatedSaving"
            @click="addRelatedService"
          >
            确定
          </el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import history from '../history.vue'
import draggable from 'vuedraggable'
import featureApi from '../../../http/Feature'
import testCaseApi from '../../../http/TestCase'
import serviceApi from '../../../http/Service'
import FeatureTemplatePanel from './canvas/feature-template-panel.vue'
import FeatureToolPanel from './canvas/feature-tool-panel.vue'
import FeatureGuidePanel from './canvas/feature-guide-panel.vue'
import { getNodeMeta, isTemplatePoint } from './canvas/node-meta'

// 流程控制与脚本类内置工具：for(2)、if(3)、js代码段(6)、异步线程(7)，
// 以及 templateType 同为 4 的等待执行（按后端 WaitInvoker 区分）。
const FLOW_TEMPLATE_TYPES = [2, 3, 6, 7]
const WAIT_INVOKER_SERVICE =
  'com.zj.client.handler.feature.ability.wait.WaitInvoker'
const DEFAULT_WAIT_TIMEOUT = '5'

function isWaitPoint(point) {
  return (
    !!point &&
    (point.service === WAIT_INVOKER_SERVICE ||
      point.method === 'waitTimeout' ||
      point.name === '等待执行')
  )
}

function findWaitTimeoutParam(point) {
  const params = Array.isArray(point && point.params) ? point.params : []
  return params.find(
    (item) => item && (item.paramKey === 'timeout' || item.key === 'timeout')
  )
}

function isFlowTool(item) {
  if (!item) {
    return false
  }
  const type = Number(
    item.templateType != null ? item.templateType : item.executeType
  )
  if (FLOW_TEMPLATE_TYPES.indexOf(type) > -1) {
    return true
  }
  return (
    item.service === WAIT_INVOKER_SERVICE ||
    item.method === 'waitTimeout' ||
    item.name === '等待执行'
  )
}

export default {
  props: {
    service: String,
    feature: String,
    case: String,
  },
  components: {
    draggable,
    history,
    FeatureTemplatePanel,
    FeatureToolPanel,
    FeatureGuidePanel,
  },
  watch: {
    feature(val) {
      if (val != this.featureId) {
        this.featureInfoLoaded = false
        this.executePointsLoaded = false
        this.featureId = val || ''
        if (this.featureId) {
          this.getFeatureInfo()
          this.getExecutePoint()
        }
      }
    },
    service(val) {
      if (val != this.serviceId) {
        this.serviceId = val || ''
        this.getExecutePoint()
        this.getCaseInfo()
      }
    },
    case(val) {
      if (val != this.caseId) {
        this.caseId = val || ''
        this.getCaseInfo()
      }
    },
  },
  computed: {
    dragOptions() {
      return {
        animation: 150,
        group: 'api',
        pull: true,
        revertClone: true,
        disabled: !this.isEdit,
        ghostClass: 'fc-ghost',
        handle: '.fc-step__handle',
      }
    },
    isShowEmpty() {
      let flag = false
      if (
        this.displayList.length == 0 ||
        this.displayList.length == undefined
      ) {
        flag = true
      }
      if (this.isDrag) {
        flag = false
      }
      return flag
    },
    currentStage() {
      return (
        this.stages.find((stage) => stage.value == this.menuType) ||
        this.stages[1]
      )
    },
    visibleTools() {
      const keyword = (this.filterName || '').trim().toLowerCase()
      return this.featureItemList.filter((item) => {
        if (!item.isTool || isFlowTool(item)) {
          return false
        }
        if (!keyword) {
          return true
        }
        return (
          (item.name || '').toLowerCase().includes(keyword) ||
          (item.description || '').toLowerCase().includes(keyword)
        )
      })
    },
    visibleFlowTools() {
      const keyword = (this.filterName || '').trim().toLowerCase()
      return this.featureItemList.filter((item) => {
        if (!item.isTool || !isFlowTool(item)) {
          return false
        }
        if (!keyword) {
          return true
        }
        return (
          (item.name || '').toLowerCase().includes(keyword) ||
          (item.description || '').toLowerCase().includes(keyword)
        )
      })
    },
    templateGroups() {
      const keyword = (this.filterName || '').trim().toLowerCase()
      const groups = []
      this.serviceGroup.forEach((group) => {
        let list = (group.list || []).filter((item) => !item.isTool)
        if (keyword) {
          list = list.filter(
            (item) =>
              (item.name || '').toLowerCase().includes(keyword) ||
              (item.description || '').toLowerCase().includes(keyword)
          )
        }
        if (list.length) {
          groups.push({
            name: group.name,
            list: list,
          })
        }
      })
      return groups
    },
    relatedServiceOptions() {
      const keyword = (this.filterText || '').trim().toLowerCase()
      return (this.serviceList || []).filter(
        (data) =>
          data.serviceId != this.serviceId &&
          (!keyword ||
            (data.serviceName || '').toLowerCase().includes(keyword))
      )
    },
  },
  data() {
    return {
      displayList: [],
      allPoints: [],
      menuType: '2',
      stages: [
        {
          value: '1',
          label: '预置',
          icon: 'el-icon-s-operation',
          desc: '执行前准备：初始化数据、登录鉴权等前置步骤',
        },
        {
          value: '2',
          label: '执行',
          icon: 'el-icon-video-play',
          desc: '用例主体流程，按编排顺序依次执行',
        },
        {
          value: '3',
          label: '清理',
          icon: 'el-icon-delete',
          desc: '执行后清理：恢复数据、释放资源',
        },
      ],
      isDrag: false,
      dragGroupList: [],
      featureItemList: [],
      isEdit: false,
      featureId: '',
      featureInfo: {},
      filterName: '',
      serviceId: '',
      caseId: '',
      caseInfo: {},
      serviceList: [],
      serviceGroup: [],
      pointTemplate: {},
      showHistoryDrawer: false,
      showGuide: false,
      showRelatedTemplate: false,
      filterText: '',
      relatedServices: [],
      featureInfoLoaded: false,
      executePointsLoaded: false,
      toolOpen: true,
      flowToolOpen: true,
      editHintActive: false,
      editHintTimer: null,
      groupOpen: {},
      saving: false,
      debugging: false,
      pointsLoading: false,
      templatesLoading: false,
      servicesLoading: false,
      relatedSaving: false,
      servicesPromise: null,
      pendingLoopFix: false,
      loopFixSaving: false,
    }
  },
  methods: {
    hasUnsavedChanges() {
      return this.isEdit
    },
    getDraftKey() {
      return `windy:feature-config-draft:${this.featureId}`
    },
    saveDraft() {
      if (!this.isEdit || !this.featureId) {
        return false
      }
      try {
        sessionStorage.setItem(
          this.getDraftKey(),
          JSON.stringify({
            featureId: this.featureId,
            caseId: this.caseId,
            allPoints: this.allPoints,
            menuType: this.menuType,
          })
        )
        return true
      } catch (e) {
        return false
      }
    },
    clearDraft() {
      try {
        sessionStorage.removeItem(this.getDraftKey())
      } catch (e) {
        // sessionStorage 不可用时不影响正常编辑。
      }
    },
    restoreDraft() {
      let draft = null
      try {
        let draftString = sessionStorage.getItem(this.getDraftKey())
        draft = draftString ? JSON.parse(draftString) : null
      } catch (e) {
        draft = null
      }

      if (
        !draft ||
        draft.featureId != this.featureId ||
        draft.caseId != this.caseId ||
        !Array.isArray(draft.allPoints)
      ) {
        this.clearDraft()
        return
      }

      this.allPoints = draft.allPoints.map((point) => {
        if (!point) {
          return point
        }
        if (point.editDesc === undefined) {
          point.editDesc = false
        }
        if (point.desc === undefined) {
          point.desc = point.description || ''
        }
        if (point.isActive === undefined) {
          point.isActive = false
        }
        return point
      })
      this.menuType = draft.menuType || '2'
      this.isEdit = true
      this.displayExepoints()
      this.clearDraft()
      this.$notify.success('已恢复登录前未保存的用例编辑内容')
    },
    tryRestoreDraft() {
      if (
        this.featureId &&
        this.featureInfoLoaded &&
        this.executePointsLoaded
      ) {
        this.restoreDraft()
      }
    },
    selectServices(array) {
      this.relatedServices = []
      array.forEach((e) => {
        this.relatedServices.push(e.serviceId)
      })
    },
    startShowRelated() {
      this.showRelatedTemplate = true
    },
    cancelRelatedService() {
      this.showRelatedTemplate = false
      this.relatedServices = []
    },
    addRelatedService() {
      if (!this.relatedServices.length) {
        this.$notify.warning('请先选择关联的服务')
        return
      }
      if (this.relatedSaving) {
        return
      }
      let item = {
        serviceId: this.serviceId,
        relatedServiceIds: this.relatedServices,
      }
      this.relatedSaving = true
      featureApi
        .addRelatedService(item)
        .then((res) => {
          if (res.data) {
            this.$notify.success('关联服务成功')
            this.cancelRelatedService()
            this.getCaseInfo()
          } else {
            this.$notify.error('关联服务失败')
          }
        })
        .catch(() => {})
        .then(() => {
          this.relatedSaving = false
        })
    },
    getFeatureInfo() {
      if (!this.featureId) {
        return
      }
      featureApi
        .getFeatureDetail(this.featureId)
        .then((res) => {
          this.featureInfo = res.data || {}
          this.featureInfoLoaded = true
          this.tryRestoreDraft()
          this.tryAutoFixLoopCount()
        })
        .catch(() => {})
    },
    isShowTemplate(point) {
      return (
        point.executeType == 1 ||
        point.executeType == 4 ||
        point.executeType == 5
      )
    },
    isTemplatePoint(type) {
      return isTemplatePoint(type)
    },
    metaOf(point) {
      return getNodeMeta(point && point.executeType)
    },
    displayTitle(point) {
      return point.description || point.name || '未命名执行点'
    },
    summaryOf(point) {
      const type = Number(point.executeType)
      if (type === 6) {
        return 'JavaScript 脚本'
      }
      if (type === 2) {
        return `循环 ${point.method || '-'} 次`
      }
      if (type === 3) {
        if (point.service) {
          try {
            const condition = JSON.parse(point.service)
            if (condition) {
              const parts = [condition.compareKey, condition.operator]
              if (condition.operator != 'not_null' && condition.expectValue) {
                parts.push(condition.expectValue)
              }
              const text = parts.filter(Boolean).join(' ')
              if (text) {
                return `条件：${text}`
              }
            }
          } catch (e) {
            // 非法条件 JSON 时降级为默认描述
          }
        }
        if (point.method) {
          return `条件：${point.method}`
        }
        return '条件满足时执行分支'
      }
      if (type === 7) {
        return `最长等待 ${point.method || '-'} 秒`
      }
      if (point.params && point.params.length) {
        let text = `${point.params.length} 个参数`
        if (point.compareDefine && point.compareDefine.length) {
          text += ` · ${point.compareDefine.length} 条断言`
        }
        return text
      }
      if (point.compareDefine && point.compareDefine.length) {
        return `${point.compareDefine.length} 条断言`
      }
      if (point.executePoints && point.executePoints.length) {
        return `${point.executePoints.length} 个子步骤`
      }
      return point.name || '执行点'
    },
    showExecutePoint(point) {
      if (!point.pointId) {
        return
      }
      if (!point.templateId) {
        this.pointTemplate = {}
        return
      }
      featureApi
        .getExecutePointTemplate(point.pointId)
        .then((res) => {
          this.pointTemplate = res.data || {}
        })
        .catch(() => {})
    },
    hideTemplate() {
      this.pointTemplate = {}
    },
    isGroupOpen(name) {
      return this.groupOpen[name] !== false
    },
    toggleGroup(name) {
      this.$set(this.groupOpen, name, !this.isGroupOpen(name))
    },
    cloneLibraryItem(item) {
      return JSON.parse(JSON.stringify(item))
    },
    refreshLibrary() {
      if (this.templatesLoading) {
        return
      }
      this.getCaseInfo()
    },
    onContextmenu(event) {
      this.$contextmenu({
        items: [
          {
            label: '粘贴执行点',
            disabled: !this.isEdit,
            onClick: () => {
              this.pasteExecutePoint()
            },
          },
        ],
        event,
        zIndex: 3000,
        customClass: 'fc-contextmenu',
        minWidth: 230,
      })
      return true
    },
    pasteExecutePoint() {
      let copyString = localStorage.getItem('copyItem')
      let pasteItem = null
      if (copyString) {
        try {
          pasteItem = JSON.parse(copyString)
        } catch (e) {
          pasteItem = null
        }
      }
      if (!pasteItem || typeof pasteItem !== 'object') {
        this.$message.warning('暂无可粘贴的组件，请先点击组件的复制按钮')
        return
      }
      pasteItem.randomId = this.$utils.randomString(20)
      pasteItem.writeType = '1'
      pasteItem.testStage = parseInt(this.menuType)
      pasteItem.pointId = null
      pasteItem.id = this.displayList.length
      pasteItem.isActive = true
      pasteItem.editDesc = false
      if (pasteItem.desc === undefined) {
        pasteItem.desc = pasteItem.description || ''
      }
      this.ensureWaitTimeout(pasteItem)
      this.allPoints.push(pasteItem)
      this.isEdit = true
      this.displayExepoints()
    },
    copyExecutePoint(copyItem) {
      localStorage.setItem('copyItem', JSON.stringify(copyItem))
      this.$notify.success(
        `执行点[${copyItem.description || copyItem.name || ''}]已复制，可在画布右键、按 Ctrl+V 或点击「粘贴」放入画布`
      )
    },
    handlePasteShortcut(event) {
      if (!this.isEdit) {
        return
      }
      const key = String(event.key || '').toLowerCase()
      if (!(event.ctrlKey || event.metaKey) || key !== 'v') {
        return
      }
      if (!this.$el || this.$el.offsetParent === null) {
        return
      }
      const target = event.target
      if (target && typeof target.closest === 'function') {
        const editing = target.closest(
          'input, textarea, select, .el-input, .el-textarea, [contenteditable="true"]'
        )
        if (editing) {
          return
        }
      }
      event.preventDefault()
      this.pasteExecutePoint()
    },
    onCardHeadDblClick(event, executePoint) {
      const target = event && event.target
      if (!target || typeof target.closest !== 'function') {
        return
      }
      if (executePoint.editDesc) {
        return
      }
      const interactive = target.closest(
        [
          '.fc-card__title',
          '.fc-card__ops',
          '.fc-step__handle',
          '.el-input',
          'button',
          'input',
          'textarea',
          'select',
          'a',
        ].join(',')
      )
      if (interactive) {
        return
      }
      this.toggleActive(executePoint)
    },
    toggleActive(executePoint) {
      this.$set(executePoint, 'isActive', !executePoint.isActive)
    },
    startEditDesc(point) {
      if (!this.isEdit || point.editDesc) {
        return
      }
      this.$set(point, 'editDesc', true)
      this.$set(point, 'desc', point.description || '')
    },
    saveEditDesc(point) {
      this.$set(point, 'description', point.desc)
      this.$set(point, 'editDesc', false)
    },
    cancelEditDesc(point) {
      this.$set(point, 'editDesc', false)
    },
    deleteExecutePoint(index, pointId) {
      if (!pointId) {
        this.removeItem(this.displayList[index])
        this.displayExepoints()
        return
      }
      this.deletePoint(pointId, index)
    },
    deletePoint(pointId, index) {
      featureApi
        .deleteExecutePoint(pointId)
        .then((res) => {
          if (res.data == 1) {
            if (index !== undefined) {
              this.removeItem(this.displayList[index])
              this.displayExepoints()
            } else {
              this.removeItemByPointId(pointId)
              this.displayExepoints()
            }
            this.$notify.success('删除执行点成功')
            return
          }
          this.$message.warning('删除执行点失败')
        })
        .catch(() => {})
    },
    removeItemByPointId(pointId) {
      const idx = this.allPoints.findIndex((e) => e.pointId == pointId)
      if (idx > -1) {
        this.allPoints.splice(idx, 1)
      }
    },
    removeItem(item) {
      if (!item) {
        return
      }
      let index = -1
      for (let i in this.allPoints) {
        if (this.allPoints[i]['randomId'] === item.randomId) {
          index = i
          break
        }
      }
      if (index == -1) {
        return
      }
      this.allPoints.splice(index, 1)
    },
    startDebug() {
      if (this.debugging) {
        return
      }
      if (this.loopFixSaving) {
        return
      }
      if (this.pendingLoopFix) {
        this.tryAutoFixLoopCount()
        this.$message.warning('正在自动修正循环次数为 1，请稍后重试调试')
        return
      }
      if (!this.validateBeforeSave()) {
        return
      }
      this.debugging = true
      featureApi
        .startFeature(this.featureId)
        .then((res) => {
          if (res.data) {
            this.$notify.success('开始执行，请查看运行日志')
          } else {
            this.$notify.error('执行失败')
          }
        })
        .catch(() => {})
        .then(() => {
          this.debugging = false
        })
    },
    resetOrder() {
      this.bindStepPoints()
      this.allPoints.sort((m, n) => {
        let before = m.testStage
        let current = n.testStage
        if (before > current) {
          return 1
        }
        if (before < current) {
          return -1
        }
        return 0
      })
    },
    isPositiveCount(value) {
      if (value === '' || value === null || value === undefined) {
        return false
      }
      const count = Number(value)
      return !isNaN(count) && count > 0
    },
    tryAutoFixLoopCount() {
      if (
        !this.pendingLoopFix ||
        !this.featureId ||
        !this.featureInfoLoaded ||
        !this.executePointsLoaded ||
        this.isEdit ||
        this.loopFixSaving
      ) {
        return
      }
      this.loopFixSaving = true
      this.pendingLoopFix = false
      let data = this.convertFeatureData(true)
      featureApi
        .updateFeature(data)
        .then(() => {
          this.$notify.success('循环次数已自动修正为 1 并保存')
          this.getExecutePoint()
        })
        .catch(() => {
          this.pendingLoopFix = true
          this.$notify.warning(
            '循环次数自动修正保存失败，请在用例配置中重新保存'
          )
        })
        .then(() => {
          this.loopFixSaving = false
        })
    },
    ensureWaitTimeout(point) {
      if (!isWaitPoint(point)) {
        return
      }
      const target = findWaitTimeoutParam(point)
      if (!target) {
        if (!Array.isArray(point.params)) {
          this.$set(point, 'params', [])
        }
        point.params.push({
          paramKey: 'timeout',
          type: 'Long',
          description: '等待时间，单位秒',
          value: DEFAULT_WAIT_TIMEOUT,
        })
        return
      }
      const value = target.value
      if (
        value === undefined ||
        value === null ||
        String(value).trim() === ''
      ) {
        this.$set(target, 'value', DEFAULT_WAIT_TIMEOUT)
      }
    },
    validateWaitPoints(points) {
      const list = Array.isArray(points) ? points : []
      for (let i = 0; i < list.length; i++) {
        const point = list[i]
        if (!point) {
          continue
        }
        if (isWaitPoint(point)) {
          const param = findWaitTimeoutParam(point)
          const raw = param ? param.value : ''
          const text =
            raw === undefined || raw === null ? '' : String(raw).trim()
          if (!text) {
            this.$message.warning(
              `等待执行点「${this.displayTitle(point)}」的等待时长不能为空`
            )
            return false
          }
          if (text.indexOf('$') === -1 && !/^[1-9]\d*$/.test(text)) {
            this.$message.warning(
              `等待执行点「${this.displayTitle(point)}」的等待时长必须为大于 0 的整数（秒）`
            )
            return false
          }
        }
        if (Array.isArray(point.executePoints)) {
          if (!this.validateWaitPoints(point.executePoints)) {
            return false
          }
        }
      }
      return true
    },
    validateBeforeSave() {
      if (!this.validateWaitPoints(this.allPoints)) {
        return false
      }
      for (let i = 0; i < this.allPoints.length; i++) {
        const point = this.allPoints[i]
        if (!point || Number(point.executeType) !== 2) {
          continue
        }
        const points = point.executePoints
        if (!Array.isArray(points) || !points.length) {
          this.$message.warning(
            `循环执行点「${this.displayTitle(point)}」未配置循环体子步骤，请先拖入组件`
          )
          return false
        }
        const count = Number(point.method)
        if (
          point.method === '' ||
          point.method === null ||
          point.method === undefined ||
          isNaN(count) ||
          count <= 0
        ) {
          this.$message.warning(
            `循环执行点「${this.displayTitle(point)}」的循环次数必须大于 0`
          )
          return false
        }
      }
      return true
    },
    saveConfig() {
      if (this.saving) {
        return
      }
      if (!this.validateBeforeSave()) {
        return
      }
      this.displayList.forEach((e) => {
        e.editDesc = false
      })
      let data = this.convertFeatureData()
      this.saving = true
      featureApi
        .updateFeature(data)
        .then(() => {
          this.$notify.success('保存成功')
          this.isEdit = false
          this.clearDraft()
          this.getExecutePoint()
        })
        .catch(() => {})
        .then(() => {
          this.saving = false
        })
    },
    convertFeatureData(skipReset) {
      let index = 0
      let array = []
      if (!skipReset) {
        this.resetOrder()
      }
      this.allPoints.forEach((e) => {
        let item = {
          method: e.method,
          name: e.name,
          invokeType: e.invokeType,
          description: e.description,
          service: e.service,
          headers: e.headers,
          relatedId: e.relatedId,
        }

        if (e.executeType == 2 || e.executeType == 3 || e.executeType == 7) {
          item.executePoints = e.executePoints
        } else {
          item.params = e.params
        }

        array.push({
          pointId: e.pointId,
          featureId: this.featureId,
          templateId: e.templateId,
          testStage: e.testStage,
          sortOrder: index,
          executorUnit: item,
          compareDefine: e.compareDefine,
          variableDefine: e.variableDefine,
          executeType: e.executeType,
          description: e.description,
        })
        index++
      })
      return {
        featureId: this.featureId,
        parentId: this.featureInfo.parentId,
        testFeatures: array,
      }
    },
    cancelEdit() {
      this.isEdit = false
      this.clearDraft()
      this.getExecutePoint()
    },
    clickEdit() {
      this.isEdit = !this.isEdit
      if (this.isEdit) {
        this.clearEditHint()
      }
    },
    clearEditHint() {
      if (this.editHintTimer) {
        clearTimeout(this.editHintTimer)
        this.editHintTimer = null
      }
      this.editHintActive = false
    },
    triggerEditHint() {
      if (this.isEdit || this.editHintActive) {
        return
      }
      this.editHintActive = true
      this.editHintTimer = setTimeout(() => {
        this.editHintActive = false
        this.editHintTimer = null
      }, 2500)
      this.$message.warning('请先点击「用例配置」后再拖拽组件')
    },
    dragEnd() {
      // 每当拖拽的时候，整理下所有执行点的顺序，重新排序时不会错乱
      let array = JSON.parse(JSON.stringify(this.allPoints))
      let groups = {}
      array.forEach((e) => {
        let key = e.testStage + ''
        if (!groups[key]) {
          groups[key] = []
        }
        groups[key].push(e)
      })
      groups[this.menuType] = this.displayList
      let result = []
      Object.values(groups).forEach((group) => {
        result = result.concat(group)
      })
      this.allPoints = result
      this.isDrag = false
    },
    addItem(e) {
      let base = this.dragGroupList[e.oldIndex]
      if (!base) {
        this.isDrag = false
        this.displayExepoints()
        return
      }
      let item = JSON.parse(JSON.stringify(base))
      item.isActive = true
      item.randomId = this.$utils.randomString(20)
      item.writeType = '1'
      item.sortOrder = e.newIndex
      item.testStage = parseInt(this.menuType)
      item.pointId = null
      item.editDesc = false
      item.desc = item.description || ''
      this.ensureWaitTimeout(item)
      this.allPoints.push(item)
      this.isEdit = true
      this.isDrag = false
      this.displayExepoints()
    },
    refreshValue(update) {
      if (!update || !update.data) {
        return
      }
      // 删除添加到 if 或者 for 中的执行点（未保存的节点没有 pointId，也需要从外层移除）
      let removeArray = []
      if (update.data.executePoints) {
        update.data.executePoints.forEach((e) => {
          if (e.randomId) {
            removeArray.push(e.randomId)
          }
        })
      }

      this.allPoints = this.allPoints.filter((e) => {
        let result = removeArray.indexOf(e.randomId) < 0
        if (!result && e.pointId) {
          this.deletePoint(e.pointId)
        }
        return result
      })

      // 原地更新，保持子编辑器持有的对象引用一致
      const target = this.allPoints.find(
        (e) => e.randomId == update.data.randomId
      )
      if (target) {
        Object.keys(update.data).forEach((key) => {
          this.$set(target, key, update.data[key])
        })
      }
      this.isDrag = false
      this.displayExepoints()
    },
    startDrag(event, item) {
      if (!this.isEdit) {
        this.triggerEditHint()
      }
      this.dragGroupList = item.list
      this.isDrag = true
    },
    libraryDragEnd() {
      this.isDrag = false
    },
    selectStage(value) {
      if (this.menuType == value) {
        return
      }
      this.menuType = value
      this.selectTestStep()
    },
    selectTestStep() {
      this.bindStepPoints()
      this.displayExepoints()
    },
    bindStepPoints() {
      if (this.displayList.length == 0) {
        return
      }
      let currentStage = this.displayList[0].testStage
      let array = this.allPoints.filter((e) => {
        return e.testStage != currentStage
      })
      this.allPoints = array.concat(
        JSON.parse(JSON.stringify(this.displayList))
      )
    },
    getExecutePoint() {
      if (!this.featureId) {
        return
      }
      this.pointsLoading = true
      this.executePointsLoaded = false
      featureApi
        .getExecutePoints(this.featureId)
        .then((res) => {
          const list = (res && res.data) || []
          const allPoints = []
          let needFixLoop = false
          list.forEach((e) => {
            let executePoint = e.executorUnit || {}
            let method = executePoint.method
            // 历史数据或未保存的循环次数可能是 0/空，统一按 1 次展示并回写
            if (Number(e.executeType) === 2 && !this.isPositiveCount(method)) {
              method = '1'
              needFixLoop = true
            }
            allPoints.push({
              id: e.sortOrder,
              pointId: e.pointId,
              templateId: e.templateId,
              relatedId: executePoint.relatedId,
              name: executePoint.name,
              method: method,
              service: executePoint.service,
              description: e.description,
              invokeType: executePoint.invokeType,
              headers: executePoint.headers,
              params: executePoint.params,
              executePoints: executePoint.executePoints,
              compareDefine: e.compareDefine,
              variableDefine: e.variableDefine,
              writeType: '1',
              executeType: e.executeType,
              randomId: this.$utils.randomString(20),
              testStage: e.testStage,
              isActive: false,
              editDesc: false,
              desc: e.description || '',
            })
          })
          this.allPoints = allPoints
          this.pendingLoopFix = needFixLoop
          this.menuType = '2'
          this.displayExepoints()
          this.executePointsLoaded = true
          this.tryRestoreDraft()
          this.tryAutoFixLoopCount()
        })
        .catch(() => {})
        .then(() => {
          this.pointsLoading = false
        })
    },
    fetchServices() {
      this.servicesLoading = true
      return serviceApi
        .getServices()
        .then((res) => {
          this.serviceList = res.data || []
          return this.serviceList
        })
        .catch(() => {
          return this.serviceList || []
        })
        .then((services) => {
          this.servicesLoading = false
          return services
        })
    },
    ensureServices() {
      if (this.serviceList && this.serviceList.length) {
        return Promise.resolve(this.serviceList)
      }
      if (this.servicesPromise) {
        return this.servicesPromise
      }
      const promise = this.fetchServices().then((services) => {
        this.servicesPromise = null
        return services
      })
      this.servicesPromise = promise
      return promise
    },
    refreshServices() {
      this.servicesPromise = null
      this.fetchServices()
    },
    getServices() {
      return this.ensureServices()
    },
    getCaseInfo() {
      if (!this.caseId) {
        this.caseId =
          this.$route && this.$route.query ? this.$route.query.caseId : ''
      }
      if (!this.caseId) {
        this.featureItemList = []
        this.serviceGroup = []
        return
      }
      testCaseApi
        .getTestCaseDetail(this.caseId)
        .then((res) => {
          this.caseInfo = res.data || {}
          this.loadTemplates()
        })
        .catch(() => {})
    },
    loadTemplates() {
      this.templatesLoading = true
      if (this.caseInfo.caseType == 2) {
        featureApi
          .getAllTemplates()
          .then((res) => {
            let array = (res && res.data) || []
            let serviceIds = []
            array.forEach((e) => {
              e.isTool = e.templateType != 1
              e.executeType = e.templateType
              e.service = e.service ? e.service : ''
              if (e.owner && serviceIds.indexOf(e.owner) == -1) {
                serviceIds.push(e.owner)
              }
            })
            const idString = Array.from(serviceIds).join(',')
            if (!idString) {
              this.exchangeGroup(array, this.serviceList)
              this.featureItemList = array
              return null
            }
            return serviceApi.getServicesByIds(idString).then((serviceRes) => {
              this.exchangeGroup(array, serviceRes.data || [])
              this.featureItemList = array
            })
          })
          .catch(() => {})
          .then(() => {
            this.templatesLoading = false
          })
        return
      }
      if (!this.serviceId) {
        this.featureItemList = []
        this.serviceGroup = []
        this.templatesLoading = false
        return
      }
      featureApi
        .getServiceTemplates(this.serviceId)
        .then((res) => {
          let array = (res && res.data) || []
          array.forEach((e) => {
            e.isTool = e.templateType != 1
            e.executeType = e.templateType
            e.service = e.service ? e.service : ''
          })
          return this.ensureServices().then((services) => {
            this.exchangeGroup(array, services)
            this.featureItemList = array
          })
        })
        .catch(() => {})
        .then(() => {
          this.templatesLoading = false
        })
    },
    exchangeGroup(array, services) {
      let serviceTemplateMap = {}
      array.forEach((e) => {
        let list = serviceTemplateMap[e.owner]
        if (!list) {
          list = []
        }

        list.push(e)
        serviceTemplateMap[e.owner] = list
      })

      // 将服务列表转成新的对象
      const serviceMap = (services || this.serviceList || []).reduce(
        (acc, item) => {
          acc[item.serviceId] = item.serviceName
          return acc
        },
        {}
      )

      let groupList = []
      for (let key in serviceTemplateMap) {
        if (key && key != '') {
          let service = serviceMap[key]
          if (service) {
            groupList.push({
              name: service,
              isActive: false,
              showList: false,
              list: serviceTemplateMap[key],
            })
          }
        }
      }
      this.serviceGroup = groupList
    },
    displayExepoints() {
      let array = []
      let stage = parseInt(this.menuType)
      this.allPoints.forEach((e) => {
        if (e.testStage == stage) {
          array.push(e)
        }
      })
      this.displayList = array
    },
    stageCount(value) {
      const stage = parseInt(value)
      return this.allPoints.filter((e) => e.testStage == stage).length
    },
  },
  beforeDestroy() {
    this.clearEditHint()
    window.removeEventListener('keydown', this.handlePasteShortcut)
  },
  created() {
    this.featureId = this.feature || ''
    this.serviceId = this.service || ''
    this.caseId =
      this.case ||
      (this.$route && this.$route.query ? this.$route.query.caseId : '') ||
      ''
    this.getServices()
    if (this.featureId) {
      this.getFeatureInfo()
      this.getExecutePoint()
    }
    this.getCaseInfo()
    window.addEventListener('keydown', this.handlePasteShortcut)
  },
}
</script>

<style lang="less" scoped>
.fc {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: calc(100vh - var(--wd-topbar-height) - 268px);
  min-height: 460px;
}

.fc-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.fc-stages {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.fc-stage {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;

  i {
    font-size: 13px;
  }

  &:hover {
    color: var(--wd-text-1);
  }

  &.is-active {
    color: var(--wd-brand-hover);
    background: var(--wd-surface);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);

    .fc-stage__count {
      color: var(--wd-brand-hover);
      background: var(--wd-brand-soft);
    }
  }
}

.fc-stage__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
}

.fc-actions {
  display: flex;
  align-items: center;
  gap: 8px;

  .el-button + .el-button {
    margin-left: 0;
  }
}

/* 未开启编辑时拖拽组件：编辑按钮呼吸闪动提示 */
.fc-edit-btn.is-hinting {
  animation: fc-edit-hint 0.8s ease-in-out 3;
}

@keyframes fc-edit-hint {
  0%,
  100% {
    box-shadow: 0 0 0 0 transparent;
  }

  50% {
    background-color: var(--wd-brand-soft);
    border-color: var(--wd-brand);
    color: var(--wd-brand-hover);
    box-shadow: 0 0 0 3px var(--wd-brand-ring),
      0 0 18px 3px var(--wd-brand-glow);
  }
}

.fc-editing {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 14px;
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 12px;
  font-weight: 500;
}

.fc-editing__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--wd-warning);
}

.fc-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
}

.fc-canvas {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background-color: var(--wd-surface-2);
  background-image: linear-gradient(
      var(--wd-grid-line) 1px,
      transparent 1px
    ),
    linear-gradient(90deg, var(--wd-grid-line) 1px, transparent 1px);
  background-size: 22px 22px;
  overflow: hidden;
}

.fc-canvas__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}

.fc-canvas__title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;

  > i {
    color: var(--wd-brand-hover);
    font-size: 14px;
  }
}

.fc-canvas__name {
  color: var(--wd-text-1);
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
}

.fc-canvas__desc {
  color: var(--wd-text-3);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fc-canvas__tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.fc-canvas__hint {
  color: var(--wd-text-3);
  font-size: 11.5px;
  white-space: nowrap;
}

.fc-paste-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;

  i {
    font-size: 12px;
  }

  &:hover {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.fc-canvas__scroll {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.fc-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 56px 12px;
  color: var(--wd-text-3);
  font-size: 13px;

  i {
    font-size: 22px;
  }
}

.fc-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 280px;
  margin: 14px 16px 20px;
  padding: 40px 20px;
  box-sizing: border-box;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  text-align: center;
}

.fc-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 18px;
}

.fc-empty__title {
  color: var(--wd-text-1);
  font-size: 14px;
  font-weight: 600;
}

.fc-empty__desc {
  max-width: 360px;
  color: var(--wd-text-3);
  font-size: 12.5px;
  line-height: 1.6;
}

.fc-list {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 120px;
  box-sizing: border-box;
  padding: 12px 16px 24px;
}

.fc-step {
  display: flex;
  align-items: stretch;
  gap: 8px;
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
}

.fc-step__rail {
  flex: 0 0 26px;
  width: 26px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding-top: 11px;
}

.fc-step__handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 20px;
  height: 26px;
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  font-size: 13px;
  cursor: grab;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-surface-3);
  }

  &:active {
    cursor: grabbing;
  }
}

.fc-step__index {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 50%;
  background: var(--wd-surface);
  color: var(--wd-text-2);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
}

.fc-step__line {
  flex: 1;
  width: 1px;
  min-height: 12px;
  margin: 2px 0;
  background: linear-gradient(
      to bottom,
      var(--wd-border-strong) 40%,
      transparent 0
    )
    0 0 / 1px 6px repeat-y;
}

.fc-card {
  --fc-accent: var(--wd-brand);
  --fc-soft: var(--wd-brand-soft);

  &.is-purple {
    --fc-accent: var(--wd-purple);
    --fc-soft: var(--wd-purple-soft);
  }
  &.is-warning {
    --fc-accent: var(--wd-warning);
    --fc-soft: var(--wd-warning-soft);
  }
  &.is-cyan {
    --fc-accent: var(--wd-brand-cyan);
    --fc-soft: var(--wd-brand-cyan-soft);
  }
  &.is-info {
    --fc-accent: var(--wd-info);
    --fc-soft: var(--wd-info-soft);
  }

  flex: 1;
  min-width: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }

  &.is-expanded {
    border-color: var(--wd-border-strong);
    box-shadow: inset 2px 0 0 var(--fc-accent),
      0 10px 24px -22px rgba(0, 0, 0, 0.65);
  }
}

.fc-ghost {
  opacity: 0.45;
}

.fc-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 46px;
  padding: 7px 10px 7px 8px;
  user-select: none;
}

.fc-type-icon,
.fc-lib-item__icon {
  --x-accent: var(--wd-brand);
  --x-soft: var(--wd-brand-soft);

  &.is-purple {
    --x-accent: var(--wd-purple);
    --x-soft: var(--wd-purple-soft);
  }
  &.is-warning {
    --x-accent: var(--wd-warning);
    --x-soft: var(--wd-warning-soft);
  }
  &.is-cyan {
    --x-accent: var(--wd-brand-cyan);
    --x-soft: var(--wd-brand-cyan-soft);
  }
  &.is-info {
    --x-accent: var(--wd-info);
    --x-soft: var(--wd-info-soft);
  }

  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--x-soft);
  color: var(--x-accent);
}

.fc-type-icon {
  width: 28px;
  height: 28px;
  border-radius: var(--wd-radius-sm);
  font-size: 14px;
}

.fc-card__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fc-card__title-row {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.fc-card__title {
  max-width: 100%;
  color: var(--wd-text-1);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fc-card__title-input {
  width: 220px;
  max-width: 100%;
  user-select: text;

  ::v-deep input {
    user-select: text;
  }
}

.fc-title-op {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-surface-3);
  }

  &.is-ok {
    color: var(--wd-success);

    &:hover {
      color: var(--wd-success);
      background: var(--wd-success-soft);
    }
  }
}

.fc-type-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 6px;
  border-radius: 8px;
  background: var(--fc-soft);
  color: var(--fc-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
}

.fc-card__meta {
  color: var(--wd-text-3);
  font-size: 11.5px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fc-card__ops {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0;
}

.fc-template-empty {
  padding: 6px 2px;
  color: #909399;
  font-size: 12px;
  line-height: 1.6;
}

.fc-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-surface-3);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &.is-danger:hover {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }
}

.fc-var-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 20px;
  margin-right: 2px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--wd-brand-cyan-soft);
  color: var(--wd-brand-cyan);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  cursor: default;

  i {
    font-size: 10.5px;
  }
}

.fc-var-pop__title {
  margin-bottom: 6px;
  color: var(--wd-text-2);
  font-size: 12px;
  font-weight: 600;
}

.fc-var-pop__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;

  li {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--wd-text-2);
    font-size: 12px;
    line-height: 1.5;

    i {
      color: var(--wd-text-3);
      font-size: 10px;
    }

    span {
      font-family: var(--wd-font-mono);
      word-break: break-all;
    }
  }
}

.fc-card__body {
  padding: 10px 12px 12px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}

.fc-library {
  flex: 0 0 232px;
  width: 232px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  overflow: hidden;
}

.fc-library__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 10px 10px 12px;
  border-bottom: 1px solid var(--wd-border);
}

.fc-library__title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--wd-text-1);
  font-size: 13px;
  font-weight: 600;

  i {
    color: var(--wd-brand-hover);
    font-size: 14px;
  }
}

.fc-library__search {
  padding: 8px 10px 4px;
}

.fc-library__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 10px 14px;
}

.fc-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.fc-group__head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 4px 2px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: color 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
  }

  > .el-icon-caret-right {
    font-size: 12px;
    color: var(--wd-text-3);
    transition: transform 0.16s ease;

    &.is-open {
      transform: rotate(90deg);
    }
  }

  &--static {
    cursor: default;
  }
}

.fc-group__name {
  flex: none;
}

.fc-group__count {
  margin-left: auto;
}

.fc-service__count,
.fc-group__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
}

.fc-link-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 6px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-brand-hover);
  font-family: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: background 0.16s ease;

  &:hover {
    background: var(--wd-brand-soft);
  }

  i {
    font-size: 11px;
  }
}

.fc-service {
  margin-left: 4px;
  padding-left: 6px;
  border-left: 1px dashed var(--wd-border);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.fc-service__head {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 4px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-surface-2);
  }

  > .el-icon-caret-right {
    flex: none;
    font-size: 11px;
    color: var(--wd-text-3);
    transition: transform 0.16s ease;

    &.is-open {
      transform: rotate(90deg);
    }
  }
}

.fc-service__name {
  flex: 1;
  min-width: 0;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fc-service__count {
  flex: none;
}

.fc-lib-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 8px;
}

.fc-lib-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  cursor: grab;
  transition: all 0.16s ease;

  &:hover {
    border-color: var(--wd-brand-ring);
    background: var(--wd-surface);
    box-shadow: 0 0 0 2px var(--wd-brand-soft);

    .fc-lib-item__grip {
      opacity: 0.8;
    }
  }

  &:active {
    cursor: grabbing;
  }
}

.fc-lib-item__icon {
  width: 26px;
  height: 26px;
  border-radius: var(--wd-radius-xs);
  font-size: 13px;
}

.fc-lib-item__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fc-lib-item__name {
  color: var(--wd-text-1);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fc-lib-item__desc {
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fc-lib-item__grip {
  flex: none;
  color: var(--wd-text-3);
  font-size: 12px;
  opacity: 0;
  transition: opacity 0.16s ease;
}

.fc-lib-empty {
  padding: 14px 8px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 12px;
  text-align: center;
}

.fc-related {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fc-related__bar {
  display: flex;
  align-items: center;
  gap: 8px;

  .el-input {
    flex: 1;
  }
}

.fc-related__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.fc-related__tip {
  color: var(--wd-text-3);
  font-size: 12px;
}

.fc-related__btns {
  display: flex;
  gap: 8px;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.fc ::v-deep .el-icon-refresh.is-loading {
  animation: fc-spin 0.9s linear infinite;
}

@keyframes fc-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* 只读态输入值保持可读性 */
.fc ::v-deep .el-input.is-disabled .el-input__inner,
.fc ::v-deep .el-textarea.is-disabled .el-textarea__inner {
  color: var(--wd-text-1);
  -webkit-text-fill-color: var(--wd-text-1);
  background-color: var(--wd-surface-2);
  border-color: var(--wd-border);
  cursor: default;
}

.fc ::v-deep .el-checkbox.is-disabled .el-checkbox__label {
  color: var(--wd-text-2);
}

@media (max-width: 1180px) {
  .fc-library {
    flex-basis: 212px;
    width: 212px;
  }
}

@media (max-width: 960px) {
  .fc {
    height: auto;
    min-height: 520px;
  }

  .fc-body {
    flex-direction: column;
  }

  .fc-canvas {
    height: 520px;
  }

  .fc-library {
    flex: none;
    width: 100%;
    max-height: 420px;
    height: 360px;
  }
}

/* 历史日志抽屉：外层抽屉挂载到 body，保证全屏展示时层级正常 */
.history-log-drawer {
  ::v-deep .el-drawer {
    max-width: 100vw;
    background: var(--wd-surface);
    border-left: 1px solid var(--wd-border);
    box-shadow: var(--wd-shadow-pop);
  }

  ::v-deep .el-drawer__header {
    padding: 16px 20px;
    border-bottom: 1px solid var(--wd-border);
    color: var(--wd-text-1);
    font-size: 15px;
    font-weight: 600;
  }

  ::v-deep .el-drawer__body {
    padding: 16px 20px 20px;
    overflow-y: auto;
  }
}
</style>

<style lang="less">
.fc-contextmenu.menu {
  padding: 4px 0 !important;
  border: 1px solid var(--wd-border-strong) !important;
  border-radius: var(--wd-radius-sm) !important;
  background: var(--wd-surface-2) !important;
  box-shadow: var(--wd-shadow-pop) !important;

  .menu_item {
    line-height: 30px !important;
    font-size: 12.5px !important;
    color: var(--wd-text-2);
  }

  .menu_item__available {
    color: var(--wd-text-1) !important;

    &:hover {
      background: var(--wd-brand-soft) !important;
      color: var(--wd-brand-hover) !important;
    }
  }

  .menu_item__disabled {
    color: var(--wd-text-3) !important;
    cursor: not-allowed;
  }
}
</style>
