<template>
  <div class="page system-page">
    <page-header
      title="系统配置"
      description="管理平台级的 Git、镜像仓库、制品仓库、构建工具与效能阈值配置，修改将作用于全局"
    >
      <template #actions>
        <span class="scope-badge">
          <i class="el-icon-warning-outline"></i>
          全局生效 · 请谨慎操作
        </span>
      </template>
    </page-header>

    <div class="settings-layout">
      <!-- 左侧设置导航 -->
      <aside class="settings-nav">
        <div
          v-for="group in navGroups"
          :key="group.title"
          class="settings-nav__group"
        >
          <p class="settings-nav__caption">{{ group.title }}</p>
          <button
            v-for="item in group.items"
            :key="item.key"
            type="button"
            class="settings-nav__item"
            :class="{ 'is-active': activeSection === item.key }"
            @click="selectSection(item.key)"
          >
            <span class="settings-nav__icon"><i :class="item.icon"></i></span>
            <span class="settings-nav__text">
              <span class="settings-nav__label">{{ item.label }}</span>
              <span class="settings-nav__desc">{{ item.desc }}</span>
            </span>
          </button>
        </div>
      </aside>

      <!-- 右侧配置面板 -->
      <section class="settings-panel">
        <!-- Git 配置 -->
        <template v-if="activeSection === 'git'">
          <header class="panel-head">
            <div class="panel-head__main">
              <h2 class="panel-head__title">Git 配置</h2>
              <p class="panel-head__desc">
                配置代码托管平台的接入信息，用于仓库访问、代码拉取与 Webhook 回调
              </p>
            </div>
          </header>
          <div class="panel-body">
            <el-form
              :model="systemForm"
              label-position="top"
              class="settings-form"
            >
              <section class="form-section">
                <h3 class="form-section__title">仓库接入</h3>
                <el-form-item label="Git 类型" prop="gitType">
                  <el-radio-group
                    v-model="systemForm.gitType"
                    @change="changeGit"
                  >
                    <el-radio-button label="Gitea">Gitea</el-radio-button>
                    <el-radio-button label="Gitlab">GitLab</el-radio-button>
                    <el-radio-button label="Github">GitHub</el-radio-button>
                  </el-radio-group>
                </el-form-item>
                <el-form-item label="Git 域名" prop="gitDomain">
                  <el-input
                    v-model="systemForm.gitDomain"
                    placeholder="https://gitlab.example.com"
                  />
                  <p class="field-hint">
                    Git 服务访问地址，支持域名或 IP + 端口，例如
                    https://gitlab.cn
                  </p>
                </el-form-item>
                <el-form-item
                  v-if="systemForm.gitType != 'Gitlab'"
                  label="拥有者"
                  prop="owner"
                >
                  <el-input
                    v-model="systemForm.owner"
                    placeholder="请输入 Git 拥有者"
                  />
                </el-form-item>
                <el-form-item label="访问 Token" prop="accessToken">
                  <el-input
                    v-model="systemForm.accessToken"
                    placeholder="请输入 Git 访问 Token"
                    show-password
                  />
                  <p class="field-hint">
                    用于调用 Git API 与克隆仓库，建议使用最小权限账号的令牌
                  </p>
                </el-form-item>
              </section>

              <section class="form-section">
                <h3 class="form-section__title">Webhook 推送校验</h3>
                <el-form-item>
                  <template slot="label">
                    推送 Secret
                    <el-tooltip
                      effect="dark"
                      content="在 Git 服务端添加 Webhook 时，配置的 Secret 即为当前设置的值。"
                      placement="top"
                    >
                      <i class="el-icon-info label-tip" />
                    </el-tooltip>
                  </template>
                  <div class="secret-row">
                    <el-input
                      v-model="systemForm.pushSecret"
                      :show-password="showSecret"
                      placeholder="用于校验 Git 推送 Webhook 的签名"
                    />
                    <el-popconfirm
                      title="重新生成后，已配置的 Webhook 将校验失败，需同步更新 Git 端 Secret。确认继续？"
                      confirm-button-text="确认生成"
                      cancel-button-text="取消"
                      icon="el-icon-warning"
                      icon-color="var(--wd-warning)"
                      @confirm="refreshSecret"
                    >
                      <el-button
                        slot="reference"
                        plain
                        icon="el-icon-refresh"
                        >重新生成</el-button
                      >
                    </el-popconfirm>
                  </div>
                  <p class="field-hint">
                    Git
                    推送事件到达时通过该 Secret 验签；变更后需在 Git 仓库的
                    Webhook 中同步更新
                  </p>
                </el-form-item>
              </section>
            </el-form>
          </div>
          <footer class="panel-foot">
            <span class="panel-foot__hint"
              >保存后将作用于所有服务与流水线</span
            >
            <el-button
              type="primary"
              icon="el-icon-check"
              @click="submitGit"
              >保存配置</el-button
            >
          </footer>
        </template>

        <!-- 容器镜像仓库 -->
        <template v-else-if="activeSection === 'repo'">
          <header class="panel-head">
            <div class="panel-head__main">
              <h2 class="panel-head__title">容器镜像仓库</h2>
              <p class="panel-head__desc">
                配置 Docker 镜像仓库地址与访问凭据，用于流水线构建、推送与部署镜像
              </p>
            </div>
          </header>
          <div class="panel-body">
            <el-form
              :model="repoForm"
              label-position="top"
              class="settings-form"
            >
              <section class="form-section">
                <h3 class="form-section__title">仓库连接</h3>
                <el-form-item label="镜像仓库地址" prop="repositoryUrl">
                  <el-input
                    v-model="repoForm.repositoryUrl"
                    placeholder="例如：registry.example.com"
                  />
                  <p class="field-hint">
                    镜像仓库访问地址，可携带协议与端口
                  </p>
                </el-form-item>
                <div class="form-grid">
                  <el-form-item label="用户名" prop="userName">
                    <el-input
                      v-model="repoForm.userName"
                      placeholder="访问镜像仓库的用户名"
                    />
                  </el-form-item>
                  <el-form-item label="密码" prop="password">
                    <el-input
                      v-model="repoForm.password"
                      placeholder="访问镜像仓库的密码"
                      show-password
                    />
                  </el-form-item>
                </div>
              </section>
            </el-form>
          </div>
          <footer class="panel-foot">
            <span class="panel-foot__hint"
              >保存后将作用于所有服务与流水线</span
            >
            <el-button
              type="primary"
              icon="el-icon-check"
              @click="submitImage"
              >保存配置</el-button
            >
          </footer>
        </template>

        <!-- 制品仓库 -->
        <template v-else-if="activeSection === 'artifact'">
          <header class="panel-head">
            <div class="panel-head__main">
              <h2 class="panel-head__title">制品仓库</h2>
              <p class="panel-head__desc">
                配置制品归档与拉取使用的远程仓库地址与凭据，构建产出的不可变制品将上传至该仓库；未配置时归档到平台内置制品库
              </p>
            </div>
          </header>
          <div class="panel-body">
            <el-form
              :model="mavenForm"
              label-position="top"
              class="settings-form"
            >
              <section class="form-section">
                <h3 class="form-section__title">远程制品仓库</h3>
                <el-form-item label="Release 仓库地址" prop="mavenUrl">
                  <el-input
                    v-model="mavenForm.mavenUrl"
                    placeholder="例如：https://nexus.example.com/repository/maven-releases/"
                  />
                  <p class="field-hint">
                    Release 制品（正式版本）上传与下载的远程仓库地址，支持 Nexus 等 Maven 协议仓库
                  </p>
                </el-form-item>
                <el-form-item label="Snapshot 仓库地址" prop="snapshotUrl">
                  <el-input
                    v-model="mavenForm.snapshotUrl"
                    placeholder="例如：https://nexus.example.com/repository/maven-snapshots/"
                  />
                  <p class="field-hint">
                    Snapshot 制品（快照版本，版本号以 -SNAPSHOT 结尾）上传的远程仓库地址；建议填写 Nexus 的
                    maven-snapshots 仓库地址，留空时回退使用 Release 仓库地址（仅当该仓库允许 SNAPSHOT 版本时可用）
                  </p>
                </el-form-item>
                <div class="form-grid">
                  <el-form-item label="用户名" prop="userName">
                    <el-input
                      v-model="mavenForm.userName"
                      placeholder="访问制品仓库的用户名"
                    />
                  </el-form-item>
                  <el-form-item label="密码" prop="password">
                    <el-input
                      v-model="mavenForm.password"
                      placeholder="访问制品仓库的密码"
                      show-password
                    />
                  </el-form-item>
                </div>
                <p class="field-hint">
                  Release 仓库地址、用户名、密码需完整配置才会启用远程仓库；Snapshot
                  地址留空时复用 Release 地址，但快照版本需目标仓库允许 SNAPSHOT 版本策略；必填项为空时，构建制品将归档到平台内置制品库（master
                  节点本地存储）
                </p>
              </section>
            </el-form>
          </div>
          <footer class="panel-foot">
            <span class="panel-foot__hint"
              >探测将校验当前填写地址的连通性与账号凭据，单独填写 Snapshot
              地址时一并探测；保存后作用于所有服务与流水线</span
            >
            <div class="panel-foot__actions">
              <el-button
                plain
                icon="el-icon-connection"
                :loading="mavenProbing"
                @click="probeMaven"
                >探测连接</el-button
              >
              <el-button
                type="primary"
                icon="el-icon-check"
                @click="submitMaven"
                >保存配置</el-button
              >
            </div>
          </footer>
        </template>

        <!-- 效能阈值配置 -->
        <template v-else-if="activeSection === 'metric'">
          <header class="panel-head">
            <div class="panel-head__main">
              <h2 class="panel-head__title">效能阈值配置</h2>
              <p class="panel-head__desc">
                配置研发效能看板异常指标的预警阈值，指标值超出阈值或环比恶化时会在第一排高亮提示
              </p>
            </div>
          </header>
          <div class="panel-body">
            <el-form
              ref="metricForm"
              :model="metricForm"
              :rules="metricRules"
              label-position="top"
              class="settings-form"
            >
              <section class="form-section">
                <h3 class="form-section__title">交付与稳定性预警</h3>
                <div class="form-grid">
                  <el-form-item
                    label="前置时间 Lead Time 上限（天）"
                    prop="leadTimeMax"
                  >
                    <el-input-number
                      v-model="metricForm.leadTimeMax"
                      class="threshold-input"
                      controls-position="right"
                      :min="0"
                      :precision="1"
                      :step="0.5"
                    />
                    <p class="field-hint">
                      需求从提出到验收通过的平均时长超过该值即判定异常，默认 9 天
                    </p>
                  </el-form-item>
                  <el-form-item
                    label="交付周期 Cycle Time 上限（天）"
                    prop="cycleTimeMax"
                  >
                    <el-input-number
                      v-model="metricForm.cycleTimeMax"
                      class="threshold-input"
                      controls-position="right"
                      :min="0"
                      :precision="1"
                      :step="0.5"
                    />
                    <p class="field-hint">
                      需求从开始研发到验收通过的平均时长超过该值即判定异常，默认 5 天
                    </p>
                  </el-form-item>
                  <el-form-item
                    label="部署频率下限（次/周）"
                    prop="deployFrequencyMin"
                  >
                    <el-input-number
                      v-model="metricForm.deployFrequencyMin"
                      class="threshold-input"
                      controls-position="right"
                      :min="0"
                      :precision="1"
                      :step="0.5"
                    />
                    <p class="field-hint">
                      生产环境成功部署的周均次数低于该值即判定异常，默认 6 次/周
                    </p>
                  </el-form-item>
                  <el-form-item
                    label="变更失败率上限（%）"
                    prop="changeFailureRateMax"
                  >
                    <el-input-number
                      v-model="metricForm.changeFailureRateMax"
                      class="threshold-input"
                      controls-position="right"
                      :min="0"
                      :max="100"
                      :precision="1"
                      :step="1"
                    />
                    <p class="field-hint">
                      生产环境失败部署占比超过该值即判定异常，默认 12%
                    </p>
                  </el-form-item>
                  <el-form-item
                    label="平均恢复时间 MTTR 上限（小时）"
                    prop="mttrMax"
                  >
                    <el-input-number
                      v-model="metricForm.mttrMax"
                      class="threshold-input"
                      controls-position="right"
                      :min="0"
                      :precision="1"
                      :step="0.5"
                    />
                    <p class="field-hint">
                      线上缺陷从发现到恢复的平均时长超过该值即判定异常，默认 4 小时
                    </p>
                  </el-form-item>
                </div>
              </section>
            </el-form>
          </div>
          <footer class="panel-foot">
            <span class="panel-foot__hint"
              >保存后立即作用于研发效能看板的异常指标判定</span
            >
            <el-button
              type="primary"
              icon="el-icon-check"
              :loading="metricSaving"
              @click="submitMetric"
              >保存配置</el-button
            >
          </footer>
        </template>

        <!-- 构建工具管理 -->
        <template v-else>
          <header class="panel-head">
            <div class="panel-head__main">
              <h2 class="panel-head__title">构建工具管理</h2>
              <p class="panel-head__desc">
                维护流水线可用的 JDK、Maven、Go
                等工具版本与安装路径，构建时按所选版本读取对应环境
              </p>
            </div>
            <el-button
              type="primary"
              icon="el-icon-plus"
              @click="startAddVersion"
              >新增版本</el-button
            >
          </header>

          <div class="panel-toolbar">
            <el-input
              v-model="searchVersion"
              clearable
              prefix-icon="el-icon-search"
              placeholder="搜索工具名称 / 路径 / 描述"
              style="width: 260px"
            />
            <el-select
              v-model="typeFilter"
              clearable
              placeholder="全部类型"
              style="width: 130px"
            >
              <el-option
                v-for="item in typeOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
            <div class="spacer"></div>
            <span class="panel-toolbar__count"
              >共 {{ filteredVersions.length }} 项</span
            >
            <el-button plain icon="el-icon-refresh" @click="getVersionList"
              >刷新</el-button
            >
          </div>

          <div class="panel-table">
            <el-table
              v-loading="versionsLoading"
              :data="filteredVersions"
              :height="$tableHeight"
              size="mini"
              style="width: 100%"
            >
              <template slot="empty">
                <div class="empty-tip">
                  <i class="el-icon-s-operation"></i>
                  <p class="empty-tip__title">暂无构建工具</p>
                  <p class="empty-tip__desc">
                    点击右上角「新增版本」添加 JDK、Maven 或 Go 工具
                  </p>
                </div>
              </template>
              <el-table-column label="工具名称" min-width="170">
                <template slot-scope="scope">
                  <span class="tool-name">{{ scope.row.name }}</span>
                </template>
              </el-table-column>
              <el-table-column label="类型" width="110">
                <template slot-scope="scope">
                  <el-tag size="mini" :type="typeTag(scope.row.type)">{{
                    scope.row.type
                  }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="安装路径" min-width="240">
                <template slot-scope="scope">
                  <span
                    class="mono path-text"
                    :title="scope.row.installPath"
                    >{{ scope.row.installPath || '-' }}</span
                  >
                </template>
              </el-table-column>
              <el-table-column label="描述" min-width="160">
                <template slot-scope="scope">
                  <span
                    class="desc-text"
                    :title="scope.row.description"
                    >{{ scope.row.description || '-' }}</span
                  >
                </template>
              </el-table-column>
              <el-table-column label="操作" width="120" align="right">
                <template slot-scope="scope">
                  <div class="row-actions">
                    <el-button
                      type="text"
                      size="mini"
                      @click="handleEdit(scope.row)"
                      >编辑</el-button
                    >
                    <el-button
                      type="text"
                      size="mini"
                      class="danger-text"
                      @click="handleDelete(scope.row)"
                      >删除</el-button
                    >
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </template>
      </section>
    </div>

    <div class="system-footer">
      ©Windy, 保留所有权利 · 控制台版本 {{ consoleVersion || '-' }}
    </div>

    <!-- 新增 / 编辑构建工具 -->
    <el-dialog
      :title="editTool ? '编辑构建工具' : '新增版本'"
      :visible.sync="showVersionDialog"
      width="560px"
      :close-on-click-modal="false"
      @close="cancelVersion"
    >
      <el-form
        :model="versionForm"
        ref="versionForm"
        label-width="96px"
        :rules="versionRules"
        size="small"
        class="version-form"
      >
        <el-form-item label="工具名称" prop="name">
          <el-input
            v-model="versionForm.name"
            placeholder="例如：openjdk-11、mvn-3.9.16"
          />
        </el-form-item>
        <el-form-item label="工具类型" prop="type">
          <el-radio-group v-model="versionForm.type">
            <el-radio-button label="Java">Java</el-radio-button>
            <el-radio-button label="Go">Go</el-radio-button>
            <el-radio-button label="Maven">Maven</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="安装路径" prop="installPath">
          <el-input
            v-model="versionForm.installPath"
            placeholder="例如：/usr/local/jdk-11"
          />
        </el-form-item>
        <el-form-item label="工具描述" prop="description">
          <el-input
            v-model="versionForm.description"
            placeholder="请输入版本描述"
          />
        </el-form-item>
        <el-form-item
          v-if="versionForm.type == 'Maven'"
          label="仓库配置"
        >
          <div class="repo-list">
            <div
              v-for="(item, index) in repositories"
              :key="index"
              class="repo-card"
            >
              <div class="repo-card__head">
                <span class="repo-card__title">仓库 {{ index + 1 }}</span>
                <el-button
                  type="text"
                  size="mini"
                  class="danger-text"
                  icon="el-icon-delete"
                  @click="deleteItem(index)"
                  >移除</el-button
                >
              </div>
              <div class="repo-card__grid">
                <div class="repo-field">
                  <label class="repo-field__label">仓库 ID</label>
                  <el-input
                    v-model="item.repositoryId"
                    size="mini"
                    placeholder="例如：central"
                  />
                </div>
                <div class="repo-field">
                  <label class="repo-field__label">仓库地址</label>
                  <el-input
                    v-model="item.repositoryUrl"
                    size="mini"
                    placeholder="请输入 Maven 仓库地址"
                  />
                </div>
                <div class="repo-field">
                  <label class="repo-field__label">仓库用户</label>
                  <el-input
                    v-model="item.userName"
                    size="mini"
                    placeholder="访问仓库的用户名"
                  />
                </div>
                <div class="repo-field">
                  <label class="repo-field__label">密码</label>
                  <el-input
                    v-model="item.password"
                    size="mini"
                    show-password
                    placeholder="访问仓库的密码"
                  />
                </div>
              </div>
            </div>
            <button type="button" class="repo-add" @click="addRepository">
              <i class="el-icon-plus"></i> 添加仓库
            </button>
          </div>
        </el-form-item>
      </el-form>
      <template slot="footer">
        <el-button @click="cancelVersion">取消</el-button>
        <el-button type="primary" @click="submitVersion('versionForm')"
          >确认</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>
<script>
import systemApi from '../../http/System'
import PageHeader from '../../components/page-header.vue'

export default {
  name: 'SystemConfig',
  components: { PageHeader },
  data() {
    return {
      navGroups: [
        {
          title: '集成配置',
          items: [
            {
              key: 'git',
              label: 'Git 配置',
              desc: '代码托管与 Webhook',
              icon: 'el-icon-link',
            },
            {
              key: 'repo',
              label: '镜像仓库',
              desc: '容器镜像拉取凭据',
              icon: 'el-icon-box',
            },
            {
              key: 'artifact',
              label: '制品仓库',
              desc: '制品归档与拉取仓库',
              icon: 'el-icon-files',
            },
          ],
        },
        {
          title: '构建环境',
          items: [
            {
              key: 'build',
              label: '构建工具管理',
              desc: 'JDK / Maven / Go 版本',
              icon: 'el-icon-s-operation',
            },
          ],
        },
        {
          title: '效能管理',
          items: [
            {
              key: 'metric',
              label: '效能阈值',
              desc: '异常指标预警阈值',
              icon: 'el-icon-data-line',
            },
          ],
        },
      ],
      activeSection: 'git',
      typeOptions: ['Java', 'Go', 'Maven'],
      systemForm: {
        gitType: 'Gitlab',
        secrets: [],
      },
      repoForm: {},
      mavenForm: {
        mavenUrl: '',
        snapshotUrl: '',
        userName: '',
        password: '',
      },
      mavenProbing: false,
      metricForm: {
        leadTimeMax: 9,
        cycleTimeMax: 5,
        deployFrequencyMin: 6,
        changeFailureRateMax: 12,
        mttrMax: 4,
      },
      metricRules: {
        leadTimeMax: [
          { required: true, message: '请输入前置时间上限', trigger: 'change' },
        ],
        cycleTimeMax: [
          { required: true, message: '请输入交付周期上限', trigger: 'change' },
        ],
        deployFrequencyMin: [
          { required: true, message: '请输入部署频率下限', trigger: 'change' },
        ],
        changeFailureRateMax: [
          {
            required: true,
            message: '请输入变更失败率上限',
            trigger: 'change',
          },
        ],
        mttrMax: [
          { required: true, message: '请输入平均恢复时间上限', trigger: 'change' },
        ],
      },
      metricSaving: false,
      versionData: [],
      versionsLoading: false,
      searchVersion: '',
      typeFilter: '',
      showSecret: true,
      showVersionDialog: false,
      versionForm: {},
      versionRules: {
        name: [
          { required: true, message: '请输入版本名称', trigger: 'blur' },
          { max: 50, message: '版本名称长度最多50个', trigger: 'blur' },
        ],
        type: [
          { required: true, message: '请选择版本类型', trigger: 'change' },
        ],
        installPath: [
          { required: true, message: '请输入版本安装路径', trigger: 'blur' },
          { max: 100, message: '安装路径长度最多100个字符', trigger: 'blur' },
        ],
      },
      consoleVersion: '',
      editTool: false,
      repositories: [],
    }
  },
  computed: {
    filteredVersions() {
      const keyword = (this.searchVersion || '').trim().toLowerCase()
      return this.versionData.filter((item) => {
        if (this.typeFilter && item.type !== this.typeFilter) {
          return false
        }
        if (!keyword) {
          return true
        }
        return ['name', 'type', 'installPath', 'description'].some((field) =>
          String(item[field] || '')
            .toLowerCase()
            .includes(keyword)
        )
      })
    },
  },
  methods: {
    selectSection(key) {
      if (this.activeSection === key) {
        return
      }
      this.activeSection = key
      this.loadSection(key)
    },
    loadSection(key) {
      if (key == 'git') {
        this.getGitConfig()
      }
      if (key == 'repo') {
        this.getRepoConfig()
      }
      if (key == 'artifact') {
        this.getMavenConfig()
      }
      if (key == 'metric') {
        this.getMetricConfig()
      }
      if (key == 'build') {
        this.getVersionList()
      }
    },
    typeTag(type) {
      if (type == 'Go') {
        return 'success'
      }
      if (type == 'Maven') {
        return 'warning'
      }
      return ''
    },
    refreshSecret() {
      systemApi.createSecret().then((res) => {
        if (res.data) {
          this.showSecret = false
          this.$set(this.systemForm, 'pushSecret', res.data)
          this.$notify.success('已生成新的推送密钥，请点击「保存配置」')
        }
      })
    },
    deleteItem(index) {
      this.repositories.splice(index, 1)
    },
    addRepository() {
      this.repositories.push({})
    },
    cancelVersion() {
      this.showVersionDialog = false
      this.repositories = []
      this.editTool = false
      this.versionForm = {}
      this.$nextTick(() => {
        if (this.$refs.versionForm) {
          this.$refs.versionForm.clearValidate()
        }
      })
    },
    handleEdit(row) {
      this.editTool = true
      this.versionForm = JSON.parse(JSON.stringify(row))
      this.repositories = []
      if (Array.isArray(row.buildConfig)) {
        this.repositories = JSON.parse(JSON.stringify(row.buildConfig))
      } else if (row.buildConfig) {
        try {
          const parsed = JSON.parse(row.buildConfig)
          this.repositories = Array.isArray(parsed) ? parsed : []
        } catch (e) {
          this.repositories = []
        }
      }
      this.showVersionDialog = true
    },
    handleDelete(row) {
      this.$confirm(
        `删除构建工具「${row.name}」后，引用该版本的流水线将无法使用，确认删除？`,
        '删除构建工具',
        {
          confirmButtonText: '确定删除',
          cancelButtonText: '取消',
          type: 'warning',
        }
      )
        .then(() => {
          systemApi.deleteTool(row.toolId).then((res) => {
            if (res.data) {
              this.$notify.success('删除构建工具成功')
              this.getVersionList()
            } else {
              this.$notify.error('删除构建工具失败')
            }
          })
        })
        .catch(() => {})
    },
    startAddVersion() {
      this.editTool = false
      this.versionForm = { type: 'Java' }
      this.repositories = []
      this.showVersionDialog = true
    },
    submitVersion(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }
        this.versionForm.buildConfig = JSON.stringify(this.repositories)
        const request = this.editTool
          ? systemApi.updateTool(this.versionForm)
          : systemApi.createTool(this.versionForm)
        request.then((res) => {
          if (res.data) {
            this.$notify.success(
              this.editTool ? '修改构建工具成功' : '添加构建工具成功'
            )
            this.cancelVersion()
            this.getVersionList()
          } else {
            this.$notify.error(
              this.editTool ? '修改构建工具失败' : '添加构建工具失败'
            )
          }
        })
      })
    },
    getVersionList() {
      this.versionsLoading = true
      systemApi
        .getBuildTools()
        .then((res) => {
          this.versionData = res.data || []
        })
        .catch(() => {
          this.versionData = []
        })
        .finally(() => {
          this.versionsLoading = false
        })
    },
    changeGit(type) {
      if (type == 'Gitlab') {
        this.systemForm.owner = 'oauth2'
      }
      if (type != 'Gitlab' && this.systemForm.owner == 'oauth2') {
        this.systemForm.owner = ''
      }
    },
    getGitConfig() {
      systemApi.requestGitConfig().then((res) => {
        this.systemForm = res.data
        // 兼容历史数据中类型值大小写不一致（GitHub）的配置
        if (this.systemForm.gitType == 'GitHub') {
          this.systemForm.gitType = 'Github'
        }
        if (!this.systemForm.secrets) {
          this.systemForm.secrets = []
        }
      })
    },
    getRepoConfig() {
      systemApi.getImageRepository().then((res) => {
        this.repoForm = res.data
      })
    },
    getMavenConfig() {
      systemApi.requestMavenConfig().then((res) => {
        const data = res.data || {}
        this.mavenForm = Object.assign({}, data, {
          mavenUrl: data.mavenUrl || '',
          snapshotUrl: data.snapshotUrl || '',
          userName: data.userName || '',
          password: data.password || '',
        })
      })
    },
    submitMaven() {
      const form = this.mavenForm || {}
      const payload = Object.assign({}, form, {
        mavenUrl: String(form.mavenUrl || '').trim(),
        snapshotUrl: String(form.snapshotUrl || '').trim(),
      })
      this.mavenForm = payload
      systemApi.updateMavenConfig(payload).then((res) => {
        if (res.data) {
          this.$notify.success('修改制品仓库配置成功')
        } else {
          this.$notify.error('修改制品仓库配置失败')
        }
      })
    },
    probeMaven() {
      if (this.mavenProbing) {
        return
      }
      const form = this.mavenForm || {}
      const missing = []
      if (!String(form.mavenUrl || '').trim()) {
        missing.push('Release 仓库地址')
      }
      if (!String(form.userName || '').trim()) {
        missing.push('用户名')
      }
      if (!String(form.password || '').trim()) {
        missing.push('密码')
      }
      if (missing.length) {
        this.$notify.warning(`请先填写${missing.join('、')}`)
        return
      }
      this.mavenProbing = true
      systemApi
        .probeMavenConfig({
          mavenUrl: String(form.mavenUrl).trim(),
          snapshotUrl: String(form.snapshotUrl || '').trim(),
          userName: form.userName,
          password: form.password,
        })
        .then((res) => {
          const result = res.data || {}
          if (result.success) {
            this.$notify.success(result.message || '探测成功，仓库配置可用')
          } else {
            this.$notify.error(result.message || '探测失败，请检查仓库配置')
          }
        })
        .catch(() => {})
        .finally(() => {
          this.mavenProbing = false
        })
    },
    submitGit() {
      systemApi.updateGitConfig(this.systemForm).then((res) => {
        if (res.data) {
          this.$notify.success('修改Git配置成功')
        } else {
          this.$notify.error('修改Git配置失败')
        }
      })
    },
    submitImage() {
      systemApi.updateRepository(this.repoForm).then((res) => {
        if (res.data) {
          this.$notify.success('修改镜像仓库成功')
        } else {
          this.$notify.error('修改镜像仓库失败')
        }
      })
    },
    getMetricConfig() {
      systemApi
        .getMetricThreshold()
        .then((res) => {
          const data = res.data || {}
          this.metricForm = {
            leadTimeMax: data.leadTimeMax != null ? data.leadTimeMax : 9,
            cycleTimeMax: data.cycleTimeMax != null ? data.cycleTimeMax : 5,
            deployFrequencyMin:
              data.deployFrequencyMin != null ? data.deployFrequencyMin : 6,
            changeFailureRateMax:
              data.changeFailureRateMax != null
                ? data.changeFailureRateMax
                : 12,
            mttrMax: data.mttrMax != null ? data.mttrMax : 4,
          }
          this.$nextTick(() => {
            if (this.$refs.metricForm) {
              this.$refs.metricForm.clearValidate()
            }
          })
        })
        .catch(() => {})
    },
    submitMetric() {
      const formRef = this.$refs.metricForm
      if (!formRef) {
        return
      }
      formRef.validate((valid) => {
        if (!valid) {
          return
        }
        this.metricSaving = true
        systemApi
          .updateMetricThreshold(this.metricForm)
          .then((res) => {
            if (res.data) {
              this.$notify.success('效能阈值配置保存成功')
            } else {
              this.$notify.error('效能阈值配置保存失败')
            }
          })
          .catch(() => {})
          .finally(() => {
            this.metricSaving = false
          })
      })
    },
    getSystemVersion() {
      systemApi.getSystemVersion().then((res) => {
        this.consoleVersion = res.data.consoleVersion
      })
    },
  },
  created() {
    this.getSystemVersion()
    this.getGitConfig()
  },
}
</script>
<style lang="less" scoped>
/* ------------------------------------------------------------ 页面头部提示 */
.scope-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--wd-warning-border);
  border-radius: 14px;
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 12px;
  white-space: nowrap;

  i {
    font-size: 14px;
  }
}

