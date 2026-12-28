<template>
  <div class="page template-page">
    <page-header
      title="模版管理"
      description="维护执行点模版，支持手动创建、API 自动生成与插件扫描导入"
    >
      <template #actions>
        <el-button icon="el-icon-magic-stick" @click="triggerApiDialog"
          >API 生成模版</el-button
        >
        <el-button type="primary" icon="el-icon-plus" @click="startCreate"
          >手动创建模版</el-button
        >
      </template>
    </page-header>

    <!-- 顶部服务与查询条 -->
    <div class="top-bar">
      <span class="top-bar__label">服务</span>
      <el-select
        v-model="serviceId"
        class="top-bar__select"
        size="small"
        filterable
        placeholder="选择服务"
        :disabled="!serviceList.length"
        @change="selectService"
      >
        <el-option
          v-for="item in serviceList"
          :key="item.serviceId"
          :label="item.serviceName"
          :value="item.serviceId"
        ></el-option>
      </el-select>
      <span class="top-bar__divider"></span>
      <el-input
        v-if="activeTemplate === 'template'"
        v-model="queryForm.name"
        class="top-bar__search"
        size="small"
        clearable
        prefix-icon="el-icon-search"
        placeholder="搜索模版名称"
        @input="inputChange"
      ></el-input>
      <span v-else class="top-bar__hint">插件模版按当前服务上传与扫描</span>
      <div class="spacer"></div>
      <span class="top-bar__badge">
        <i class="el-icon-tickets"></i>
        执行点模版
      </span>
    </div>

    <data-card flush class="list-card">
      <div class="card-bar">
        <div class="tab-group">
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeTemplate === 'template' }"
            @click="switchTab('template')"
          >
            <i class="el-icon-tickets"></i>
            <span>模版列表</span>
            <span class="tab-count">{{ totalSize }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeTemplate === 'plugin' }"
            @click="switchTab('plugin')"
          >
            <i class="el-icon-box"></i>
            <span>插件模版</span>
            <span class="tab-count">{{ pluginData.length }}</span>
          </button>
        </div>
        <div class="spacer"></div>
        <template v-if="activeTemplate === 'template'">
          <el-button
            plain
            size="mini"
            icon="el-icon-refresh"
            :loading="templateLoading"
            @click="getTemplatePage"
            >刷新</el-button
          >
        </template>
        <template v-else>
          <el-button
            type="primary"
            size="mini"
            icon="el-icon-upload"
            @click="showUploadDialog = true"
            >上传插件</el-button
          >
          <el-button
            plain
            size="mini"
            icon="el-icon-refresh"
            :loading="pluginLoading"
            @click="getPluginTemplates"
            >刷新</el-button
          >
        </template>
      </div>

      <!-- 模版列表 -->
      <template v-if="activeTemplate === 'template'">
        <el-table
          v-loading="templateLoading"
          :data="templateData"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
        >
          <el-table-column label="模版名称" min-width="200">
            <template slot-scope="scope">
              <div class="cell-name">
                <span class="cell-name__main" :title="scope.row.name || ''">{{
                  scope.row.name || '-'
                }}</span>
                <el-tag
                  v-if="scope.row.templateType == 5"
                  size="mini"
                  type="info"
                  >插件</el-tag
                >
              </div>
              <div class="cell-sub">ID {{ scope.row.templateId }}</div>
            </template>
          </el-table-column>
          <el-table-column label="请求信息" min-width="220">
            <template slot-scope="scope">
              <span class="cell-mono" :title="scope.row.service || ''">{{
                scope.row.service || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="方法" width="100">
            <template slot-scope="scope">
              <span
                v-if="scope.row.method"
                class="method-chip"
                :class="'is-' + methodTone(scope.row.method)"
                >{{ String(scope.row.method).toUpperCase() }}</span
              >
              <span v-else class="muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="模版描述" min-width="220">
            <template slot-scope="scope">
              <span class="cell-desc" :title="scope.row.description || ''">{{
                scope.row.description || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="最近修改时间" width="170">
            <template slot-scope="scope">
              <span class="cell-sub">{{
                scope.row.updateTime | dateFormat
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template slot-scope="scope">
              <el-button
                type="text"
                size="mini"
                title="重新解析模版参数"
                @click="refreshTemplate(scope.row)"
                >刷新</el-button
              >
              <el-button
                v-if="scope.row.templateType != 5"
                type="text"
                size="mini"
                @click="handleEdit(scope.row)"
                >编辑</el-button
              >
              <el-button
                type="text"
                size="mini"
                class="danger-link"
                @click="handleDelete(scope.row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
          <template slot="empty">
            <div class="table-empty">
              <i class="el-icon-tickets"></i>
              <p class="table-empty__title">暂无执行点模版</p>
              <p class="table-empty__desc">
                可以手动创建模版，也可以根据 API 或插件自动生成
              </p>
              <div class="table-empty__actions">
                <el-button
                  type="primary"
                  size="mini"
                  icon="el-icon-plus"
                  @click="startCreate"
                  >手动创建模版</el-button
                >
                <el-button
                  plain
                  size="mini"
                  icon="el-icon-magic-stick"
                  @click="triggerApiDialog"
                  >API 生成模版</el-button
                >
              </div>
            </div>
          </template>
        </el-table>
        <div class="pager">
          <el-pagination
            hide-on-single-page
            :page-size="10"
            :current-page="currentPage"
            :total="totalSize"
            layout="total, prev, pager, next"
            @current-change="pageChange"
          ></el-pagination>
        </div>
      </template>

      <!-- 插件模版 -->
      <template v-else>
        <el-table
          v-loading="pluginLoading"
          :data="pluginData"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
        >
          <el-table-column label="模版名称" min-width="200">
            <template slot-scope="scope">
              <div class="cell-name">
                <span class="cell-name__main" :title="scope.row.name || ''">{{
                  scope.row.name || '-'
                }}</span>
              </div>
              <div class="cell-sub">ID {{ scope.row.templateId }}</div>
            </template>
          </el-table-column>
          <el-table-column label="请求信息" min-width="200">
            <template slot-scope="scope">
              <span class="cell-mono" :title="scope.row.service || ''">{{
                scope.row.service || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="关联插件 ID" width="150">
            <template slot-scope="scope">
              <span class="cell-mono cell-sub">{{
                scope.row.source || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="方法" width="100">
            <template slot-scope="scope">
              <span
                v-if="scope.row.method"
                class="method-chip"
                :class="'is-' + methodTone(scope.row.method)"
                >{{ String(scope.row.method).toUpperCase() }}</span
              >
              <span v-else class="muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="模版描述" min-width="200">
            <template slot-scope="scope">
              <span class="cell-desc" :title="scope.row.description || ''">{{
                scope.row.description || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="最近修改时间" width="170">
            <template slot-scope="scope">
              <span class="cell-sub">{{
                scope.row.updateTime | dateFormat
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" fixed="right">
            <template slot-scope="scope">
              <el-button
                type="text"
                size="mini"
                title="重新解析模版参数"
                @click="refreshTemplate(scope.row)"
                >刷新</el-button
              >
              <el-button
                type="text"
                size="mini"
                class="danger-link"
                @click="handleDelete(scope.row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
          <template slot="empty">
            <div class="table-empty">
              <i class="el-icon-box"></i>
              <p class="table-empty__title">暂无插件模版</p>
              <p class="table-empty__desc">
                上传插件 jar 包并扫描，即可导入其中的执行点模版
              </p>
              <el-button
                type="primary"
                size="mini"
                icon="el-icon-upload"
                @click="showUploadDialog = true"
                >上传插件</el-button
              >
            </div>
          </template>
        </el-table>
      </template>
    </data-card>

    <!-- 创建 / 编辑 / 查看模版 -->
    <el-dialog
      :visible.sync="showDialog"
      class="template-dialog"
      width="880px"
      append-to-body
      :close-on-click-modal="false"
      @close="closeDialog"
    >
      <div slot="title" class="dialog-title">
        <span class="dialog-title__icon">
          <i class="el-icon-tickets"></i>
        </span>
        <div class="dialog-title__main">
          <span class="dialog-title__text">{{ dialogTitle }}</span>
          <span class="dialog-title__sub">{{ dialogSubtitle }}</span>
        </div>
        <el-tooltip effect="dark" placement="bottom">
          <div slot="content">
            用例执行点是由模版拖拽而来，模版定义了执行点运行的基本参数。<br />执行点配置好参数值之后执行测试任务
          </div>
          <i class="el-icon-question dialog-title__tip"></i>
        </el-tooltip>
      </div>
      <div class="template-dialog__body">
        <TemplateConfig
          :isEdit="isEdit"
          :config="infoForm"
          :isCreate="isCreate"
          :service="serviceId"
          @dataChange="templateChange"
          @complete="closeDialog"
        />
      </div>
    </el-dialog>

    <!-- 上传插件 -->
    <el-dialog
      :visible.sync="showUploadDialog"
      title="上传插件"
      class="upload-dialog"
      width="680px"
      append-to-body
      :destroy-on-close="true"
      :close-on-click-modal="false"
      @close="closeUpload"
    >
      <div v-if="parseData.length <= 0" class="upload-panel">
        <el-upload
          drag
          action="#"
          :auto-upload="true"
          :show-file-list="false"
          accept=".jar"
          :http-request="httpRequest"
        >
          <i class="el-icon-upload"></i>
          <div class="el-upload__text">
            将插件 jar 包拖到此处，或<em>点击选择文件</em>
          </div>
          <div class="el-upload__tip" slot="tip">
            仅支持 .jar 插件包，上传后将自动扫描其中的执行点模版
          </div>
        </el-upload>
        <div class="upload-hint">
          <i class="el-icon-info"></i>
          <span>扫描完成后可逐项检查模版配置，确认无误后批量导入。</span>
        </div>
        <div class="plugin-guide">
          <div class="plugin-guide__head">
            <i class="el-icon-magic-stick"></i>
            <span class="plugin-guide__title">如何开发插件 jar？</span>
          </div>
          <ul class="plugin-guide__steps">
            <li class="plugin-guide__step">
              <span class="plugin-guide__num">1</span>
              <span
                >插件需要单独开发并打包为独立的 jar 包，与服务代码解耦，上传后由平台扫描其中的执行点模版。</span
              >
            </li>
            <li class="plugin-guide__step">
              <span class="plugin-guide__num">2</span>
              <span
                >开发插件 jar 所需的 Maven
                插件已发布到 Maven 中央仓库，在项目的
                <code class="plugin-guide__code">pom.xml</code>
                中直接引入即可。</span
              >
            </li>
            <li class="plugin-guide__step">
              <span class="plugin-guide__num">3</span>
              <span
                >插件开发方式可参考官方 demo：
                <a
                  class="plugin-guide__link"
                  :href="pluginDemoUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  >template-plugin-demo<i class="el-icon-link"></i
                ></a>
              </span>
            </li>
          </ul>
        </div>
      </div>
      <div v-else class="scan-result">
        <div class="scan-result__head">
          <div class="scan-result__titles">
            <span class="scan-result__title">扫描结果</span>
            <span class="scan-result__count"
              >共 {{ parseData.length }} 个模版</span
            >
          </div>
          <el-button
            type="text"
            size="mini"
            icon="el-icon-refresh-left"
            @click="resetUpload"
            >重新上传</el-button
          >
        </div>
        <el-collapse v-model="activeScanPanels">
          <el-collapse-item
            v-for="(item, index) in parseData"
            :key="index"
            :name="index"
          >
            <div slot="title" class="scan-item-title">
              <span class="scan-item-title__name">{{
                item.name || '未命名模版'
              }}</span>
              <span class="scan-item-title__desc">{{
                item.description || ''
              }}</span>
              <el-tag v-if="item.templateId" size="mini" type="warning"
                >存在历史插件模版</el-tag
              >
            </div>
            <div class="scan-item-body">
              <TemplateConfig
                :isEdit="true"
                :showActions="false"
                :config="item"
                :service="serviceId"
                @dataChange="uploadChange($event, index)"
              />
            </div>
          </el-collapse-item>
        </el-collapse>
      </div>
      <div
        v-if="parseData.length > 0"
        slot="footer"
        class="dialog-footer"
      >
        <el-button @click="closeUpload">取消</el-button>
        <el-button
          v-if="!existPlugins.length"
          type="primary"
          @click="submitTemplates"
          >确定导入</el-button
        >
        <el-popover
          v-else
          placement="top"
          width="240"
          v-model="coverPlugin"
        >
          <div class="cover-tip">
            <p class="cover-tip__text">
              导入插件后会覆盖已存在的插件信息，确认导入?
            </p>
            <div class="cover-tip__actions">
              <el-button size="mini" type="text" @click="coverPlugin = false"
                >取消</el-button
              >
              <el-button
                type="primary"
                size="mini"
                @click="confirmCoverImport"
                >确定</el-button
              >
            </div>
          </div>
          <el-button type="primary" slot="reference">确定导入</el-button>
        </el-popover>
      </div>
    </el-dialog>

    <!-- API 生成模版 -->
    <el-dialog
      :visible.sync="showAPIDialog"
      title="API 生成模版"
      class="api-dialog"
      width="820px"
      append-to-body
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      @close="closeApiGenerate"
    >
      <div class="steps">
        <div
          class="step"
          :class="{ 'is-active': !hasPreview, 'is-done': hasPreview }"
        >
          <span class="step__num">
            <i v-if="hasPreview" class="el-icon-check"></i>
            <template v-else>1</template>
          </span>
          <span class="step__label">选择 API</span>
        </div>
        <span class="step__line" :class="{ 'is-done': hasPreview }"></span>
        <div class="step" :class="{ 'is-active': hasPreview }">
          <span class="step__num">2</span>
          <span class="step__label">预览确认</span>
        </div>
      </div>

      <div v-if="!hasPreview" class="api-step">
        <section class="api-panel">
          <div class="api-panel__head">
            <span class="api-panel__title"
              >「{{ chooseService || '未选择服务' }}」接口列表</span
            >
            <span class="api-panel__count">已选 {{ checkedApiCount }}</span>
          </div>
          <div class="api-panel__filter">
            <el-input
              v-model="filterText"
              size="mini"
              clearable
              prefix-icon="el-icon-search"
              placeholder="搜索 API 名称"
            ></el-input>
          </div>
          <div class="api-panel__body">
            <el-tree
              v-if="apiTreeData.length"
              :data="apiTreeData"
              show-checkbox
              node-key="apiId"
              :check-on-click-node="true"
              :filter-node-method="filterNode"
              :props="apiProps"
              ref="apiTree"
              @check="onApiCheck"
            >
              <div class="tree-node" slot-scope="{ node, data }">
                <i
                  v-if="data.apiType == 0"
                  class="el-icon-folder-opened folder-icon"
                ></i>
                <span class="api-name" :title="node.label">{{
                  node.label
                }}</span>
              </div>
            </el-tree>
            <div v-else class="api-empty">
              <i class="el-icon-connection"></i>
              <span>当前服务暂无可选 API</span>
            </div>
          </div>
        </section>

        <section class="config-panel">
          <div class="config-panel__title">生成配置</div>
          <div class="config-field">
            <div class="config-field__label">覆盖已有模版</div>
            <div class="config-field__control inline">
              <el-switch v-model="generateForm.cover"></el-switch>
              <span class="config-field__hint"
                >关闭时，已存在用例的接口会被跳过</span
              >
            </div>
          </div>
          <div class="config-field">
            <div class="config-field__label">调用方式</div>
            <div class="method-options">
              <button
                type="button"
                class="method-option"
                :class="{ 'is-active': generateForm.invokeType === 2 }"
                @click="setInvokeType(2)"
              >
                <i class="el-icon-connection"></i>
                <div class="method-option__text">
                  <span class="method-option__title">HTTP 调用</span>
                  <span class="method-option__desc"
                    >按接口定义生成 HTTP 请求模版</span
                  >
                </div>
              </button>
              <button
                type="button"
                class="method-option"
                :class="{ 'is-active': generateForm.invokeType === 3 }"
                @click="setInvokeType(3)"
              >
                <i class="el-icon-cpu"></i>
                <div class="method-option__text">
                  <span class="method-option__title">本地方法调用</span>
                  <span class="method-option__desc"
                    >基于插件模版关联本地方法</span
                  >
                </div>
              </button>
            </div>
          </div>
          <template v-if="generateForm.invokeType == 3">
            <div class="config-field">
              <div class="config-field__label">关联模版</div>
              <el-select
                v-model="generateForm.relatedId"
                size="small"
                style="width: 100%"
                placeholder="请选择关联的模版"
                clearable
                @change="selectTemplate"
              >
                <el-option
                  v-for="item in uploadTemplates"
                  :key="item.templateId"
                  :label="item.name"
                  :value="item.templateId"
                ></el-option>
              </el-select>
            </div>
            <div class="config-meta">
              <div class="config-meta__item">
                <span class="config-meta__label">类名</span>
                <span class="config-meta__value">{{
                  generateForm.className || '-'
                }}</span>
              </div>
              <div class="config-meta__item">
                <span class="config-meta__label">方法名</span>
                <span class="config-meta__value">{{
                  generateForm.methodName || '-'
                }}</span>
              </div>
            </div>
            <el-alert
              title="请注意"
              type="warning"
              :closable="false"
              show-icon
              description="API 生成模版参数最终会组装成 url、method、header、body 四个参数，自定义模版请务必提供对应参数名的入参，执行阶段会根据参数名替换为实际值；其他参数请配置到环境变量中。"
            >
            </el-alert>
          </template>
        </section>
      </div>

      <div v-else class="preview-step">
        <div class="preview-head">
          <div class="preview-head__titles">
            <span class="preview-head__title">模版预览</span>
            <span class="preview-head__hint"
              >共 {{ previewData.length }} 个待生成模版，可批量补充公共参数</span
            >
          </div>
          <el-button
            plain
            size="mini"
            icon="el-icon-s-operation"
            @click="showBatchOperate"
            >批量操作</el-button
          >
        </div>
        <el-table
          :data="previewData"
          :max-height="360"
          size="mini"
          style="width: 100%"
        >
          <el-table-column label="模版名称" min-width="200">
            <template slot-scope="scope">
              <span class="cell-name__main" :title="scope.row.name || ''">{{
                scope.row.name || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="模版描述" min-width="260">
            <template slot-scope="scope">
              <span class="cell-desc" :title="scope.row.description || ''">{{
                scope.row.description || '-'
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" fixed="right">
            <template slot-scope="scope">
              <el-button
                type="text"
                size="mini"
                @click="showTemplate(scope.row)"
                >查看</el-button
              >
              <el-button
                type="text"
                size="mini"
                class="danger-link"
                @click="deletePreviewTemp(scope.$index)"
                >移除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div slot="footer" class="dialog-footer">
        <el-button @click="closeApiGenerate">取消</el-button>
        <template v-if="!hasPreview">
          <el-button
            type="primary"
            :loading="generating"
            @click="nextStep"
            >下一步 <i class="el-icon-right"></i
          ></el-button>
        </template>
        <template v-else>
          <el-button @click="upStep">上一步</el-button>
          <el-button
            type="primary"
            :loading="savingTemplates"
            @click="saveTemplates"
            >生成模版</el-button
          >
        </template>
      </div>
    </el-dialog>

    <!-- 模版批量操作 -->
    <el-dialog
      :visible.sync="showBatchDialog"
      title="模版批量操作"
      class="batch-dialog"
      width="760px"
      append-to-body
      :close-on-click-modal="false"
      :close-on-press-escape="false"
    >
      <el-alert
        title="批量追加参数到本次生成的全部模版"
        type="info"
        :closable="false"
        show-icon
        description="例如统一补充固定 Header，避免生成模版后逐个手动调整。"
      >
      </el-alert>
      <div class="batch-head">
        <span>参数名</span>
        <span>参数位置</span>
        <span>默认值</span>
        <span>参数类型</span>
        <span></span>
      </div>
      <div v-for="(item, num) in variableList" :key="num" class="batch-row">
        <el-input
          size="mini"
          v-model="item.paramKey"
          placeholder="请输入参数名"
        ></el-input>
        <el-select size="mini" v-model="item.position" placeholder="参数位置">
          <el-option
            v-for="pos in positionList"
            :key="pos.value"
            :label="pos.label"
            :value="pos.value"
          ></el-option>
        </el-select>
        <el-input
          size="mini"
          v-model="item.initValue"
          placeholder="请输入默认值"
        ></el-input>
        <el-select
          v-if="item.position != 'Header'"
          size="mini"
          v-model="item.type"
          placeholder="请选择类型"
        >
          <el-option
            v-for="type in paramTypeList"
            :key="type.value"
            :label="type.label"
            :value="type.value"
          ></el-option>
        </el-select>
        <span v-else class="batch-row__hint">Header 无需类型</span>
        <el-button
          type="text"
          size="mini"
          icon="el-icon-delete"
          class="danger-link batch-row__del"
          @click="deleteItem(num)"
        ></el-button>
      </div>
      <div class="batch-add">
        <el-button
          type="text"
          size="mini"
          icon="el-icon-plus"
          @click="addItem"
          >新增参数</el-button
        >
      </div>
      <div slot="footer" class="dialog-footer">
        <el-button @click="showBatchDialog = false">取消</el-button>
        <el-button type="primary" @click="batchOperate">应用</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import PageHeader from '../../components/page-header.vue'
import DataCard from '../../components/data-card.vue'
import TemplateConfig from './comp/template-config.vue'
import templateApi from '../../http/Template'
import serviceApi from '../../http/Service'

export default {
  name: 'TemplateManage',
  components: { PageHeader, DataCard, TemplateConfig },
  data() {
    return {
      activeTemplate: 'template',
      templateData: [],
      pluginData: [],
      templateLoading: false,
      pluginLoading: false,
      serviceId: '',
      serviceList: [],
      queryForm: { name: '' },
      currentPage: 1,
      totalSize: 0,
      // 创建 / 编辑 / 查看模版
      showDialog: false,
      infoForm: { params: [{ position: 'Body' }] },
      dialogTitle: '手动创建模版',
      isEdit: false,
      isCreate: false,
      // 上传插件
      showUploadDialog: false,
      pluginDemoUrl: 'https://github.com/languyue/template-plugin-demo.git',
      parseData: [],
      pluginId: '',
      existPlugins: [],
      coverPlugin: false,
      activeScanPanels: [],
      // API 生成模版
      showAPIDialog: false,
      apiTreeData: [],
      apiProps: {
        children: 'children',
        label: 'apiName',
      },
      generateForm: {
        invokeType: 2,
      },
      filterText: '',
      chooseService: '',
      previewData: [],
      uploadTemplates: [],
      checkedApiCount: 0,
      generating: false,
      savingTemplates: false,
      pluginType: 5,
      // 批量操作
      showBatchDialog: false,
      variableList: [],
      paramTypeList: [
        { label: 'String', value: 'String' },
        { label: 'Map', value: 'Map' },
        { label: 'Array', value: 'Array' },
        { label: 'Integer', value: 'Integer' },
        { label: 'Long', value: 'Long' },
        { label: 'Float', value: 'Float' },
        { label: 'Double', value: 'Double' },
        { label: 'Boolean', value: 'Boolean' },
        { label: 'Object', value: 'Object' },
      ],
      positionList: [
        { label: 'Body', value: 'Body' },
        { label: 'Path', value: 'Path' },
        { label: 'Query', value: 'Query' },
        { label: 'Header', value: 'Header' },
      ],
    }
  },
  computed: {
    hasPreview() {
      return Array.isArray(this.previewData) && this.previewData.length > 0
    },
    dialogSubtitle() {
      if (!this.isEdit) {
        return '查看模版的基础信息、请求方式与参数列表'
      }
      if (this.isCreate) {
        return '填写模版基础信息与参数，保存后可在用例画布中拖拽使用'
      }
      return '调整模版的基础信息、请求方式与参数列表'
    },
  },
  watch: {
    filterText(val) {
      if (this.$refs.apiTree) {
        this.$refs.apiTree.filter(val)
      }
    },
  },
  methods: {
    methodTone(method) {
      const m = String(method || '').toLowerCase()
      if (m === 'get') return 'get'
      if (m === 'post') return 'post'
      if (m === 'put' || m === 'patch') return 'put'
      if (m === 'delete') return 'delete'
      return 'other'
    },
    /* ------------------------------------------------------------ 列表 */
    switchTab(name) {
      if (this.activeTemplate === name) {
        return
      }
      this.activeTemplate = name
      if (name === 'template') {
        this.getTemplatePage()
      } else {
        this.getPluginTemplates()
      }
    },
    getServices() {
      this.serviceList = []
      serviceApi.getServices().then((res) => {
        this.serviceList = res.data || []
        const exists = this.serviceList.some(
          (item) => item.serviceId === this.serviceId
        )
        if ((!this.serviceId || !exists) && this.serviceList.length) {
          this.serviceId = this.serviceList[0].serviceId
        }
        if (this.serviceId) {
          this.selectService()
        }
      })
    },
    selectService() {
      this.$store.commit('UPDATE_SERVICE_ID', this.serviceId)
      this.currentPage = 1
      this.getTemplatePage()
    },
    inputChange() {
      this.currentPage = 1
      this.getTemplatePage()
    },
    pageChange(page) {
      this.currentPage = page
      this.getTemplatePage()
    },
    getTemplatePage() {
      if (!this.serviceId) {
        this.templateData = []
        this.totalSize = 0
        return
      }
      const reqService = this.serviceId
      const name = this.queryForm.name || ''
      this.templateLoading = true
      templateApi
        .getTemplatePage(this.serviceId, this.currentPage, 10, name)
        .then((res) => {
          if (reqService !== this.serviceId) {
            return
          }
          const data = res.data || {}
          this.templateData = data.data || []
          this.totalSize = data.total || 0
        })
        .finally(() => {
          if (reqService === this.serviceId) {
            this.templateLoading = false
          }
        })
    },
    getPluginTemplates() {
      this.pluginLoading = true
      templateApi
        .getTemplateByType(5)
        .then((res) => {
          this.pluginData = res.data || []
        })
        .finally(() => {
          this.pluginLoading = false
        })
    },
    refreshTemplate(row) {
      templateApi.refresh(row.templateId).then((res) => {
        if (res.data) {
          this.$notify.success('刷新成功')
        } else {
          this.$notify.error('刷新失败')
        }
      })
    },
    /* ------------------------------------------------------ 创建 / 编辑 */
    startCreate() {
      this.isEdit = true
      this.isCreate = true
      this.showDialog = true
      this.dialogTitle = '手动创建模版'
      this.infoForm = {
        params: [{ position: 'Body' }],
        invokeType: 1,
        method: '',
        owner: this.serviceId,
      }
    },
    handleEdit(row) {
      this.isEdit = true
      this.isCreate = false
      this.showDialog = true
      this.dialogTitle = '编辑模版'
      this.infoForm = JSON.parse(JSON.stringify(row))
    },
    showTemplate(row) {
      this.isEdit = false
      this.isCreate = false
      this.dialogTitle = '查看模版'
      this.infoForm = JSON.parse(JSON.stringify(row))
      this.showDialog = true
    },
    templateChange(data) {
      this.infoForm = JSON.parse(JSON.stringify(data))
      this.$forceUpdate()
    },
    handleDelete(row) {
      this.$confirm(`确认删除模版【${row.name}】?`, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }).then(() => {
        templateApi.deleteTemplate(row.templateId).then((res) => {
          if (res.data) {
            this.$notify.success('删除模版成功')
            if (this.templateData.length === 1 && this.currentPage > 1) {
              this.currentPage -= 1
            }
            this.getTemplatePage()
            this.getPluginTemplates()
          } else {
            this.$notify.error('删除模版失败')
          }
        })
      }).catch(() => {})
    },
    closeDialog() {
      this.showDialog = false
      this.isCreate = false
      this.infoForm = { params: [{ position: 'Body' }] }
      if (this.serviceId) {
        this.getTemplatePage()
      }
    },
    /* ---------------------------------------------------------- 插件上传 */
    httpRequest(param) {
      const formData = new FormData()
      formData.append('file', param.file)
      formData.append('serviceId', this.serviceId)
      templateApi.upload(formData).then((res) => {
        if (res.data) {
          this.$notify.success('上传文件成功')
          this.parseData = res.data.templateDefines || []
          this.pluginId = res.data.pluginId || ''
          this.existPlugins = res.data.existPlugins || []
          this.activeScanPanels = this.parseData.length ? [0] : []
        } else {
          this.$notify.error('上传文件失败')
        }
      })
    },
    uploadChange(data, index) {
      this.$set(this.parseData, index, data)
    },
    resetUpload() {
      const id = this.pluginId
      this.parseData = []
      this.existPlugins = []
      this.pluginId = ''
      this.activeScanPanels = []
      if (id) {
        templateApi.deletePlugin(id).catch(() => {})
      }
    },
    cleanPlugin() {
      if (!this.pluginId) {
        return
      }
      templateApi.deletePlugin(this.pluginId).then((res) => {
        if (res.data) {
          this.$notify.success('未使用插件，已清理相关数据')
        } else {
          this.$message.warning('未使用插件，清理数据错误')
        }
      })
    },
    closeUpload() {
      this.cleanPlugin()
      this.showUploadDialog = false
      this.parseData = []
      this.existPlugins = []
      this.pluginId = ''
      this.activeScanPanels = []
      if (this.serviceId) {
        this.getTemplatePage()
      }
      this.getPluginTemplates()
    },
    submitTemplates() {
      this.batchUpdateTemplates()
    },
    confirmCoverImport() {
      this.coverPlugin = false
      this.submitTemplates()
    },
    batchUpdateTemplates() {
      const data = {
        templates: this.parseData,
        pluginId: this.pluginId,
        existPlugins: this.existPlugins,
      }
      templateApi.batchCreateTemplate(data).then((res) => {
        if (res.data) {
          this.$notify.success('添加模版成功')
          this.showUploadDialog = false
          this.parseData = []
          this.existPlugins = []
          this.pluginId = ''
          this.activeScanPanels = []
          this.getTemplatePage()
          this.getPluginTemplates()
        } else {
          this.$notify.error('添加模版失败')
        }
      })
    },
    /* ------------------------------------------------------ API 生成模版 */
    triggerApiDialog() {
      this.showAPIDialog = true
      this.previewData = []
      this.generateForm = { invokeType: 2 }
      this.filterText = ''
      this.checkedApiCount = 0
      this.apiTreeData = []
      const hit = this.serviceList.find(
        (e) => e.serviceId === this.serviceId
      )
      this.chooseService = hit ? hit.serviceName : ''
      this.getServiceApi()
      templateApi.getTemplateByType(this.pluginType).then((res) => {
        this.uploadTemplates = res.data || []
      })
    },
    getServiceApi() {
      if (!this.serviceId) {
        this.apiTreeData = []
        return
      }
      serviceApi.getApiList(this.serviceId).then((res) => {
        this.apiTreeData = this.buildTree(res.data || [])
        this.$nextTick(() => {
          this.expendAllNode()
        })
      })
    },
    buildTree(data, parentId = null) {
      const tree = []
      for (const item of data) {
        if (item.parentId === parentId) {
          const children = this.buildTree(data, item.apiId)
          if (children.length > 0) {
            item.children = children
          }
          if (!item.children) {
            item.children = []
          }
          tree.push(item)
        }
      }
      return tree
    },
    expendAllNode() {
      const tree = this.$refs.apiTree
      if (!tree || !tree.store) {
        return
      }
      const allNodes = tree.store._getAllNodes()
      allNodes.forEach((node) => {
        node.expanded = true
      })
    },
    filterNode(value, data) {
      if (!value) return true
      return (data.apiName || '').indexOf(value) !== -1
    },
    onApiCheck() {
      const tree = this.$refs.apiTree
      this.checkedApiCount = tree ? tree.getCheckedNodes(true).length : 0
    },
    setInvokeType(type) {
      if (this.generateForm.invokeType === type) {
        return
      }
      this.generateForm.invokeType = type
      if (type !== 3) {
        this.generateForm.relatedId = ''
        this.generateForm.className = ''
        this.generateForm.methodName = ''
      }
    },
    selectTemplate(id) {
      this.generateForm.className = ''
      this.generateForm.methodName = ''
      if (!id) {
        return
      }
      const hit = this.uploadTemplates.find(
        (e) => e.templateId == id
      )
      if (hit) {
        this.generateForm.className = hit.service
        this.generateForm.methodName = hit.method
      }
    },
    nextStep() {
      const tree = this.$refs.apiTree
      if (!tree || tree.getCheckedKeys().length < 1) {
        this.$message.warning('请先选择生成的api')
        return
      }
      this.genarateApi()
    },
    genarateApi() {
      const tree = this.$refs.apiTree
      const apiIds = tree ? tree.getCheckedKeys() : []
      this.generating = true
      serviceApi
        .generateTemplate({
          serviceId: this.serviceId,
          apiIds,
          invokeType: this.generateForm.invokeType,
          relatedId: this.generateForm.relatedId,
          cover: this.generateForm.cover,
        })
        .then((res) => {
          const list = res.data || []
          if (list.length > 0) {
            this.previewData = list
          } else {
            this.$message.warning('接口已存在用例，请选择可覆盖选项')
          }
        })
        .finally(() => {
          this.generating = false
        })
    },
    upStep() {
      this.previewData = []
    },
    deletePreviewTemp(index) {
      this.previewData.splice(index, 1)
    },
    saveTemplates() {
      const data = {
        templates: this.previewData,
      }
      this.savingTemplates = true
      templateApi
        .batchCreateTemplate(data)
        .then((res) => {
          if (res.data) {
            this.$notify.success('添加模版成功')
            this.closeApiGenerate()
          } else {
            this.$notify.error('添加模版失败')
          }
        })
        .finally(() => {
          this.savingTemplates = false
        })
    },
    closeApiGenerate() {
      if (this.serviceId) {
        this.getTemplatePage()
      }
      this.showAPIDialog = false
      this.generateForm = { invokeType: 2 }
      this.previewData = []
      this.filterText = ''
      this.checkedApiCount = 0
      this.apiTreeData = []
    },
    /* -------------------------------------------------------- 批量操作 */
    showBatchOperate() {
      this.showBatchDialog = true
      this.variableList = [{ position: 'Header' }]
    },
    addItem() {
      this.variableList.push({ position: 'Header' })
    },
    deleteItem(index) {
      this.variableList.splice(index, 1)
    },
    batchOperate() {
      const rows = this.variableList.filter(
        (param) => param && String(param.paramKey || '').trim()
      )
      const headerList = rows.filter((param) => param.position === 'Header')
      const paramList = rows.filter((param) => param.position !== 'Header')

      const headerObj = {}
      headerList.forEach((item) => {
        headerObj[String(item.paramKey).trim()] = item.initValue
      })

      this.previewData.forEach((e) => {
        if (Object.keys(headerObj).length > 0) {
          e.headers = e.headers
            ? Object.assign({}, e.headers, headerObj)
            : Object.assign({}, headerObj)
        }
        if (!e.params) {
          e.params = []
        }
        paramList.forEach((param) => {
          const key = String(param.paramKey).trim()
          const type = param.type || 'String'
          const initData = {
            data:
              param.initValue !== undefined && param.initValue !== null
                ? param.initValue
                : '',
          }
          if (type == 'Map' && !initData.data) {
            initData.data = '{}'
          }
          const item = {
            paramKey: key,
            type: type,
            description: param.description,
            position: param.position,
            initData: initData,
          }
          const existing = e.params.find(
            (p) => p.paramKey === key && p.position === param.position
          )
          if (existing) {
            existing.type = item.type
            existing.description = item.description
            existing.initData = Object.assign(
              {},
              existing.initData && typeof existing.initData === 'object'
                ? existing.initData
                : {},
              { data: item.initData.data }
            )
          } else {
            e.params.push(item)
          }
        })
      })
      this.showBatchDialog = false
    },
  },
  created() {
    this.serviceId = this.$store.state.serviceId || ''
    this.getServices()
    this.getPluginTemplates()
  },
}
</script>

<style lang="less" scoped>
/* -------------------------------------------------------------- 顶部工具条 */
.top-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.top-bar__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.top-bar__select {
  width: 220px;
}

.top-bar__search {
  width: 240px;
}

.top-bar__hint {
  font-size: 12px;
  color: var(--wd-text-3);
}

.top-bar__divider {
  width: 1px;
  height: 18px;
  margin: 0 2px;
  background: var(--wd-border);
}

.top-bar__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 11px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 12px;
}

.spacer {
  flex: 1;
}

/* -------------------------------------------------------------- 卡片标签栏 */
.card-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--wd-border);
}

.tab-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 12px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease;

  i {
    font-size: 13px;
  }

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-overlay-hover);
  }

  &.is-active {
    color: var(--wd-brand-hover);
    background: var(--wd-brand-soft);
    box-shadow: inset 0 0 0 1px var(--wd-brand-ring);
  }
}

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 11px;
}

.tab-btn.is-active .tab-count {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}

/* ---------------------------------------------------------------- 表格单元 */
.cell-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.cell-name__main {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-sub {
  font-size: 11px;
  color: var(--wd-text-3);
}

.cell-mono {
  display: inline-block;
  max-width: 100%;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.cell-desc {
  display: inline-block;
  max-width: 100%;
  font-size: 12px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.muted {
  color: var(--wd-text-3);
}

.danger-link {
  color: var(--wd-danger) !important;
}

.danger-link:hover {
  color: var(--wd-danger-solid) !important;
}

.method-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.method-chip.is-get {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}

.method-chip.is-post {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}

.method-chip.is-put {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}

.method-chip.is-delete {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}

.method-chip.is-other {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}

.table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 36px 0 30px;

  i {
    margin-bottom: 4px;
    font-size: 34px;
    color: var(--wd-text-3);
    opacity: 0.7;
  }
}

.table-empty__title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.table-empty__desc {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.table-empty__actions {
  display: flex;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* ------------------------------------------------------------------ 弹窗 */
.template-dialog,
.upload-dialog,
.api-dialog,
.batch-dialog {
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
    padding: 18px 20px;
  }

  ::v-deep .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--wd-border);
  }
}

.dialog-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.dialog-title__icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 15px;
}

.dialog-title__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.dialog-title__text {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.dialog-title__sub {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--wd-text-3);
}

.dialog-title__tip {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--wd-text-3);
  cursor: help;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

.template-dialog__body {
  max-height: 70vh;
  overflow-y: auto;
  padding-right: 4px;
}

/* -------------------------------------------------------------- 上传插件 */
.upload-panel ::v-deep .el-upload {
  width: 100%;
}

.upload-panel ::v-deep .el-upload-dragger {
  width: 100%;
  padding: 30px 16px;
  border-radius: var(--wd-radius-sm);
}

.upload-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.plugin-guide {
  margin-top: 16px;
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.plugin-guide__head {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 10px;

  i {
    font-size: 14px;
    color: var(--wd-brand-hover);
  }
}

.plugin-guide__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.plugin-guide__steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plugin-guide__step {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
}

.plugin-guide__num {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  font-weight: 600;
}

.plugin-guide__code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  color: var(--wd-brand-hover);
}

.plugin-guide__link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: 2px;
  color: var(--wd-brand-hover);
  font-family: var(--wd-font-mono);
  text-decoration: none;
  word-break: break-all;

  i {
    font-size: 12px;
  }

  &:hover {
    color: var(--wd-brand);
    text-decoration: underline;
  }
}

.scan-result__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.scan-result__title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.scan-result__count {
  margin-left: 8px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.scan-result ::v-deep .el-collapse-item__header {
  height: auto;
  min-height: 44px;
  padding: 6px 0;
}

.scan-item-title {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding-right: 10px;
}

.scan-item-title__name {
  flex-shrink: 0;
  max-width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.scan-item-title__desc {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-3);
}

.scan-item-body {
  padding: 4px 4px 8px;
}

.cover-tip__text {
  margin: 0 0 10px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--wd-text-2);
}

.cover-tip__actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

/* -------------------------------------------------------------- API 生成 */
.steps {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
  padding: 10px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.step {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.step__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 12px;
}

.step.is-active {
  color: var(--wd-text-1);
}

.step.is-active .step__num {
  background: var(--wd-brand);
  color: #fff;
}

.step.is-done {
  color: var(--wd-text-2);
}

.step.is-done .step__num {
  background: var(--wd-success-soft);
  color: var(--wd-success);
}

.step__line {
  flex: 1;
  height: 1px;
  background: var(--wd-border);
}

.step__line.is-done {
  background: var(--wd-success-border);
}

.api-step {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 14px;
}

.api-panel,
.config-panel {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.api-panel {
  overflow: hidden;
}

.api-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}

.api-panel__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.api-panel__count {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
}

.api-panel__filter {
  padding: 10px 12px 4px;
}

.api-panel__body {
  height: 340px;
  padding: 6px;
  overflow-y: auto;
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.folder-icon {
  flex-shrink: 0;
  color: var(--wd-warning);
}

.api-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.api-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  font-size: 12px;
  color: var(--wd-text-3);

  i {
    font-size: 28px;
    opacity: 0.7;
  }
}

.config-panel {
  padding: 14px 16px;
}

.config-panel__title {
  margin-bottom: 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.config-field {
  margin-bottom: 14px;
}

.config-field__label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--wd-text-2);
}

.config-field__control.inline {
  display: flex;
  align-items: center;
  gap: 10px;
}

.config-field__hint {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.method-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.method-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  color: var(--wd-text-2);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;

  > i {
    margin-top: 1px;
    font-size: 15px;
    color: var(--wd-text-3);
  }

  &:hover {
    border-color: var(--wd-border-strong);
  }

  &.is-active {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
  }

  &.is-active > i {
    color: var(--wd-brand-hover);
  }
}

.method-option__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.method-option__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.method-option__desc {
  font-size: 11px;
  line-height: 1.4;
  color: var(--wd-text-3);
}

.config-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 14px;
}

.config-meta__item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}

.config-meta__label {
  font-size: 11px;
  color: var(--wd-text-3);
}

.config-meta__value {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
  word-break: break-all;
}

/* 预览确认 */
.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.preview-head__titles {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.preview-head__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.preview-head__hint {
  font-size: 12px;
  color: var(--wd-text-3);
}

/* --------------------------------------------------------------- 批量操作 */
.batch-dialog ::v-deep .el-alert {
  margin-bottom: 14px;
}

.batch-head,
.batch-row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) 110px minmax(0, 1.2fr) 120px 28px;
  align-items: center;
  gap: 8px;
}

.batch-head {
  padding: 0 2px 6px;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.batch-row {
  margin-bottom: 8px;
}

.batch-row__hint {
  font-size: 11px;
  color: var(--wd-text-3);
}

.batch-row__del {
  padding: 0;
}

.batch-add {
  margin-top: 2px;
}

.batch-add ::v-deep .el-button--text {
  padding: 0;
}
</style>
