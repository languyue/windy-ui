<template>
  <div class="page api-page">
    <page-header
      title="API 管理"
      description="维护服务接口契约，并据此生成 Maven 二方包约束实现"
    >
      <template #title-extra>
        <el-select
          v-model="serviceId"
          filterable
          size="small"
          class="api-service"
          placeholder="选择服务"
          @change="selectService"
        >
          <el-option
            v-for="item in serviceList"
            :key="item.serviceId"
            :label="item.serviceName"
            :value="item.serviceId"
          ></el-option>
        </el-select>
      </template>
      <template #actions>
        <el-button size="small" icon="el-icon-receiving" @click="queryHistory"
          >构建记录</el-button
        >
        <el-button size="small" icon="el-icon-upload2" @click="openImport"
          >API 导入</el-button
        >
        <el-button
          size="small"
          type="primary"
          plain
          icon="el-icon-box"
          v-clickOnce
          @click="startGenerate"
          >构建二方包</el-button
        >
        <el-button
          size="small"
          type="primary"
          icon="el-icon-plus"
          @click="startCreateApi"
          >新增接口</el-button
        >
      </template>
    </page-header>

    <div class="api-workbench">
      <!-- ------------------------------------------------ 左侧：接口目录 -->
      <aside class="api-nav">
        <div class="api-nav__head">
          <el-input
            v-model="filterText"
            size="small"
            clearable
            placeholder="搜索接口名称或路径"
            prefix-icon="el-icon-search"
          ></el-input>
          <el-dropdown trigger="click" @command="selectCommand">
            <el-button
              size="small"
              icon="el-icon-plus"
              class="api-nav__add"
              title="新建"
            ></el-button>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item command="api" icon="el-icon-connection"
                >新增接口</el-dropdown-item
              >
              <el-dropdown-item command="dir" icon="el-icon-folder-add"
                >新增目录</el-dropdown-item
              >
            </el-dropdown-menu>
          </el-dropdown>
        </div>

        <div class="api-nav__filter">
          <button
            v-for="item in apiTypeFilters"
            :key="item.value"
            type="button"
            class="api-filter-pill"
            :class="{ 'is-active': apiTypeFilter === item.value }"
            @click="apiTypeFilter = item.value"
          >
            {{ item.label }}
            <b>{{ filterCount(item.value) }}</b>
          </button>
        </div>

        <div class="api-nav__body">
          <el-tree
            ref="apiTree"
            :data="apiTreeData"
            show-checkbox
            draggable
            node-key="apiId"
            empty-text=" "
            :indent="14"
            :filter-node-method="filterApiNode"
            :props="apiProps"
            :default-expanded-keys="expendKeys"
            :allow-drop="allowApiDrop"
            :expand-on-click-node="false"
            @node-drop="handleApiDragEnd"
            @check-change="selectTreeNode"
            @node-click="treeNodeSelect"
          >
            <div
              class="api-node"
              :class="{ 'is-dir': data.apiType == 0 }"
              slot-scope="{ node, data }"
            >
              <div class="api-node__main">
                <template v-if="data.apiType == 0">
                  <i class="el-icon-folder-opened api-node__folder"></i>
                  <span class="api-node__name api-node__name--dir">{{
                    node.label
                  }}</span>
                </template>
                <template v-else>
                  <span
                    class="method-badge"
                    :class="'is-' + apiBadge(data).tone"
                    >{{ apiBadge(data).text }}</span
                  >
                  <span class="api-node__name">{{ node.label }}</span>
                  <span
                    class="api-node__status"
                    :class="'is-' + statusOf(data).tone"
                    :title="statusOf(data).label"
                  ></span>
                </template>
              </div>
              <div v-if="data.apiType != 0" class="api-node__path">
                {{ apiNodeSub(data) }}
              </div>
              <span class="api-node__ops" @click.stop>
                <el-dropdown
                  trigger="click"
                  @command="selectItemCommand($event, data)"
                >
                  <i class="el-icon-more"></i>
                  <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item
                      command="api"
                      icon="el-icon-connection"
                      v-if="data.apiType == 0"
                      >新增接口</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="dir"
                      icon="el-icon-folder-add"
                      v-if="data.apiType == 0"
                      >新增目录</el-dropdown-item
                    >
                    <el-dropdown-item
                      command="dir_edit"
                      icon="el-icon-edit-outline"
                      v-if="data.apiType == 0"
                      >编辑目录</el-dropdown-item
                    >
                    <el-dropdown-item command="delete" icon="el-icon-delete" divided
                      >删除</el-dropdown-item
                    >
                  </el-dropdown-menu>
                </el-dropdown>
              </span>
            </div>
          </el-tree>
          <el-empty
            v-if="!apiTreeData.length"
            description="暂无接口，先创建目录或接口"
            :image-size="66"
          ></el-empty>
        </div>

        <div class="api-nav__foot">
          <template v-if="selectNodes.length">
            <span class="api-nav__hint">已选 {{ selectNodes.length }} 项</span>
            <el-button type="text" size="mini" class="text-danger" @click="batchDelete"
              >批量删除</el-button
            >
          </template>
          <template v-else>
            <span class="api-nav__stat">接口 <b>{{ apiStat.api }}</b></span>
            <span class="api-nav__stat">目录 <b>{{ apiStat.dir }}</b></span>
          </template>
        </div>
      </aside>

      <!-- ------------------------------------------------ 右侧：接口详情 -->
      <section class="api-main">
        <el-empty
          v-if="!apiForm.apiId"
          description="从左侧选择一个接口，查看文档与配置"
          :image-size="110"
        ></el-empty>
        <template v-else>
          <header class="api-head">
            <div class="api-head__row">
              <span
                class="method-badge method-badge--lg"
                :class="'is-' + apiBadge(apiForm).tone"
                >{{ apiBadge(apiForm).text }}</span
              >
              <code class="api-head__path">{{ apiSign(apiForm) }}</code>
              <i
                class="el-icon-document-copy api-head__copy"
                title="复制接口标识"
                @click="copyToClipboard(apiSign(apiForm))"
              ></i>
              <span class="api-status" :class="'is-' + statusOf(apiForm).tone">{{
                statusOf(apiForm).label
              }}</span>
              <div class="api-head__ops">
                <el-button
                  size="mini"
                  type="danger"
                  plain
                  icon="el-icon-delete"
                  @click="deleteCurrentApi"
                  >删除</el-button
                >
                <el-button
                  size="mini"
                  type="primary"
                  :disabled="!updateApi"
                  @click="saveApi"
                  >保存配置</el-button
                >
              </div>
            </div>
            <h2 class="api-head__name">{{ apiForm.apiName }}</h2>
            <div class="api-head__sub">
              <span>{{ apiForm.type == "http" ? "Rest HTTP" : "RPC" }}</span>
              <em></em>
              <span>更新于 {{ apiForm.updateTime | dateFormat }}</span>
              <span v-if="updateApi" class="api-head__dirty"
                ><i class="el-icon-warning-outline"></i> 有未保存的变更</span
              >
            </div>
          </header>

          <el-tabs
            v-model="activeName"
            class="api-tabs"
            :before-leave="beforeLeave"
            @tab-click="selectTab"
          >
            <!-- ---------------------------------------- 文档视图 -->
            <el-tab-pane label="接口文档" name="preview">
              <div class="doc">
                <section class="doc-section">
                  <h3 class="doc-section__title">基本信息</h3>
                  <div class="doc-meta">
                    <div class="doc-meta__cell">
                      <span>接口名称</span><b>{{ apiForm.apiName }}</b>
                    </div>
                    <div class="doc-meta__cell">
                      <span>接口类型</span>
                      <b>{{ apiForm.type == "http" ? "Rest HTTP" : "RPC" }}</b>
                    </div>
                    <div class="doc-meta__cell">
                      <span>修改时间</span>
                      <b>{{ apiForm.updateTime | dateFormat }}</b>
                    </div>
                    <div class="doc-meta__cell doc-meta__cell--wide">
                      <span>接口说明</span>
                      <b class="doc-meta__text">{{
                        apiForm.description || "暂无说明"
                      }}</b>
                    </div>
                  </div>
                </section>

                <section class="doc-section">
                  <h3 class="doc-section__title">请求参数</h3>
                  <p v-if="!hasRequestParams" class="doc-empty">
                    未定义请求参数
                  </p>
                  <div class="doc-group" v-if="pathData.length">
                    <div class="doc-group__head">
                      <span class="param-pos is-path">Path</span>
                      <span class="doc-group__count">{{ pathData.length }}</span>
                    </div>
                    <el-table :data="pathData" size="mini" border>
                      <el-table-column label="参数名称" min-width="160">
                        <template slot-scope="scope">
                          <code class="param-name">{{ scope.row.paramKey }}</code>
                        </template>
                      </el-table-column>
                      <el-table-column label="类型" width="110">
                        <template slot-scope="scope">
                          <span class="type-tag">{{ scope.row.type }}</span>
                        </template>
                      </el-table-column>
                      <el-table-column label="必填" width="76">
                        <template slot-scope="scope">
                          <span
                            class="need"
                            :class="scope.row.required ? 'is-on' : 'is-off'"
                            >{{ scope.row.required ? "必填" : "可选" }}</span
                          >
                        </template>
                      </el-table-column>
                      <el-table-column prop="defaultValue" label="默认值" width="120" />
                      <el-table-column prop="description" label="说明" />
                    </el-table>
                  </div>
                  <div class="doc-group" v-if="queryData.length">
                    <div class="doc-group__head">
                      <span class="param-pos is-query">Query</span>
                      <span class="doc-group__count">{{ queryData.length }}</span>
                    </div>
                    <el-table :data="queryData" size="mini" border>
                      <el-table-column label="参数名称" min-width="160">
                        <template slot-scope="scope">
                          <code class="param-name">{{ scope.row.paramKey }}</code>
                        </template>
                      </el-table-column>
                      <el-table-column label="类型" width="110">
                        <template slot-scope="scope">
                          <span class="type-tag">{{ scope.row.type }}</span>
                        </template>
                      </el-table-column>
                      <el-table-column label="必填" width="76">
                        <template slot-scope="scope">
                          <span
                            class="need"
                            :class="scope.row.required ? 'is-on' : 'is-off'"
                            >{{ scope.row.required ? "必填" : "可选" }}</span
                          >
                        </template>
                      </el-table-column>
                      <el-table-column prop="defaultValue" label="默认值" width="120" />
                      <el-table-column prop="description" label="说明" />
                    </el-table>
                  </div>
                  <div class="doc-group" v-if="bodyData.length">
                    <div class="doc-group__head">
                      <span class="param-pos is-body">Body</span>
                      <span class="doc-group__count">{{ bodyData.length }}</span>
                    </div>
                    <el-table
                      :data="bodyData"
                      size="mini"
                      border
                      row-key="id"
                      default-expand-all
                      :tree-props="{ children: 'children' }"
                    >
                      <el-table-column label="参数名称" min-width="180">
                        <template slot-scope="scope">
                          <code class="param-name">{{ scope.row.paramKey }}</code>
                        </template>
                      </el-table-column>
                      <el-table-column label="类型" width="110">
                        <template slot-scope="scope">
                          <span class="type-tag">{{ scope.row.type }}</span>
                        </template>
                      </el-table-column>
                      <el-table-column label="必填" width="76">
                        <template slot-scope="scope">
                          <span
                            class="need"
                            :class="scope.row.required ? 'is-on' : 'is-off'"
                            >{{ scope.row.required ? "必填" : "可选" }}</span
                          >
                        </template>
                      </el-table-column>
                      <el-table-column prop="defaultValue" label="默认值" width="120" />
                      <el-table-column prop="description" label="说明" />
                    </el-table>
                  </div>
                </section>

                <section class="doc-section" v-if="isHttpApi">
                  <h3 class="doc-section__title">请求 Header</h3>
                  <el-table v-if="headerList.length" :data="headerList" size="mini" border>
                    <el-table-column label="Header" width="240">
                      <template slot-scope="scope">
                        <code class="param-name">{{ scope.row.key }}</code>
                      </template>
                    </el-table-column>
                    <el-table-column prop="value" label="值" />
                  </el-table>
                  <p v-else class="doc-empty">未配置自定义 Header</p>
                </section>

                <section class="doc-section">
                  <h3 class="doc-section__title">响应参数</h3>
                  <el-table
                    v-if="previewRes.length"
                    :data="previewRes"
                    size="mini"
                    border
                    row-key="id"
                    default-expand-all
                    :tree-props="{ children: 'children' }"
                  >
                    <el-table-column label="参数名称" min-width="200">
                      <template slot-scope="scope">
                        <code class="param-name">{{ scope.row.paramKey }}</code>
                      </template>
                    </el-table-column>
                    <el-table-column label="类型" width="120">
                      <template slot-scope="scope">
                        <span class="type-tag">{{ scope.row.type }}</span>
                      </template>
                    </el-table-column>
                    <el-table-column label="必填" width="76">
                      <template slot-scope="scope">
                        <span
                          class="need"
                          :class="scope.row.required ? 'is-on' : 'is-off'"
                          >{{ scope.row.required ? "必填" : "可选" }}</span
                        >
                      </template>
                    </el-table-column>
                    <el-table-column prop="description" label="说明" />
                  </el-table>
                  <p v-else class="doc-empty">未定义响应参数</p>
                </section>

                <section class="doc-section">
                  <h3 class="doc-section__title">二方包代码生成</h3>
                  <div class="doc-meta">
                    <div class="doc-meta__cell">
                      <span>接口文件类名</span>
                      <b class="param-name">{{ apiForm.className || "-" }}</b>
                    </div>
                    <div class="doc-meta__cell">
                      <span>接口方法名</span>
                      <b class="param-name">{{ apiForm.classMethod || "-" }}</b>
                    </div>
                    <div class="doc-meta__cell">
                      <span>请求体类名</span>
                      <b class="param-name">{{ apiForm.bodyClass || "-" }}</b>
                    </div>
                    <div class="doc-meta__cell">
                      <span>响应参数类名</span>
                      <b class="param-name">{{ apiForm.resultClass || "-" }}</b>
                    </div>
                  </div>
                </section>
              </div>
            </el-tab-pane>

            <!-- ---------------------------------------- 编辑视图 -->
            <el-tab-pane label="接口配置" name="edit">
              <div class="cfg">
                <section class="cfg-section">
                  <h3 class="cfg-section__title">基本属性</h3>
                  <el-form
                    :model="apiForm"
                    size="mini"
                    label-position="top"
                    class="cfg-form"
                  >
                    <div class="cfg-grid">
                      <el-form-item label="接口名称">
                        <el-input
                          v-model="apiForm.apiName"
                          placeholder="请输入接口名称"
                        ></el-input>
                      </el-form-item>
                      <el-form-item label="接口类型">
                        <el-select
                          v-model="apiForm.type"
                          placeholder="请选择"
                          @change="apiForm.method = ''"
                        >
                          <el-option label="HTTP" value="http"></el-option>
                          <el-option label="RPC" value="dubbo"></el-option>
                        </el-select>
                      </el-form-item>
                      <el-form-item label="维护状态">
                        <el-select v-model="apiForm.status" placeholder="请选择">
                          <el-option
                            v-for="item in apiStatusOptions"
                            :key="item.value"
                            :label="item.label"
                            :value="item.value"
                          ></el-option>
                        </el-select>
                      </el-form-item>
                    </div>
                    <el-form-item label="接口定义">
                      <div class="uri-row" v-if="isHttpApi">
                        <el-select
                          v-model="apiForm.method"
                          class="uri-row__method"
                          placeholder="方法"
                        >
                          <el-option label="GET" value="GET"></el-option>
                          <el-option label="POST" value="POST"></el-option>
                          <el-option label="PUT" value="PUT"></el-option>
                          <el-option label="DELETE" value="DELETE"></el-option>
                        </el-select>
                        <el-input
                          v-model="apiForm.resource"
                          class="uri-row__path"
                          placeholder="请输入 URI，例如 /v1/users/{id}"
                        ></el-input>
                      </div>
                      <div class="uri-row" v-else>
                        <el-input
                          v-model="apiForm.resource"
                          class="uri-row__path"
                          placeholder="全限定类名，例如 com.windy.api.HelloService"
                        ></el-input>
                        <span class="uri-row__sep">#</span>
                        <el-input
                          v-model="apiForm.method"
                          class="uri-row__name"
                          placeholder="方法名"
                        ></el-input>
                      </div>
                    </el-form-item>
                    <el-form-item label="接口说明">
                      <el-input
                        v-model="apiForm.description"
                        type="textarea"
                        :autosize="{ minRows: 2, maxRows: 4 }"
                        placeholder="描述接口用途、调用注意事项"
                      ></el-input>
                    </el-form-item>
                  </el-form>
                </section>

                <section class="cfg-section" v-if="isHttpApi">
                  <div class="cfg-section__head">
                    <h3 class="cfg-section__title">请求 Header</h3>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-plus"
                      @click="addHeader"
                      >新增 Header</el-button
                    >
                  </div>
                  <div v-if="headerList.length" class="header-rows">
                    <div
                      class="header-row"
                      v-for="(item, index) in headerList"
                      :key="index"
                    >
                      <el-autocomplete
                        class="header-row__key"
                        v-model="item.key"
                        size="mini"
                        :fetch-suggestions="queryHeaderKey"
                        placeholder="Header 名称"
                      ></el-autocomplete>
                      <el-input
                        class="header-row__value"
                        size="mini"
                        v-model="item.value"
                        placeholder="Header 值"
                      ></el-input>
                      <i
                        class="el-icon-delete header-row__del"
                        title="删除"
                        @click="deleteHeader(index)"
                      ></i>
                    </div>
                  </div>
                  <p v-else class="cfg-empty">未配置自定义请求头</p>
                </section>

                <section class="cfg-section">
                  <div class="cfg-section__head">
                    <h3 class="cfg-section__title">请求参数</h3>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-plus"
                      @click="addParam"
                      >新增参数</el-button
                    >
                  </div>
                  <div class="param-head">
                    <span class="param-row__name">参数名称</span>
                    <span class="param-row__pos">位置</span>
                    <span class="param-row__type">类型</span>
                    <span class="param-row__req">必填</span>
                    <span class="param-row__default">默认值 / 类名</span>
                    <span class="param-row__desc">说明</span>
                    <span class="param-row__ops"></span>
                  </div>
                  <el-tree
                    class="param-tree"
                    :data="paramData"
                    :props="defaultProps"
                    node-key="id"
                    empty-text=" "
                    default-expand-all
                    :indent="16"
                    :expand-on-click-node="false"
                  >
                    <div class="param-row" slot-scope="{ node, data }">
                      <span class="param-row__name">
                        <el-input
                          size="mini"
                          :disabled="data.hide || node.parent.data.type == 'Array'"
                          v-model="data.paramKey"
                          placeholder="参数名称"
                        ></el-input>
                      </span>
                      <span class="param-row__pos">
                        <el-select
                          v-model="data.position"
                          size="mini"
                          :disabled="data.freezed || node.parent.data.type == 'Array'"
                          placeholder="位置"
                        >
                          <el-option label="Path" value="Path"></el-option>
                          <el-option label="Query" value="Query"></el-option>
                          <el-option label="Header" value="Header"></el-option>
                          <el-option label="Body" value="Body"></el-option>
                        </el-select>
                      </span>
                      <span class="param-row__type">
                        <el-select
                          class="select-type"
                          v-model="data.type"
                          size="mini"
                          placeholder="类型"
                          @change="paramTypeChange($event, data)"
                        >
                          <el-option label="String" value="String"></el-option>
                          <el-option label="Long" value="Long"></el-option>
                          <el-option label="Integer" value="Integer"></el-option>
                          <el-option label="Float" value="Float"></el-option>
                          <el-option label="Double" value="Double"></el-option>
                          <el-option label="Boolean" value="Boolean"></el-option>
                          <el-option label="Map" value="Map"></el-option>
                          <el-option
                            label="Array"
                            value="Array"
                            v-if="data.position == 'Body'"
                          ></el-option>
                          <el-option
                            label="Object"
                            value="Object"
                            v-if="data.position == 'Body'"
                          ></el-option>
                          <el-option label="Object" value="Object"></el-option>
                          <el-option label="Array" value="Array"></el-option>
                        </el-select>
                      </span>
                      <span class="param-row__req" v-if="!data.hide">
                        <el-select v-model="data.required" size="mini" placeholder="必填">
                          <el-option label="必填" :value="true"></el-option>
                          <el-option label="非必填" :value="false"></el-option>
                        </el-select>
                      </span>
                      <span class="param-row__default" v-if="!data.hide">
                        <el-input
                          v-if="data.type != 'Object'"
                          size="mini"
                          v-model="data.defaultValue"
                          placeholder="默认值"
                        ></el-input>
                        <el-input
                          v-else
                          size="mini"
                          v-model="data.objectName"
                          placeholder="对象类名"
                        ></el-input>
                      </span>
                      <span class="param-row__desc" v-if="!data.hide">
                        <el-input
                          size="mini"
                          v-model="data.description"
                          placeholder="参数说明"
                        ></el-input>
                      </span>
                      <span class="param-row__ops">
                        <i
                          v-if="!data.hide"
                          class="el-icon-remove-outline is-danger"
                          title="删除参数"
                          @click="removeParam(node, data)"
                        ></i>
                        <i
                          v-if="data.type == 'Object'"
                          class="el-icon-circle-plus-outline is-primary"
                          title="新增子参数"
                          @click="addSubParam(data)"
                        ></i>
                      </span>
                    </div>
                  </el-tree>
                  <p v-if="!paramData.length" class="cfg-empty">
                    暂无请求参数，点击「新增参数」开始定义
                  </p>
                </section>

                <section class="cfg-section">
                  <div class="cfg-section__head">
                    <h3 class="cfg-section__title">响应参数</h3>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-plus"
                      @click="addResParam"
                      >新增响应参数</el-button
                    >
                  </div>
                  <div class="param-head">
                    <span class="param-row__name">参数名称</span>
                    <span class="param-row__type">类型</span>
                    <span class="param-row__req">必填</span>
                    <span class="param-row__desc param-row__desc--wide">说明</span>
                    <span class="param-row__ops"></span>
                  </div>
                  <el-tree
                    class="param-tree"
                    :data="responseData"
                    :props="defaultProps"
                    node-key="id"
                    empty-text=" "
                    default-expand-all
                    :indent="16"
                    :expand-on-click-node="false"
                  >
                    <div class="param-row param-row--res" slot-scope="{ node, data }">
                      <span class="param-row__name">
                        <el-input
                          size="mini"
                          v-model="data.paramKey"
                          placeholder="参数名称"
                        ></el-input>
                      </span>
                      <span class="param-row__type">
                        <el-select
                          class="select-type"
                          v-model="data.type"
                          size="mini"
                          placeholder="类型"
                        >
                          <el-option label="String" value="String"></el-option>
                          <el-option label="Long" value="Long"></el-option>
                          <el-option label="Integer" value="Integer"></el-option>
                          <el-option label="Float" value="Float"></el-option>
                          <el-option label="Double" value="Double"></el-option>
                          <el-option label="Boolean" value="Boolean"></el-option>
                          <el-option label="Map" value="Map"></el-option>
                          <el-option label="Array" value="Array"></el-option>
                          <el-option label="Object" value="Object"></el-option>
                        </el-select>
                      </span>
                      <span class="param-row__req">
                        <el-select v-model="data.required" size="mini" placeholder="必填">
                          <el-option label="必填" :value="true"></el-option>
                          <el-option label="非必填" :value="false"></el-option>
                        </el-select>
                      </span>
                      <span class="param-row__desc param-row__desc--wide">
                        <el-input
                          size="mini"
                          v-model="data.description"
                          placeholder="参数说明"
                        ></el-input>
                      </span>
                      <span class="param-row__ops">
                        <i
                          class="el-icon-remove-outline is-danger"
                          title="删除参数"
                          @click="removeParam(node, data)"
                        ></i>
                        <i
                          v-if="data.type == 'Object'"
                          class="el-icon-circle-plus-outline is-primary"
                          title="新增子参数"
                          @click="addSubParam(data)"
                        ></i>
                      </span>
                    </div>
                  </el-tree>
                  <p v-if="!responseData.length" class="cfg-empty">
                    暂无响应参数，点击「新增响应参数」开始定义
                  </p>
                </section>

                <section class="cfg-section cfg-section--plain">
                  <el-collapse v-model="advancedOpen">
                    <el-collapse-item name="generate">
                      <template slot="title">
                        <i class="el-icon-setting cfg-collapse__icon"></i>
                        高级配置 · 二方包代码生成
                      </template>
                      <el-alert
                        class="cfg-alert"
                        type="warning"
                        :closable="false"
                        show-icon
                        title="二方包以类名维度合并生成"
                        description="相同类名的 API 会合并到同一个 Java 类文件中，每个 API 对应一个方法。业务方必须引用该二方包调用接口，以保证实现与契约一致。"
                      ></el-alert>
                      <el-form :model="apiForm" size="mini" label-width="110px">
                        <el-row :gutter="16">
                          <el-col :span="12">
                            <el-form-item label="接口文件类名">
                              <el-input
                                v-model="apiForm.className"
                                placeholder="例如 UserApi"
                              ></el-input>
                            </el-form-item>
                          </el-col>
                          <el-col :span="12">
                            <el-form-item label="接口方法名">
                              <el-input
                                v-model="apiForm.classMethod"
                                placeholder="例如 getUser"
                              ></el-input>
                            </el-form-item>
                          </el-col>
                          <el-col
                            :span="12"
                            v-if="isHaveBody && apiForm.method != 'GET'"
                          >
                            <el-form-item label="请求体类名">
                              <el-input
                                v-model="apiForm.bodyClass"
                                placeholder="例如 UserDTO"
                              ></el-input>
                            </el-form-item>
                          </el-col>
                          <el-col :span="12">
                            <el-form-item label="响应参数类名">
                              <el-input
                                v-model="apiForm.resultClass"
                                placeholder="例如 UserVO"
                              ></el-input>
                            </el-form-item>
                          </el-col>
                        </el-row>
                      </el-form>
                    </el-collapse-item>
                  </el-collapse>
                </section>
              </div>
            </el-tab-pane>
          </el-tabs>
        </template>
      </section>
    </div>

    <!-- ------------------------------------------------ 弹窗：创建/编辑 -->
    <el-dialog
      :title="apiTitle"
      :visible.sync="showCreateApi"
      width="560px"
      :before-close="cancelCreate"
    >
      <el-form
        :model="dataForm"
        label-width="82px"
        size="mini"
        :rules="apiRule"
        ref="dataForm"
      >
        <el-form-item :label="createDir ? '目录名称' : '接口名称'" prop="apiName">
          <el-input
            v-model="dataForm.apiName"
            :placeholder="createDir ? '请输入目录名称' : '请输入接口名称'"
          ></el-input>
        </el-form-item>
        <template v-if="!createDir">
          <el-form-item label="接口类型" prop="type">
            <el-radio-group v-model="dataForm.type">
              <el-radio label="http">Rest HTTP</el-radio>
              <el-radio label="dubbo">RPC</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="接口定义" prop="resource">
            <div class="uri-row">
              <el-select
                v-if="dataForm.type == 'http'"
                v-model="dataForm.method"
                class="uri-row__method"
                placeholder="方法"
              >
                <el-option label="GET" value="GET"></el-option>
                <el-option label="POST" value="POST"></el-option>
                <el-option label="PUT" value="PUT"></el-option>
                <el-option label="DELETE" value="DELETE"></el-option>
              </el-select>
              <el-input
                v-if="dataForm.type == 'dubbo'"
                v-model="dataForm.method"
                class="uri-row__method"
                placeholder="方法名"
              ></el-input>
              <el-input
                v-model="dataForm.resource"
                class="uri-row__path"
                :placeholder="
                  dataForm.type == 'http' ? '请输入 URI' : '请输入 RPC 类名'
                "
              ></el-input>
            </div>
          </el-form-item>
        </template>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button @click="cancelCreate" size="mini">取 消</el-button>
        <el-button type="primary" @click="submitApi('dataForm')" size="mini"
          >确 定</el-button
        >
      </span>
    </el-dialog>

    <!-- ------------------------------------------------ 弹窗：构建二方包 -->
    <el-dialog
      :visible.sync="showGenerateApi"
      width="960px"
      custom-class="generate-dialog"
      :close-on-click-modal="false"
      :before-close="handleGenerateClose"
      @open="getBuildParam"
      @close="cancelGenerate"
    >
      <template #title>
        <div class="dlg-head">
          <span class="dlg-head__icon"><i class="el-icon-box"></i></span>
          <div class="dlg-head__text">
            <div class="dlg-head__title">构建 API 二方包</div>
            <div class="dlg-head__desc">
              生成标准化 Java 接口并发布至 Maven 仓库
            </div>
          </div>
        </div>
      </template>

      <div class="gen-note">
        <i class="el-icon-info gen-note__icon"></i>
        <div class="gen-note__content">
          <b>API 二方包的作用</b>
          <p>
            Windy 将平台维护的接口规范生成标准化 Java 接口文件并发布至 Maven
            仓库（相同类名的 API 合并到同一个类）。业务开发方必须引用该二方包调用接口，从而保证实现与设计规范完全一致。
          </p>
        </div>
      </div>

      <div class="gen-body">
        <section class="gen-panel gen-config">
          <div class="gen-panel__head">
            <span class="gen-panel__title">构建配置</span>
            <span class="gen-panel__hint">生成二方包的 Maven 坐标</span>
          </div>
          <el-form
            ref="generateForm"
            class="gen-form"
            :model="generateForm"
            :rules="generateRule"
            label-position="top"
            size="small"
            v-loading="genLoading"
          >
            <el-form-item label="包路径" prop="packageName">
              <el-input
                v-model="generateForm.packageName"
                placeholder="例如 com.zj.windy"
              ></el-input>
            </el-form-item>
            <div class="gen-row">
              <el-form-item label="GroupId" prop="groupId">
                <el-input
                  v-model="generateForm.groupId"
                  placeholder="例如 com.zj"
                ></el-input>
              </el-form-item>
              <el-form-item label="ArtifactId" prop="artifactId">
                <el-input
                  v-model="generateForm.artifactId"
                  placeholder="例如 windy-api"
                ></el-input>
              </el-form-item>
            </div>
            <el-form-item label="Version" prop="version">
              <el-input
                v-model="generateForm.version"
                placeholder="例如 1.0.0"
              ></el-input>
            </el-form-item>
            <el-form-item label="版本描述" prop="description">
              <el-input
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 4 }"
                v-model="generateForm.description"
                placeholder="本次构建的变更说明"
              ></el-input>
            </el-form-item>
            <div class="gen-coord">
              <span class="gen-coord__label">Maven 坐标</span>
              <code class="gen-coord__value">
                {{ generateForm.groupId || "groupId" }}:{{
                  generateForm.artifactId || "artifactId"
                }}:{{ generateForm.version || "version" }}
              </code>
            </div>
          </el-form>
        </section>

        <section class="gen-panel gen-apis">
          <div class="gen-panel__head">
            <span class="gen-panel__title">选择生成接口</span>
            <span class="gen-apis__stat">
              已选 <b>{{ checkedApiCount }}</b> / {{ apiStat.api }}
            </span>
          </div>
          <div class="gen-apis__tools">
            <el-input
              v-model="genFilter"
              size="small"
              clearable
              prefix-icon="el-icon-search"
              placeholder="按名称或路径过滤接口"
            ></el-input>
            <el-button
              type="text"
              size="mini"
              :disabled="!apiTreeData.length"
              @click="toggleAllGenApi(true)"
              >全选</el-button
            >
            <el-button
              type="text"
              size="mini"
              :disabled="!apiTreeData.length"
              @click="toggleAllGenApi(false)"
              >清空</el-button
            >
          </div>
          <el-scrollbar
            class="gen-tree__scroll"
            wrap-style="overflow-x: hidden;"
          >
            <el-tree
              ref="apiList"
              :data="apiTreeData"
              show-checkbox
              node-key="apiId"
              :props="apiProps"
              :default-checked-keys="defaultApiList"
              :default-expanded-keys="defaultApiList"
              :filter-node-method="filterGenNode"
              @check="refreshCheckedCount"
            >
              <div
                class="gen-node"
                :class="{ 'is-dir': data.apiType == 0 }"
                slot-scope="{ node, data }"
              >
                <i
                  v-if="data.apiType == 0"
                  class="el-icon-folder-opened api-node__folder"
                ></i>
                <span
                  class="method-badge"
                  v-else
                  :class="'is-' + apiBadge(data).tone"
                  >{{ apiBadge(data).text }}</span
                >
                <span class="gen-node__name">{{ node.label }}</span>
              </div>
            </el-tree>
            <el-empty
              v-if="!apiTreeData.length"
              description="当前服务暂无接口，请先创建或导入"
              :image-size="64"
            ></el-empty>
          </el-scrollbar>
        </section>
      </div>

      <template #footer>
        <div class="gen-foot">
          <span class="gen-foot__hint">
            <i class="el-icon-info"></i>构建触发后将自动打开构建记录
          </span>
          <div class="gen-foot__ops">
            <el-button
              size="small"
              :disabled="generating"
              @click="cancelGenerate"
              >取 消</el-button
            >
            <el-button
              type="primary"
              size="small"
              :loading="generating"
              @click="submitGenerate('generateForm')"
              >开始构建</el-button
            >
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- ------------------------------------------------ 弹窗：构建记录 -->
    <el-dialog
      title="二方包构建记录"
      :visible.sync="isShowLog"
      width="900px"
      :before-close="closeLog"
      @open="openLog"
    >
      <div class="log-body">
        <aside class="log-side">
          <div class="log-side__head">
            <span>构建历史</span>
            <el-button type="text" size="mini" icon="el-icon-refresh" @click="queryHistory"
              >刷新</el-button
            >
          </div>
          <el-scrollbar class="log-side__scroll" wrap-style="overflow-x: hidden;">
            <div
              class="log-item"
              :class="{ 'is-active': logRecordId == item.value }"
              v-for="item in logVersions"
              :key="item.value"
              @click="pickVersion(item.value)"
            >
              <div class="log-item__top">
                <span class="log-item__ver">{{ item.label }}</span>
                <span class="log-status" :class="'is-status-' + item.status">{{
                  item.status | statusName
                }}</span>
              </div>
              <div class="log-item__time">{{ item.time | dateFormat }}</div>
            </div>
            <el-empty
              v-if="!logVersions.length"
              description="暂无构建记录"
              :image-size="60"
            ></el-empty>
          </el-scrollbar>
        </aside>
        <section class="log-detail">
          <div class="log-meta">
            <div class="log-meta__cell">
              <span>版本</span><b>{{ logForm.label || "-" }}</b>
            </div>
            <div class="log-meta__cell">
              <span>状态</span>
              <b :class="'is-status-' + logForm.status">{{
                logForm.status | statusName
              }}</b>
            </div>
            <div class="log-meta__cell">
              <span>执行时间</span><b>{{ logForm.time | dateFormat }}</b>
            </div>
            <div class="log-meta__cell log-meta__cell--wide">
              <span>版本描述</span><b>{{ logForm.description || "-" }}</b>
            </div>
          </div>
          <div class="log-terminal">
            <div class="log-terminal__head">
              <span>运行日志</span>
              <span class="wd-count" v-if="logForm.messageList"
                >{{ logForm.messageList.length }} 行</span
              >
            </div>
            <div class="log-terminal__body">
              <p v-for="(line, index) in logForm.messageList" :key="index">
                <span class="log-terminal__idx">{{ index + 1 }}</span
                ><span class="log-terminal__line">{{ line }}</span>
              </p>
              <p
                class="log-terminal__empty"
                v-if="!logForm.messageList || !logForm.messageList.length"
              >
                暂无日志输出
              </p>
            </div>
          </div>
        </section>
      </div>
    </el-dialog>

    <!-- ------------------------------------------------ 弹窗：三方导入 -->
    <el-dialog
      :visible.sync="showImportDialog"
      width="640px"
      custom-class="import-dialog"
      :close-on-click-modal="false"
      :before-close="handleImportClose"
      @closed="resetImport"
    >
      <template #title>
        <div class="dlg-head">
          <span class="dlg-head__icon"><i class="el-icon-upload2"></i></span>
          <div class="dlg-head__text">
            <div class="dlg-head__title">导入第三方 API</div>
            <div class="dlg-head__desc">
              从 YApi、Postman 或 OpenAPI / Swagger 文件批量生成接口定义
            </div>
          </div>
        </div>
      </template>

      <div class="import-body">
        <div class="import-target">
          <span class="import-target__label">导入到服务</span>
          <span class="import-target__value">
            <i class="el-icon-collection"></i>{{ importForm.serviceName || "-" }}
          </span>
        </div>

        <section class="import-block">
          <div class="import-block__head">
            <span class="import-step">1</span>
            <span class="import-block__title">选择文件来源</span>
            <span class="import-block__hint">按导出该文件的工具选择</span>
          </div>
          <div class="import-sources">
            <button
              v-for="item in importSources"
              :key="item.value"
              type="button"
              class="import-source"
              :class="{ 'is-active': importForm.type === item.value }"
              :disabled="importing"
              @click="pickImportType(item.value)"
            >
              <span class="import-source__icon" :class="'is-' + item.tone">
                <i :class="item.icon"></i>
              </span>
              <span class="import-source__main">
                <span class="import-source__name">{{ item.label }}</span>
                <span class="import-source__desc">{{ item.desc }}</span>
              </span>
              <i class="el-icon-success import-source__check"></i>
            </button>
          </div>
        </section>

        <section class="import-block">
          <div class="import-block__head">
            <span class="import-step">2</span>
            <span class="import-block__title">上传导出文件</span>
            <span class="import-block__hint">{{ currentImportSource.hint }}</span>
          </div>

          <el-upload
            v-if="!importFile"
            ref="importUpload"
            class="import-drop"
            drag
            action="#"
            :accept="currentImportSource.accept"
            :show-file-list="false"
            :auto-upload="false"
            :disabled="importing"
            :on-change="onImportFileChange"
          >
            <div class="import-drop__inner">
              <span class="import-drop__icon"><i class="el-icon-upload"></i></span>
              <div class="import-drop__title">
                将文件拖到此处，或<em>点击选择文件</em>
              </div>
              <div class="import-drop__tip">
                {{ currentImportSource.tip }}
              </div>
            </div>
          </el-upload>

          <div v-else class="import-file">
            <span class="import-file__icon">
              <i class="el-icon-document-checked"></i>
            </span>
            <div class="import-file__main">
              <div class="import-file__name" :title="importFile.name">
                {{ importFile.name }}
              </div>
              <div class="import-file__meta">
                {{ formatFileSize(importFile.size) }} · 已就绪，等待导入
              </div>
            </div>
            <div class="import-file__ops">
              <el-upload
                ref="importReplace"
                class="import-file__replace"
                action="#"
                :accept="currentImportSource.accept"
                :show-file-list="false"
                :auto-upload="false"
                :disabled="importing"
                :on-change="onImportFileChange"
              >
                <el-button type="text" size="mini">更换</el-button>
              </el-upload>
              <el-button
                type="text"
                size="mini"
                class="text-danger"
                :disabled="importing"
                @click="clearImportFile"
                >移除</el-button
              >
            </div>
          </div>
        </section>

        <div class="import-guide">
          <div class="import-guide__title">
            <i class="el-icon-info"></i>
            <span>{{ currentImportSource.guideTitle }}</span>
          </div>
          <ul class="import-guide__list">
            <li
              v-for="(step, index) in currentImportSource.guideSteps"
              :key="index"
            >
              {{ step }}
            </li>
          </ul>
        </div>
      </div>

      <template #footer>
        <div class="import-foot">
          <el-button
            size="small"
            :disabled="importing"
            @click="showImportDialog = false"
            >取 消</el-button
          >
          <el-button
            type="primary"
            size="small"
            :loading="importing"
            :disabled="!importFile"
            @click="submitImport"
            >{{ importing ? "导入中..." : "开始导入" }}</el-button
          >
        </div>
      </template>
    </el-dialog>
  </div>
