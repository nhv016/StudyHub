<!-- src/features/admin/AdminOverview.vue -->
<script setup>
import { computed } from 'vue'
import Icon from '../../components/Icon.vue'

const emit = defineEmits(['navigate', 'refresh'])
const props = defineProps({ stats: { type: Object, required: true }, busy: Boolean })

const maxActivity = computed(() =>
  Math.max(1, ...(props.stats.weeklyActivity || []).map((day) => day.posts + day.documents + day.comments))
)
const totalActivity = computed(() =>
  (props.stats.weeklyActivity || []).reduce((total, day) => total + day.posts + day.documents + day.comments, 0)
)
const activeUsers = computed(() =>
  (props.stats.userRoles || []).reduce((total, role) => total + role.count, 0)
)
</script>

<template>
  <section class="admin-shell">
    <!-- Header Dashboard -->
    <div class="admin-header-row">
      <div>
        <h1 class="admin-page-heading">Tổng quan hệ thống StudyHub</h1>
        <p class="admin-page-subheading">Theo dõi chỉ số tăng trưởng cộng đồng, hoạt động học thuật và hàng đợi kiểm
          duyệt.</p>
      </div>
      <div class="header-action-btns">
        <button type="button" class="btn-refresh" :disabled="busy" :aria-busy="busy" @click="emit('refresh')">
          <Icon name="refresh" :size="15" />
          <span>{{ busy ? 'Đang làm mới…' : 'Làm mới' }}</span>
        </button>
        <button class="btn-primary-action" @click="emit('navigate', '/admin/reports')">
          <Icon name="flag" :size="15" />
          <span>Báo cáo cần xử lý</span>
          <b v-if="stats.pendingReports" class="badge-alert">{{ stats.pendingReports }}</b>
        </button>
      </div>
    </div>

    <!-- 1. Cụm thẻ KPI tổng quan 5 chỉ số -->
    <div class="kpi-grid">
      <div class="kpi-card" @click="emit('navigate', '/admin/users')">
        <div class="kpi-icon blue">
          <Icon name="users" :size="20" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">Thành viên</span>
          <strong class="kpi-value">{{ stats.users }}</strong>
          <small class="kpi-sub">Tài khoản sinh viên & CB</small>
        </div>
      </div>

      <div class="kpi-card" @click="emit('navigate', '/admin/posts')">
        <div class="kpi-icon green">
          <Icon name="chat" :size="20" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">Bài viết</span>
          <strong class="kpi-value text-green">{{ stats.posts }}</strong>
          <small class="kpi-sub">Thảo luận & Hỏi đáp</small>
        </div>
      </div>

      <div class="kpi-card" @click="emit('navigate', '/admin/posts')">
        <div class="kpi-icon purple">
          <Icon name="book" :size="20" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">Tài liệu</span>
          <strong class="kpi-value text-purple">{{ stats.documents }}</strong>
          <small class="kpi-sub">Đề thi, giáo trình PDF/Word</small>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-icon amber">
          <Icon name="message" :size="20" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">Bình luận</span>
          <strong class="kpi-value text-amber">{{ stats.comments }}</strong>
          <small class="kpi-sub">Tương tác thảo luận</small>
        </div>
      </div>

      <div class="kpi-card warn" @click="emit('navigate', '/admin/reports')">
        <div class="kpi-icon red">
          <Icon name="flag" :size="20" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">Báo cáo chờ duyệt</span>
          <strong class="kpi-value text-red">{{ stats.pendingReports }}</strong>
          <small class="kpi-sub">Nội dung phản ánh vi phạm</small>
        </div>
      </div>
    </div>

    <!-- 2. Khối biểu đồ & Thống kê chi tiết -->
    <div class="charts-grid">
      <!-- Biểu đồ cột 7 ngày -->
      <section class="chart-card large-chart">
        <div class="chart-head">
          <div>
            <h3>Hoạt động tương tác 7 ngày qua</h3>
            <p>Tổng số bài viết mới, tài liệu và lượt bình luận</p>
          </div>
          <span class="total-activity-badge"><b>{{ totalActivity }}</b> lượt thao tác</span>
        </div>

        <div class="activity-bars-box">
          <div v-for="day in stats.weeklyActivity || []" :key="day.date" class="bar-col">
            <div class="bar-group">
              <span class="bar-fill bar-posts"
                :style="{ height: `${Math.max(day.posts ? 8 : 2, (day.posts / maxActivity) * 100)}%` }"
                :title="`${day.posts} bài viết`"></span>
              <span class="bar-fill bar-docs"
                :style="{ height: `${Math.max(day.documents ? 8 : 2, (day.documents / maxActivity) * 100)}%` }"
                :title="`${day.documents} tài liệu`"></span>
              <span class="bar-fill bar-comments"
                :style="{ height: `${Math.max(day.comments ? 8 : 2, (day.comments / maxActivity) * 100)}%` }"
                :title="`${day.comments} bình luận`"></span>
            </div>
            <span class="bar-label">{{ day.label }}</span>
          </div>
        </div>

        <div class="chart-legend">
          <span><i class="dot-post"></i> Bài viết</span>
          <span><i class="dot-doc"></i> Tài liệu</span>
          <span><i class="dot-comment"></i> Bình luận</span>
        </div>
      </section>

      <!-- Cơ cấu thành viên & Trạng thái nội dung -->
      <section class="chart-card side-chart">
        <div class="chart-head">
          <div>
            <h3>Cơ cấu người dùng</h3>
            <p>{{ activeUsers }} thành viên đã xác thực</p>
          </div>
        </div>

        <div class="role-bars-list">
          <div v-for="entry in stats.userRoles || []" :key="entry.role" class="role-row">
            <div class="role-title">
              <span>{{ entry.role === 'admin' ? 'Quản trị viên (Admin)' : entry.role === 'moderator' ? 'Kiểm duyệt viên (Mod)' : 'Sinh viên CTU' }}</span>
              <strong>{{ entry.count }}</strong>
            </div>
            <div class="role-track">
              <span :class="`track-${entry.role}`"
                :style="{ width: `${(entry.count / (activeUsers || 1)) * 100}%` }"></span>
            </div>
          </div>
        </div>

        <div class="card-divider"></div>

        <div class="chart-head">
          <div>
            <h3>Trạng thái kiểm duyệt</h3>
          </div>
        </div>
        <div class="status-chips-flex">
          <span v-for="entry in stats.contentStatuses || []" :key="entry.status" class="status-chip"
            :class="`chip-${entry.status}`">
            {{ entry.status === 'published' ? 'Đã duyệt' : entry.status === 'pending' ? 'Chờ duyệt' : 'Đã ẩn' }}
            <b>{{ entry.count }}</b>
          </span>
        </div>
      </section>

      <!-- Bảng xếp hạng chuyên khoa có nhiều bài viết nhất -->
      <section class="chart-card full-width-chart">
        <div class="chart-head">
          <div>
            <h3>Top chuyên khoa sôi nổi nhất</h3>
            <p>Số lượng bài viết và tài liệu được chia sẻ theo từng Khoa/Trường CTU</p>
          </div>
        </div>

        <div v-if="!(stats.categories || []).length" class="empty-chart">Chưa có bài viết nào được đăng theo danh mục.
        </div>
        <div v-else class="rank-list-grid">
          <div v-for="(cat, index) in stats.categories" :key="cat.name" class="rank-item-card">
            <span class="rank-pos" :class="`top-${index + 1}`">{{ index + 1 }}</span>
            <div class="rank-meta">
              <strong>{{ cat.name }}</strong>
              <div class="rank-bar-wrap">
                <span class="rank-fill" :style="{ width: `${(cat.count / stats.categories[0].count) * 100}%` }"></span>
              </div>
            </div>
            <span class="rank-total">{{ cat.count }} bài</span>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.admin-shell {
  padding: 24px;
  max-width: 1280px;
  margin: 0 auto;
}

