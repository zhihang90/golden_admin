<template>
  <div>
    <PageHeader title="组件示例" description="框架提供的通用组件与设计 Token，可在后续业务原型中复用" />

    <div class="demo-grid">
      <section class="card">
        <div class="card-head"><span class="card-title">按钮</span></div>
        <div class="card-body">
          <div class="demo-row">
            <button class="btn btn-primary">主按钮</button>
            <button class="btn">次按钮</button>
            <button class="btn btn-danger">危险按钮</button>
            <button class="btn btn-sm">小按钮</button>
            <button class="btn btn-text">文字按钮</button>
            <button class="btn" disabled>禁用按钮</button>
          </div>
          <p class="demo-note">
            按钮权限：给元素加 <code>v-permission="'user:create'"</code>，无权限时自动隐藏。切换右上角角色可验证。
          </p>
          <div class="demo-row">
            <button v-permission="'user:view'" class="btn btn-primary btn-sm">查看权限</button>
            <button v-permission="'user:create'" class="btn btn-danger btn-sm">新增权限（管理员）</button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <span class="card-title">状态标签</span>
          <span class="fs-12 text-muted">状态词映射在 utils/status.js</span>
        </div>
        <div class="card-body">
          <div class="demo-row">
            <StatusTag v-for="status in statusList" :key="status" :status="status" />
          </div>
          <p class="demo-note">新增状态词只需维护 STATUS_TYPE 表，页面无需改动。</p>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><span class="card-title">指标卡</span></div>
        <div class="card-body">
          <div class="metric-demo">
            <MetricCard label="启用账号" value="2" unit="个" hint="系统管理示例" />
            <MetricCard label="启用角色" value="2" unit="个" hint="系统管理示例" />
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><span class="card-title">弹窗</span></div>
        <div class="card-body">
          <div class="demo-row">
            <button class="btn btn-primary btn-sm" @click="modalVisible = true">打开弹窗</button>
          </div>
          <p class="demo-note">弹窗使用 ProModal，支持自定义标题、宽度、内容与底部按钮。</p>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><span class="card-title">加载与空态</span></div>
        <div class="card-body">
          <div class="demo-row">
            <span class="spinner"></span>
            <span class="fs-13 text-muted">加载中</span>
          </div>
          <div class="empty">
            <span class="empty-mark"></span>
            <span>暂无数据</span>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><span class="card-title">列表与表单交互</span></div>
        <div class="card-body">
          <p class="demo-note">系统管理页面已接入内存 Mock，可体验查询、弹窗表单与权限控制。</p>
          <div class="demo-row">
            <button class="btn btn-sm" @click="router.push('/admin/org-list')">组织管理</button>
            <button class="btn btn-sm" @click="router.push('/admin/user-list')">用户管理</button>
            <button class="btn btn-sm" @click="router.push('/admin/role-list')">角色管理</button>
          </div>
        </div>
      </section>
    </div>

    <ProModal v-model:visible="modalVisible" title="弹窗示例" :width="480" @confirm="onConfirm">
      <p class="fs-13 text-secondary">这是 ProModal 的内容区，支持自定义宽度、标题与底部按钮。</p>
    </ProModal>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '../../../framework/components/PageHeader.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import MetricCard from '../../../framework/components/MetricCard.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import { STATUS_TYPE } from '../../../framework/utils/status.js'

const router = useRouter()
const statusList = Object.keys(STATUS_TYPE)
const modalVisible = ref(false)

function onConfirm() {
  modalVisible.value = false
}
</script>

<style scoped>
.demo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}
.demo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm);
}
.demo-note {
  margin: var(--space-md) 0;
  font-size: var(--fs-12);
  color: var(--text-muted);
  line-height: 1.8;
}
.demo-note code {
  padding: 1px 5px;
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  font-family: var(--font-mono);
  font-size: var(--fs-12);
  color: var(--text-secondary);
}
.metric-demo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}
@media (max-width: 1100px) {
  .demo-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
