<template>
  <div class="page">
    <page-header
      title="服务列表"
      description="管理平台纳管的服务、部署配置与应用配置"
    >
      <template #actions>
        <el-button
          icon="el-icon-refresh"
          :loading="loading"
          @click="refreshList"
          >刷新</el-button
        >
        <el-button
          type="primary"
          icon="el-icon-circle-plus-outline"
          @click="startCreate"
          >新增服务</el-button
        >
      </template>
    </page-header>

    <data-card flush>
      <div class="svc-toolbar">
        <el-input
          v-model="queryName"
          class="svc-toolbar__search"
          size="small"
          placeholder="搜索服务名称"
          prefix-icon="el-icon-search"
          clearable
          @input="onSearchInput"
          @clear="startQuery"
          @keyup.enter.native="startQuery"
        />
        <el-button
          size="small"
          type="primary"
          icon="el-icon-search"
          @click="startQuery"
          >查询</el-button
        >
        <span class="svc-toolbar__count">
          共 <b>{{ totalSize }}</b> 个服务
        </span>
      </div>

      <el-table
        v-loading="loading"
        :data="serviceData"
        :height="$tableHeight"
        size="mini"
        row-key="serviceId"
        class="svc-table"
      >
        <el-table-column label="服务" min-width="180">
          <template slot-scope="scope">
            <div class="svc-cell">
              <span class="svc-cell__avatar">{{
                initialOf(scope.row.serviceName)
              }}</span>
              <span class="svc-cell__name" :title="scope.row.serviceName">{{
                scope.row.serviceName
              }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="服务描述" min-width="180">
          <template slot-scope="scope">
            <span
              v-if="scope.row.description"
              class="svc-ellipsis svc-desc"
              :title="scope.row.description"
              >{{ scope.row.description }}</span
            >
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="部署方式" width="128">
          <template slot-scope="scope">
            <span
              v-if="deployTypeOf(scope.row) == 1"
              class="svc-deploy is-ssh"
            >
              <i class="el-icon-monitor"></i>
              <span>SSH</span>
            </span>
            <span
              v-else-if="deployTypeOf(scope.row) == 2"
              class="svc-deploy is-k8s"
            >
              <i class="el-icon-cloudy"></i>
              <span>Kubernetes</span>
            </span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="Git 地址" min-width="200">
          <template slot-scope="scope">
            <span
              v-if="scope.row.gitUrl"
              class="svc-ellipsis svc-git"
              :title="scope.row.gitUrl"
              >{{ scope.row.gitUrl }}</span
            >
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="优先级" width="132">
          <template slot-scope="scope">
            <div
              v-if="Number(scope.row.priority) > 0"
              class="svc-prio"
              :title="'优先级 ' + scope.row.priority + ' / 5'"
            >
              <span
                v-for="n in 5"
                :key="n"
                class="svc-prio__bar"
                :class="{ 'is-on': n <= Number(scope.row.priority) }"
              ></span>
              <span class="svc-prio__num">{{ scope.row.priority }}</span>
            </div>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="156">
          <template slot-scope="scope">
            <span class="svc-time">{{ scope.row.createTime | dateFormat }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template slot-scope="scope">
            <div class="svc-actions">
              <el-button
                type="text"
                size="mini"
                icon="el-icon-setting"
                @click="openAppConfig(scope.row)"
                >应用配置</el-button
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-edit-outline"
                @click="startEdit(scope.row)"
                >编辑</el-button
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-delete"
                class="svc-action-danger"
                @click="startDelete(scope.row)"
                >删除</el-button
              >
            </div>
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="svc-empty">
            <span class="svc-empty__icon">
              <i class="el-icon-folder-opened"></i>
            </span>
            <template v-if="queryName">
              <p class="svc-empty__title">
                没有找到匹配「{{ queryName }}」的服务
              </p>
              <p class="svc-empty__desc">请尝试更换关键字或清空搜索条件</p>
              <el-button size="mini" @click="clearQuery">清空搜索</el-button>
            </template>
            <template v-else>
              <p class="svc-empty__title">还没有登记的服务</p>
              <p class="svc-empty__desc">
                新增一个服务，开始配置构建、Git 与部署信息
              </p>
              <el-button
                type="primary"
                size="mini"
                icon="el-icon-plus"
                @click="startCreate"
                >新增服务</el-button
              >
            </template>
          </div>
        </template>
      </el-table>

      <div v-if="totalSize > 10" class="pager">
        <el-pagination
          hide-on-single-page
          background
          layout="total, prev, pager, next"
          :page-size="10"
          :current-page="currentPage"
          :total="totalSize"
          @current-change="pageChange"
        />
      </div>
    </data-card>

    <!-- 新增 / 编辑服务 -->
    <el-drawer
      :visible.sync="showServiceDialog"
      size="880px"
      custom-class="svc-drawer"
      :wrapper-closable="false"
      :close-on-press-escape="false"
      @closed="resetFormState"
    >
      <template slot="title">
        <div class="svc-drawer__head">
          <span class="svc-drawer__head-icon">
            <i
              :class="
                isEdit ? 'el-icon-edit-outline' : 'el-icon-circle-plus-outline'
              "
            ></i>
          </span>
          <span class="svc-drawer__head-main">
            <span class="svc-drawer__head-title">{{ dialogTitle }}</span>
            <span class="svc-drawer__head-desc">
              {{
                isEdit
                  ? '服务ID：' +
                    (serviceForm.serviceId || '-') +
                    '，修改后点击保存立即生效'
                  : '登记新的服务，并配置构建方式、Git 仓库与部署信息'
              }}
            </span>
          </span>
        </div>
      </template>

      <div class="svc-drawer__layout">
        <div class="svc-drawer__scroll">
          <!-- 基本信息 -->
          <section class="svc-section">
            <header class="svc-section__head">
              <span class="svc-section__icon">
                <i class="el-icon-document"></i>
              </span>
              <div class="svc-section__title-wrap">
                <span class="svc-section__title">基本信息</span>
                <span class="svc-section__desc"
                  >服务名称、描述、代码仓库地址与优先级</span
                >
              </div>
            </header>
            <div class="svc-section__body">
              <el-form
                ref="serviceForm"
                :model="serviceForm"
                :rules="serviceRules"
                label-position="top"
                size="small"
                @submit.native.prevent
              >
                <el-row :gutter="16">
                  <el-col :span="15">
                    <el-form-item label="服务名称" prop="serviceName">
                      <el-input
                        v-model="serviceForm.serviceName"
                        placeholder="英文、数字、中划线或下划线，例如 order-service"
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="9">
                    <el-form-item label="优先级" prop="priority">
                      <div class="svc-rate">
                        <el-rate
                          v-model="serviceForm.priority"
                          :colors="rateColors"
                          void-color="var(--wd-surface-3)"
                        />
                        <span class="svc-rate__tip">{{ priorityText }}</span>
                      </div>
                    </el-form-item>
                  </el-col>
                </el-row>
                <el-form-item label="服务描述" prop="description">
                  <el-input
                    v-model="serviceForm.description"
                    type="textarea"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                    placeholder="简单描述服务的业务职责，便于其他成员快速识别"
                  />
                </el-form-item>
                <el-form-item label="服务 Git 地址" prop="gitUrl">
                  <el-input
                    v-model="serviceForm.gitUrl"
                    placeholder="例如：https://github.com/org/repo.git"
                  />
                </el-form-item>
              </el-form>
            </div>
          </section>

          <!-- 服务配置 -->
          <section ref="configSection" class="svc-section">
            <header class="svc-section__head">
              <span class="svc-section__icon">
                <i class="el-icon-setting"></i>
              </span>
              <div class="svc-section__title-wrap">
                <span class="svc-section__title">服务配置</span>
                <span class="svc-section__desc"
                  >部署方式、开发语言与构建版本</span
                >
              </div>
            </header>
            <div class="svc-section__body">
              <el-form
                ref="configForm"
                :model="contextForm"
                :rules="configRules"
                label-position="top"
                size="small"
                @submit.native.prevent
              >
                <el-form-item label="部署方式" prop="deployType">
                  <div class="svc-deploy-cards">
                    <button
                      type="button"
                      class="svc-deploy-card"
                      :class="{ 'is-active': contextForm.deployType == 1 }"
                      @click="contextForm.deployType = 1"
                    >
                      <img class="svc-deploy-card__icon" :src="sshIcon" alt="SSH" />
                      <span class="svc-deploy-card__main">
                        <span class="svc-deploy-card__name">SSH 部署</span>
                        <span class="svc-deploy-card__desc"
                          >部署到传统主机，通过 SSH 执行启停脚本</span
                        >
                      </span>
                      <i class="svc-deploy-card__check el-icon-success"></i>
                    </button>
                    <button
                      type="button"
                      class="svc-deploy-card"
                      :class="{ 'is-active': contextForm.deployType == 2 }"
                      @click="contextForm.deployType = 2"
                    >
                      <img
                        class="svc-deploy-card__icon"
                        :src="k8sIcon"
                        alt="Kubernetes"
                      />
                      <span class="svc-deploy-card__main">
                        <span class="svc-deploy-card__name"
                          >Kubernetes 部署</span
                        >
                        <span class="svc-deploy-card__desc"
                          >部署到容器集群，支持副本、环境变量与挂载配置</span
                        >
                      </span>
                      <i class="svc-deploy-card__check el-icon-success"></i>
                    </button>
                  </div>
                </el-form-item>
                <el-row :gutter="16">
                  <el-col :span="12">
                    <el-form-item label="开发语言">
                      <el-radio-group
                        v-model="contextForm.code"
                        class="svc-seg"
                        @change="selectCodeType"
                      >
                        <el-radio-button label="Java">Java</el-radio-button>
                        <el-radio-button label="Go">Go</el-radio-button>
                      </el-radio-group>
                    </el-form-item>
                  </el-col>
                  <el-col :span="12">
                    <el-form-item label="构建版本" prop="buildVersion">
                      <el-radio-group
                        v-if="codeVersions.length"
                        v-model="contextForm.buildVersion"
                        class="svc-versions"
                      >
                        <el-radio
                          v-for="(version, index) in codeVersions"
                          :key="index"
                          :label="version.installPath"
                          >{{ version.name }}</el-radio
                        >
                      </el-radio-group>
                      <span v-else class="svc-form-tip"
                        >当前语言暂无可用的构建工具版本</span
                      >
                    </el-form-item>
                  </el-col>
                </el-row>
                <el-row :gutter="16">
                  <el-col :span="12">
                    <el-form-item label="主干分支">
                      <el-input
                        v-model="contextForm.mainBranch"
                        placeholder="请输入服务主干分支名称"
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="12">
                    <el-form-item
                      v-if="contextForm.deployType == 1"
                      label="服务端口"
                    >
                      <el-input-number
                        v-model="contextForm.servicePort"
                        controls-position="right"
                        :min="1"
                        class="svc-num-input"
                        placeholder="请输入服务启动端口"
                      />
                    </el-form-item>
                  </el-col>
                </el-row>
              </el-form>
            </div>
          </section>

          <!-- Git 配置 -->
          <section class="svc-section">
            <header class="svc-section__head">
              <span class="svc-section__icon">
                <i class="el-icon-link"></i>
              </span>
              <div class="svc-section__title-wrap">
                <span class="svc-section__title">Git 配置</span>
                <span class="svc-section__desc"
                  >非统一下发的代码仓库访问信息，可不配置</span
                >
              </div>
            </header>
            <div class="svc-section__body">
              <div class="svc-callout">
                <i class="el-icon-info svc-callout__icon"></i>
                <div class="svc-callout__main">
                  <span class="svc-callout__title">此处可不配置</span>
                  <span class="svc-callout__desc">
                    仅用于配置非统一 Git 仓库（如外部或其他来源的代码库），通用
                    Git 访问配置应在系统中统一管理。
                  </span>
                </div>
                <button
                  type="button"
                  class="svc-callout__link"
                  @click="goEnv"
                >
                  前往系统配置<i class="el-icon-right"></i>
                </button>
              </div>
              <el-form
                :model="gitForm"
                label-position="top"
                size="small"
                @submit.native.prevent
              >
                <el-form-item label="类型">
                  <el-radio-group
                    v-model="gitForm.gitType"
                    @change="changeGit"
                  >
                    <el-radio label="Gitea">Gitea</el-radio>
                    <el-radio label="Gitlab">Gitlab</el-radio>
                    <el-radio label="Github">Github</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-row :gutter="16">
                  <el-col :span="14">
                    <el-form-item label="Git 域名">
                      <el-input
                        v-model="gitForm.gitDomain"
                        clearable
                        placeholder="例如：https://gitlab.cn 或 http://192.168.1.114:8888"
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="10">
                    <el-form-item
                      v-if="gitForm.gitType != 'Gitlab'"
                      label="拥有者"
                    >
                      <el-input
                        v-model="gitOwner"
                        clearable
                        placeholder="请输入 git 拥有者"
                      />
                    </el-form-item>
                  </el-col>
                </el-row>
                <el-form-item label="访问 Token">
                  <el-input
                    v-model="gitForm.accessToken"
                    type="password"
                    show-password
                    clearable
                    placeholder="请输入 git 访问 token"
                  />
                </el-form-item>
              </el-form>
            </div>
          </section>

          <!-- Kubernetes 配置 -->
          <section v-if="contextForm.deployType == 2" class="svc-section">
            <header class="svc-section__head">
              <span class="svc-section__icon">
                <i class="el-icon-cloudy"></i>
              </span>
              <div class="svc-section__title-wrap">
                <span class="svc-section__title">Kubernetes 配置</span>
                <span class="svc-section__desc"
                  >工作负载名称、副本数及容器运行参数</span
                >
              </div>
            </header>
            <div class="svc-section__body">
              <el-form
                :model="contextForm"
                label-position="top"
                size="small"
                @submit.native.prevent
              >
                <el-row :gutter="16">
                  <el-col :span="14">
                    <el-form-item label="工作负载名称">
                      <el-input
                        v-model="deploymentName"
                        placeholder="deployment 名称，留空默认取服务名"
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="10">
                    <el-form-item label="负载副本数">
                      <el-input-number
                        v-model="replicas"
                        :min="1"
                        class="svc-num-input"
                      />
                    </el-form-item>
                  </el-col>
                </el-row>
              </el-form>

              <div class="svc-kv">
                <div class="svc-kv__head">
                  <span class="svc-kv__label">环境变量</span>
                  <span class="svc-kv__hint"
                    >开启「系统变量」表示该值引用平台系统变量</span
                  >
                </div>
                <div
                  v-for="(env, index) in envList"
                  :key="index"
                  class="svc-kv__row"
                >
                  <el-input
                    v-model="env.name"
                    size="mini"
                    class="svc-kv__col"
                    placeholder="环境变量名称"
                  />
                  <span class="svc-kv__eq">=</span>
                  <el-input
                    v-model="env.value"
                    size="mini"
                    class="svc-kv__col"
                    placeholder="环境变量值"
                  />
                  <el-switch
                    v-model="env.isRelated"
                    class="svc-kv__switch"
                    active-text="系统变量"
                  />
                  <button
                    v-if="index == envList.length - 1"
                    type="button"
                    class="svc-kv__btn is-add"
                    title="添加一行"
                    @click="addEnv"
                  >
                    <i class="el-icon-plus"></i>
                  </button>
                  <span v-else class="svc-kv__btn-holder"></span>
                  <button
                    type="button"
                    class="svc-kv__btn is-del"
                    title="删除该行"
                    :disabled="envList.length <= 1"
                    @click="delEnv(index)"
                  >
                    <i class="el-icon-delete"></i>
                  </button>
                </div>
              </div>

              <div class="svc-kv">
                <div class="svc-kv__head">
                  <span class="svc-kv__label">文件挂载</span>
                  <span class="svc-kv__hint">主机路径挂载到容器路径</span>
                </div>
                <div
                  v-for="(volume, index) in volumeList"
                  :key="index"
                  class="svc-kv__row"
                >
                  <el-input
                    v-model="volume.hostVolume"
                    size="mini"
                    class="svc-kv__col"
                    placeholder="主机路径"
                  />
                  <i class="el-icon-right svc-kv__arrow"></i>
                  <el-input
                    v-model="volume.volume"
                    size="mini"
                    class="svc-kv__col"
                    placeholder="容器路径"
                  />
                  <el-input
                    v-model="volume.name"
                    size="mini"
                    class="svc-kv__col svc-kv__col--name"
                    placeholder="名称"
                  />
                  <button
                    v-if="index == volumeList.length - 1"
                    type="button"
                    class="svc-kv__btn is-add"
                    title="添加一行"
                    @click="addVolume"
                  >
                    <i class="el-icon-plus"></i>
                  </button>
                  <span v-else class="svc-kv__btn-holder"></span>
                  <button
                    type="button"
                    class="svc-kv__btn is-del"
                    title="删除该行"
                    :disabled="volumeList.length <= 1"
                    @click="delVolume(index)"
                  >
                    <i class="el-icon-delete"></i>
                  </button>
                </div>
              </div>

              <div class="svc-kv">
                <div class="svc-kv__head">
                  <span class="svc-kv__label">端口映射</span>
                  <span class="svc-kv__hint">容器端口映射到宿主机端口</span>
                </div>
                <div
                  v-for="(port, index) in portList"
                  :key="index"
                  class="svc-kv__row"
                >
                  <el-input
                    v-model="port.port"
                    size="mini"
                    class="svc-kv__col"
                    placeholder="容器端口"
                  />
                  <i class="el-icon-right svc-kv__arrow"></i>
                  <el-input
                    v-model="port.hostPort"
                    size="mini"
                    class="svc-kv__col"
                    placeholder="宿主机端口"
                  />
                  <el-select
                    v-model="port.protocol"
                    size="mini"
                    class="svc-kv__col svc-kv__col--proto"
                    placeholder="协议类型"
                  >
                    <el-option label="TCP" value="TCP"></el-option>
                    <el-option label="UDP" value="UDP"></el-option>
                  </el-select>
                  <button
                    v-if="index == portList.length - 1"
                    type="button"
                    class="svc-kv__btn is-add"
                    title="添加一行"
                    @click="addPort"
                  >
                    <i class="el-icon-plus"></i>
                  </button>
                  <span v-else class="svc-kv__btn-holder"></span>
                  <button
                    type="button"
                    class="svc-kv__btn is-del"
                    title="删除该行"
                    :disabled="portList.length <= 1"
                    @click="delPort(index)"
                  >
                    <i class="el-icon-delete"></i>
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <footer class="svc-drawer__footer">
          <el-button size="small" @click="closeDialog">取 消</el-button>
          <el-button
            type="primary"
            size="small"
            :loading="saving"
            @click="submitService('serviceForm')"
          >
            {{ isEdit ? '保存修改' : '创建服务' }}
          </el-button>
        </footer>
      </div>
    </el-drawer>

    <!-- 应用配置：从服务列表进入，管理应用成员等应用级配置 -->
    <app-config-drawer
      :visible.sync="appConfigVisible"
      :service-id="appConfigServiceId"
      :service-name="appConfigServiceName"
    />
  </div>
</template>
<script>
import serviceApi from "../../http/Service";
import systemApi from "../../http/System";
import PageHeader from "../../components/page-header.vue";
import DataCard from "../../components/data-card.vue";
import AppConfigDrawer from "./comp/app-config-drawer.vue";
import sshIcon from "../../assets/ssh.png";
import k8sIcon from "../../assets/k8s.png";

export default {
  components: {
    PageHeader,
    DataCard,
    AppConfigDrawer,
  },
  data() {
    return {
      sshIcon,
      k8sIcon,
      loading: false,
      saving: false,
      searchTimer: null,
      serviceData: [],
      currentPage: 1,
      totalSize: 0,
      queryName: "",
      dialogTitle: "创建服务",
      showServiceDialog: false,
      appConfigVisible: false,
      appConfigServiceId: "",
      appConfigServiceName: "",
      serviceForm: {},
      isEdit: false,
      configRules: {
        buildVersion: [
          {
            required: true,
            message: "请选择服务构建工具版本",
            trigger: "change",
          },
        ],
      },
      serviceRules: {
        serviceName: [
          { required: true, message: "请输入服务名称", trigger: "blur" },
          {
            validator: (rule, value, callback) => {
              // 检查是否包含非英文、数字、中划线或下划线的字符
              if (value && /[^a-zA-Z0-9-_]/.test(value)) {
                callback(new Error("只能输入英文、数字、中划线或下划线"));
              } else {
                callback();
              }
            },
            trigger: "blur",
          },
        ],
        description: [
          { required: true, message: "请输入服务描述", trigger: "blur" },
        ],
        gitUrl: [
          { required: true, message: "请输入服务的git地址", trigger: "blur" },
        ],
      },
      envList: [{}],
      volumeList: [{}],
      portList: [{}],
      deploymentName: "",
      selectWay: "",
      selectNode: "",
      strategy: "",
      replicas: 1,
      gitForm: {},
      contextForm: {},
      gitOwner: "",
      buildVersions: {},
      codeVersions: [],
    };
  },
  computed: {
    priorityText() {
      const value = Number(this.serviceForm.priority) || 0;
      return value > 0 ? value + " / 5" : "未设置";
    },
    // 评分颜色使用主题令牌，保证明暗主题下与语义色一致
    rateColors() {
      return ["var(--wd-warning)", "var(--wd-warning)", "var(--wd-warning)"];
    },
  },
  methods: {
    initialOf(text) {
      const value = (text || "").trim();
      return value ? value.charAt(0).toUpperCase() : "S";
    },
    deployTypeOf(row) {
      const config = row && row.serviceConfig;
      const context = config && config.serviceContext;
      return context ? context.deployType : null;
    },
    onSearchInput() {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
      }
      this.searchTimer = setTimeout(() => {
        this.startQuery();
      }, 300);
    },
    clearQuery() {
      this.queryName = "";
      this.startQuery();
    },
    refreshList() {
      this.getServices(this.currentPage || 1);
    },
    selectCodeType(codeType) {
      this.codeVersions = [];
      this.buildVersions.forEach((e) => {
        if (codeType == "Java" && e.type == "Maven") {
          this.codeVersions.push(e);
        }

        if (codeType == "Go" && e.type == "Go") {
          this.codeVersions.push(e);
        }
      });
    },
    changeGit(type) {
      if (type == "Github") {
        this.$set(this.gitForm, "gitDomain", "https://api.github.com");
      } else {
        this.$set(this.gitForm, "gitDomain", "");
      }
      if (type == "Gitlab") {
        this.gitOwner = "oauth2";
      }
      if (type != "Gitlab" && this.gitOwner == "oauth2") {
        this.gitOwner = "";
      }
    },
    delPort(index) {
      if (this.portList.length == 1 && index == 0) {
        return;
      }
      this.portList.splice(index, 1);
    },
    delEnv(index) {
      if (this.envList.length == 1 && index == 0) {
        return;
      }
      this.envList.splice(index, 1);
    },
    delVolume(index) {
      if (this.volumeList.length == 1 && index == 0) {
        return;
      }
      this.volumeList.splice(index, 1);
    },
    addPort() {
      this.portList.push({ protocol: "TCP" });
    },
    addEnv() {
      this.envList.push({});
    },
    addVolume() {
      this.volumeList.push({});
    },
    // 重置抽屉内表单状态，关闭动画结束后或打开前调用
    resetFormState() {
      this.isEdit = false;
      this.serviceForm = {};
      this.gitForm = {};
      this.contextForm = {};
      this.envList = [{}];
      this.portList = [{}];
      this.volumeList = [{}];
      this.deploymentName = "";
      this.replicas = 1;
      this.gitOwner = "";
      this.codeVersions = [];
      this.selectWay = "";
      this.selectNode = "";
      this.strategy = "";
      this.saving = false;
    },
    startEdit(row) {
      this.resetFormState();
      this.dialogTitle = "修改服务";
      this.isEdit = true;
      this.showServiceDialog = true;
      // 深拷贝一份，避免编辑过程中直接修改列表数据
      this.serviceForm = JSON.parse(JSON.stringify(row));
      const config = this.serviceForm.serviceConfig || {};
      const gitAccess = config.gitAccessInfo || {};
      this.gitOwner = gitAccess.owner || "";
      this.gitForm = Object.assign(
        { gitType: "", gitDomain: "", accessToken: "", owner: "" },
        JSON.parse(JSON.stringify(gitAccess))
      );
      this.contextForm = Object.assign(
        {
          deployType: undefined,
          code: undefined,
          buildVersion: "",
          mainBranch: "",
          servicePort: undefined,
        },
        JSON.parse(JSON.stringify(config.serviceContext || {}))
      );
      this.replicas = config.replicas || 1;
      this.deploymentName = config.appName || "";
      if (config.envParams && config.envParams.length > 0) {
        this.envList = config.envParams;
      }
      if (config.ports && config.ports.length > 0) {
        this.portList = config.ports;
      }
      if (config.volumes && config.volumes.length > 0) {
        this.volumeList = config.volumes;
      }
      this.selectWay = config.nodeStrategy ? config.nodeStrategy.type : "";
      this.selectNode = config.nodeStrategy ? config.nodeStrategy.value : "";
      this.strategy = config.strategy ? config.strategy.type : "";
      this.getBuildVersions();
    },
    openAppConfig(row) {
      this.appConfigServiceId = row.serviceId;
      this.appConfigServiceName = row.serviceName;
      this.appConfigVisible = true;
    },
    startDelete(row) {
      this.$confirm(`确认删除服务【${row.serviceName}】?`, "提示", {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
      }).then(() => {
        serviceApi
          .deleteService(row.serviceId)
          .then((res) => {
            if (res.data == 1) {
              this.$notify.success("删除服务成功");
              this.getServices(1);
              return;
            }
            this.$message.warning("删除服务失败");
          })
          .catch(() => {});
      });
    },
    startQuery() {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
        this.searchTimer = null;
      }
      this.getServices(1);
    },
    startCreate() {
      this.resetFormState();
      this.dialogTitle = "添加服务";
      this.serviceForm = {
        serviceName: "",
        description: "",
        gitUrl: "",
        priority: 0,
      };
      this.contextForm = {
        deployType: 2,
        code: "Java",
        buildVersion: "",
        mainBranch: "main",
        servicePort: undefined,
      };
      this.gitForm = {
        gitType: "",
        gitDomain: "",
        accessToken: "",
        owner: "",
      };
      this.showServiceDialog = true;
      this.getBuildVersions();
    },
    closeDialog() {
      this.showServiceDialog = false;
    },
    pageChange(page) {
      this.getServices(page);
    },
    getServices(page) {
      let name = this.queryName;
      if (name == null || name == undefined) {
        name = "";
      }
      this.loading = true;
      serviceApi
        .getServicesPage(page, 10, name)
        .then((res) => {
          this.totalSize = res.data.total;
          this.currentPage = page;
          this.serviceData = res.data.data;
        })
        .catch(() => {})
        .finally(() => {
          this.loading = false;
        });
    },
    scrollToSection(refName) {
      const target = this.$refs[refName];
      const el = target && (target.$el || target);
      if (el && el.scrollIntoView) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    submitService(serviceForm) {
      Promise.all([
        new Promise((resolve) => {
          this.$refs[serviceForm].validate((valid) => resolve(valid));
        }),
        new Promise((resolve) => {
          this.$refs.configForm.validate((valid) => resolve(valid));
        }),
      ]).then(([mainValid, configValid]) => {
        if (!mainValid) {
          this.scrollToSection(serviceForm);
          return false;
        }
        if (!configValid) {
          this.$notify.warning("服务配置参数错误，请检查!");
          this.scrollToSection("configSection");
          return false;
        }
        let git = {};
        if (this.gitForm.gitDomain && this.gitForm.gitType) {
          git = Object.assign({}, this.gitForm, { owner: this.gitOwner });
        }
        if (!this.deploymentName) {
          this.deploymentName = String(
            this.serviceForm.serviceName || ""
          ).replace(/[A-Z]/g, (match) => match.toLowerCase());
        }
        let config = {
          gitAccessInfo: git,
          serviceContext: this.contextForm,
          envParams: this.envList,
          ports: this.portList,
          volumes: this.volumeList,
          appName: this.deploymentName,
          replicas: this.replicas,
          nodeStrategy: {
            type: this.selectWay,
            value: this.selectNode,
          },
          strategy: {
            type: this.strategy,
          },
        };
        this.serviceForm.serviceConfig = config;
        this.saving = true;
        if (this.isEdit) {
          serviceApi
            .updateService(this.serviceForm)
            .then(() => {
              this.$notify.success("修改成功！");
              this.closeDialog();
              this.getServices(1);
            })
            .catch(() => {})
            .finally(() => {
              this.saving = false;
            });
          return;
        }
        serviceApi
          .createService(this.serviceForm)
          .then(() => {
            this.$notify.success("添加成功！");
            this.closeDialog();
            this.getServices(1);
          })
          .catch(() => {})
          .finally(() => {
            this.saving = false;
          });
      });
    },
    getBuildVersions() {
      systemApi
        .getBuildTools()
        .then((res) => {
          this.buildVersions = res.data;
          if (this.contextForm.code) {
            this.selectCodeType(this.contextForm.code);
          }
        })
        .catch(() => {});
    },
    goEnv() {
      this.$router.push({ path: "/system" });
    },
  },
  created() {
    this.getServices(1);
  },
  beforeDestroy() {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
  },
};
</script>
<style lang="less" scoped>
/* -------------------------------------------------------------- 列表页 */
.svc-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s3);
  padding: 14px 20px;
  border-bottom: 1px solid var(--wd-border);
}