</template>
<script>
import serviceApi from "../../http/Service";
import PageHeader from "../../components/page-header.vue";

// 维护状态：后端未返回时按"开发中"兜底，保证老数据也能正常展示
const API_STATUS = [
  { value: 1, label: "开发中", tone: "dev" },
  { value: 2, label: "已完成", tone: "done" },
  { value: 3, label: "已废弃", tone: "deprecated" },
];

// 三方导入来源：value 与后端 import type 字段取值保持一致
const IMPORT_SOURCES = [
  {
    value: "Yapi",
    label: "YApi JSON",
    desc: "YApi 项目导出的 JSON 数据",
    icon: "el-icon-collection",
    tone: "blue",
    accept: ".json",
    hint: "仅支持 .json 文件",
    tip: "支持 YApi 导出的 .json 文件",
    guideTitle: "如何从 YApi 导出",
    guideSteps: [
      "在 YApi 项目内打开「数据管理 → 导出数据」",
      "选择 JSON 格式下载，将导出文件拖入上方区域",
    ],
  },
  {
    value: "Postman",
    label: "Postman Collection",
    desc: "Postman 导出的 Collection 文件",
    icon: "el-icon-s-promotion",
    tone: "orange",
    accept: ".json",
    hint: "仅支持 .json 文件",
    tip: "支持 Postman 导出的 .json 文件",
    guideTitle: "如何从 Postman 导出",
    guideSteps: [
      "在 Postman 中右键目标 Collection，选择「Export」",
      "导出格式选择 Collection v2.1，将 .json 文件拖入上方区域",
    ],
  },
  {
    value: "OpenApi",
    label: "OpenAPI / Swagger",
    desc: "OpenAPI 3.x 或 Swagger 2.0 的 JSON / YAML 文件",
    icon: "el-icon-document",
    tone: "green",
    accept: ".json,.yaml,.yml",
    hint: "支持 .json / .yaml / .yml 文件",
    tip: "支持 OpenAPI 3.x / Swagger 2.0 的 .json、.yaml、.yml 文件",
    guideTitle: "如何获取 OpenAPI / Swagger 文件",
    guideSteps: [
      "在 Swagger UI、Knife4j、Apifox 等工具中导出 OpenAPI 3.x 或 Swagger 2.0 文档",
      "支持 JSON 与 YAML 格式，将 .json / .yaml / .yml 文件拖入上方区域",
    ],
  },
];

