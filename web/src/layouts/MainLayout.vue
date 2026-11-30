<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="brand">
        <img class="brand-mark" :src="logoMark" alt="Warden" />
        <div>
          <div class="brand-text">Warden</div>
          <div class="brand-sub">Linux 服务器管理</div>
        </div>
      </div>

      <nav class="nav">
        <template v-for="group in navGroups" :key="group.title">
          <div class="nav-group">{{ group.title }}</div>
          <template v-for="item in group.items" :key="item.name">
            <!-- 有二级菜单的条目 -->
            <template v-if="item.children">
              <div
                class="nav-item nav-parent"
                :class="{ active: isGroupActive(item), collapsed: isCollapsed(item) }"
                @click="toggleGroup(item)"
              >
                <el-icon><component :is="item.icon" /></el-icon>
                <span>{{ item.name }}</span>
                <el-icon class="nav-arrow">
                  <ArrowRight v-if="isCollapsed(item)" />
                  <ArrowDown v-else />
                </el-icon>
              </div>
              <div v-show="!isCollapsed(item)" class="nav-sub">
                <div
                  v-for="child in item.children"
                  :key="child.path"
                  class="nav-item nav-sub-item"
                  :class="{ active: route.path === child.path }"
                  @click="go(child.path)"
                >
                  <span class="nav-sub-dot"></span>
                  <span>{{ child.name }}</span>
                </div>
              </div>
            </template>

            <div
              v-else
              class="nav-item"
              :class="{ active: route.path === item.path }"
              @click="go(item.path)"
            >
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ item.name }}</span>
              <span v-if="item.path === '/hosts' && remoteHosts.length" class="nav-badge">
                {{ onlineCount }}/{{ hostList.length }}
              </span>
            </div>
          </template>
        </template>
      </nav>

      <div class="sidebar-foot">
        <span>v{{ version }}</span>
        <span>{{ activeHost?.name || '' }}</span>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div>
          <div class="page-title">{{ route.meta.title || '控制台' }}</div>
          <div class="page-desc">{{ route.meta.desc || '' }}</div>
        </div>
        <div class="topbar-right">
          <el-select
            v-model="activeHostId"
            class="host-select"
            placeholder="选择主机"
            @change="onHostChange"
          >
            <template #prefix>
              <span class="host-dot" :class="activeHost?.online ? 'on' : 'off'"></span>
            </template>
            <el-option v-for="h in hostList" :key="h.id" :label="h.name" :value="h.id">
              <div class="host-opt">
                <span class="host-dot" :class="h.online ? 'on' : 'off'"></span>
                <span class="host-name">{{ h.name }}</span>
                <span class="host-tag">
                  {{ h.kind === 'local' ? '本机' : h.online ? h.latency_ms + ' ms' : '离线' }}
                </span>
              </div>
            </el-option>
          </el-select>
          <el-tooltip content="管理主机" placement="bottom">
            <el-button circle size="small" :icon="Connection" @click="go('/hosts')" />
          </el-tooltip>
          <el-tooltip content="刷新当前页" placement="bottom">
            <el-button circle size="small" :icon="Refresh" @click="refresh" />
          </el-tooltip>
          <el-dropdown trigger="click" @command="onCommand">
            <div class="row" style="cursor: pointer">
              <el-avatar :size="26" style="background: var(--brand); font-size: 12px">
                {{ (user?.username || 'U').slice(0, 1).toUpperCase() }}
              </el-avatar>
              <span style="font-size: 13px">{{ user?.username || '未登录' }}</span>
              <el-tag size="small" effect="plain" style="margin-left: 2px">{{ roleLabel }}</el-tag>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="settings">账号设置</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <div class="tabs-bar">
        <div ref="tabsScroll" class="tabs-scroll">
          <span v-if="!tabs.length" class="tabs-empty">未打开任何页面</span>
          <div
            v-for="t in tabs"
            :key="t.key"
            class="tab"
            :class="{ active: t.key === activeKey, pinned: !t.closable }"
            :title="t.title"
            @click="activate(t)"
            @auxclick="onAuxClick($event, t)"
          >
            <span class="tab-title">{{ t.title }}</span>
            <el-icon v-if="t.closable" class="tab-x" @click.stop="closeTab(t)">
              <Close />
            </el-icon>
          </div>
        </div>
        <el-dropdown v-if="tabs.length" trigger="click" @command="onTabCommand">
          <div class="tabs-more" title="标签页操作">
            <el-icon><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="refresh">刷新当前</el-dropdown-item>
              <el-dropdown-item command="others">关闭其他</el-dropdown-item>
              <el-dropdown-item command="all" divided>关闭全部</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>

      <main class="content">
        <div v-if="offlineHint" class="offline-bar">
          <el-icon><WarningFilled /></el-icon>
          <span>{{ offlineHint }}</span>
          <el-button link type="primary" size="small" @click="reloadHosts">重新探测</el-button>
        </div>
        <router-view v-slot="{ Component }">
          <keep-alive :include="cached" :max="16">
            <component :is="Component" :key="viewKey" />
          </keep-alive>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Odometer,
  Box,
  Monitor,
  Setting,
  Aim,
  Document,
  Refresh,
  Connection,
  WarningFilled,
  ArrowDown,
  ArrowRight,
  Close
} from '@element-plus/icons-vue'
import { api, setToken } from '../api'
import logoMark from '../assets/logo/warden-mark.svg'
import { activeHost, activeHostId, hostList, loadHosts, onlineCount, remoteHosts, switchHost } from '../hosts'
import { activeKey, resetTabs, tabs, type TabItem } from '../tabs'