.svc-toolbar__search {
  width: 260px;
}

.svc-toolbar__count {
  margin-left: auto;
  font-size: 12.5px;
  color: var(--wd-text-3);
  white-space: nowrap;

  b {
    margin: 0 2px;
    font-weight: 600;
    color: var(--wd-text-1);
  }
}

.svc-table {
  width: 100%;
}

.svc-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.svc-cell__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  user-select: none;
}

.svc-cell__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.svc-ellipsis {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.svc-desc {
  color: var(--wd-text-2);
}

.svc-git {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-3);
}

.svc-deploy {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 11.5px;
  line-height: 1;
  white-space: nowrap;

  i {
    font-size: 11px;
  }

  &.is-ssh {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }

  &.is-k8s {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.svc-prio {
  display: inline-flex;
  align-items: center;
  gap: 3px;

  &__bar {
    width: 4px;
    height: 12px;
    border-radius: 2px;
    background: var(--wd-surface-3);

    &.is-on {
      background: var(--wd-warning);
    }
  }

  &__num {
    margin-left: 4px;
    font-family: var(--wd-font-mono);
    font-size: 11.5px;
    color: var(--wd-text-3);
  }
}

.svc-time {
  color: var(--wd-text-2);
  white-space: nowrap;
}

.svc-actions {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
}

.svc-actions ::v-deep .el-button {
  margin-left: 0;
  padding: 0;
}

.svc-action-danger,
.svc-action-danger:hover,
.svc-action-danger:focus {
  color: var(--wd-danger);
}

.svc-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 24px 16px;
  line-height: 1.5;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    margin-bottom: 8px;
    border-radius: 50%;
    background: var(--wd-surface-2);
    color: var(--wd-text-3);
    font-size: 22px;
  }

  &__title {
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--wd-text-1);
  }

  &__desc {
    margin: 0 0 10px;
    font-size: 12px;
    color: var(--wd-text-3);
  }
}

