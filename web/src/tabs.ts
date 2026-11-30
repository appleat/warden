// 多标签页的状态：哪些页面被打开、当前激活哪一个。
// 只负责数据与持久化，打开/关闭的跳转逻辑放在 MainLayout 里（需要 router）。

import { ref, watch } from 'vue'

export interface TabItem {
  /** 标签唯一键：默认取路由 path，多个路由想合并成一个标签时用 meta.tabKey */
  key: string
  /** 该标签当前对应的路由 path（共享标签会随路由变化） */
  path: string
  /** 标签上显示的文字，跟随路由 meta.title */
  title: string
  /** keep-alive 用的组件名，等于页面文件名 */
  cache: string
  /** 能否关闭；现在所有标签都可关闭，关光后落在欢迎页 */
  closable: boolean
}

const STORAGE_KEY = 'warden_tabs_v1'

/** 首次访问（localStorage 里没记录）时默认打开的标签 */
const HOME: TabItem = {
  key: '/dashboard',
  path: '/dashboard',
  title: '数据看板',
  cache: 'Dashboard',
  closable: true
}

function read(): TabItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    // 没有记录 → 首次访问，默认打开看板
    if (raw === null) return [{ ...HOME }]
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return [{ ...HOME }]
    // 老版本里数据看板是 pinned（closable:false），现在所有标签都可关闭，
    // 读回来时统一归一化，否则升级后那个标签还是没有关闭按钮
    const list = arr
      .filter((t: any) => t && typeof t.key === 'string' && typeof t.path === 'string')
      .map((t: TabItem) => ({ ...t, closable: true })) as TabItem[]
    // 空数组是「用户把标签全关了」的正常状态，要保留，交给欢迎页；
    // 只有原本有数据却被过滤干净时才当作脏数据重置
    if (list.length) return list
    return arr.length ? [{ ...HOME }] : []
  } catch {
    return [{ ...HOME }]
  }
}

export const tabs = ref<TabItem[]>(read())
export const activeKey = ref('')

watch(
  tabs,
  (list) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
    } catch {}
  },
  { deep: true }
)

/** 退出登录时清空，避免下次登录看到上一个人的页面 */
export function resetTabs() {
  tabs.value = [{ ...HOME }]
  activeKey.value = ''
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {}
}