export default {
  components: { PageHeader },
  data() {
    return {
      serviceList: [],
      serviceId: "",
      apiTreeData: [],
      apiProps: { children: "children", label: "apiName" },
      filterText: "",
      apiTypeFilter: "all",
      apiTypeFilters: [
        { value: "all", label: "全部" },
        { value: "http", label: "REST" },
        { value: "dubbo", label: "RPC" },
      ],
      expendKeys: [],
      selectNodes: [],
      routeApiPending: false,

      apiForm: { type: "http" },
      currentApi: "",
      activeName: "preview",
      updateApi: false,
      // 数据回填期间抑制脏标记，避免"选中接口即提示未保存"
      suppressDirty: false,
      advancedOpen: "",
      apiStatusOptions: API_STATUS,

      pathData: [],
      queryData: [],
      headerData: [],
      bodyData: [],
      previewRes: [],
      paramData: [],
      responseData: [],
      headerList: [],
      defaultProps: { children: "children", label: "paramKey" },
      defaultHeaderList: [
        { value: "Accept" },
        { value: "Accept-Charset" },
        { value: "Accept-Encoding" },
        { value: "Accept-Language" },
        { value: "Authorization" },
        { value: "Content-Length" },
        { value: "Content-Type" },
      ],
      uuid: 1,

      showCreateApi: false,
      apiTitle: "创建接口",
      createDir: false,
      editDir: false,
      dataForm: { type: "http" },
      apiRule: {
        apiName: [{ required: true, message: "请输入名称", trigger: "blur" }],
        type: [{ required: true, message: "请选择接口类型", trigger: "blur" }],
        resource: [
          { required: true, message: "请输入接口定义", trigger: "blur" },
          { validator: this.validApi, message: "请选择请求方法", trigger: "blur" },
        ],
      },

      showGenerateApi: false,
      generateForm: {},
      generateRule: {
        packageName: [{ required: true, message: "请输入包路径", trigger: "blur" }],
        groupId: [{ required: true, message: "请输入 GroupId", trigger: "blur" }],
        artifactId: [{ required: true, message: "请输入 ArtifactId", trigger: "blur" }],
        version: [{ required: true, message: "请输入版本号", trigger: "blur" }],
        description: [{ required: true, message: "请输入版本描述", trigger: "blur" }],
      },
      defaultApiList: [],
      genFilter: "",
      checkedApiCount: 0,
      genLoading: false,
      generating: false,

      isShowLog: false,
      logVersions: [],
      logRecordId: "",
      logForm: {},
      logInterval: null,

      showImportDialog: false,
      importForm: {},
      importSources: IMPORT_SOURCES,
      importFile: null,
      importing: false,
    };
  },
  computed: {
    isHttpApi() {
      return this.apiForm.type == "http";
    },
    currentImportSource() {
      return (
        IMPORT_SOURCES.find((item) => item.value === this.importForm.type) ||
        IMPORT_SOURCES[0]
      );
    },
    isHaveBody() {
      return (this.paramData || []).some((e) => e.position == "Body");
    },
    hasRequestParams() {
      const paramCount =
        this.pathData.length + this.queryData.length + this.bodyData.length;
      // RPC 接口没有 HTTP Header 概念，不参与"是否有参数"的判断
      return paramCount > 0 || (this.isHttpApi && this.headerList.length > 0);
    },
    apiStat() {
      let api = 0;
      let dir = 0;
      let http = 0;
      let rpc = 0;
      const walk = (nodes) => {
        (nodes || []).forEach((node) => {
          if (node.apiType == 0) {
            dir += 1;
          } else {
            api += 1;
            if (node.type == "http") {
              http += 1;
            } else {
              rpc += 1;
            }
          }
          if (node.children && node.children.length) {
            walk(node.children);
          }
        });
      };
      walk(this.apiTreeData);
      return { api, dir, http, rpc };
    },
  },
  watch: {
    filterText() {
      this.applyTreeFilter();
    },
    apiTypeFilter() {
      this.applyTreeFilter();
    },
    genFilter(val) {
      if (this.$refs.apiList) {
        this.$refs.apiList.filter(val);
      }
    },
    apiForm: {
      handler() {
        this.markDirty();
      },
      deep: true,
    },
    paramData: {
      handler() {
        this.markDirty();
      },
      deep: true,
    },
    responseData: {
      handler() {
        this.markDirty();
      },
      deep: true,
    },
    headerList: {
      handler() {
        this.markDirty();
      },
      deep: true,
    },
  },
  created() {
    this.serviceId = this.$store.state.serviceId || "";
    this.getServices();
  },
  beforeDestroy() {
    if (this.logInterval) {
      clearInterval(this.logInterval);
    }
  },
  methods: {
    /* ------------------------------------------------------ 通用 */
    applyTreeFilter() {
      if (this.$refs.apiTree) {
        this.$refs.apiTree.filter(this.filterText || "");
      }
    },
    filterCount(value) {
      const stat = this.apiStat;
      if (value == "all") {
        return stat.api;
      }
      return value == "http" ? stat.http : stat.rpc;
    },
    markDirty() {
      if (this.suppressDirty) {
        return;
      }
      if (this.apiForm && this.apiForm.apiId) {
        this.updateApi = true;
      }
    },
    statusOf(data) {
      const status = data ? data.status : null;
      return (
        this.apiStatusOptions.find((item) => item.value == status) ||
        this.apiStatusOptions[0]
      );
    },
    methodTone(method) {
      switch ((method || "").toUpperCase()) {
        case "GET":
          return "get";
        case "POST":
          return "post";
        case "PUT":
          return "put";
        case "DELETE":
          return "del";
        default:
          return "other";
      }
    },
    // 节点徽标：HTTP 展示请求方法，RPC 统一展示 RPC（类名/方法名放到副行）
    apiBadge(data) {
      if (data && data.type == "http") {
        return {
          text: data.method || "HTTP",
          tone: this.methodTone(data.method),
        };
      }
      return { text: "RPC", tone: "rpc" };
    },
    apiNodeSub(data) {
      if (!data) {
        return "未定义";
      }
      if (data.type == "http") {
        return data.resource || "未定义路径";
      }
      const className = data.resource || "未定义类名";
      return data.method ? className + "#" + data.method : className;
    },
    apiSign(data) {
      if (!data) {
        return "-";
      }
      if (data.type == "http") {
        return data.resource || "-";
      }
      const className = data.resource || "";
      const sign = data.method ? className + "#" + data.method : className;
      return sign || "-";
    },
    getAllKeys(nodes) {
      const keys = [];
      const walk = (list) => {
        (list || []).forEach((node) => {
          keys.push(node.apiId);
          if (node.children && node.children.length) {
            walk(node.children);
          }
        });
      };
      walk(nodes);
      return keys;
    },
    copyToClipboard(text) {
      if (!text) {
        this.$notify.warning("接口标识为空");
        return;
      }
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      this.$notify.success("复制成功");
    },
    buildTree(data, parentId = null) {
      const tree = [];
      (data || []).forEach((item) => {
        if (item.parentId === parentId) {
          const children = this.buildTree(data, item.apiId);
          item.children = children;
          tree.push(item);
        }
      });
      return tree;
    },

    /* ------------------------------------------------------ 服务与树 */
    getServices() {
      this.serviceList = [];
      this.routeApiPending = !!this.$route.query.apiId;
      serviceApi.getServices().then((res) => {
        this.serviceList = res.data || [];
        const routeServiceId = this.$route.query.serviceId;
        if (routeServiceId) {
          this.serviceId = routeServiceId;
        }
        if (!this.serviceId && this.serviceList.length) {
          this.serviceId = this.serviceList[0].serviceId;
        }
        this.selectService();
      });
    },
    selectService() {
      if (!this.serviceId) {
        return;
      }
      this.$store.commit("UPDATE_SERVICE_ID", this.serviceId);
      this.selectNodes = [];
      serviceApi.getApiList(this.serviceId).then((res) => {
        const list = res.data || [];
        // 先确定展开项再灌数据，el-tree 只在 setData 时读取默认展开
        this.expendKeys = list
          .filter((item) => item.apiType == 0 && !item.parentId)
          .map((item) => item.apiId);
        this.apiTreeData = this.buildTree(list);
        this.$nextTick(() => {
          if (this.$refs.apiTree && this.filterText) {
            this.$refs.apiTree.filter(this.filterText);
          }
          if (this.routeApiPending) {
            this.routeApiPending = false;
            const apiId = this.$route.query.apiId;
            const target = list.find((item) => item.apiId == apiId);
            if (target && target.apiType != 0) {
              this.expendKeys = [apiId];
              this.treeNodeSelect(target);
            }
          }
        });
      });
    },
    filterApiNode(value, data) {
      const keyword = (value || "").toLowerCase();
      const matchKeyword =
        !keyword ||
        (data.apiName || "").toLowerCase().indexOf(keyword) !== -1 ||
        (data.resource || "").toLowerCase().indexOf(keyword) !== -1;
      if (data.apiType == 0) {
        // 目录自身不参与类型筛选，命中的子接口会让它自动显示
        if (this.apiTypeFilter !== "all") {
          return false;
        }
        return !keyword || (data.apiName || "").toLowerCase().indexOf(keyword) !== -1;
      }
      const matchType =
        this.apiTypeFilter === "all" ||
        (this.apiTypeFilter === "http"
          ? data.type === "http"
          : data.type !== "http");
      return matchType && matchKeyword;
    },
    // 构建弹窗的树只看关键词，不跟随左侧的类型筛选
    filterGenNode(value, data) {
      if (!value) {
        return true;
      }
      const keyword = value.toLowerCase();
      return (
        (data.apiName || "").toLowerCase().indexOf(keyword) !== -1 ||
        (data.resource || "").toLowerCase().indexOf(keyword) !== -1
      );
    },
    allowApiDrop(draggingNode, targetNode, type) {
      if (type == "inner" && targetNode.data.apiType != 0) {
        return false;
      }
      return true;
    },
    handleApiDragEnd(draggingNode, targetNode) {
      const resource = JSON.parse(JSON.stringify(draggingNode.data));
      resource.parentId = targetNode.data.apiId;
      if (targetNode.data.apiType != 0) {
        resource.parentId = null;
      }
      delete resource.children;
      serviceApi.updateApi(resource).then((res) => {
        if (res.data) {
          this.$notify.success("移动成功");
        } else {
          this.$notify.error("移动失败");
        }
        this.selectService();
      });
    },
    selectTreeNode(data, checked) {
      if (checked) {
        if (this.selectNodes.indexOf(data.apiId) == -1) {
          this.selectNodes.push(data.apiId);
        }
      } else {
        const index = this.selectNodes.indexOf(data.apiId);
        if (index != -1) {
          this.selectNodes.splice(index, 1);
        }
      }
    },

    /* ------------------------------------------------------ 详情 */
    treeNodeSelect(data) {
      if (!data || data.apiType == 0) {
        return;
      }
      this.suppressDirty = true;
      this.apiForm = JSON.parse(JSON.stringify(data));
      this.headerList = [];
      if (data.header) {
        Object.keys(data.header).forEach((key) => {
          this.headerList.push({ key: key, value: data.header[key] });
        });
      }
      this.paramData = data.requestParams || [];
      this.paramData.forEach((item) => {
        // Array 的子项是隐式占位，界面上不展示
        if (
          item.type == "Array" &&
          item.children &&
          item.children[0] &&
          item.children[0].type == "Object"
        ) {
          item.children[0].hide = true;
          item.children[0].freezed = true;
        }
        if (!item.objectName) {
          item.objectName = "";
        }
      });
      this.responseData = data.responseParams || [];
      this.currentApi = data.apiId;
      this.selectTab();
      this.$nextTick(() => {
        this.suppressDirty = false;
        this.updateApi = false;
      });
    },
    resetDetail() {
      this.suppressDirty = true;
      this.apiForm = { type: "http" };
      this.paramData = [];
      this.responseData = [];
      this.headerList = [];
      this.pathData = [];
      this.queryData = [];
      this.headerData = [];
      this.bodyData = [];
      this.previewRes = [];
      this.currentApi = "";
      this.activeName = "preview";
      this.$nextTick(() => {
        this.suppressDirty = false;
        this.updateApi = false;
      });
    },
    selectTab() {
      this.isLeaving = false;
      if (this.activeName != "preview") {
        return;
      }
      const keep = this.suppressDirty;
      this.suppressDirty = true;
      this.pathData = [];
      this.queryData = [];
      this.headerData = [];
      this.bodyData = [];
      this.traverseTree(this.paramData || []);
      (this.paramData || []).forEach((item) => {
        if (item.position == "Path") {
          this.pathData.push(item);
        }
        if (item.position == "Query") {
          this.queryData.push(item);
        }
        if (item.position == "Header") {
          this.headerData.push(item);
        }
        if (item.position == "Body") {
          this.bodyData.push(item);
        }
      });
      const response = JSON.parse(JSON.stringify(this.responseData || []));
      this.traverseTree(response);
      this.previewRes = response;
      if (!keep) {
        this.$nextTick(() => {
          this.suppressDirty = false;
        });
      }
    },
    traverseTree(nodes) {
      (nodes || []).forEach((node) => {
        node.id = this.$utils.randomString();
        if (node.children && node.children.length) {
          this.traverseTree(node.children);
        }
      });
    },
    beforeLeave(activeName, oldActiveName) {
      if (oldActiveName == "edit" && !this.isLeaving && this.updateApi) {
        this.$confirm(
          "当前存在未保存的变更，离开后变更将丢失，确认离开？",
          "提示",
          {
            confirmButtonText: "放弃变更",
            cancelButtonText: "继续编辑",
            type: "warning",
          }
        )
          .then(() => {
            this.isLeaving = true;
            this.updateApi = false;
            this.activeName = activeName;
            serviceApi.getApi(this.apiForm.apiId).then((res) => {
              this.treeNodeSelect(res.data);
            });
          })
          .catch(() => {});
        return false;
      }
      return true;
    },
    saveApi() {
      if (!this.apiForm.status) {
        this.apiForm.status = 1;
      }
      const data = this.apiForm;
      data.serviceId = this.serviceId;
      this.recursionName(this.paramData || []);
      this.recursionName(this.responseData || []);
      data.requestParams = this.paramData;
      data.responseParams = this.responseData;
      const header = {};
      (this.headerList || []).forEach((item) => {
        if (item.key) {
          header[item.key] = item.value;
        }
      });
      data.header = header;
      delete data.children;
      if (this.currentApi != "") {
        serviceApi.updateApi(data).then((res) => {
          if (res.data) {
            this.$notify.success({ showClose: true, message: "修改接口成功" });
            this.expendKeys = [data.apiId];
            this.updateApi = false;
            this.selectService();
          } else {
            this.$notify.error("修改接口失败");
          }
        });
        return;
      }
      serviceApi.createApi(data).then((res) => {
        if (res.data) {
          this.$notify.success("添加接口成功");
          this.updateApi = false;
          this.expendKeys = [data.apiId];
          this.selectService();
        } else {
          this.$notify.error("添加接口失败");
        }
      });
    },
    recursionName(array) {
      (array || []).forEach((item) => {
        if (this.$utils.isEmpty(item.objectName)) {
          item.objectName = item.type;
        }
        if (item.children && item.children.length) {
          this.recursionName(item.children);
        }
      });
    },
    deleteCurrentApi() {
      this.$confirm(
        `确认删除【${this.apiForm.apiName}】？删除后不可恢复。`,
        "删除确认",
        {
          confirmButtonText: "删除",
          cancelButtonText: "取消",
          type: "warning",
        }
      )
        .then(() => {
          serviceApi.deleteApi(this.apiForm.apiId).then((res) => {
            if (res.data) {
              this.$notify.success("删除成功");
              this.resetDetail();
              this.selectService();
            } else {
              this.$notify.error("删除失败");
            }
          });
        })
        .catch(() => {});
    },
    batchDelete() {
      if (!this.selectNodes.length) {
        return;
      }
      const currentDeleted = this.selectNodes.indexOf(this.apiForm.apiId) != -1;
      this.$confirm(
        `确认删除已选中的 ${this.selectNodes.length} 个接口/目录？目录下的接口会一并删除。`,
        "批量删除",
        {
          confirmButtonText: "删除",
          cancelButtonText: "取消",
          type: "warning",
        }
      )
        .then(() => {
          serviceApi.batchDeleteApi(this.selectNodes).then((res) => {
            if (res.data) {
              this.$notify.success("删除成功");
              if (currentDeleted) {
                this.resetDetail();
              }
              this.selectNodes = [];
              this.selectService();
            } else {
              this.$notify.error("删除失败");
            }
          });
        })
        .catch(() => {});
    },

    /* ------------------------------------------------------ 参数编辑 */
    addParam() {
      this.paramData.push({
        id: this.$utils.randomString(),
        paramKey: "",
        children: [],
      });
      this.uuid += 1;
    },
    addResParam() {
      this.responseData.push({ id: this.uuid, paramKey: "", children: [] });
      this.uuid += 1;
    },
    addSubParam(data) {
      const node = {
        id: this.uuid,
        paramKey: "",
        children: [],
        position: data.position,
        freezed: true,
      };
      if (data.children) {
        data.children.push(node);
      } else {
        data.children = [node];
      }
      this.uuid += 1;
    },
    removeParam(node, data) {
      const parent = node.parent;
      const children = parent.data.children || parent.data;
      const index = children.findIndex((item) => item.id === data.id);
      children.splice(index, 1);
    },
    paramTypeChange(type, item) {
      if (type == "Array") {
        item.children = [
          {
            type: "String",
            paramKey: " ",
            position: item.position,
            required: true,
            hide: true,
            freezed: true,
            children: [],
          },
        ];
      } else if (item.children) {
        item.children = [];
      }
    },

    /* ------------------------------------------------------ Header */
    addHeader() {
      this.headerList.push({});
    },
    deleteHeader(index) {
      this.headerList.splice(index, 1);
    },
    queryHeaderKey(queryString, cb) {
      const results = queryString
        ? this.defaultHeaderList.filter(this.createFilter(queryString))
        : this.defaultHeaderList;
      cb(results);
    },
    createFilter(queryString) {
      return (key) =>
        key.value.toLowerCase().indexOf(queryString.toLowerCase()) === 0;
    },

    /* ------------------------------------------------------ 新增与编辑 */
    startCreateApi() {
      this.createDir = false;
      this.editDir = false;
      this.apiTitle = "创建接口";
      this.dataForm = { type: "http", apiType: 1 };
      this.showCreateApi = true;
      this.clearCreateForm();
    },
    startCreateDir() {
      this.createDir = true;
      this.editDir = false;
      this.apiTitle = "创建目录";
      this.dataForm = { apiType: 0 };
      this.showCreateApi = true;
      this.clearCreateForm();
    },
    clearCreateForm() {
      this.$nextTick(() => {
        if (this.$refs.dataForm) {
          this.$refs.dataForm.clearValidate();
        }
      });
    },
    validApi(rule, value, callback) {
      if (
        this.dataForm.type == "http" &&
        (this.dataForm.method == "" || this.dataForm.method == null)
      ) {
        callback(new Error());
      } else {
        callback();
      }
    },
    addFolder(node) {
      this.createDir = true;
      this.editDir = false;
      this.apiTitle = "创建目录";
      this.showCreateApi = true;
      this.dataForm = { parentId: node.apiId, apiType: 0 };
      this.clearCreateForm();
    },
    updateFolder(node) {
      this.createDir = true;
      this.editDir = true;
      this.apiTitle = "编辑目录";
      this.showCreateApi = true;
      this.dataForm = {
        apiId: node.apiId,
        apiName: node.apiName,
        parentId: node.parentId,
        apiType: 0,
      };
      this.clearCreateForm();
    },
    addApi(node) {
      this.createDir = false;
      this.editDir = false;
      this.apiTitle = "创建接口";
      this.showCreateApi = true;
      this.dataForm = { parentId: node.apiId, apiType: 1, type: "http" };
      this.clearCreateForm();
    },
    selectItemCommand(command, data) {
      if (command == "dir") {
        this.addFolder(data);
        return;
      }
      if (command == "dir_edit") {
        this.updateFolder(data);
        return;
      }
      if (command == "api") {
        this.addApi(data);
        return;
      }
      if (command == "delete") {
        this.$confirm(
          data.apiType == 0
            ? `确认删除目录【${data.apiName}】？目录下的接口会一并删除。`
            : `确认删除接口【${data.apiName}】？`,
          "删除确认",
          {
            confirmButtonText: "删除",
            cancelButtonText: "取消",
            type: "warning",
          }
        )
          .then(() => {
            serviceApi.deleteApi(data.apiId).then((res) => {
              if (res.data) {
                this.$notify.success("删除成功");
                if (data.apiId == this.apiForm.apiId) {
                  this.resetDetail();
                }
                this.selectService();
              } else {
                this.$notify.error("删除失败");
              }
            });
          })
          .catch(() => {});
      }
    },
    selectCommand(command) {
      if (command == "api") {
        this.startCreateApi();
        return;
      }
      if (command == "dir") {
        this.startCreateDir();
      }
    },
    cancelCreate() {
      this.editDir = false;
      this.createDir = false;
      this.showCreateApi = false;
      this.dataForm = { type: "http" };
    },
    submitApi(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false;
        }
        this.dataForm.serviceId = this.serviceId;
        if (this.editDir) {
          serviceApi.updateApi(this.dataForm).then((res) => {
            if (res.data) {
              this.$notify.success("修改目录成功");
              this.selectService();
              this.cancelCreate();
            } else {
              this.$notify.error("修改目录失败");
            }
          });
          return;
        }
        serviceApi.createApi(this.dataForm).then((res) => {
          if (res.data) {
            this.$notify.success("添加成功");
            this.selectService();
            this.cancelCreate();
          } else {
            this.$notify.error("添加失败");
          }
        });
      });
    },

    /* ------------------------------------------------------ 二方包构建 */
    startGenerate() {
      if (!this.serviceId) {
        this.$notify.warning("请先选择服务");
        return;
      }
      this.defaultApiList = this.getAllKeys(this.apiTreeData);
      // 计数只统计接口节点，与右侧"已选 x / 总数"口径一致
      this.checkedApiCount = this.apiStat.api;
      this.genFilter = "";
      this.showGenerateApi = true;
    },
    getBuildParam() {
      if (!this.serviceId) {
        return;
      }
      this.genLoading = true;
      serviceApi
        .getGenerate(this.serviceId)
        .then((res) => {
          if (res.data) {
            this.generateForm = res.data;
          }
        })
        .catch(() => {})
        .then(() => {
          this.genLoading = false;
        });
    },
    refreshCheckedCount() {
      if (!this.$refs.apiList) {
        return;
      }
      const checked = this.$refs.apiList.getCheckedNodes() || [];
      this.checkedApiCount = checked.filter((item) => item.apiType != 0).length;
    },
    toggleAllGenApi(checked) {
      if (!this.$refs.apiList) {
        return;
      }
      this.$refs.apiList.setCheckedKeys(
        checked ? this.getAllKeys(this.apiTreeData) : []
      );
      this.checkedApiCount = checked ? this.apiStat.api : 0;
    },
    cancelGenerate() {
      this.generateForm = {};
      this.genFilter = "";
      this.genLoading = false;
      this.generating = false;
      this.showGenerateApi = false;
    },
    handleGenerateClose(done) {
      // 构建请求进行中不允许关闭弹窗，避免丢失触发结果
      if (this.generating) {
        return;
      }
      done();
    },
    submitGenerate(formName) {
      if (this.generating) {
        return;
      }
      this.$refs[formName].validate((valid) => {
        if (!valid || this.generating) {
          return false;
        }
        const apiKeys = this.$refs.apiList.getCheckedKeys();
        if (!apiKeys || apiKeys.length < 1) {
          this.$notify.warning("请至少勾选一个 API");
          return;
        }
        this.generateForm.apiIds = apiKeys;
        this.generateForm.serviceId = this.serviceId;
        this.generating = true;
        serviceApi
          .buildGenerate(this.generateForm)
          .then((res) => {
            this.generating = false;
            if (res.data) {
              this.$notify.success("构建任务已触发");
              this.showGenerateApi = false;
              this.isShowLog = true;
              this.queryHistory();
            } else {
              this.$notify.error("触发构建任务失败");
            }
          })
          .catch(() => {
            this.generating = false;
          });
      });
    },

    /* ------------------------------------------------------ 构建记录 */
    openLog() {
      if (this.logInterval) {
        clearInterval(this.logInterval);
      }
      this.logInterval = setInterval(() => {
        this.queryHistory();
      }, 2000);
    },
    queryHistory() {
      serviceApi
        .getGenerateLog(this.serviceId)
        .then((res) => {
          const array = [];
          (res.data || []).forEach((record) => {
            const params = record.generateParams || {};
            params.time = record.updateTime;
            params.status = record.status;
            params.label = params.version;
            params.value = record.recordId;
            params.messageList = record.generateResult || [];
            params.description = record.description || "";
            array.push(params);
          });
          this.logVersions = array;
          this.isShowLog = true;
          if (!this.logRecordId && array.length) {
            this.logRecordId = array[0].value;
          }
          this.selectVersion(this.logRecordId);
        })
        .catch(() => {
          if (this.logInterval) {
            clearInterval(this.logInterval);
          }
        });
    },
    pickVersion(recordId) {
      this.logRecordId = recordId;
      this.selectVersion(recordId);
    },
    selectVersion(recordId) {
      this.logForm = {};
      this.logVersions.forEach((item) => {
        if (item.value == recordId) {
          this.logForm = item;
        }
      });
      // 选中的版本不在运行中时停止轮询，避免无意义的请求
      if (this.logForm.status != 4 && this.logInterval) {
        clearInterval(this.logInterval);
        this.logInterval = null;
      }
    },
    closeLog() {
      this.isShowLog = false;
      this.logVersions = [];
      this.logForm = {};
      this.logRecordId = null;
      if (this.logInterval) {
        clearInterval(this.logInterval);
        this.logInterval = null;
      }
    },

    /* ------------------------------------------------------ 导入 */
    openImport() {
      if (!this.serviceId) {
        this.$notify.warning("请先选择服务");
        return;
      }
      const service = this.serviceList.find(
        (item) => item.serviceId == this.serviceId
      );
      this.importForm = {
        serviceName: service ? service.serviceName : "",
        type: "Yapi",
      };
      this.importFile = null;
      this.importing = false;
      this.showImportDialog = true;
    },
    pickImportType(type) {
      if (this.importing || this.importForm.type === type) {
        return;
      }
      this.importForm.type = type;
      // 切换来源后清理与新格式不兼容的已选文件，避免提交到错误的解析策略
      if (this.importFile && !this.isImportFileAccepted(this.importFile.name)) {
        this.clearImportFile();
      }
    },
    isImportFileAccepted(name) {
      const extensions = (this.currentImportSource.accept || ".json")
        .split(",")
        .map((ext) => ext.trim().toLowerCase())
        .filter((ext) => ext);
      const lowerName = (name || "").toLowerCase();
      return extensions.some((ext) => lowerName.endsWith(ext));
    },
    onImportFileChange(file) {
      const raw = file.raw || file;
      const name = raw.name || "";
      if (!this.isImportFileAccepted(name)) {
        const acceptText = (this.currentImportSource.accept || ".json")
          .split(",")
          .join(" / ");
        this.$notify.warning(`仅支持 ${acceptText} 格式的文件`);
        this.resetImportUpload();
        return;
      }
      this.importFile = { name, size: raw.size, raw };
    },
    clearImportFile() {
      this.importFile = null;
      this.resetImportUpload();
    },
    resetImportUpload() {
      // 拖拽区与"更换"入口是两个 upload 实例，各自清空残余文件列表
      ["importUpload", "importReplace"].forEach((ref) => {
        if (this.$refs[ref]) {
          this.$refs[ref].clearFiles();
        }
      });
    },
    resetImport() {
      this.importFile = null;
      this.importing = false;
      this.resetImportUpload();
    },
    handleImportClose(done) {
      // 导入请求进行中不允许关闭弹窗，避免请求结果丢失
      if (this.importing) {
        return;
      }
      done();
    },
    formatFileSize(size) {
      if (size == null) {
        return "未知大小";
      }
      if (size < 1024) {
        return size + " B";
      }
      if (size < 1024 * 1024) {
        return (size / 1024).toFixed(1) + " KB";
      }
      return (size / 1024 / 1024).toFixed(2) + " MB";
    },
    submitImport() {
      if (this.importing) {
        return;
      }
      if (!this.importForm.type) {
        this.$notify.warning("请先选择导入类型");
        return;
      }
      if (!this.importFile) {
        this.$notify.warning("请先选择要导入的文件");
        return;
      }
      const formData = new FormData();
      formData.append("file", this.importFile.raw);
      formData.append("type", this.importForm.type);
      formData.append("serviceId", this.serviceId);
      this.importing = true;
      serviceApi
        .importApi(formData)
        .then((res) => {
          this.importing = false;
          if (res.data && res.data.apiList) {
            this.$notify.success("导入 API 成功");
            this.showImportDialog = false;
            this.selectService();
          } else {
            this.$notify.error("导入 API 失败");
          }
        })
        .catch(() => {
          this.importing = false;
          this.$notify.error("导入 API 失败");
        });
    },
  },
};
</script>
<style scoped>
/* ------------------------------------------------------------ 页面骨架 */
.api-page {
  height: calc(100vh - var(--wd-topbar-height));
  min-height: 620px;
}
.api-service {
  width: 220px;
}
.api-workbench {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: var(--wd-s4);
}

