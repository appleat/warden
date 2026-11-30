<template>
  <div class="fb" :class="{ compact }">
    <!-- 全宽工具栏（文件管理页） -->
    <div v-if="!compact" class="toolbar">
      <el-button :icon="Back" size="default" :disabled="atRoot" @click="up">上一级</el-button>
      <div class="fb-path">
        <el-breadcrumb separator="/">
          <el-breadcrumb-item v-for="(seg, i) in crumbs" :key="i">
            <a style="cursor: pointer" @click="jump(i)">{{ seg.label }}</a>
          </el-breadcrumb-item>
        </el-breadcrumb>
      </div>
      <el-popover v-model:visible="favVisible" placement="bottom-start" :width="330" trigger="click">
        <template #reference>
          <el-button :icon="Star" :class="{ 'fav-active': currentFaved }" title="收藏夹" />
        </template>
        <FileFavorites
          :items="favorites"
          :current-faved="currentFaved"
          :busy="favBusy"
          @toggle-current="toggleCurrentFavorite"
          @open="openFavorite"
          @remove="removeFavorite"
        />
      </el-popover>
      <el-input
        v-model="keyword"
        class="fb-search"
        :prefix-icon="Search"
        placeholder="筛选名称"
        clearable
      />
      <el-button :icon="Refresh" @click="load()">刷新</el-button>
      <el-button :icon="FolderAdd" @click="openMkdir">新建文件夹</el-button>
      <el-button :icon="DocumentAdd" @click="openTouch">新建文件</el-button>
      <el-button type="primary" :icon="Upload" :loading="uploading" @click="pick">上传</el-button>
      <span class="muted fb-count">{{ countText }}</span>
    </div>

    <!-- 紧凑工具栏（终端右侧滑入面板） -->
    <template v-else>
      <div class="fb-bar">
        <el-button :icon="Back" size="small" :disabled="atRoot" title="上一级" @click="up" />
        <div class="fb-crumbs">
          <el-breadcrumb separator="/">
            <el-breadcrumb-item v-for="(seg, i) in crumbs" :key="i">
              <a style="cursor: pointer" @click="jump(i)">{{ seg.label }}</a>
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <el-button :icon="Refresh" size="small" title="刷新" @click="load()" />
        <el-popover v-model:visible="favVisible" placement="bottom-end" :width="280" trigger="click">
          <template #reference>
            <el-button :icon="Star" size="small" :class="{ 'fav-active': currentFaved }" title="收藏夹" />
          </template>
          <FileFavorites
            :items="favorites"
            :current-faved="currentFaved"
            :busy="favBusy"
            @toggle-current="toggleCurrentFavorite"
            @open="openFavorite"
            @remove="removeFavorite"
          />
        </el-popover>
      </div>
      <div class="fb-bar">
        <el-button :icon="FolderAdd" size="small" title="新建文件夹" @click="openMkdir" />
        <el-button :icon="DocumentAdd" size="small" title="新建文件" @click="openTouch" />
        <el-button :icon="Upload" size="small" type="primary" :loading="uploading" title="上传文件" @click="pick" />
        <el-input v-model="keyword" class="fb-search" size="small" :prefix-icon="Search" placeholder="筛选" clearable />
        <span class="muted fb-count">{{ countText }}</span>
      </div>
      <el-progress v-if="uploading" :percentage="uploadPct" :stroke-width="4" style="margin: 0 0 6px" />
    </template>

    <el-progress v-if="uploading && !compact" :percentage="uploadPct" :stroke-width="6" style="margin-bottom: 12px" />

    <input ref="fileInput" type="file" multiple style="display: none" @change="onFiles" />

    <div :class="compact ? 'fb-table-wrap' : 'card'" :style="compact ? undefined : 'padding: 0'">
      <el-table
        :data="filtered"
        v-loading="loading"
        :size="compact ? 'small' : 'default'"
        :height="compact ? '100%' : undefined"
        :empty-text="emptyText"
        :class="compact ? 'fb-table' : ''"
        :sort-orders="['ascending', 'descending', null]"
        @sort-change="onSortChange"
        @row-dblclick="enter"
        @row-click="onRowClick"
      >
        <el-table-column :label="'名称'" prop="name" sortable="custom" :min-width="compact ? 150 : 320">
          <template #default="{ row }">
            <div class="row" style="gap: 8px; min-width: 0">
              <el-icon :style="{ color: row.dir ? '#e6a23c' : '#8b94a7', flex: '0 0 auto' }">
                <Folder v-if="row.dir" />
                <Document v-else />
              </el-icon>
              <a v-if="row.dir" class="fb-name" style="cursor: pointer; font-weight: 500" @click="enter(row)">
                {{ row.name }}
              </a>
              <span v-else class="fb-name" style="cursor: pointer" @click="openEdit(row)">{{ row.name }}</span>
              <el-tag v-if="row.link" size="small" type="info">链接</el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="大小" prop="size" sortable="custom" :width="compact ? 78 : 110">
          <template #default="{ row }">
            <span class="muted">{{ row.dir ? '-' : fmtBytes(row.size) }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="!compact" label="权限" prop="mode" sortable="custom" width="110">
          <template #default="{ row }"><span class="mono muted">{{ row.mode }}</span></template>
        </el-table-column>
        <el-table-column v-if="!compact" label="修改时间" prop="mod_time" sortable="custom" width="170">
          <template #default="{ row }"><span class="muted">{{ fmtTime(row.mod_time) }}</span></template>
        </el-table-column>

        <el-table-column label="操作" :width="compact ? 88 : 250" :align="'right'">
          <template #default="{ row }">
            <template v-if="!compact">
              <el-button v-if="!row.dir" link type="primary" size="small" @click="download(row)">下载</el-button>
              <el-button v-if="!row.dir" link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            </template>
            <el-button
              v-if="compact && !row.dir"
              link
              type="primary"
              size="small"
              :icon="Download"
              title="下载"
              @click.stop="download(row)"
            />
            <el-dropdown trigger="click" @command="(c: string) => onCommand(c, row)" style="vertical-align: middle; margin-left: 10px;">
              <el-button link type="primary" :size="compact ? 'small' : 'small'" style="white-space: nowrap" @click.stop>{{ compact ? '···' : '更多' }}</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-if="compact && !row.dir" command="download">下载</el-dropdown-item>
                  <el-dropdown-item v-if="compact && !row.dir" command="edit">编辑</el-dropdown-item>
                  <el-dropdown-item command="rename">重命名</el-dropdown-item>
                  <el-dropdown-item command="copy">复制副本</el-dropdown-item>
                  <el-dropdown-item command="chmod">修改权限</el-dropdown-item>
                  <el-dropdown-item command="compress">压缩为 zip</el-dropdown-item>
                  <el-dropdown-item v-if="isArchive(row.name)" command="extract">解压到当前目录</el-dropdown-item>
                  <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog
      v-model="editorVisible"
      :title="'编辑 · ' + editing.name"
      class="file-editor-dialog"
      width="80%"
      top="10vh"
      append-to-body
    >
      <el-input v-model="editing.content" type="textarea" class="mono" resize="none" />
      <template #footer>
        <span class="muted" style="float: left; font-size: 11.5px; line-height: 32px">
          {{ fmtBytes(editing.size) }} · {{ editing.encodingLabel }} · 仅支持文本文件，超过 4MB 请下载编辑
        </span>
        <el-button @click="editorVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveFile">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="nameVisible" :title="nameTitle" width="420px" append-to-body>
      <el-input v-model="nameValue" placeholder="名称" @keyup.enter="submitName" />
      <template #footer>
        <el-button @click="nameVisible = false">取消</el-button>
        <el-button type="primary" @click="submitName">确定</el-button>
      </template>
    </el-dialog>

    <FilePermissionDialog
      v-model="permVisible"
      :mode="permMode"
      :busy="permBusy"
      @apply="submitPerm"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Back,
  Refresh,
  FolderAdd,
  DocumentAdd,
  Upload,
  Download,
  Folder,
  Document,
  Search,
  Star
} from '@element-plus/icons-vue'
import { api, errMsg, getHostId, getToken } from '../api'
import { activeHostId } from '../hosts'
import { fmtBytes, fmtTime } from '../utils'
import FileFavorites from './FileFavorites.vue'
import FilePermissionDialog from './FilePermissionDialog.vue'

