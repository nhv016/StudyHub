<!-- src/features/admin/AdminActivityPage.vue -->
<script setup>
import AdminPagination from './AdminPagination.vue'
import Icon from '../../components/Icon.vue'
import { formatAdminDisplayName } from '../../utils/formatters.js'

const props = defineProps({
    logs: { type: Array, required: true },
    pagination: { type: Object, required: true },
    filters: { type: Object, required: true },
    busy: { type: Boolean, default: false },
})

const emit = defineEmits(['update:filters', 'page', 'refresh'])

const actionConfig = {
    update_report: { label: 'Xử lý báo cáo', color: 'badge-amber' },
    hide_content: { label: 'Ẩn nội dung', color: 'badge-red' },
    publish_content: { label: 'Duyệt công khai', color: 'badge-green' },
    update_user: { label: 'Cập nhật tài khoản', color: 'badge-blue' },
    delete_content: { label: 'Xóa nội dung', color: 'badge-red' },
    create_category: { label: 'Tạo danh mục', color: 'badge-purple' },
    update_category: { label: 'Sửa danh mục', color: 'badge-purple' },
    delete_category: { label: 'Xóa danh mục', color: 'badge-red' },
    update_setting: { label: 'Cập nhật cài đặt', color: 'badge-slate' },
}

const targetLabels = {
    report: 'Báo cáo',
    post: 'Bài viết',
    document: 'Tài liệu',
    comment: 'Bình luận',
    user: 'Người dùng',
    category: 'Danh mục',
    system_setting: 'Cài đặt',
}

function updateFilter(key, value) {
    emit('update:filters', { ...props.filters, [key]: value })
}

function detailsSummary(details = {}) {
    if (details.title || details.name) return details.title || details.name
    if (details.oldStatus || details.newStatus) return `${details.oldStatus || '—'} ➔ ${details.newStatus || '—'}`
    if (details.changes) {
        return Object.entries(details.changes)
            .map(([key, change]) => `${key}: ${change.old ?? '—'} ➔ ${change.new ?? '—'}`)
            .join(' · ')
    }
    return Object.keys(details).length ? 'Có ghi nhận thay đổi' : '—'
}

function formatDateTime(dateStr) {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleString('vi-VN', {
        hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'
    })
}
</script>