/* --------------------------------------------------------- 新增 / 编辑抽屉 */
.svc-drawer__head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding-right: 12px;
}

.svc-drawer__head-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 17px;
}

.svc-drawer__head-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.svc-drawer__head-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.svc-drawer__head-desc {
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.svc-drawer__layout {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.svc-drawer__scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 20px 24px;
  overflow-y: auto;
}

.svc-drawer__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  gap: 10px;
  padding: 14px 24px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface);
}

.svc-section {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}

.svc-section__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}

.svc-section__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 14px;
}

.svc-section__title-wrap {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.svc-section__title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.svc-section__desc {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--wd-text-3);
}

.svc-section__body {
  padding: 16px 16px 2px;
}

.svc-section__body ::v-deep .el-form-item {
  margin-bottom: 16px;
}

.svc-section__body ::v-deep .el-form-item__label {
  padding-bottom: 6px;
  font-weight: 500;
  line-height: 1.4;
}

.svc-form-tip {
  display: inline-block;
  font-size: 12px;
  line-height: 32px;
  color: var(--wd-text-3);
}

.svc-rate {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}

.svc-rate ::v-deep .el-rate {
  display: inline-flex;
  align-items: center;
  height: 100%;
}

.svc-rate ::v-deep .el-rate__item {
  line-height: 1;
}

