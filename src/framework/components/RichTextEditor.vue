<template>
  <div class="rte" :class="{ 'is-focus': focused }">
    <div class="rte-toolbar" role="toolbar" aria-label="正文格式">
      <button
        v-for="item in INLINE_TOOLS"
        :key="item.key"
        type="button"
        class="rte-btn"
        :class="{ active: active[item.key] }"
        :title="item.title"
        :aria-label="item.title"
        @mousedown.prevent="run(item)"
      >
        <span v-html="item.label"></span>
      </button>

      <span class="rte-divider"></span>

      <button
        v-for="item in TABLE_TOOLS"
        :key="item.key"
        type="button"
        class="rte-btn"
        :title="item.title"
        :aria-label="item.title"
        :disabled="item.needTable && !active.inTable"
        @mousedown.prevent="run(item)"
      >
        {{ item.label }}
      </button>

      <span class="rte-divider"></span>

      <button type="button" class="rte-btn" title="插入图片" aria-label="插入图片" @mousedown.prevent="pickImage">
        图片
      </button>
      <button
        type="button"
        class="rte-btn"
        title="撤销"
        aria-label="撤销"
        :disabled="!canUndo"
        @mousedown.prevent="run({ key: 'undo' })"
      >
        ↶
      </button>
      <button
        type="button"
        class="rte-btn"
        title="重做"
        aria-label="重做"
        :disabled="!canRedo"
        @mousedown.prevent="run({ key: 'redo' })"
      >
        ↷
      </button>

      <input
        ref="fileInputRef"
        class="rte-file"
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        @change="onFileChange"
      />
    </div>

    <div class="rte-body" :style="{ minHeight }">
      <EditorContent :editor="editor" class="rte-content" />
      <span v-if="isEmpty" class="rte-placeholder">{{ placeholder }}</span>
    </div>
  </div>
</template>