const props = withDefaults(defineProps<{ compact?: boolean; startPath?: string; hostId?: number }>(), {
  compact: false,
  startPath: '',
  hostId: 0
})
const emit = defineEmits<{ (e: 'path-change', v: string): void }>()

// hostId>0：SSH 主机模式，带 ?id= 让后端走 SFTP；
// hostId=0：跟随顶部「纳管主机」，带 ?host= 由 HostProxy 转发到对应 Agent
// （本机则原样放行），文件列表展示的就是顶部所选主机的磁盘。
function scope(q?: Record<string, any>, b?: any) {
  if (props.hostId) {
    return {
      query: { ...(q || {}), id: props.hostId },
      // 仅在调用方显式提供 body 时才附加 id；否则 body 非空会让 api() 把 GET 误判成 POST
      body: b === undefined ? undefined : { ...b, id: props.hostId }
    }
  }
  return { query: { ...(q || {}), host: getHostId() }, body: b }
}

const path = ref('')
const root = ref('')
const parent = ref('')
const rows = ref<any[]>([])
const loading = ref(false)
const uploading = ref(false)
const uploadPct = ref(0)
const fileInput = ref<HTMLInputElement>()

// ---------- 收藏夹 ----------
// 收藏按「账号 + 主机范围」隔离：SSH 主机走 ?id=，本机/纳管主机走 ?host=，
// 后端据此拼成 "ssh:3" / "host:1" 的作用域键。
const favorites = ref<any[]>([])
const favVisible = ref(false)
const favBusy = ref(false)

