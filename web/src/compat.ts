// Edge 兼容补丁：页面开着时浏览器窗口无法最小化，最小化后会自己弹回前台。
//
// 触发链：
//   窗口最小化 → visibilitychange(hidden)
//   → vue-router 为保存滚动位置调用 history.replaceState
//   → 新版 Edge(147+) 把这个调用误判成「页面被激活」，把最小化的窗口还原
// Chrome 没有这个行为，所以只在 Edge 下拦截。
//
// 只拦「页面隐藏 + state 里带 scroll」这一种调用，其余 replaceState 原样放行。
// 滚动位置属于易失的缓存数据，跳过保存没有业务副作用。

const isEdge = /Edg\//.test(navigator.userAgent)

if (isEdge) {
  const rawReplaceState = history.replaceState.bind(history)
  history.replaceState = function (
    state: unknown,
    unused: string,
    url?: string | URL | null
  ) {
    const s = (state || {}) as Record<string, unknown>
    // 只认「确实在写滚动位置」的调用：scroll 是 { left, top } 对象。
    // 初始 state 里 scroll 是 null，那种调用照常放行。
    const savingScroll =
      document.visibilityState === 'hidden' &&
      typeof s === 'object' &&
      !!s.scroll &&
      typeof s.scroll === 'object'
    if (savingScroll) return
    return rawReplaceState(state as any, unused, url)
  }
}