.admin-header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  margin-bottom: 22px;
  gap: 12px;
}

.admin-page-heading {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
  margin: 0 0 6px 0;
}

.admin-page-subheading {
  font-size: 13.5px;
  color: #64748b;
  margin: 0;
}

.header-action-btns {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.btn-primary-action,
.btn-refresh {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary-action {
  background: #2563eb;
  color: #ffffff;
  border: none;
}

.btn-primary-action:hover {
  background: #1d4ed8;
  transform: translateY(-1px);
}

.btn-refresh {
  background: #fff;
  color: #334155;
  border: 1px solid #cbd5e1;
}

.btn-refresh:hover:not(:disabled) {
  background: #f1f5f9;
}

.btn-refresh:disabled {
  opacity: 0.65;
  cursor: wait;
}

.badge-alert {
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 10px;
}

/* KPI Grid 5 cột */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 14px;
  margin-bottom: 22px;
}

.kpi-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 16px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.kpi-card:hover {
  transform: translateY(-2px);
  border-color: #cbd5e1;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.kpi-card.warn {
  background: #fffaf0;
  border-color: #fed7aa;
}

.kpi-icon {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.kpi-icon.blue {
  background: #eff6ff;
  color: #2563eb;
}

.kpi-icon.green {
  background: #f0fdf4;
  color: #16a34a;
}

.kpi-icon.purple {
  background: #f5f3ff;
  color: #7c3aed;
}

.kpi-icon.amber {
  background: #fffbeb;
  color: #d97706;
}

.kpi-icon.red {
  background: #fef2f2;
  color: #dc2626;
}

.kpi-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.kpi-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #64748b;
}

.kpi-value {
  font-size: 22px;
  font-weight: 800;
  color: #0f172a;
  margin: 2px 0;
}

.kpi-sub {
  font-size: 11px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.text-green {
  color: #16a34a;
}

.text-purple {
  color: #7c3aed;
}

.text-amber {
  color: #d97706;
}

.text-red {
  color: #dc2626;
}

/* Grid Biểu đồ */
.charts-grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 16px;
}

.chart-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 18px 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.full-width-chart {
  grid-column: span 2;
}

.chart-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
}