function favQuery() {
  return props.hostId ? { id: props.hostId } : { host: getHostId() }
}

// Windows 路径大小写不敏感，比较收藏与当前目录时统一小写、去尾斜杠
function samePath(a: string, b: string) {
  const norm = (p: string) => normPath(p).replace(/\/+$/, '').toLowerCase()
  return norm(a) === norm(b)
}

// 路径末段作为收藏显示名；盘符根和 "/" 没有末段，直接显示路径本身
function baseName(p: string) {
  const s = normPath(p).replace(/\/+$/, '')
  if (!s) return '/'
  if (/^[a-zA-Z]:$/.test(s)) return s
  return s.split('/').pop() || s
}

const currentFaved = computed(() => favorites.value.some((f) => samePath(f.path, path.value)))

async function loadFavorites() {
  try {
    const list = await api<any[]>('/api/files/favorites', { query: favQuery() })
    favorites.value = Array.isArray(list) ? list : []
  } catch {
    // 收藏夹读不到不该影响文件浏览本身
    favorites.value = []
  }
}

async function toggleCurrentFavorite() {
  const hit = favorites.value.find((f) => samePath(f.path, path.value))
  if (hit) return removeFavorite(hit)
  favBusy.value = true
  try {
    await api('/api/files/favorites', {
      method: 'POST',
      query: favQuery(),
      body: { path: path.value, name: baseName(path.value) }
    })
    ElMessage.success('已收藏当前目录')
    await loadFavorites()
  } catch (e) {
    ElMessage.error(errMsg(e))
  } finally {
    favBusy.value = false
  }
}

async function removeFavorite(f: any) {
  try {
    await api('/api/files/favorites/' + f.id, { method: 'DELETE' })
    favorites.value = favorites.value.filter((it) => it.id !== f.id)
    ElMessage.success('已取消收藏')
  } catch (e) {
    ElMessage.error(errMsg(e))
  }
}

function openFavorite(f: any) {
  favVisible.value = false
  load(f.path)
}

// 名称筛选 + 表头排序。目录始终排在文件前面（后端默认顺序也是目录优先），
// 排序只作用在同类之间，避免点「大小」把目录混进文件堆里。
const keyword = ref('')
const sortState = reactive<{ prop: string; order: 'ascending' | 'descending' | null }>({
  prop: '',
  order: null
})

function compareRows(a: any, b: any) {
  if (a.dir !== b.dir) return a.dir ? -1 : 1
  let r = 0
  switch (sortState.prop) {
    case 'name':
      // numeric 让 file2 排在 file10 前面，中文按拼音比较
      r = String(a.name).localeCompare(String(b.name), 'zh-CN', { numeric: true, sensitivity: 'base' })
      break
    case 'size':
      r = (a.size || 0) - (b.size || 0)
      break
    case 'mod_time':
      r = (a.mod_time || 0) - (b.mod_time || 0)
      break
    case 'mode':
      r = String(a.mode || '').localeCompare(String(b.mode || ''))
      break
  }
  return sortState.order === 'descending' ? -r : r
}

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const list = kw ? rows.value.filter((r) => String(r.name).toLowerCase().includes(kw)) : rows.value.slice()
  if (sortState.prop && sortState.order) list.sort(compareRows)
  return list
})

const countText = computed(() => {
  const total = rows.value.length
  const shown = filtered.value.length
  return shown === total ? `${total} 项` : `${shown} / ${total} 项`
})