const route = useRoute()
const router = useRouter()

interface NavItem {
  name: string
  path?: string
  icon?: any
  children?: NavItem[]
}

// Element Plus 图标库里没有 Database（只有 Coin / Collection / Notebook 这些近似项），
// 而「数据库」这个一级菜单需要一眼能认出来的圆柱造型，所以手写一个：
// 尺寸跟 el-icon 对齐（1em、currentColor），描边加粗以贴近其它实心图标的视觉重量。
const Database = defineComponent({
  name: 'DatabaseIcon',
  setup() {
    return () =>
      h(
        'svg',
        {
          viewBox: '0 0 1024 1024',
          xmlns: 'http://www.w3.org/2000/svg',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': 80,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        },
        [
          // 顶面
          h('ellipse', { cx: 512, cy: 248, rx: 400, ry: 110 }),
          // 圆柱侧壁 + 底
          h('path', { d: 'M112 248v520c0 61 179 110 400 110s400-49 400-110V248' }),
          // 中间一层分隔弧（层数多了在 16px 下会糊成一片，只保留一条）
          h('path', { d: 'M112 520c0 61 179 110 400 110s400-49 400-110' })
        ]
      )
  }
})

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: '概览',
    items: [{ name: '数据看板', path: '/dashboard', icon: Odometer }]
  },
  {
    title: '运维',
    items: [
      { name: '主机管理', path: '/hosts', icon: Connection },
      {
        name: '服务',
        icon: Box,
        children: [
          { name: '容器管理', path: '/containers' },
          { name: 'Nacos 服务', path: '/nacos' },
        ]
      },
      {
        name: '数据库',
        icon: Database,
        children: [
          { name: 'Redis', path: '/redis' },
          { name: 'MySQL', path: '/mysql' }
        ]
      },
      {
        name: '系统',
        icon: Monitor,
        children: [
          { name: '文件管理', path: '/files' },
          { name: '进程管理', path: '/system/processes' },
          { name: '防火墙管理', path: '/system/firewall' },
          { name: '终端管理', path: '/system/terminal' }
        ]
      }
    ]
  },
  {
    title: '监控',
    items: [
      { name: '网站监控', path: '/monitor', icon: Aim },
      { name: '审计日志', path: '/audit', icon: Document }
    ]
  },
  {
    title: '系统',
    items: [{ name: '设置', path: '/settings', icon: Setting }]
  }
]

// 二级菜单折叠状态：默认展开，点击父级切换
const collapsed = ref<Record<string, boolean>>({})

function isCollapsed(item: NavItem) {
  return collapsed.value[item.name] === true
}

function toggleGroup(item: NavItem) {
  collapsed.value[item.name] = !isCollapsed(item)
}

function isGroupActive(item: NavItem) {
  return (item.children || []).some((c) => c.path === route.path)
}

const user = ref<any>(null)
const version = ref('1.7.0')

// ---------- 多标签页 ----------
const tabsScroll = ref<HTMLElement>()
// keep-alive 的 include：只有列在这里的页面组件会被缓存，关掉标签就从这里摘除、实例随之销毁
const cached = ref<string[]>(Array.from(new Set(tabs.value.map((t) => t.cache).filter(Boolean))))
// 刷新用：变更计数让 viewKey 变化，强制当前标签重建
const refreshTick = ref<Record<string, number>>({})

