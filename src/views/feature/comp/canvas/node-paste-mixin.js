// 条件/循环/异步分支内的粘贴能力：
// 右键或 Ctrl+V 粘贴时写入当前分支节点列表，并阻止事件冒泡到外层画布，
// 避免组件被粘贴到外层流程。
const NESTED_DISABLED_TYPES = [2, 3, 7]

function readCopyItem() {
  let copyString = localStorage.getItem('copyItem')
  if (!copyString) {
    return null
  }
  try {
    let pasteItem = JSON.parse(copyString)
    return pasteItem && typeof pasteItem === 'object' ? pasteItem : null
  } catch (e) {
    return null
  }
}

function isEditingTarget(target) {
  return (
    target &&
    typeof target.closest === 'function' &&
    !!target.closest(
      'input, textarea, select, .el-input, .el-textarea, [contenteditable="true"]'
    )
  )
}

export default {
  methods: {
    // 由使用方返回当前分支的节点数组
    getPasteList() {
      return null
    },
    pasteIntoNode() {
      let list = this.getPasteList()
      if (!list) {
        return
      }
      let pasteItem = readCopyItem()
      if (!pasteItem) {
        this.$message.warning('暂无可粘贴的组件，请先点击组件的复制按钮')
        return
      }
      if (NESTED_DISABLED_TYPES.indexOf(Number(pasteItem.executeType)) > -1) {
        this.$notify.warning('不支持嵌套if、for、异步组件')
        return
      }
      pasteItem.randomId = this.$utils.randomString(20)
      pasteItem.writeType = '1'
      pasteItem.pointId = null
      pasteItem.sortOrder = list.length
      pasteItem.isActive = true
      pasteItem.editDesc = false
      delete pasteItem.id
      delete pasteItem.testStage
      if (pasteItem.desc === undefined) {
        pasteItem.desc = pasteItem.description || ''
      }
      list.push(pasteItem)
      this.notifyData()
    },
    onNodeContextmenu(event) {
      this.$contextmenu({
        items: [
          {
            label: '粘贴执行点',
            disabled: !this.isEdit,
            onClick: () => {
              this.pasteIntoNode()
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
    onNodeKeydown(event) {
      if (!this.isEdit) {
        return
      }
      let key = String(event.key || '').toLowerCase()
      if (!(event.ctrlKey || event.metaKey) || key !== 'v') {
        return
      }
      if (isEditingTarget(event.target)) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      this.pasteIntoNode()
    },
  },
}
