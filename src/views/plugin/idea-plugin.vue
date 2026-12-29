<template>
  <div class="page plugin-page">
    <page-header
      title="IDEA 插件"
      description="把 Windy 工作台搬进 JetBrains IDE：查看与修改工作项、关联 Git 提交、触发流水线，全程不离开编辑器"
    />

    <!-- 插件名片 -->
    <section class="plugin-hero">
      <div class="plugin-hero__brand">
        <span class="plugin-hero__icon">
          <img :src="logo" alt="Windy" />
        </span>
        <div class="plugin-hero__meta">
          <p class="plugin-hero__name">
            Windy<span class="plugin-hero__badge">JetBrains 插件</span>
          </p>
          <p class="plugin-hero__vendor">免费开源 · Apache-2.0 · 开发辅助工具</p>
          <div class="plugin-hero__tags">
            <span v-for="ide in ides" :key="ide" class="plugin-hero__tag">{{ ide }}</span>
          </div>
        </div>
      </div>

      <p class="plugin-hero__intro">
        windy-plugin 让你在 IDEA 中沉浸式编码：不离开 IDE 即可查看与修改需求、缺陷、
        工作项，获取 Git 提交信息，创建工作项，并直接查看、触发流水线执行。
      </p>

      <div class="plugin-hero__cta">
        <el-button type="primary" icon="el-icon-download" @click="openMarket"
          >前往市场安装</el-button
        >
        <el-button icon="el-icon-document" @click="openVersions">版本历史</el-button>
      </div>
    </section>

    <!-- 功能 -->
    <section class="plugin-section">
      <h3 class="plugin-section__title">插件能做什么</h3>
      <div class="plugin-features">
        <article v-for="f in features" :key="f.title" class="plugin-feature">
          <span class="plugin-feature__icon"><i :class="f.icon"></i></span>
          <div>
            <p class="plugin-feature__title">{{ f.title }}</p>
            <p class="plugin-feature__desc">{{ f.desc }}</p>
          </div>
        </article>
      </div>
    </section>

    <!-- 使用方式 -->
    <section class="plugin-section">
      <h3 class="plugin-section__title">三步开始使用</h3>
      <div class="plugin-steps">
        <article v-for="(s, i) in steps" :key="s.title" class="plugin-step">
          <span class="plugin-step__num">{{ padStep(i) }}</span>
          <p class="plugin-step__title">{{ s.title }}</p>
          <p class="plugin-step__desc">{{ s.desc }}</p>
        </article>
      </div>
      <p class="plugin-tip">
        <i class="el-icon-info"></i>
        插件通过访问令牌连接 Windy：请在平台右上角用户菜单「个人信息」中创建
        API Token，再填入插件设置，令牌可随时吊销。
      </p>
    </section>

    <!-- 底部引导 -->
    <section class="plugin-cta">
      <div>
        <p class="plugin-cta__title">准备好把工作流搬进 IDE 了吗？</p>
        <p class="plugin-cta__desc">
          也可在 IDEA 内打开 Settings → Plugins → Marketplace，搜索 “windy” 直接安装。
        </p>
      </div>
      <el-button type="primary" size="medium" icon="el-icon-right" @click="openMarket"
        >打开插件市场</el-button
      >
    </section>
  </div>
</template>
<script>
import PageHeader from '../../components/page-header.vue'
import logo from '../../assets/windy.png'

const MARKET_URL = 'https://plugins.jetbrains.com/plugin/25539-windy'
const VERSIONS_URL = 'https://plugins.jetbrains.com/plugin/25539-windy/versions'

