<template>
  <div class="welcome">
    <div class="welcome-card">
      <img class="welcome-mark" :src="logoMark" alt="Warden" />
      <div class="welcome-title">欢迎使用 Warden</div>
      <div class="welcome-sub">
      </div>

      <div class="welcome-grid">
        <button v-for="e in entries" :key="e.path" class="entry" @click="open(e.path)">
          <el-icon class="entry-icon"><component :is="e.icon" /></el-icon>
          <span class="entry-body">
            <span class="entry-name">{{ e.name }}</span>
            <span class="entry-desc">{{ e.desc }}</span>
          </span>
        </button>
      </div>

      <div class="welcome-foot">
        当前主机：{{ activeHost?.name || '本机' }}
        <span v-if="activeHost && activeHost.kind !== 'local'">
          （{{ activeHost.online ? '在线' : '离线' }}）
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Odometer, Box, Coin, Document, Monitor, Aim, Setting } from '@element-plus/icons-vue'
import logoMark from '../assets/logo/warden-mark.svg'
import { activeHost } from '../hosts'

const router = useRouter()

// 只放常用入口，避免变成第二个侧边栏；图标与侧边栏保持一致的说法
const entries = [
  { name: '数据看板', desc: '主机资源实时概览', path: '/dashboard', icon: Odometer },
  { name: '容器管理', desc: '容器、镜像与网络', path: '/containers', icon: Box },
  { name: 'MySQL 服务', desc: '库表浏览与 SQL 查询', path: '/mysql', icon: Coin },
  { name: 'Redis 服务', desc: '键浏览与命令执行', path: '/redis', icon: Coin },
  { name: '文件管理', desc: '上传、下载与在线编辑', path: '/files', icon: Document },
  { name: '终端管理', desc: '本机与远程 SSH 会话', path: '/system/terminal', icon: Monitor },
  { name: '网站监控', desc: '站点可用性与响应时间', path: '/monitor', icon: Aim },
  { name: '设置', desc: '账号安全与告警通知', path: '/settings', icon: Setting }
]

function open(p: string) {
  router.push(p)
}
</script>

<style scoped>
.welcome {
  display: flex;
  align-items: center;
  justify-content: center;
  /* 100vh - 顶栏 60 - 标签栏 40 - 内容区上下 padding 46，让卡片在可视区里真正居中 */
  min-height: calc(100vh - 146px);
  padding: 0;
}
.welcome-card {
  width: 100%;
  max-width: 700px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 36px 38px 26px;
  text-align: center;
}
.welcome-mark {
  width: 46px;
  height: 46px;
}
.welcome-title {
  margin-top: 14px;
  font-size: 18px;
  font-weight: 600;
  color: var(--ink);
}
.welcome-sub {
  margin-top: 7px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink-3);
}
.welcome-grid {
  margin-top: 26px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  text-align: left;
}
.entry {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 10px 13px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 9px;
  font: inherit;
  color: inherit;
  cursor: pointer;
  /* button 默认 text-align 是 center，会让两行文字浮在图标右侧很远处 */
  text-align: left;
  transition: border-color 0.15s, background 0.15s;
}
.entry:hover {
  border-color: #cdd8fa;
  background: var(--brand-weak);
}
.entry-icon {
  flex: none;
  font-size: 16px;
  color: var(--brand);
}
.entry-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.entry-name {
  font-size: 13px;
  color: var(--ink);
}
.entry-desc {
  font-size: 11.5px;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.welcome-foot {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 760px) {
  .welcome-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