const currentTabKey = computed(() => ((route.meta as any).tabKey as string) || route.path)
// 主机切换时 key 变化，所有页面按新主机重建；旧实例交给 keep-alive 的 max 淘汰
const viewKey = computed(() => {
  const n = refreshTick.value[currentTabKey.value] || 0
  return `${currentTabKey.value}@${activeHostId.value}${n ? '#' + n : ''}`
})

function syncCache(list: TabItem[]) {
  cached.value = Array.from(new Set(list.map((t) => t.cache).filter(Boolean)))
}

function addCache(name?: string) {
  if (!name || cached.value.includes(name)) return
  cached.value = [...cached.value, name]
}

async function scrollToActiveTab() {
  await nextTick()
  tabsScroll.value
    ?.querySelector<HTMLElement>('.tab.active')
    ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
}

// 路由变化 → 打开新标签或激活已有标签（浏览器前进后退也走这里）
watch(
  () => route.fullPath,
  () => {
    const meta = route.meta as any
    if (meta.public) return
    // 没有 meta.cache 的路由不产生标签（欢迎页）。此时若还有标签打开着
    // （手输地址进来的情况），退回第一个标签，不让「有标签但没激活项」的状态存在
    if (!meta.cache) {
      if (tabs.value.length) {
        nextTick(() => {
          if (!(route.meta as any).cache) router.replace(tabs.value[0].path)
        })
      } else {
        activeKey.value = ''
      }
      return
    }
    const key = (meta.tabKey as string) || route.path
    const exist = tabs.value.find((t) => t.key === key)
    if (exist) {
      exist.path = route.fullPath
      exist.title = meta.title || exist.title
      exist.cache = meta.cache
    } else {
      tabs.value.push({
        key,
        path: route.fullPath,
        title: meta.title || '未命名',
        cache: meta.cache,
        closable: meta.pinned !== true
      })
    }
    activeKey.value = key
    addCache(meta.cache)
    scrollToActiveTab()
  },
  { immediate: true }
)

function activate(t: TabItem) {
  activeKey.value = t.key
  if (route.fullPath !== t.path) router.push(t.path)
}

// 中键关闭，和浏览器标签页的习惯一致
function onAuxClick(e: MouseEvent, t: TabItem) {
  if (e.button !== 1) return
  e.preventDefault()
  closeTab(t)
}

async function closeTab(t: TabItem) {
  if (!t.closable) return
  const i = tabs.value.findIndex((x) => x.key === t.key)
  if (i < 0) return
  const isActive = activeKey.value === t.key
  tabs.value.splice(i, 1)
  if (isActive) {
    const next = tabs.value[i] || tabs.value[i - 1]
    activeKey.value = next ? next.key : ''
    // 最后一个标签也关掉时落在欢迎页，而不是硬跳回看板
    await router.push(next ? next.path : '/welcome')
  }
  // 没有别的标签复用这个组件了，才把实例从 keep-alive 里摘掉
  if (!tabs.value.some((x) => x.cache === t.cache)) {
    cached.value = cached.value.filter((n) => n !== t.cache)
  }
}

function closeOthers() {
  tabs.value = tabs.value.filter((t) => t.key === activeKey.value)
  syncCache(tabs.value)
}

async function closeAll() {
  const had = tabs.value.length > 0
  tabs.value = []
  syncCache(tabs.value)
  activeKey.value = ''
  if (had) await router.push('/welcome')
}

function onTabCommand(cmd: string) {
  if (cmd === 'refresh') refresh()
  else if (cmd === 'others') closeOthers()
  else if (cmd === 'all') closeAll()
}

const roleLabel = computed(() => {
  const map: Record<string, string> = { admin: '管理员', operator: '运维', viewer: '只读' }
  return map[user.value?.role] || '只读'
})

const offlineHint = computed(() => {
  const h = activeHost.value
  if (!h || h.kind === 'local' || h.online) return ''
  return `主机【${h.name}】当前离线${h.error ? '：' + h.error : ''}，页面数据可能无法加载`
})

function go(p?: string) {
  if (p && route.path !== p) router.push(p)
}

function refresh() {
  if (route.path === '/welcome') {
    ElMessage.info('当前没有打开的页面')
    return
  }
  const key = currentTabKey.value
  refreshTick.value = { ...refreshTick.value, [key]: (refreshTick.value[key] || 0) + 1 }
  ElMessage.success('已刷新当前页面')
}

async function reloadHosts() {
  await loadHosts()
  if (activeHost.value?.online) ElMessage.success('主机已恢复连接')
  else ElMessage.warning('主机仍不可达')
}