/* ------------------------------------------------------- 左侧导航 + 右侧面板 */
.settings-layout {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  gap: var(--wd-s4);
  align-items: start;
}

.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.settings-nav__caption {
  margin: 0;
  padding: 4px 8px 6px;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--wd-text-3);
}

.settings-nav__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-sm);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--wd-overlay-hover);
    color: var(--wd-text-1);
  }

  &.is-active {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);

    .settings-nav__icon {
      border-color: var(--wd-brand-ring);
      background: var(--wd-surface);
      color: var(--wd-brand-hover);
    }

    .settings-nav__desc {
      color: var(--wd-text-2);
    }
  }
}

.settings-nav__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 15px;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.settings-nav__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.settings-nav__label {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: inherit;
}

.settings-nav__desc {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.4;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* -------------------------------------------------------------- 右侧面板 */
.settings-panel {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--wd-border);
}

.panel-head__main {
  min-width: 0;
}

.panel-head__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.panel-head__desc {
  max-width: 640px;
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.panel-body {
  padding: 4px 24px 24px;
}

.settings-form {
  max-width: 640px;
}

.form-section {
  padding-top: 16px;

  & + & {
    margin-top: 20px;
    padding-top: 20px;
    border-top: 1px dashed var(--wd-border);
  }
}

.form-section__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);

  &::before {
    content: '';
    width: 3px;
    height: 12px;
    border-radius: 2px;
    background: linear-gradient(180deg, var(--wd-brand), var(--wd-brand-cyan));
  }
}