export default {
  components: {
    PageHeader,
  },
  data() {
    return {
      logo,
      ides: ['IntelliJ IDEA', 'WebStorm', 'PyCharm', 'GoLand'],
      features: [
        {
          icon: 'el-icon-view',
          title: '工作项一目了然',
          desc: '在 IDE 内查看需求、缺陷与工作项，无需切回浏览器。',
        },
        {
          icon: 'el-icon-refresh',
          title: '状态随手流转',
          desc: '直接修改需求、缺陷、工作项的状态，进度实时同步。',
        },
        {
          icon: 'el-icon-circle-plus-outline',
          title: '快捷创建工作项',
          desc: '编码过程中随时创建需求、缺陷或任务，不打断心流。',
        },
        {
          icon: 'el-icon-connection',
          title: 'Git 提交关联',
          desc: '获取当前分支的提交信息，让代码变更与工作项自然关联。',
        },
        {
          icon: 'el-icon-video-play',
          title: '流水线触手可及',
          desc: '在 IDE 中查看并触发流水线执行，缩短验证回路。',
        },
        {
          icon: 'el-icon-refresh-right',
          title: '执行状态实时刷新',
          desc: '流水线执行状态一键刷新，构建结果尽收眼底。',
        },
      ],
      steps: [
        {
          title: '安装插件',
          desc: '打开 Settings → Plugins → Marketplace 搜索 “windy” 安装；也可从 JetBrains 市场下载安装包手动安装。',
        },
        {
          title: '配置连接',
          desc: '在插件设置中填入 Windy 服务地址与访问令牌（API Token），令牌可在平台「个人信息」中生成。',
        },
        {
          title: '开始使用',
          desc: '打开 Windy 工具窗口，即可浏览与修改工作项、查看提交信息、触发流水线，全程留在 IDE 里。',
        },
      ],
    }
  },
  methods: {
    padStep(index) {
      return String(index + 1).padStart(2, '0')
    },
    openMarket() {
      window.open(MARKET_URL, '_blank', 'noopener')
    },
    openVersions() {
      window.open(VERSIONS_URL, '_blank', 'noopener')
    },
  },
}
</script>
<style lang="less" scoped>
.plugin-page {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

/* ------------------------------------------------------------- 插件名片 */
.plugin-hero {
  position: relative;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s5);
  padding: 32px 36px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: radial-gradient(760px 300px at 6% -40%, var(--wd-brand-glow), transparent 62%),
    var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

/* 右上角装饰光斑 */
.plugin-hero::after {
  content: '';
  position: absolute;
  right: -80px;
  top: -120px;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--wd-brand-soft), transparent 70%);
  pointer-events: none;
}

.plugin-hero__brand {
  display: flex;
  align-items: center;
  gap: var(--wd-s4);
  flex-shrink: 0;
}

.plugin-hero__icon {
  width: 84px;
  height: 84px;
  border-radius: 20px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border: 1px solid var(--wd-border);
  box-shadow: 0 12px 28px -18px var(--wd-brand-glow);
}

.plugin-hero__icon img {
  width: 62px;
  height: auto;
}

.plugin-hero__name {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.plugin-hero__badge {
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
  vertical-align: 2px;
}

.plugin-hero__vendor {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

.plugin-hero__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.plugin-hero__tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--wd-text-2);
  background: var(--wd-overlay);
  border: 1px solid var(--wd-border);
}

.plugin-hero__intro {
  flex: 1;
  min-width: 260px;
  margin: 0;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--wd-text-2);
}

.plugin-hero__cta {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--wd-s2);
  flex-shrink: 0;
}

/* --------------------------------------------------------------- 通用分区 */
.plugin-section {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
}

.plugin-section__title {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  margin: 4px 0 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.plugin-section__title::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--wd-brand), var(--wd-brand-cyan));
}

/* ----------------------------------------------------------------- 功能 */
.plugin-features {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--wd-s3);
}

.plugin-feature {
  display: flex;
  gap: var(--wd-s3);
  padding: 18px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}

.plugin-feature:hover {
  border-color: var(--wd-brand-ring);
  transform: translateY(-2px);
  box-shadow: var(--wd-shadow);
}

.plugin-feature__icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
}

.plugin-feature__title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.plugin-feature__desc {
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--wd-text-3);
}

/* ----------------------------------------------------------------- 步骤 */
.plugin-steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--wd-s3);
}

.plugin-step {
  padding: 20px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.plugin-step__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
}

.plugin-step__title {
  margin: 12px 0 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.plugin-step__desc {
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--wd-text-3);
}

.plugin-tip {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s2);
  margin: 0;
  padding: 10px 14px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--wd-text-3);
  background: var(--wd-overlay);
}

.plugin-tip i {
  margin-top: 3px;
  color: var(--wd-brand);
}

/* --------------------------------------------------------------- 底部 CTA */
.plugin-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--wd-s4);
  padding: 24px 28px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: var(--wd-radius);
  background: radial-gradient(680px 220px at 0% 0%, var(--wd-brand-soft), transparent 70%),
    var(--wd-surface);
}

.plugin-cta__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.plugin-cta__desc {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

@media (max-width: 960px) {
  .plugin-features,
  .plugin-steps {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 720px) {
  .plugin-features,
  .plugin-steps {
    grid-template-columns: 1fr;
  }

  .plugin-hero {
    padding: 24px;
  }

  .plugin-hero__cta {
    flex-direction: row;
    width: 100%;
  }

  .plugin-hero__cta .el-button {
    flex: 1;
  }
}
</style>