<template>
    <section class="admin-shell">
        <!-- Header -->
        <div class="admin-header-row">
            <div>
                <h1 class="admin-page-heading">Nhật ký kiểm toán hệ thống</h1>
                <p class="admin-page-subheading">Theo dõi toàn bộ lịch sử thao tác của Quản trị viên và Kiểm duyệt viên
                    (Audit Trail).</p>
            </div>
            <div class="header-action-btns">
                <button class="btn-refresh" :disabled="busy" @click="emit('refresh')">
                    <Icon name="history" :size="15" />
                    <span>Làm mới nhật ký</span>
                </button>
            </div>
        </div>

        <!-- Bảng dữ liệu & Bộ lọc -->
        <div class="posts-card">
            <div class="top-pagination-bar">
                <AdminPagination :pagination="pagination" :disabled="busy" @change="emit('page', $event)" />
            </div>

            <div class="filter-bar">
                <div class="search-box">
                    <Icon name="search" :size="16" class="search-icon" />
                    <input :value="props.filters.search" placeholder="Tìm theo người thực hiện, nội dung, IP..."
                        @input="updateFilter('search', $event.target.value)" />
                    <button v-if="props.filters.search" class="clear-search"
                        @click="updateFilter('search', '')">×</button>
                </div>

                <div class="filter-actions">
                    <select :value="props.filters.action" class="custom-select"
                        @change="updateFilter('action', $event.target.value)">
                        <option value="all">Tất cả hành động</option>
                        <option value="publish_content">Phê duyệt nội dung</option>
                        <option value="hide_content">Ẩn nội dung</option>
                        <option value="delete_content">Xóa nội dung</option>
                        <option value="update_report">Xử lý báo cáo</option>
                        <option value="update_user">Cập nhật tài khoản</option>
                        <option value="create_category">Tạo danh mục</option>
                    </select>

                    <select :value="props.filters.targetType" class="custom-select"
                        @change="updateFilter('targetType', $event.target.value)">
                        <option value="all">Mọi đối tượng</option>
                        <option value="post">Bài viết</option>
                        <option value="document">Tài liệu</option>
                        <option value="report">Báo cáo</option>
                        <option value="user">Người dùng</option>
                        <option value="category">Danh mục</option>
                    </select>

                    <div class="date-pickers-group">
                        <input :value="props.filters.dateFrom" type="date" class="date-input" title="Từ ngày"
                            @input="updateFilter('dateFrom', $event.target.value)" />
                        <span>—</span>
                        <input :value="props.filters.dateTo" type="date" class="date-input" title="Đến ngày"
                            @input="updateFilter('dateTo', $event.target.value)" />
                    </div>

                    <button class="btn-reset"
                        @click="emit('update:filters', { search: '', action: 'all', targetType: 'all', actorRole: 'all', dateFrom: '', dateTo: '' })">
                        Đặt lại
                    </button>
                </div>
            </div>

            <div v-if="busy && !logs.length" class="empty-state">Đang tải nhật ký kiểm toán...</div>
            <div v-else-if="!logs.length" class="empty-state">Không có bản ghi nhật ký nào khớp bộ lọc.</div>

            <!-- Bảng Audit Log Table -->
            <div v-else class="table-container">
                <table class="posts-table">
                    <thead>
                        <tr>
                            <th class="col-actor">
                                <div class="col-header-flex">
                                    <span>NGƯỜI THỰC HIỆN</span>
                                    <span class="count-pill">{{ pagination.total }}</span>
                                </div>
                            </th>
                            <th>HÀNH ĐỘNG</th>
                            <th>ĐỐI TƯỢNG</th>
                            <th>CHI TIẾT THAO TÁC</th>
                            <th style="text-align: right;">THỜI GIAN & IP</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="log in logs" :key="log._id" class="post-row">
                            <!-- Người thực hiện -->
                            <td class="col-actor">
                                <div class="actor-cell-flex">
                                    <div class="actor-avatar-circle">
                                        {{ (log.actor?.name || log.actorName || 'QT').slice(0, 2).toUpperCase() }}
                                    </div>
                                    <div>
                                        <strong class="actor-name">{{ formatAdminDisplayName(log.actor?.name ||
                                            log.actorName) || 'Tài khoản đã xóa' }}</strong>
                                        <span class="actor-role-badge" :class="`role-${log.actorRole}`">
                                            {{ log.actorRole === 'admin' ? 'Admin' : 'Moderator' }}
                                        </span>
                                    </div>
                                </div>
                            </td>

                            <!-- Hành động -->
                            <td>
                                <span class="action-tag" :class="actionConfig[log.action]?.color || 'badge-slate'">
                                    {{ actionConfig[log.action]?.label || log.action }}
                                </span>
                            </td>

                            <!-- Đối tượng -->
                            <td>
                                <span class="target-chip">{{ targetLabels[log.targetType] || log.targetType }}</span>
                            </td>

                            <!-- Chi tiết -->
                            <td>
                                <span class="log-detail-text" :title="detailsSummary(log.details)">
                                    {{ detailsSummary(log.details) }}
                                </span>
                            </td>

                            <!-- Thời gian & IP -->
                            <td style="text-align: right;">
                                <div class="time-ip-col">
                                    <span class="log-time">{{ formatDateTime(log.createdAt) }}</span>
                                    <small class="log-ip">{{ log.ip || '127.0.0.1' }}</small>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="pagination-footer">
                <AdminPagination :pagination="pagination" :disabled="busy" @change="emit('page', $event)" />
            </div>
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
    margin-bottom: 20px;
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

.btn-refresh {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    color: #334155;
    cursor: pointer;
    transition: all 0.2s;
}

.btn-refresh:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #94a3b8;
}

.posts-card {
    background: #ffffff;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    overflow: hidden;
    margin-bottom: 40px;
}