.chart-head h3 {
  margin: 0 0 4px 0;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.chart-head p {
  margin: 0;
  font-size: 12.5px;
  color: #64748b;
}

.total-activity-badge {
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 12.5px;
  color: #334155;
}

.total-activity-badge b {
  color: #2563eb;
}

/* Cột biểu đồ 7 ngày */
.activity-bars-box {
  height: 180px;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 10px;
  align-items: flex-end;
  padding-bottom: 10px;
  border-bottom: 1px solid #f1f5f9;
}

.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  justify-content: flex-end;
  gap: 8px;
}

.bar-group {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 140px;
}

.bar-fill {
  width: 8px;
  border-radius: 4px 4px 1px 1px;
  transition: height 0.3s ease;
}

.bar-posts {
  background: #2563eb;
}

.bar-docs {
  background: #10b981;
}

.bar-comments {
  background: #f59e0b;
}

.bar-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  text-transform: capitalize;
}

.chart-legend {
  display: flex;
  gap: 18px;
  margin-top: 14px;
  font-size: 12.5px;
  color: #64748b;
  font-weight: 500;
}

.chart-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dot-post {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: #2563eb;
}

.dot-doc {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: #10b981;
}

.dot-comment {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: #f59e0b;
}

/* Role & Status side */
.role-bars-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.role-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.role-title {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #334155;
}

.role-title strong {
  font-weight: 700;
}

.role-track {
  height: 6px;
  background: #f1f5f9;
  border-radius: 4px;
  overflow: hidden;
}

.role-track span {
  display: block;
  height: 100%;
  border-radius: 4px;
}

.track-admin {
  background: #7c3aed;
}

.track-moderator {
  background: #2563eb;
}

.track-student {
  background: #10b981;
}

.card-divider {
  height: 1px;
  background: #f1f5f9;
  margin: 16px 0;
}

.status-chips-flex {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status-chip {
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.chip-published {
  background: #f0fdf4;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}

.chip-pending {
  background: #fffbeb;
  color: #d97706;
  border: 1px solid #fde68a;
}

.chip-hidden {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
}

/* Rank List */
.rank-list-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.rank-item-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 14px;
}

.rank-pos {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #e2e8f0;
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 700;
  flex-shrink: 0;
}

.rank-pos.top-1 {
  background: #fef3c7;
  color: #b45309;
}

.rank-meta {
  flex: 1;
  min-width: 0;
}

.rank-meta strong {
  font-size: 13.5px;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}

.rank-bar-wrap {
  height: 5px;
  background: #e2e8f0;
  border-radius: 4px;
  margin-top: 4px;
  overflow: hidden;
}

.rank-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #10b981);
  border-radius: 4px;
}

.rank-total {
  font-size: 13px;
  font-weight: 700;
  color: #2563eb;
  flex-shrink: 0;
}

@media (max-width: 1024px) {
  .kpi-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .charts-grid {
    grid-template-columns: 1fr;
  }

  .full-width-chart {
    grid-column: span 1;
  }

  .rank-list-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .kpi-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