const emptyText = computed(() => (keyword.value.trim() ? '没有匹配的文件' : '空目录'))

function onSortChange({ prop, order }: { prop: string | null; order: 'ascending' | 'descending' | null }) {
  sortState.prop = order && prop ? prop : ''
  sortState.order = order
}

const editorVisible = ref(false)
const saving = ref(false)
const editing = reactive<any>({ path: '', name: '', content: '', size: 0, encoding: 'utf-8', encodingLabel: 'UTF-8' })

const nameVisible = ref(false)
const nameTitle = ref('')
const nameValue = ref('')
let nameAction: (v: string) => void = () => {}

// ---------- 修改权限 ----------
// 弹窗按当前 mode_bit 预填三位八进制，勾选矩阵与输入框双向同步
const permVisible = ref(false)
const permBusy = ref(false)
const permTarget = ref<any>(null)
const permMode = computed<string | number>(() => {
  const row = permTarget.value
  if (!row) return '644'
  if (typeof row.mode_bit === 'number') return row.mode_bit
  return row.mode || '644'
})

function openChmod(row: any) {
  permTarget.value = row
  permVisible.value = true
}

async function submitPerm(mode: string) {
  const row = permTarget.value
  if (!row) return
  permBusy.value = true
  try {
    await api('/api/files/chmod', scope(undefined, { path: row.path, mode }))
    ElMessage.success('权限已修改')
    permVisible.value = false
    load()
  } catch (e) {
    ElMessage.error(errMsg(e))
  } finally {
    permBusy.value = false
  }
}

// 统一路径分隔符，并把 Windows 的 "D:" 补成 "D:/"，避免拼出 "D:/D:" 这类非法路径
function normPath(p: string) {
  let s = (p || '').trim().replace(/\\/g, '/')
  if (/^[a-zA-Z]:$/.test(s)) s += '/'
  return s
}

// 无法从后端拿到 parent 时的兜底计算：/a/b -> /a，D:/a -> D:/，/a -> /
function parentOf(p: string) {
  const s = normPath(p).replace(/\/+$/, '')
  if (!s) return ''
  if (/^[a-zA-Z]:$/.test(s)) return s + '/'
  const i = s.lastIndexOf('/')
  if (i < 0) return ''
  const head = s.slice(0, i)
  return /^[a-zA-Z]:$/.test(head) ? head + '/' : head || '/'
}

const atRoot = computed(() => {
  const cur = normPath(path.value)
  const rt = normPath(root.value)
  if (!cur) return true
  return !!rt && cur.replace(/\/+$/, '') === rt.replace(/\/+$/, '')
})

const crumbs = computed(() => {
  const p = normPath(path.value)
  const out: any[] = []
  const drive = /^([a-zA-Z]:)\//.exec(p)
  const unixRoot = !drive && p.startsWith('/')
  let acc = ''
  if (drive) {
    acc = drive[1]
    out.push({ label: drive[1], path: drive[1] + '/' })
  } else if (unixRoot) {
    out.push({ label: '根目录', path: '/' })
  }
  const rest = drive ? p.slice(2) : p
  for (const seg of rest.split('/').filter(Boolean)) {
    if (drive) acc = `${acc}/${seg}`
    else if (unixRoot) acc = `${acc}/${seg}`
    else acc = acc ? `${acc}/${seg}` : seg
    out.push({ label: seg, path: acc })
  }
  return out
})

async function load(p?: string) {
  loading.value = true
  try {
    const d = await api<any>('/api/files', scope({ path: p ?? path.value }))
    // 换目录时清掉筛选词，否则进了新目录却什么都看不到；刷新同一目录则保留
    if (normPath(d.path) !== normPath(path.value)) keyword.value = ''
    path.value = d.path
    root.value = d.root || ''
    parent.value = d.parent || ''
    rows.value = d.items || []
    emit('path-change', d.path)
  } catch (e) {
    ElMessage.error(errMsg(e))
  } finally {
    loading.value = false
  }
}

function enter(row: any) {
  if (row.dir) load(row.path)
}

// 紧凑面板里单击目录即进入，避免小尺寸下还要双击
function onRowClick(row: any) {
  if (props.compact && row.dir) load(row.path)
}

function up() {
  if (atRoot.value) return
  const target = parent.value || parentOf(path.value) || root.value
  load(target)
}

