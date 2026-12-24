<template>
  <div class="sep">
    <!-- 查看 / 编辑切换：默认只读展示，点击编辑进入表单 -->
    <div class="sep__bar">
      <span class="sep__bar-tip">
        <i :class="editing ? 'el-icon-edit-outline' : 'el-icon-view'"></i>
        {{
          editing
            ? '编辑服务配置，修改后点击「保存修改」生效'
            : '当前为只读模式，点击「编辑」可修改服务配置'
        }}
      </span>
      <el-button
        v-if="!editing"
        size="small"
        type="primary"
        plain
        icon="el-icon-edit"
        @click="startEdit"
        >编 辑</el-button
      >
    </div>

    <!-- 只读展示 -->
    <template v-if="!editing">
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
          <div class="ro-grid">
            <div class="ro-item">
              <span class="ro-item__label">服务名称</span>
              <span class="ro-item__value">{{
                serviceForm.serviceName || '-'
              }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">优先级</span>
              <span class="ro-item__value">{{ priorityText }}</span>
            </div>
            <div class="ro-item is-wide">
              <span class="ro-item__label">服务描述</span>
              <span class="ro-item__value is-multiline">{{
                serviceForm.description || '-'
              }}</span>
            </div>
            <div class="ro-item is-wide">
              <span class="ro-item__label">服务 Git 地址</span>
              <span class="ro-item__value is-mono">{{
                serviceForm.gitUrl || '-'
              }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 服务配置 -->
      <section class="svc-section">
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
          <div class="ro-grid">
            <div class="ro-item">
              <span class="ro-item__label">部署方式</span>
              <span class="ro-item__value">{{ displayDeployType }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">开发语言</span>
              <span class="ro-item__value">{{ contextForm.code || '-' }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">构建版本</span>
              <span class="ro-item__value">{{ displayBuildVersion }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">主干分支</span>
              <span class="ro-item__value">{{
                contextForm.mainBranch || '-'
              }}</span>
            </div>
            <div v-if="contextForm.deployType == 1" class="ro-item">
              <span class="ro-item__label">服务端口</span>
              <span class="ro-item__value">{{
                contextForm.servicePort || '-'
              }}</span>
            </div>
          </div>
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
          <div class="ro-grid">
            <div class="ro-item">
              <span class="ro-item__label">类型</span>
              <span class="ro-item__value">{{ displayGitType }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">Git 域名</span>
              <span class="ro-item__value">{{
                gitForm.gitDomain || '-'
              }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">拥有者</span>
              <span class="ro-item__value">{{ gitOwner || '-' }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">访问 Token</span>
              <span class="ro-item__value">{{ displayToken }}</span>
            </div>
          </div>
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
          <div class="ro-grid">
            <div class="ro-item">
              <span class="ro-item__label">工作负载名称</span>
              <span class="ro-item__value">{{ displayWorkloadName }}</span>
            </div>
            <div class="ro-item">
              <span class="ro-item__label">负载副本数</span>
              <span class="ro-item__value">{{ replicas }}</span>
            </div>
          </div>
          <div class="ro-block">
            <span class="ro-block__label">环境变量</span>
            <div v-if="envRows.length" class="ro-kv-list">
              <div
                v-for="(item, index) in envRows"
                :key="index"
                class="ro-kv-row"
              >
                <span class="ro-kv-row__key">{{ item.name }}</span>
                <span class="ro-kv-row__eq">=</span>
                <span class="ro-kv-row__val">{{ item.value }}</span>
                <span v-if="item.isRelated" class="ro-kv-row__tag"
                  >系统变量</span
                >
              </div>
            </div>
            <span v-else class="ro-empty">未配置</span>
          </div>
          <div class="ro-block">
            <span class="ro-block__label">文件挂载</span>
            <div v-if="volumeRows.length" class="ro-kv-list">
              <div
                v-for="(item, index) in volumeRows"
                :key="index"
                class="ro-kv-row"
              >
                <span class="ro-kv-row__val">{{ item.hostVolume }}</span>
                <i class="el-icon-right ro-kv-row__arrow"></i>
                <span class="ro-kv-row__val">{{ item.volume }}</span>
                <span class="ro-kv-row__name">{{ item.name }}</span>
              </div>
            </div>
            <span v-else class="ro-empty">未配置</span>
          </div>
          <div class="ro-block">
            <span class="ro-block__label">端口映射</span>
            <div v-if="portRows.length" class="ro-kv-list">
              <div
                v-for="(item, index) in portRows"
                :key="index"
                class="ro-kv-row"
              >
                <span class="ro-kv-row__val">{{ item.port }}</span>
                <i class="el-icon-right ro-kv-row__arrow"></i>
                <span class="ro-kv-row__val">{{ item.hostPort }}</span>
                <span class="ro-kv-row__name">{{ item.protocol }}</span>
              </div>
            </div>
            <span v-else class="ro-empty">未配置</span>
          </div>
        </div>
      </section>
    </template>
    <template v-else>
    <!-- 编辑表单 -->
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
          <span class="svc-section__desc">部署方式、开发语言与构建版本</span>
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
                  <span class="svc-deploy-card__name">Kubernetes 部署</span>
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
              仅用于配置非统一 Git 仓库（如外部或其他来源的代码库），通用 Git
              访问配置应在系统中统一管理。
            </span>
          </div>
          <button type="button" class="svc-callout__link" @click="goEnv">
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
            <el-radio-group v-model="gitForm.gitType" @change="changeGit">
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
              <el-form-item v-if="gitForm.gitType != 'Gitlab'" label="拥有者">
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

    <footer class="sep__footer">
      <span class="sep__footer-tip">修改后点击保存立即生效</span>
      <el-button size="small" :disabled="saving" @click="cancelEdit"
        >取 消</el-button
      >
      <el-button size="small" :disabled="saving" @click="resetForm"
        >重 置</el-button
      >
      <el-button
        type="primary"
        size="small"
        :loading="saving"
        @click="submitService('serviceForm')"
        >保存修改</el-button
      >
    </footer>
    </template>
  </div>
</template>
<script>
import serviceApi from "../../../http/Service";
import systemApi from "../../../http/System";
import sshIcon from "../../../assets/ssh.png";
import k8sIcon from "../../../assets/k8s.png";

export default {
  name: "ServiceEditPanel",
  props: {
    // 服务行数据（含 serviceConfig），编辑时由外层传入
    service: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      sshIcon,
      k8sIcon,
      saving: false,
      editing: false,
      serviceForm: {},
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
    displayDeployType() {
      if (this.contextForm.deployType == 1) {
        return "SSH 部署";
      }
      if (this.contextForm.deployType == 2) {
        return "Kubernetes 部署";
      }
      return "-";
    },
    displayBuildVersion() {
      const target = this.contextForm.buildVersion;
      if (!target) {
        return "-";
      }
      const matched = this.codeVersions.find((e) => e.installPath === target);
      return matched ? matched.name : target;
    },
    displayGitType() {
      return this.gitForm.gitType || "未配置（使用系统统一 Git 配置）";
    },
    displayToken() {
      return this.gitForm.accessToken ? "已配置" : "未配置";
    },
    displayWorkloadName() {
      if (this.deploymentName) {
        return this.deploymentName;
      }
      const fallback = String(this.serviceForm.serviceName || "").replace(
        /[A-Z]/g,
        (match) => match.toLowerCase()
      );
      return fallback ? fallback + "（默认取服务名）" : "-";
    },
    // 只读展示时过滤未填完整的行（与后端部署时的有效性判断保持一致）
    envRows() {
      return (this.envList || []).filter(
        (item) =>
          item &&
          String(item.name || "").trim() &&
          String(item.value || "").trim()
      );
    },
    volumeRows() {
      return (this.volumeList || []).filter(
        (item) =>
          item &&
          String(item.hostVolume || "").trim() &&
          String(item.volume || "").trim() &&
          String(item.name || "").trim()
      );
    },
    portRows() {
      return (this.portList || []).filter(
        (item) =>
          item &&
          String(item.port || "").trim() &&
          String(item.hostPort || "").trim() &&
          String(item.protocol || "").trim()
      );
    },
  },
  watch: {
    service: {
      immediate: true,
      handler(row) {
        this.editing = false;
        if (row) {
          this.fillForm(row);
        }
      },
    },
  },
  methods: {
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
    // 重置表单状态，切换服务或点击重置时调用
    resetFormState() {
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
      this.strategy = "";
      this.saving = false;
    },
    // 用服务行数据填充编辑表单（深拷贝，避免直接修改列表数据）
    fillForm(row) {
      this.resetFormState();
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
      this.strategy = config.strategy ? config.strategy.type : "";
      this.getBuildVersions();
    },
    startEdit() {
      this.editing = true;
    },
    // 退出编辑并恢复为当前保存的服务配置
    resetEditing() {
      this.editing = false;
      if (this.service) {
        this.fillForm(this.service);
      }
    },
    cancelEdit() {
      this.resetEditing();
    },
    resetForm() {
      if (this.service) {
        this.fillForm(this.service);
        this.$notify.info("已恢复为当前保存的服务配置");
      }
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
          strategy: {
            type: this.strategy,
          },
        };
        this.serviceForm.serviceConfig = config;
        this.saving = true;
        serviceApi
          .updateService(this.serviceForm)
          .then(() => {
            this.$notify.success("修改成功！");
            this.editing = false;
            this.$emit("saved", JSON.parse(JSON.stringify(this.serviceForm)));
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
};
</script>
<style lang="less" scoped>
.sep {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  /* 抽屉可拖拽变宽，限制表单最大宽度避免输入框被拉得过宽 */
  max-width: 680px;
  margin-top: 12px;
}

.sep__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sep__bar-tip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.ro-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 20px;
  padding-bottom: 14px;
}

.ro-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ro-item.is-wide {
  grid-column: 1 / -1;
}

.ro-item__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.ro-item__value {
  font-size: 13px;
  line-height: 1.5;
  color: var(--wd-text-1);
  word-break: break-all;
}

.ro-item__value.is-multiline {
  white-space: pre-wrap;
}

.ro-item__value.is-mono {
  font-family: var(--wd-font-mono);
  font-size: 12px;
}

.ro-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 14px;
}

.ro-block__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.ro-kv-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ro-kv-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 12px;
  line-height: 1.5;
  color: var(--wd-text-1);
}

.ro-kv-row__key {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-1);
}

.ro-kv-row__eq,
.ro-kv-row__arrow {
  color: var(--wd-text-3);
}

.ro-kv-row__arrow {
  font-size: 11px;
}

.ro-kv-row__val {
  color: var(--wd-text-2);
  word-break: break-all;
}

.ro-kv-row__name,
.ro-kv-row__tag {
  margin-left: auto;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--wd-surface-3);
  font-size: 11px;
  color: var(--wd-text-3);
}

.ro-empty {
  font-size: 12px;
  color: var(--wd-text-3);
}

.sep__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.sep__footer-tip {
  margin-right: auto;
  font-size: 12px;
  color: var(--wd-text-3);
}

.svc-section {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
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