<script setup>
/**
 * 协议正文富文本编辑器（Tiptap / ProseMirror）。
 * 产出的 HTML 交给 richText.js 的 sanitizeHtml 做白名单清洗后入库；
 * 图片以内联 base64 存储（原型无文件服务），单张上限 2MB。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import Image from '@tiptap/extension-image'
import { showToast } from '../utils/toast.js'
import { toHtml } from '../utils/richText.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  minHeight: { type: String, default: '260px' },
})
const emit = defineEmits(['update:modelValue'])

const MAX_IMAGE_BYTES = 2 * 1024 * 1024

const INLINE_TOOLS = [
  { key: 'bold', title: '加粗', label: '<b>B</b>', command: 'toggleBold' },
  { key: 'italic', title: '斜体', label: '<i>I</i>', command: 'toggleItalic' },
  { key: 'underline', title: '下划线', label: '<u>U</u>', command: 'toggleUnderline' },
  { key: 'strike', title: '删除线', label: '<s>S</s>', command: 'toggleStrike' },
  { key: 'h3', title: '小标题', label: 'H', command: 'toggleHeading' },
  { key: 'bulletList', title: '无序列表', label: '•—', command: 'toggleBulletList' },
  { key: 'orderedList', title: '有序列表', label: '1.', command: 'toggleOrderedList' },
  { key: 'blockquote', title: '引用', label: '❝', command: 'toggleBlockquote' },
  { key: 'clear', title: '清除格式', label: 'Tx', command: 'clearFormat' },
]

const TABLE_TOOLS = [
  { key: 'insertTable', title: '插入 3×3 表格', label: '表格' },
  { key: 'addRow', title: '下方插入行', label: '＋行', needTable: true },
  { key: 'deleteRow', title: '删除当前行', label: '－行', needTable: true },
  { key: 'addColumn', title: '右侧插入列', label: '＋列', needTable: true },
  { key: 'deleteColumn', title: '删除当前列', label: '－列', needTable: true },
  { key: 'deleteTable', title: '删除表格', label: '删表', needTable: true },
]

const fileInputRef = ref(null)
const focused = ref(false)
const stateTick = ref(0)

const editor = new Editor({
  content: toHtml(props.modelValue),
  extensions: [
    StarterKit.configure({
      heading: { levels: [3, 4] },
      link: { openOnClick: false, autolink: true },
    }),
    TableKit.configure({ table: { resizable: false, lastColumnResizable: false } }),
    Image.configure({ inline: false, allowBase64: true }),
  ],
  onUpdate: ({ editor: instance }) => {
    emit('update:modelValue', instance.getHTML())
  },
  onTransaction: () => {
    stateTick.value += 1
  },
  onFocus: () => {
    focused.value = true
  },
  onBlur: () => {
    focused.value = false
  },
})

// 外部值变化（打开编辑弹窗 / 切换记录）时回写，输入过程中不回写以免打断光标
watch(
  () => props.modelValue,
  (value) => {
    if (!editor) return
    if (editor.isFocused) return
    const next = toHtml(value)
    if (next !== editor.getHTML()) editor.commands.setContent(next, { emitUpdate: false })
  }
)

const active = computed(() => {
  stateTick.value // 依赖事务计数，保证工具栏状态随选区刷新
  return {
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    strike: editor.isActive('strike'),
    h3: editor.isActive('heading', { level: 3 }),
    bulletList: editor.isActive('bulletList'),
    orderedList: editor.isActive('orderedList'),
    blockquote: editor.isActive('blockquote'),
    inTable: editor.isActive('table'),
  }
})

const isEmpty = computed(() => {
  stateTick.value
  return editor.isEmpty
})
const canUndo = computed(() => {
  stateTick.value
  return editor.can().undo()
})
const canRedo = computed(() => {
  stateTick.value
  return editor.can().redo()
})

function run(item) {
  if (!editor) return
  const chain = editor.chain().focus()
  switch (item.key) {
    case 'bold':
      chain.toggleBold().run()
      break
    case 'italic':
      chain.toggleItalic().run()
      break
    case 'underline':
      chain.toggleUnderline().run()
      break
    case 'strike':
      chain.toggleStrike().run()
      break
    case 'h3':
      chain.toggleHeading({ level: 3 }).run()
      break
    case 'bulletList':
      chain.toggleBulletList().run()
      break
    case 'orderedList':
      chain.toggleOrderedList().run()
      break
    case 'blockquote':
      chain.toggleBlockquote().run()
      break
    case 'clear':
      chain.unsetAllMarks().clearNodes().run()
      break
    case 'insertTable':
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
      break
    case 'addRow':
      chain.addRowAfter().run()
      break
    case 'deleteRow':
      chain.deleteRow().run()
      break
    case 'addColumn':
      chain.addColumnAfter().run()
      break
    case 'deleteColumn':
      chain.deleteColumn().run()
      break
    case 'deleteTable':
      chain.deleteTable().run()
      break
    case 'undo':
      chain.undo().run()
      break
    case 'redo':
      chain.redo().run()
      break
    default:
      break
  }
}

function pickImage() {
  fileInputRef.value?.click()
}

function onFileChange(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!/^image\/(png|jpe?g|gif|webp)$/i.test(file.type)) {
    showToast('仅支持 PNG / JPG / GIF / WebP 图片')
    return
  }
  if (file.size > MAX_IMAGE_BYTES) {
    showToast('图片不能超过 2MB，请先压缩后再上传')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const src = String(reader.result || '')
    if (!src) return
    editor.chain().focus().setImage({ src, alt: file.name }).run()
  }
  reader.onerror = () => showToast('图片读取失败，请重试')
  reader.readAsDataURL(file)
}

onBeforeUnmount(() => {
  editor?.destroy()
})
</script>

<style scoped>
.rte {
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  overflow: hidden;
  transition: border-color 0.2s;
}
.rte.is-focus {
  border-color: var(--color-primary);
}
.rte-toolbar {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: var(--space-xs) var(--space-sm);
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-muted);
  flex-wrap: wrap;
}
.rte-divider {
  width: 1px;
  height: 16px;
  margin: 0 4px;
  background: var(--border-light);
}
.rte-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1;
  cursor: pointer;
}
.rte-btn:hover:not(:disabled) {
  background: var(--bg-card);
  border-color: var(--border-light);
  color: var(--text-main);
}
.rte-btn.active {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.rte-btn:disabled {
  color: var(--text-muted);
  cursor: not-allowed;
}
.rte-file {
  display: none;
}
.rte-body {
  position: relative;
  overflow-y: auto;
  max-height: 460px;
}
.rte-placeholder {
  position: absolute;
  top: var(--space-md);
  left: var(--space-lg);
  color: var(--text-muted);
  font-size: var(--fs-13);
  pointer-events: none;
}
.rte-content {
  padding: var(--space-md) var(--space-lg);
}
.rte-content :deep(.tiptap) {
  outline: none;
  min-height: inherit;
  color: var(--text-main);
  font-size: var(--fs-13);
  line-height: 1.8;
  word-break: break-word;
}
.rte-content :deep(.tiptap p) {
  margin: 0 0 0.85em;
}
.rte-content :deep(.tiptap p:last-child) {
  margin-bottom: 0;
}
.rte-content :deep(.tiptap h3) {
  margin: 1em 0 0.5em;
  font-size: var(--fs-16);
  font-weight: 600;
}
.rte-content :deep(.tiptap h4) {
  margin: 0.9em 0 0.4em;
  font-size: var(--fs-14);
  font-weight: 600;
}
.rte-content :deep(.tiptap ul),
.rte-content :deep(.tiptap ol) {
  margin: 0 0 0.85em;
  padding-left: 1.4em;
}
.rte-content :deep(.tiptap li) {
  margin-bottom: 0.3em;
}
.rte-content :deep(.tiptap blockquote) {
  margin: 0 0 0.85em;
  padding-left: var(--space-md);
  border-left: 3px solid var(--border-light);
  color: var(--text-muted);
}
.rte-content :deep(.tiptap a) {
  color: var(--color-primary);
  text-decoration: underline;
}
.rte-content :deep(.tiptap img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: var(--space-sm) 0;
  border-radius: var(--radius-sm);
}
.rte-content :deep(.tiptap img.ProseMirror-selectednode) {
  outline: 2px solid var(--color-primary);
}
.rte-content :deep(.tiptap table) {
  width: 100%;
  margin: 0 0 1em;
  border-collapse: collapse;
  table-layout: fixed;
}
.rte-content :deep(.tiptap th),
.rte-content :deep(.tiptap td) {
  position: relative;
  min-width: 60px;
  padding: 6px 8px;
  border: 1px solid var(--border-light);
  vertical-align: top;
  font-size: var(--fs-13);
  line-height: 1.6;
}
.rte-content :deep(.tiptap th) {
  background: var(--bg-muted);
  font-weight: 600;
  text-align: left;
}
.rte-content :deep(.tiptap th p),
.rte-content :deep(.tiptap td p) {
  margin: 0;
}
.rte-content :deep(.tiptap .selectedCell::after) {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--color-primary-soft);
  pointer-events: none;
}
.rte-content :deep(.tiptap .column-resize-handle) {
  display: none;
}
</style>