function jump(i: number) {
  const c = crumbs.value[i]
  if (!c) return
  load(c.path)
}

function isArchive(name: string) {
  return /\.(zip|tar|tar\.gz|tgz)$/i.test(name)
}

async function download(row: any) {
  // SSH 主机带 id=（SFTP），否则带 host= 跟随顶部所选主机
  const hq = props.hostId ? `id=${props.hostId}` : `host=${getHostId()}`
  const url = `/api/files/download?${hq}&path=${encodeURIComponent(row.path)}&token=${getToken()}`
  const a = document.createElement('a')
  a.href = url
  a.download = row.name
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function pick() {
  fileInput.value?.click()
}

async function onFiles(e: Event) {
  const files = (e.target as HTMLInputElement).files
  if (!files || !files.length) return
  const fd = new FormData()
  for (const f of Array.from(files)) fd.append('file', f, f.name)

  uploading.value = true
  uploadPct.value = 0
  await new Promise<void>((resolve) => {
    const xhr = new XMLHttpRequest()
    const hq = props.hostId ? `id=${props.hostId}` : `host=${getHostId()}`
    xhr.open('POST', `/api/files/upload?${hq}&path=${encodeURIComponent(path.value)}`)
    xhr.setRequestHeader('Authorization', `Bearer ${getToken()}`)
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) uploadPct.value = Math.round((ev.loaded / ev.total) * 100)
    }
    xhr.onload = () => {
      try {
        const j = JSON.parse(xhr.responseText)
        if (j.code === 0) ElMessage.success(`已上传 ${j.data.items.length} 个文件`)
        else ElMessage.error(j.msg || '上传失败')
      } catch {
        ElMessage.error('上传失败')
      }
      resolve()
    }
    xhr.onerror = () => {
      ElMessage.error('上传失败')
      resolve()
    }
    xhr.send(fd)
  })
  uploading.value = false
  if (fileInput.value) fileInput.value.value = ''
  load()
}

function openMkdir() {
  nameTitle.value = '新建文件夹'
  nameValue.value = ''
  nameAction = async (v: string) => {
    await api('/api/files/mkdir', scope(undefined, { path: path.value, name: v }))
    ElMessage.success('已创建')
    load()
  }
  nameVisible.value = true
}

function openTouch() {
  nameTitle.value = '新建文件'
  nameValue.value = ''
  nameAction = async (v: string) => {
    await api('/api/files/touch', scope(undefined, { path: path.value, name: v }))
    ElMessage.success('已创建')
    load()
  }
  nameVisible.value = true
}

async function submitName() {
  if (!nameValue.value.trim()) return
  try {
    await nameAction(nameValue.value.trim())
    nameVisible.value = false
  } catch (e) {
    ElMessage.error(errMsg(e))
  }
}

async function openEdit(row: any) {
  try {
    const d = await api<any>('/api/files/content', scope({ path: row.path }))
    editing.path = row.path
    editing.name = row.name
    editing.content = d.content
    editing.size = d.size
    editing.encoding = d.encoding || 'utf-8'
    editing.encodingLabel = d.encodingLabel || 'UTF-8'
    editorVisible.value = true
  } catch (e) {
    ElMessage.error(errMsg(e))
  }
}

async function saveFile() {
  saving.value = true
  try {
    await api('/api/files/content', {
      method: 'PUT',
      ...scope(undefined, { path: editing.path, content: editing.content, encoding: editing.encoding }),
    })
    ElMessage.success('已保存')
    editorVisible.value = false
    load()
  } catch (e) {
    ElMessage.error(errMsg(e))
  } finally {
    saving.value = false
  }
}