.top-pagination-bar {
    padding-inline: 20px;
    border-bottom: 1px solid #f1f5f9;
}

.filter-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 14px 20px;
    border-bottom: 1px solid #e2e8f0;
}

.search-box {
    position: relative;
    flex: 1;
    min-width: 260px;
    display: flex;
    align-items: center;
}

.search-icon {
    position: absolute;
    left: 12px;
    color: #94a3b8;
}

.search-box input {
    width: 100%;
    padding: 8px 32px 8px 36px;
    font-size: 13.5px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    outline: none;
    background: #f8fafc;
}

.clear-search {
    position: absolute;
    right: 10px;
    border: none;
    background: transparent;
    font-size: 16px;
    color: #94a3b8;
    cursor: pointer;
}

.filter-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.custom-select {
    padding: 8px 12px;
    font-size: 13px;
    color: #334155;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    cursor: pointer;
}

.date-pickers-group {
    display: flex;
    align-items: center;
    gap: 6px;
}

.date-input {
    padding: 6px 10px;
    font-size: 12.5px;
    color: #334155;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    outline: none;
}

.btn-reset {
    padding: 8px 14px;
    font-size: 13px;
    color: #64748b;
    background: transparent;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    cursor: pointer;
}

/* Table */
.table-container {
    width: 100%;
    overflow-x: auto;
}

.posts-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
}

.posts-table th {
    padding: 12px 16px;
    font-size: 11.5px;
    font-weight: 600;
    color: #64748b;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
}

.posts-table td {
    padding: 14px 16px;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: middle;
}

.post-row:hover {
    background: #f8fafc;
}

.col-header-flex {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.count-pill {
    font-size: 11px;
    font-weight: 700;
    color: #2563eb;
    background: #eff6ff;
    border: 1px solid #dbeafe;
    padding: 1px 7px;
    border-radius: 999px;
}

/* Actor */
.col-actor {
    min-width: 220px;
}

.actor-cell-flex {
    display: flex;
    align-items: center;
    gap: 10px;
}

.actor-avatar-circle {
    width: 34px;
    height: 34px;
    border-radius: 8px;
    background: #e2e8f0;
    color: #334155;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    flex-shrink: 0;
}

.actor-name {
    font-size: 13.5px;
    color: #0f172a;
    display: block;
}

.actor-role-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 4px;
    display: inline-block;
    margin-top: 2px;
}

.actor-role-badge.role-admin {
    background: #f5f3ff;
    color: #7c3aed;
}

.actor-role-badge.role-moderator {
    background: #eff6ff;
    color: #2563eb;
}

/* Badges */
.action-tag {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
}

.badge-green {
    background: #f0fdf4;
    color: #16a34a;
    border: 1px solid #bbf7d0;
}

.badge-red {
    background: #fef2f2;
    color: #dc2626;
    border: 1px solid #fecaca;
}

.badge-amber {
    background: #fffbeb;
    color: #d97706;
    border: 1px solid #fde68a;
}

.badge-blue {
    background: #eff6ff;
    color: #2563eb;
    border: 1px solid #bfdbfe;
}

.badge-purple {
    background: #f5f3ff;
    color: #7c3aed;
    border: 1px solid #ddd6fe;
}

.badge-slate {
    background: #f1f5f9;
    color: #475569;
    border: 1px solid #e2e8f0;
}

.target-chip {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 12px;
    color: #334155;
    font-weight: 500;
}

.log-detail-text {
    font-size: 13px;
    color: #475569;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    max-width: 360px;
    line-height: 1.45;
}

.time-ip-col {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
}

.log-time {
    font-size: 13px;
    color: #0f172a;
    font-weight: 500;
}

.log-ip {
    font-size: 11px;
    color: #94a3b8;
    font-family: monospace;
}

.empty-state {
    padding: 48px 20px;
    text-align: center;
    color: #94a3b8;
}

.pagination-footer {
    padding-inline: 20px;
    border-top: 1px solid #f1f5f9;
}
</style>