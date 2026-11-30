// 必须早于 createRouter：Edge 最小化弹回的补丁，详见 compat.ts
import './compat'
import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from './api'

// meta.cache：keep-alive 匹配用的组件名，等于页面文件名。
// 多标签页靠它决定缓存谁、关闭标签时销毁谁，新增页面必须补上，否则标签关掉后实例不释放。
// meta.pinned：可选，为 true 的标签不可关闭（现在所有标签都可关，暂无页面使用）。
// meta.tabKey：多个路由想共用一个标签时给同一个值（系统 SSH / 终端是同一个组件，内部自带子页签）。
// 没有 meta.cache 的路由（登录页、欢迎页）不产生标签。
const routes = [
  { path: '/login', component: () => import('./views/Login.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('./layouts/MainLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'welcome',
        component: () => import('./views/Welcome.vue'),
        meta: { title: '欢迎使用', desc: '所有标签页都已关闭' }
      },
      {
        path: 'dashboard',
        component: () => import('./views/Dashboard.vue'),
        meta: { title: '数据看板', desc: '主机资源实时概览', cache: 'Dashboard' }
      },
      {
        path: 'hosts',
        component: () => import('./views/Hosts.vue'),
        meta: { title: '主机管理', desc: '纳管多台服务器，切换管理视角', cache: 'Hosts' }
      },
      {
        path: 'containers',
        component: () => import('./views/Containers.vue'),
        meta: { title: '容器管理', desc: 'Docker 容器启停、日志与终端', cache: 'Containers' }
      },
      {
        path: 'nacos',
        component: () => import('./views/Nacos.vue'),
        meta: { title: 'Nacos 服务', desc: '服务注册发现与配置中心管理', cache: 'Nacos' }
      },
      {
        path: 'redis',
        component: () => import('./views/Redis.vue'),
        meta: { title: 'Redis 服务', desc: '键浏览、运行指标与命令执行', cache: 'Redis' }
      },
      {
        path: 'mysql',
        component: () => import('./views/MySQL.vue'),
        meta: { title: 'MySQL 服务', desc: '库表浏览、SQL 查询与会话管理', cache: 'MySQL' }
      },
      {
        path: 'files',
        component: () => import('./views/Files.vue'),
        meta: { title: '文件管理', desc: '浏览、上传、下载与在线编辑', cache: 'Files' }
      },
      {
        path: 'system',
        redirect: '/system/firewall'
      },
      {
        path: 'system/processes',
        component: () => import('./views/Processes.vue'),
        meta: { title: '进程管理', desc: '实时进程列表、资源排序与结束进程', cache: 'Processes' }
      },
      {
        path: 'system/firewall',
        component: () => import('./views/Firewall.vue'),
        meta: { title: '防火墙管理', desc: 'ufw/firewalld 规则与端口', cache: 'Firewall' }
      },
      {
        path: 'system/ssh',
        component: () => import('./views/System.vue'),
        meta: {
          title: 'SSH 主机',
          desc: '远程主机凭据与连接测试',
          cache: 'System',
          tabKey: '/system/console'
        }
      },
      {
        path: 'system/terminal',
        component: () => import('./views/System.vue'),
        meta: {
          title: '终端管理',
          desc: '本机终端（PowerShell / CMD / Shell）与远程 SSH 会话',
          cache: 'System',
          tabKey: '/system/console'
        }
      },
      {
        path: 'monitor',
        component: () => import('./views/Monitor.vue'),
        meta: { title: '网站监控', desc: '站点可用性、响应时间与告警', cache: 'Monitor' }
      },
      {
        path: 'audit',
        component: () => import('./views/Audit.vue'),
        meta: { title: '审计日志', desc: '所有写操作留痕', cache: 'Audit' }
      },
      {
        path: 'settings',
        component: () => import('./views/Settings.vue'),
        meta: { title: '设置', desc: '账号安全与告警通知', cache: 'Settings' }
      }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const token = getToken()
  if (!to.meta.public && !token) return '/login'
  if (to.path === '/login' && token) return '/dashboard'
  return true
})

export default router