/* ------------------------------------------------------------ 左侧目录 */
.api-nav {
  width: 320px;
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  box-shadow: var(--wd-shadow);
  overflow: hidden;
}
.api-nav__head {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  padding: var(--wd-s3) var(--wd-s3) 10px;
}
.api-nav__head ::v-deep .el-input {
  flex: 1;
  min-width: 0;
}
/* 类型筛选：REST / RPC 分开看，不改后端目录结构 */
.api-nav__filter {
  display: flex;
  gap: 6px;
  padding: 0 var(--wd-s3) 10px;
  border-bottom: 1px solid var(--wd-border);
}
.api-filter-pill {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--wd-border);
  border-radius: 13px;
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;

  b {
    font-weight: 600;
    color: var(--wd-text-2);
  }

  &:hover {
    border-color: var(--wd-border-strong);
    color: var(--wd-text-2);
  }

  &.is-active {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);

    b {
      color: var(--wd-brand-hover);
    }
  }
}
.api-nav__add {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.api-nav__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: var(--wd-s2) 6px;
}
.api-nav__foot {
  height: 40px;
  flex: none;
  padding: 0 var(--wd-s3);
  display: flex;
  align-items: center;
  gap: var(--wd-s4);
  border-top: 1px solid var(--wd-border);
  font-size: 12px;
  color: var(--wd-text-3);
}
.api-nav__stat b {
  margin-left: 2px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.api-nav__hint {
  color: var(--wd-brand-hover);
}
.text-danger {
  color: var(--wd-danger) !important;
}

/* 树节点 */
.api-nav__body ::v-deep .el-tree-node__content {
  height: auto;
  min-height: 30px;
  margin: 1px 0;
  padding: 2px 4px;
  border-radius: var(--wd-radius-xs);
}
.api-nav__body ::v-deep .el-tree-node__content:hover {
  background: var(--wd-surface-2);
}
.api-nav__body ::v-deep .el-tree-node.is-current > .el-tree-node__content {
  background: var(--wd-brand-soft);
  box-shadow: inset 2px 0 0 var(--wd-brand);
}
.api-nav__body ::v-deep .el-tree-node__expand-icon {
  padding: 4px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.api-nav__body ::v-deep .el-checkbox {
  margin-right: 4px;
}
.api-nav__body ::v-deep .el-checkbox__inner {
  width: 13px;
  height: 13px;
}
.api-node {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1px;
  padding: 4px 24px 4px 0;
}
.api-node__main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.api-node__folder {
  font-size: 14px;
  color: var(--wd-warning);
  flex: none;
}
.api-node__name {
  font-size: 13px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.api-node__name--dir {
  font-weight: 500;
  color: var(--wd-text-1);
}
.api-node__path {
  padding-left: 1px;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.api-node__status {
  flex: none;
  width: 6px;
  height: 6px;
  margin-left: auto;
  border-radius: 50%;
}
.api-node__status.is-dev {
  background: var(--wd-warning);
}
.api-node__status.is-done {
  background: var(--wd-success);
}
.api-node__status.is-deprecated {
  background: var(--wd-text-3);
}
.api-node__ops {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  color: var(--wd-text-3);
  opacity: 0;
  transition: opacity 0.15s ease;
}
.api-node:hover .api-node__ops,
.api-node__ops:hover {
  opacity: 1;
}
.api-node__ops i {
  padding: 4px;
  cursor: pointer;
}
.api-node__ops i:hover {
  color: var(--wd-brand-hover);
}

/* ------------------------------------------------------------ 标题符号 */
.method-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 18px;
  min-width: 38px;
  padding: 0 5px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.method-badge.is-get {
  color: var(--wd-success);
  background: var(--wd-success-soft);
  border-color: var(--wd-success-border);
}
.method-badge.is-post {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border-color: var(--wd-brand-ring);
}
.method-badge.is-put {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
  border-color: var(--wd-warning-border);
}
.method-badge.is-del {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
  border-color: var(--wd-danger-border);
}
.method-badge.is-other {
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
  border-color: var(--wd-border-strong);
}
.method-badge.is-rpc {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
  border-color: var(--wd-purple-border);
  letter-spacing: 0.06em;
}
.method-badge--lg {
  height: 22px;
  min-width: 48px;
  font-size: 11px;
}

/* ------------------------------------------------------------ 右侧详情 */
.api-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  box-shadow: var(--wd-shadow);
  overflow: hidden;
}
.api-main > .el-empty {
  margin: auto;
}
.api-head {
  padding: var(--wd-s4) var(--wd-s5) var(--wd-s3);
  border-bottom: 1px solid var(--wd-border);
}
.api-head__row {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.api-head__path {
  min-width: 0;
  font-family: var(--wd-font-mono);
  font-size: 13px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.api-head__copy {
  flex: none;
  font-size: 14px;
  color: var(--wd-text-3);
  cursor: pointer;
}
.api-head__copy:hover {
  color: var(--wd-brand-hover);
}
.api-status {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 11px;
}
.api-status.is-dev {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
  border-color: var(--wd-warning-border);
}
.api-status.is-done {
  color: var(--wd-success);
  background: var(--wd-success-soft);
  border-color: var(--wd-success-border);
}
.api-status.is-deprecated {
  color: var(--wd-info);
  background: var(--wd-info-soft);
  border-color: var(--wd-info-border);
}
.api-head__ops {
  flex: none;
  margin-left: auto;
  display: flex;
  gap: var(--wd-s2);
}
.api-head__name {
  margin: var(--wd-s2) 0 2px;
  font-size: 17px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.api-head__sub {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  font-size: 12px;
  color: var(--wd-text-3);
}
.api-head__sub em {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--wd-border-strong);
}
.api-head__dirty {
  color: var(--wd-warning);
}

/* Tabs 撑满剩余高度 */
.api-tabs {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 var(--wd-s5);
}
.api-tabs ::v-deep .el-tabs__header {
  margin-bottom: 0;
}
.api-tabs ::v-deep .el-tabs__content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: var(--wd-s4) 0 var(--wd-s5);
}

/* ------------------------------------------------------------ 文档视图 */
.doc-section {
  margin-bottom: var(--wd-s5);
}
.doc-section:last-child {
  margin-bottom: 0;
}
.doc-section__title,
.cfg-section__title {
  margin: 0 0 var(--wd-s3);
  padding-left: 8px;
  border-left: 3px solid var(--wd-brand);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--wd-text-1);
}
.doc-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--wd-s2) var(--wd-s4);
  padding: var(--wd-s3) var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.doc-meta__cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 13px;
  color: var(--wd-text-1);
}
.doc-meta__cell > span {
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.doc-meta__cell b {
  font-weight: 500;
  overflow-wrap: anywhere;
}
.doc-meta__cell--wide {
  grid-column: span 3;
}
.doc-meta__text {
  font-weight: 400 !important;
  color: var(--wd-text-2) !important;
  white-space: pre-wrap;
}
.doc-empty,
.cfg-empty {
  margin: 0;
  padding: var(--wd-s3) var(--wd-s4);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  font-size: 12.5px;
  color: var(--wd-text-3);
}
.doc-group + .doc-group {
  margin-top: var(--wd-s3);
}
.doc-group__head {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  margin-bottom: 6px;
}
.doc-group__count {
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.param-pos {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  font-weight: 600;
}
.param-pos.is-path {
  color: var(--wd-info);
  background: var(--wd-info-soft);
  border-color: var(--wd-info-border);
}
.param-pos.is-query {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border-color: var(--wd-brand-ring);
}
.param-pos.is-body {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
  border-color: var(--wd-purple-border);
}
.param-name {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
}
.type-tag {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
}
.need {
  font-size: 11px;
}
.need.is-on {
  color: var(--wd-danger);
}
.need.is-off {
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ 编辑视图 */
.cfg-section {
  padding: var(--wd-s3) var(--wd-s4) var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}
.cfg-section + .cfg-section {
  margin-top: var(--wd-s3);
}
.cfg-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.cfg-section__head .cfg-section__title {
  margin-bottom: 0;
}
.cfg-form {
  margin-top: var(--wd-s3);
}
/* 基本属性：三列等宽，标签在上，窄容器下不会互相挤 */
.cfg-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 var(--wd-s4);
}
@media (max-width: 1280px) {
  .cfg-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.cfg-form ::v-deep .el-form-item__label {
  padding: 0 0 4px;
  line-height: 1.4;
  font-size: 12px;
  color: var(--wd-text-3);
}
.cfg-form ::v-deep .el-form-item {
  margin-bottom: var(--wd-s3);
}
.cfg-form ::v-deep .el-form-item:last-child {
  margin-bottom: 0;
}
.cfg-form ::v-deep .el-select {
  width: 100%;
}
.uri-row {
  display: flex;
  gap: var(--wd-s2);
  width: 100%;
}
.uri-row__method {
  width: 110px;
  flex: none;
}
.uri-row__path {
  flex: 1;
  min-width: 0;
}
.uri-row__sep {
  flex: none;
  align-self: center;
  font-family: var(--wd-font-mono);
  font-size: 13px;
  color: var(--wd-text-3);
}
.uri-row__name {
  width: 200px;
  flex: none;
}
.header-rows {
  margin-top: var(--wd-s3);
  display: flex;
  flex-direction: column;
  gap: var(--wd-s2);
}
.header-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.header-row__key {
  width: 240px;
  flex: none;
}
.header-row__value {
  flex: 1;
  min-width: 0;
}
.header-row__del {
  flex: none;
  color: var(--wd-text-3);
  cursor: pointer;
}
.header-row__del:hover {
  color: var(--wd-danger);
}

/* 参数行 */
.param-head {
  display: flex;
  gap: var(--wd-s2);
  margin: var(--wd-s3) 0 2px;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--wd-border);
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.param-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  padding: 3px 0;
}
.param-row__name {
  flex: 1.6;
  min-width: 0;
  display: block;
}
.param-row__pos {
  width: 88px;
  flex: none;
}
.param-row__type {
  width: 108px;
  flex: none;
}
.param-row__req {
  width: 88px;
  flex: none;
}
.param-row__default {
  flex: 1.2;
  min-width: 0;
  display: block;
}
.param-row__desc {
  flex: 1.4;
  min-width: 0;
  display: block;
}
.param-row__desc--wide {
  flex: 2.4;
}
.param-row__ops {
  width: 48px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.param-row__ops i {
  font-size: 16px;
  cursor: pointer;
}
.param-row__ops i:hover {
  opacity: 0.8;
}
.is-danger {
  color: var(--wd-danger);
}
.is-primary {
  color: var(--wd-brand-hover);
}
.param-row ::v-deep .el-select {
  width: 100%;
}
.param-row__name ::v-deep .el-input,
.param-row__default ::v-deep .el-input,
.param-row__desc ::v-deep .el-input {
  width: 100%;
}
.param-tree {
  margin-top: 2px;
}
.param-tree ::v-deep .el-tree-node__content {
  height: auto;
  min-height: 30px;
  padding: 2px 0;
  border-radius: var(--wd-radius-xs);
}
.param-tree ::v-deep .el-tree-node__content:hover {
  background: var(--wd-surface-2);
}
.param-tree ::v-deep .el-tree-node__expand-icon {
  padding: 4px;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 高级配置 */
.cfg-section--plain {
  padding: 0;
  border: none;
  background: transparent;
}
.cfg-section--plain ::v-deep .el-collapse {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  overflow: hidden;
}
.cfg-section--plain ::v-deep .el-collapse-item__header {
  height: 44px;
  padding: 0 var(--wd-s4);
  line-height: 44px;
  border-bottom: none;
}
.cfg-section--plain ::v-deep .el-collapse-item__wrap {
  border-bottom: none;
}
.cfg-section--plain ::v-deep .el-collapse-item__content {
  padding: var(--wd-s3) var(--wd-s4) var(--wd-s4);
  background: var(--wd-surface-2);
}
.cfg-collapse__icon {
  margin-right: 6px;
}
.cfg-alert {
  margin-bottom: var(--wd-s3);
}

/* ------------------------------------------------------------ 构建弹窗 */
.gen-note {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s2);
  padding: var(--wd-s3) var(--wd-s4);
  border: 1px solid var(--wd-brand-ring);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
}
.gen-note__icon {
  margin-top: 1px;
  font-size: 15px;
  color: var(--wd-brand-hover);
}
.gen-note__content {
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
}
.gen-note__content b {
  display: block;
  margin-bottom: 2px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.gen-note__content p {
  margin: 0;
}
.gen-body {
  display: flex;
  align-items: stretch;
  gap: var(--wd-s4);
  margin-top: var(--wd-s4);
}
.gen-panel {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
  padding: var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.gen-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s2);
}
.gen-panel__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.gen-panel__hint {
  font-size: 12px;
  color: var(--wd-text-3);
}
.gen-config {
  width: 400px;
  flex: none;
}
.gen-form ::v-deep .el-form-item {
  margin-bottom: var(--wd-s3);
}
.gen-form ::v-deep .el-form-item:last-child {
  margin-bottom: 0;
}
.gen-form ::v-deep .el-form-item__label {
  padding: 0 0 4px;
  line-height: 1.4;
  font-size: 12px;
  color: var(--wd-text-2);
}
.gen-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--wd-s3);
}
.gen-coord {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  padding: 8px var(--wd-s3);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}
.gen-coord__label {
  flex: none;
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.gen-coord__value {
  min-width: 0;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-brand-hover);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gen-apis {
  flex: 1;
}
.gen-apis__stat {
  font-size: 12px;
  color: var(--wd-text-3);
  white-space: nowrap;
}
.gen-apis__stat b {
  font-weight: 600;
  color: var(--wd-brand-hover);
}
.gen-apis__tools {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.gen-apis__tools ::v-deep .el-input {
  flex: 1;
  min-width: 0;
}
.gen-apis__tools ::v-deep .el-button--text {
  padding: 0 2px;
  font-size: 12px;
}
.gen-tree__scroll {
  height: 280px;
  padding: var(--wd-s2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}
.gen-tree__scroll ::v-deep .el-tree-node__content {
  height: 30px;
  border-radius: var(--wd-radius-xs);
}
.gen-tree__scroll ::v-deep .el-tree-node__content:hover {
  background: var(--wd-surface-2);
}
.gen-node {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.gen-node__name {
  font-size: 12.5px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gen-node.is-dir .gen-node__name {
  font-weight: 500;
  color: var(--wd-text-1);
}
.gen-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s3);
}
.gen-foot__hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.gen-foot__hint i {
  font-size: 14px;
  color: var(--wd-brand-hover);
}
.gen-foot__ops {
  flex: none;
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}

/* ------------------------------------------------------------ 构建记录 */
.log-body {
  display: flex;
  gap: var(--wd-s4);
}
.log-side {
  width: 250px;
  flex: none;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  overflow: hidden;
}
.log-side__head {
  height: 38px;
  flex: none;
  padding: 0 var(--wd-s3);
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--wd-border);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.log-side__scroll {
  height: 440px;
}
.log-item {
  padding: 10px var(--wd-s3);
  border-bottom: 1px solid var(--wd-border);
  cursor: pointer;
  transition: background 0.15s ease;
}
.log-item:hover {
  background: var(--wd-surface-2);
}
.log-item.is-active {
  background: var(--wd-brand-soft);
  box-shadow: inset 2px 0 0 var(--wd-brand);
}
.log-item__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s2);
}
.log-item__ver {
  font-family: var(--wd-font-mono);
  font-size: 12.5px;
  color: var(--wd-text-1);
}
.log-item__time {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.log-status {
  font-size: 11px;
}
.log-status.is-status-1 {
  color: var(--wd-success);
}
.log-status.is-status-2 {
  color: var(--wd-danger);
}
.log-status.is-status-3 {
  color: var(--wd-warning);
}
.log-status.is-status-4 {
  color: var(--wd-brand-hover);
}
.log-status.is-status-5 {
  color: var(--wd-warning);
}
.log-status.is-status-6 {
  color: var(--wd-text-3);
}
.log-detail {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
}
.log-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--wd-s2) var(--wd-s4);
  padding: var(--wd-s3) var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.log-meta__cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 13px;
  color: var(--wd-text-1);
}
.log-meta__cell > span {
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.log-meta__cell b {
  font-weight: 500;
}
.log-meta__cell--wide {
  grid-column: span 3;
}
.log-terminal {
  flex: 1;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  overflow: hidden;
}
.log-terminal__head {
  height: 36px;
  flex: none;
  padding: 0 var(--wd-s3);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.log-terminal__body {
  height: 340px;
  overflow: auto;
  padding: var(--wd-s3);
  background: #05080f;
}
.log-terminal__body p {
  display: flex;
  gap: 10px;
  margin: 0 0 2px;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.7;
  color: var(--wd-text-2);
}
.log-terminal__idx {
  flex: none;
  width: 26px;
  text-align: right;
  color: var(--wd-text-3);
  user-select: none;
}
.log-terminal__line {
  white-space: pre-wrap;
  word-break: break-all;
}
.log-terminal__empty {
  color: var(--wd-text-3) !important;
}

/* ------------------------------------------------------------ 弹窗通用标题 */
.dlg-head {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
}
.dlg-head__icon {
  width: 38px;
  height: 38px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--wd-radius-sm);
  border: 1px solid var(--wd-brand-ring);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 18px;
}
.dlg-head__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--wd-text-1);
}
.dlg-head__desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.import-body {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s4);
}
.import-target {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding: 10px var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.import-target__label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.import-target__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.import-target__value i {
  color: var(--wd-brand-hover);
  font-size: 14px;
}

/* 步骤标题 */
.import-block__head {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  margin-bottom: var(--wd-s2);
}
.import-step {
  width: 18px;
  height: 18px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--wd-brand-ring);
  background: var(--wd-brand-soft);
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-brand-hover);
}
.import-block__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.import-block__hint {
  margin-left: auto;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 来源卡片 */
.import-sources {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--wd-s3);
}
.import-source:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}
.import-source {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding: var(--wd-s3);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  transition: border-color 0.16s ease, background 0.16s ease,
    box-shadow 0.16s ease;
}
.import-source:disabled {
  cursor: not-allowed;
}
.import-source:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-2);
}
.import-source.is-active {
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
  box-shadow: 0 0 0 1px var(--wd-brand-ring);
}
.import-source__icon {
  width: 36px;
  height: 36px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--wd-radius-sm);
  font-size: 18px;
}
.import-source__icon.is-blue {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
}
.import-source__icon.is-orange {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
  border: 1px solid var(--wd-warning-border);
}
.import-source__icon.is-green {
  color: var(--wd-success);
  background: var(--wd-success-soft);
  border: 1px solid var(--wd-success-border);
}
.import-source.is-active .import-source__icon {
  background: var(--wd-surface);
}
.import-source__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.import-source__name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}
.import-source__desc {
  font-size: 12px;
  line-height: 1.45;
  color: var(--wd-text-3);
}
.import-source__check {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 15px;
  color: var(--wd-brand-hover);
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.import-source.is-active .import-source__check {
  opacity: 1;
  transform: scale(1);
}

/* 拖拽上传区 */
.import-drop {
  width: 100%;
}
.import-drop ::v-deep .el-upload {
  display: block;
  width: 100%;
}
.import-drop ::v-deep .el-upload-dragger {
  width: 100%;
  height: auto;
  padding: var(--wd-s5) var(--wd-s4);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  transition: border-color 0.16s ease, background 0.16s ease;
}
.import-drop ::v-deep .el-upload-dragger:hover,
.import-drop ::v-deep .el-upload-dragger.is-dragover,
.import-drop ::v-deep .el-upload:focus .el-upload-dragger {
  border: 1px dashed var(--wd-brand);
  background: var(--wd-brand-soft);
}
.import-drop ::v-deep .el-upload-dragger .el-icon-upload {
  margin: 0;
  font-size: 20px;
  line-height: 1;
  color: inherit;
}
.import-drop__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--wd-s2);
  text-align: center;
}
.import-drop__icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--wd-border);
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 20px;
  transition: color 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}