.settings-form ::v-deep .el-form-item {
  margin-bottom: 16px;
}

.settings-form ::v-deep .el-form-item__label {
  padding-bottom: 4px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--wd-text-2);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.threshold-input {
  width: 100%;
  max-width: 220px;
}

.label-tip {
  margin-left: 4px;
  color: var(--wd-text-3);
  cursor: pointer;
}

.secret-row {
  display: flex;
  align-items: center;
  gap: 8px;

  .el-input {
    flex: 1;
  }

  .el-button {
    flex-shrink: 0;
  }
}

.panel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 24px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}

.panel-foot__hint {
  font-size: 12px;
  color: var(--wd-text-3);
}

.panel-foot__actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* -------------------------------------------------------------- 构建工具 */
.panel-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--wd-border);
}

.panel-toolbar__count {
  font-size: 12px;
  color: var(--wd-text-3);
}

.spacer {
  flex: 1;
}

.panel-table ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-2);
}

.panel-table ::v-deep .el-table__empty-block {
  min-height: 200px;
}

.tool-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.mono {
  font-family: var(--wd-font-mono);
}

.path-text,
.desc-text {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  vertical-align: bottom;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.path-text {
  font-size: 12px;
  color: var(--wd-text-2);
}

.desc-text {
  font-size: 12px;
  color: var(--wd-text-3);
}

.row-actions {
  display: inline-flex;
  align-items: center;
  gap: 12px;

  ::v-deep .el-button {
    margin-left: 0;
  }
}

.danger-text {
  color: var(--wd-danger);

  &:hover,
  &:focus {
    color: var(--wd-danger);
    opacity: 0.8;
  }
}

.empty-tip {
  padding: 16px 0;
  text-align: center;
}

.empty-tip i {
  font-size: 26px;
  color: var(--wd-text-3);
  opacity: 0.6;
}

.empty-tip__title {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--wd-text-2);
}

.empty-tip__desc {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ 弹窗表单 */
.version-form {
  padding-right: 12px;
}

.repo-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.repo-card {
  padding: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.repo-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.repo-card__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);
}

.repo-card__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.repo-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.repo-field__label {
  font-size: 12px;
  line-height: 1.4;
  color: var(--wd-text-3);
}

.repo-add {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 34px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.system-footer {
  padding: 4px 0 8px;
  text-align: center;
  font-size: 12px;
  color: var(--wd-text-3);
}

@media (max-width: 960px) {
  .settings-layout {
    grid-template-columns: 1fr;
  }

  .form-grid,
  .repo-card__grid {
    grid-template-columns: 1fr;
  }
}
</style>