async function onCommand(cmd: string, row: any) {
  try {
    if (cmd === 'download') return download(row)
    if (cmd === 'edit') return openEdit(row)
    if (cmd === 'rename') {
      nameTitle.value = '重命名为'
      nameValue.value = row.name
      nameAction = async (v: string) => {
        await api('/api/files/rename', scope(undefined, { from: row.path, to: v }))
        load()
      }
      nameVisible.value = true
      return
    }
    if (cmd === 'copy') {
      nameTitle.value = '复制为（留空自动命名）'
      nameValue.value = row.name + '.copy'
      nameAction = async (v: string) => {
        await api('/api/files/copy', scope(undefined, { from: row.path, to: v }))
        load()
      }
      nameVisible.value = true
      return
    }
    if (cmd === 'chmod') {
      openChmod(row)
      return
    }
    if (cmd === 'compress') {
      const r = await api<any>('/api/files/compress', scope(undefined, { path: row.path, format: 'zip' }))
      ElMessage.success('已压缩：' + r.path.split('/').pop())
      load()
      return
    }
    if (cmd === 'extract') {
      await api('/api/files/extract', scope(undefined, { path: row.path, dest: path.value }))
      ElMessage.success('已解压')
      load()
      return
    }
    if (cmd === 'delete') {
      await ElMessageBox.confirm(`确定删除「${row.name}」吗？目录将被递归删除。`, '删除', {
        type: 'warning',
        confirmButtonClass: 'el-button--danger'
      })
      // 必须带上主机参数：漏掉 host 会打到控制端本机磁盘，
      // 而 os.RemoveAll 对不存在的路径不报错，表现为「提示已删除但文件还在」
      await api('/api/files', { method: 'DELETE', query: scope({ path: row.path }).query })
      ElMessage.success('已删除')
      load()
    }
  } catch (e: any) {
    if (e === 'cancel' || e === 'close') return
    ElMessage.error(errMsg(e))
  }
}

onMounted(() => {
  load(props.startPath || '')
  loadFavorites()
})

// 顶部切换主机后，面板里的目录必须跟着换一台机器，否则会对着旧主机操作
watch(activeHostId, () => {
  load('')
  loadFavorites()
})
// 远程/本机切换或换一台 SSH 主机时，文件面板重置到对应机器的根目录
watch(
  () => props.hostId,
  () => {
    load('')
    loadFavorites()
  }
)

defineExpose({ reload: () => load(), currentPath: () => path.value })
</script>

<style scoped>
.fb {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.fb.compact {
  height: 100%;
}
.fb-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  min-width: 0;
}
.fb-bar :deep(.el-button + .el-button) {
  margin-left: 0;
}
.fb-crumbs {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: flex-end;
  overflow: hidden;
  white-space: nowrap;
  font-size: 12.5px;
  padding: 0 2px;
}
.fb-crumbs :deep(.el-breadcrumb) {
  flex: 0 0 auto;
  font-size: 12.5px;
  white-space: nowrap;
}
.fb-count {
  font-size: 11.5px;
  white-space: nowrap;
}
/* 当前目录已在收藏夹里：星标按钮换成柔和的橙色，避免橙色实心按钮过于抢眼 */
.fav-active {
  color: #d48806;
  border-color: #f0d3a0;
  background: #fdf6ec;
}
/* 路径条：过长时从左侧截断，始终能看到当前目录名 */
.fb-path {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: flex-end;
  overflow: hidden;
}
.fb-path :deep(.el-breadcrumb) {
  flex: 0 0 auto;
  white-space: nowrap;
}
.fb-search {
  width: 200px;
  flex: 0 0 200px;
}
/* 紧凑面板空间有限：搜索框吃掉剩余宽度 */
.fb.compact .fb-search {
  width: auto;
  flex: 1 1 auto;
  min-width: 60px;
}
.fb-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.fb-table {
  font-size: 12.5px;
}
.fb-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
::deep(.el-textarea__inner) {
  font-family: 'SFMono-Regular', Consolas, Menlo, monospace;
  font-size: 12.5px;
  line-height: 1.7;
}
</style>

<style>
/* 编辑弹窗是 append-to-body 的，DOM 挂在 body 下，scoped 选择器匹配不到，只能放全局块；
   类名足够特殊，不会波及其它对话框。
   完整「文件管理」页和终端右侧的紧凑文件面板共用这一套尺寸：宽 80vw、高 80vh，
   top 10vh 让它上下留白一致。 */
.file-editor-dialog {
  height: 80vh;
  display: flex;
  flex-direction: column;
  /* el-dialog 默认 margin: 10vh auto 50px，底部 50px 会把弹窗顶出视口 */
  margin-bottom: 0;
}
.file-editor-dialog .el-dialog__body {
  flex: 1;
  min-height: 0;
  display: flex;
  padding-top: 10px;
  padding-bottom: 4px;
}
/* 让 textarea 撑满 body，而不是靠 rows 决定高度 */
.file-editor-dialog .el-textarea {
  display: block;
  flex: 1;
  min-height: 0;
}
.file-editor-dialog .el-textarea__inner {
  height: 100%;
  resize: none;
  font-family: 'SFMono-Regular', Consolas, Menlo, monospace;
  font-size: 12.5px;
  line-height: 1.7;
}
</style>