.import-drop:hover .import-drop__icon {
  border-color: var(--wd-brand-ring);
  background: var(--wd-surface);
  color: var(--wd-brand-hover);
}
.import-drop__title {
  font-size: 13px;
  line-height: 1.5;
  color: var(--wd-text-2);
}
.import-drop__title em {
  font-style: normal;
  font-weight: 600;
  color: var(--wd-brand-hover);
}
.import-drop__tip {
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 已选文件卡片 */
.import-file {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding: var(--wd-s3) var(--wd-s4);
  border: 1px solid var(--wd-success-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-success-soft);
}
.import-file__icon {
  width: 38px;
  height: 38px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--wd-radius-sm);
  border: 1px solid var(--wd-border);
  background: var(--wd-surface);
  color: var(--wd-success);
  font-size: 18px;
}
.import-file__main {
  flex: 1;
  min-width: 0;
}
.import-file__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.import-file__meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.import-file__ops {
  flex: none;
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.import-file__replace {
  display: inline-flex;
}

/* 导出指引 */
.import-guide {
  padding: var(--wd-s3) var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  box-shadow: inset 3px 0 0 var(--wd-brand);
}
.import-guide__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-2);
}
.import-guide__title i {
  font-size: 14px;
  color: var(--wd-brand-hover);
}
.import-guide__list {
  margin: 6px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

/* 页脚操作 */
.import-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--wd-s2);
}

@media (max-width: 1440px) {
  .api-nav {
    width: 280px;
  }
}

@media (max-width: 860px) {
  .gen-body {
    flex-direction: column;
  }
  .gen-config {
    width: 100%;
  }
}

@media (max-width: 720px) {
  .import-sources {
    grid-template-columns: 1fr;
  }
}
</style>

<style lang="less">
/* 导入 / 构建弹窗：统一标题区与内容区的留白节奏 */
.import-dialog,
.generate-dialog {
  max-width: calc(100vw - 32px);

  .el-dialog__header {
    padding: 18px 24px 16px;
    border-bottom: 1px solid var(--wd-border);
  }

  .el-dialog__headerbtn {
    top: 28px;
    right: 22px;
  }

  .el-dialog__body {
    padding: 18px 24px;
  }

  .el-dialog__footer {
    padding: 0 24px 20px;
  }
}
</style>