async function onHostChange(id: number) {
  switchHost(id)
  // 所有页面的数据都来自当前主机，先把旧主机的缓存实例清掉，
  // 避免切回某个标签时还看到上一台机器的内容
  const names = cached.value.slice()
  cached.value = []
  await nextTick()
  cached.value = names
  const h = hostList.value.find((x) => x.id === id)
  if (h && h.kind !== 'local' && !h.online) {
    ElMessage.warning(`已切换到【${h.name}】，但该主机当前离线`)
  } else if (h) {
    ElMessage.success(`已切换到【${h.name}】`)
  }
}

async function onCommand(cmd: string) {
  if (cmd === 'settings') return router.push('/settings')
  if (cmd === 'logout') {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', { type: 'warning' }).catch(() => null)
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {}
    setToken('')
    resetTabs()
    ElMessage.success('已退出')
    router.push('/login')
  }
}

let hostTimer: any = null

onMounted(async () => {
  try {
    user.value = await api('/api/auth/me')
    const info = await api('/api/system/info')
    version.value = info.version || '1.7.0'
  } catch {}
  await loadHosts()
  // 定期刷新主机状态，让顶栏指示灯保持真实
  hostTimer = setInterval(loadHosts, 30000)
})

onBeforeUnmount(() => {
  if (hostTimer) clearInterval(hostTimer)
})
</script>

<style scoped>
.nav-parent .nav-arrow {
  margin-left: auto;
  font-size: 11px;
  opacity: 0.55;
  transition: transform 0.15s;
}
/* 父级只做文字高亮，避免和子项的高亮块抢视觉重心 */
.nav-parent.active {
  background: transparent;
  box-shadow: none;
  color: #fff;
}
.nav-parent.active:hover {
  background: rgba(255, 255, 255, 0.06);
}
.nav-sub {
  padding-left: 4px;
  margin-bottom: 2px;
}
.nav-sub-item {
  padding: 7px 12px 7px 30px;
  font-size: 12.5px;
  color: #a3aec6;
}
.nav-sub-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #55627c;
  flex: none;
  transition: background 0.15s;
}
.nav-sub-item.active .nav-sub-dot {
  background: #fff;
  box-shadow: 0 0 0 3px rgba(59, 99, 232, 0.35);
}
.host-select {
  width: 186px;
}
.host-select :deep(.el-select__wrapper) {
  box-shadow: 0 0 0 1px #e5e8f0 inset;
  border-radius: 8px;
}
.host-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #c3c8d4;
  margin-right: 5px;
  flex: none;
}
.host-dot.on {
  background: #25b26a;
  box-shadow: 0 0 0 3px rgba(37, 178, 106, 0.14);
}
.host-dot.off {
  background: #e05b5b;
  box-shadow: 0 0 0 3px rgba(224, 91, 91, 0.14);
}
.host-opt {
  display: flex;
  align-items: center;
  gap: 2px;
}
.host-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.host-tag {
  font-size: 11px;
  color: var(--ink-3);
  margin-left: 8px;
}
.nav-badge {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--ink-3);
  background: #f0f2f7;
  border-radius: 6px;
  padding: 1px 5px;
}
.offline-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff6e8;
  border: 1px solid #f6dfb8;
  color: #8a5a12;
  border-radius: 9px;
  padding: 9px 13px;
  font-size: 12.5px;
  margin-bottom: 14px;
}
/* ---------- 多标签栏 ---------- */
.tabs-bar {
  flex: 0 0 40px;
  height: 40px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px 0 12px;
  background: #fff;
  border-bottom: 1px solid var(--line);
  user-select: none;
}
.tabs-scroll {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 100%;
  padding: 6px 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.tabs-scroll::-webkit-scrollbar {
  display: none;
}
.tabs-empty {
  font-size: 12px;
  color: var(--ink-3);
  padding-left: 2px;
  user-select: none;
}
.tab {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: none;
  height: 28px;
  padding: 0 6px 0 11px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: #f4f6fa;
  color: var(--ink-2);
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.tab:hover {
  background: #eaeef7;
  color: var(--ink);
}
.tab.active {
  background: var(--brand-weak);
  border-color: #cdd8fa;
  color: var(--brand);
  font-weight: 500;
}
.tab.pinned {
  padding-right: 11px;
}
.tab-x {
  font-size: 12px;
  padding: 1px;
  border-radius: 4px;
  opacity: 0.45;
  transition: opacity 0.15s, background 0.15s;
}
.tab-x:hover {
  opacity: 1;
  background: rgba(59, 99, 232, 0.14);
}
.tabs-more {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  color: var(--ink-3);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.tabs-more:hover {
  background: #f0f2f7;
  color: var(--ink);
}
</style>