.svc-rate ::v-deep .el-rate__icon {
  margin-right: 2px;
  font-size: 17px;
}

.svc-rate__tip {
  margin-left: auto;
  font-size: 12px;
  line-height: 1.2;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.svc-deploy-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}

.svc-deploy-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: inherit;
  font-family: inherit;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease,
    box-shadow 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }

  &.is-active {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    box-shadow: 0 0 0 1px var(--wd-brand-ring),
      0 6px 18px -12px var(--wd-brand-glow);

    .svc-deploy-card__check {
      opacity: 1;
      transform: scale(1);
    }
  }
}

.svc-deploy-card__icon {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  object-fit: contain;
}

.svc-deploy-card__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.svc-deploy-card__name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.svc-deploy-card__desc {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.svc-deploy-card__check {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 14px;
  color: var(--wd-brand-hover);
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.svc-versions ::v-deep .el-radio {
  margin-right: 18px;
}

.svc-num-input {
  width: 100%;
}

.svc-callout {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
  padding: 10px 12px;
  border: 1px solid var(--wd-info-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-info-soft);
}

.svc-callout__icon {
  flex-shrink: 0;
  font-size: 15px;
  color: var(--wd-info);
}

.svc-callout__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.svc-callout__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.svc-callout__desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--wd-text-2);
}

.svc-callout__link {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 2px;
  padding: 4px 6px;
  border: none;
  background: transparent;
  color: var(--wd-brand-hover);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    color: var(--wd-brand-cyan);
  }
}

.svc-kv {
  margin-bottom: 16px;
}

.svc-kv__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}

.svc-kv__label {
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-2);
}

.svc-kv__hint {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.svc-kv__row {
  display: flex;
  align-items: center;
  gap: 8px;

  & + & {
    margin-top: 8px;
  }
}

.svc-kv__col {
  flex: 1;
  min-width: 0;
}

.svc-kv__col--name {
  flex: 0 0 130px;
}

.svc-kv__col--proto {
  flex: 0 0 104px;
}

.svc-kv__col--proto ::v-deep .el-input {
  width: 100%;
}

.svc-kv__eq,
.svc-kv__arrow {
  flex-shrink: 0;
  color: var(--wd-text-3);
}

.svc-kv__arrow {
  font-size: 12px;
}

.svc-kv__switch {
  flex-shrink: 0;
}

.svc-kv__switch ::v-deep .el-switch__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.svc-kv__btn,
.svc-kv__btn-holder {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
}

.svc-kv__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
  }

  &.is-add:hover {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-del:hover {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &:disabled {
    border-color: var(--wd-border);
    background: transparent;
    color: var(--wd-text-3);
    opacity: 0.45;
    cursor: not-allowed;
  }
}
</style>

<style lang="less">
/* 抽屉内部 chrome 由 Element 渲染，需要用全局类名覆盖 */
.svc-drawer {
  max-width: calc(100vw - 24px);

  .el-drawer__header {
    flex-shrink: 0;
    margin-bottom: 0;
    padding: 16px 24px;
    border-bottom: 1px solid var(--wd-border);
    color: var(--wd-text-1);
  }

  .el-drawer__close-btn {
    color: var(--wd-text-3);

    &:hover {
      color: var(--wd-text-1);
    }
  }

  .el-drawer__body {
    display: flex;
    flex-direction: column;
    padding: 0;
    overflow: hidden;
  }
}
</style>
