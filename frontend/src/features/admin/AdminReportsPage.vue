<!-- src/features/admin/AdminReportsPage.vue -->
<script setup>
import AdminPagination from './AdminPagination.vue'
import Icon from '../../components/Icon.vue'

const props = defineProps({
    reports: { type: Array, required: true },
    pagination: { type: Object, required: true },
    filters: { type: Object, required: true },
    busy: { type: Boolean, default: false },
})

const emit = defineEmits(['update:filters', 'report-status', 'content-status', 'refresh', 'page'])

function updateFilter(key, value) {
    emit('update:filters', { ...props.filters, [key]: value })
}

function formatDate(dateStr) {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleString('vi-VN', {
        hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'
    })
}

const targetTypeMap = {
    post: { label: 'Bài viết', class: 'target-post' },
    document: { label: 'Tài liệu', class: 'target-doc' },
    comment: { label: 'Bình luận', class: 'target-comment' },
}

function targetLink({ targetType, targetId }) {
    return {
        name: targetType === 'comment' ? 'admin-comments' : 'admin-posts',
        query: { focus: targetId, ...(targetType === 'document' ? { type: 'documents' } : {}) },
    }
}
</script>

<template>
    <section class="admin-shell">
        <!-- Header -->
        <div class="admin-header-row">
            <div>
                <h1 class="admin-page-heading">Kiểm duyệt & Xử lý báo cáo vi phạm</h1>
                <p class="admin-page-subheading">Xem xét các phản ánh từ sinh viên về nội dung spam, sai chuyên môn hoặc
                    vi phạm chuẩn mực học đường.</p>
            </div>
            <div class="header-action-btns">
                <button class="btn-refresh" :disabled="busy" @click="emit('refresh')">
                    <Icon name="history" :size="15" />
                    <span>Làm mới danh sách</span>
                </button>
            </div>
        </div>

        <!-- Khối thẻ Bảng và Bộ lọc -->
        <div class="posts-card">
            <div class="top-pagination-bar">
                <AdminPagination :pagination="pagination" :disabled="busy" @change="emit('page', $event)" />
            </div>

            <div class="filter-bar">
                <div class="search-box">
                    <Icon name="search" :size="16" class="search-icon" />
                    <input :value="filters.search" placeholder="Tìm theo lý do vi phạm, người gửi báo cáo..."
                        @input="updateFilter('search', $event.target.value)" />
                    <button v-if="filters.search" class="clear-search" @click="updateFilter('search', '')">×</button>
                </div>

                <div class="filter-actions">
                    <select :value="filters.status" class="custom-select"
                        @change="updateFilter('status', $event.target.value)">
                        <option value="pending">Chờ xử lý (Pending)</option>
                        <option value="reviewed">Đã xem xét (Reviewed)</option>
                        <option value="dismissed">Đã từ chối (Dismissed)</option>
                        <option value="all">Mọi trạng thái</option>
                    </select>

                    <select :value="filters.targetType" class="custom-select"
                        @change="updateFilter('targetType', $event.target.value)">
                        <option value="all">Mọi loại nội dung</option>
                        <option value="post">Bài viết</option>
                        <option value="document">Tài liệu</option>
                        <option value="comment">Bình luận</option>
                    </select>

                    <button class="btn-reset"
                        @click="emit('update:filters', { search: '', status: 'pending', targetType: 'all' })">
                        Đặt lại
                    </button>
                </div>
            </div>

            <div v-if="busy && !reports.length" class="empty-state">Đang tải danh sách báo cáo...</div>
            <div v-else-if="!reports.length" class="empty-state">Không có báo cáo nào khớp với bộ lọc.</div>

            <!-- Bảng báo cáo Table -->
            <div v-else class="table-container">
                <table class="posts-table">
                    <thead>
                        <tr>
                            <th class="col-reporter">
                                <div class="col-header-flex">
                                    <span>NGƯỜI BÁO CÁO</span>
                                    <span class="count-pill">{{ pagination.total }}</span>
                                </div>
                            </th>
                            <th>LOẠI NỘI DUNG</th>
                            <th>LÝ DO PHẢN ÁNH</th>
                            <th>TRẠNG THÁI</th>
                            <th>THỜI GIAN</th>
                            <th style="text-align: right;">THAO TÁC XỬ LÝ</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="report in reports" :key="report._id" class="post-row">
                            <!-- Người gửi báo cáo -->
                            <td class="col-reporter">
                                <div class="reporter-cell-flex">
                                    <span class="reporter-avatar">
                                        {{ (report.reporter?.name || 'SV').slice(0, 2).toUpperCase() }}
                                    </span>
                                    <div>
                                        <strong class="reporter-name">{{ report.reporter?.name || 'Sinh viên ẩn danh'
                                        }}</strong>
                                        <small class="reporter-email">{{ report.reporter?.email || 'Chưa có email'
                                        }}</small>
                                    </div>
                                </div>
                            </td>

                            <!-- Loại đối tượng -->
                            <td>
                                <span class="target-type-badge"
                                    :class="targetTypeMap[report.targetType]?.class || 'target-post'">
                                    <Icon
                                        :name="report.targetType === 'post' ? 'chat' : (report.targetType === 'document' ? 'book' : 'message')"
                                        :size="13" />
                                    <span>{{ targetTypeMap[report.targetType]?.label || report.targetType }}</span>
                                </span>
                                <RouterLink v-if="report.targetId && targetTypeMap[report.targetType]"
                                    class="report-target-link" :to="targetLink(report)">
                                    Xem {{ targetTypeMap[report.targetType].label.toLowerCase() }}
                                    <Icon name="arrow" :size="13" />
                                </RouterLink>
                            </td>

                            <!-- Lý do vi phạm -->
                            <td>
                                <div class="reason-cell-box">
                                    <strong class="reason-text">"{{ report.reason }}"</strong>
                                </div>
                            </td>

                            <!-- Trạng thái -->
                            <td>
                                <span v-if="report.status === 'pending'" class="status-pill pill-pending">
                                    <span class="dot-indicator"></span> Chờ xử lý
                                </span>
                                <span v-else-if="report.status === 'reviewed'" class="status-pill pill-reviewed">
                                    ✓ Đã xem xét
                                </span>
                                <span v-else class="status-pill pill-dismissed">
                                    ✕ Đã từ chối
                                </span>
                            </td>

                            <!-- Thời gian gửi -->
                            <td class="time-cell">
                                {{ formatDate(report.createdAt) }}
                            </td>

                            <!-- Thao tác xử lý -->
                            <td style="text-align: right;">
                                <div class="action-btns-group">
                                    <button v-if="report.status !== 'reviewed'" class="btn-act act-approve"
                                        title="Đánh dấu đã xem xét xử lý"
                                        @click="emit('report-status', report._id, 'reviewed')">
                                        ✓ Đã xem xét
                                    </button>

                                    <button v-if="report.status !== 'dismissed'" class="btn-act act-dismiss"
                                        title="Từ chối báo cáo (Báo cáo sai)"
                                        @click="emit('report-status', report._id, 'dismissed')">
                                        Từ chối
                                    </button>

                                    <button v-if="report.targetType" class="btn-act act-hide"
                                        title="Ẩn nội dung này khỏi diễn đàn ngay lập tức"
                                        @click="emit('content-status', report.targetType, report.targetId, 'hidden')">
                                        ⚠️ Ẩn nội dung
                                    </button>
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

/* Reporter Cell */
.col-reporter {
    min-width: 220px;
}

.reporter-cell-flex {
    display: flex;
    align-items: center;
    gap: 10px;
}

.reporter-avatar {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    background: linear-gradient(135deg, #f87171, #ef4444);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    flex-shrink: 0;
}

.reporter-name {
    font-size: 13.5px;
    color: #0f172a;
    display: block;
}

.reporter-email {
    font-size: 11.5px;
    color: #64748b;
    display: block;
    margin-top: 1px;
}

/* Target Badge */
.target-type-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
}

.target-post {
    background: #eff6ff;
    color: #2563eb;
    border: 1px solid #dbeafe;
}

.target-doc {
    background: #ecfdf5;
    color: #059669;
    border: 1px solid #a7f3d0;
}

.target-comment {
    background: #f5f3ff;
    color: #7c3aed;
    border: 1px solid #ede9fe;
}

/* Reason */
.reason-cell-box {
    max-width: 320px;
}

.reason-text {
    font-size: 13.5px;
    color: #334155;
    line-height: 1.45;
    word-break: break-word;
}

/* Status Pills */
.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
}

.pill-pending {
    background: #fffbeb;
    color: #d97706;
    border: 1px solid #fde68a;
}

.pill-pending .dot-indicator {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #d97706;
}

.pill-reviewed {
    background: #f0fdf4;
    color: #16a34a;
    border: 1px solid #bbf7d0;
}

.pill-dismissed {
    background: #f8fafc;
    color: #64748b;
    border: 1px solid #cbd5e1;
}

.time-cell {
    font-size: 12.5px;
    color: #64748b;
    white-space: nowrap;
}

.report-target-link {
    display: flex;
    align-items: center;
    gap: 4px;
    width: fit-content;
    margin-top: 6px;
    color: #1d4ed8;
    font-size: 13px;
    font-weight: 600;
}

.report-target-link:hover {
    text-decoration: underline;
}

/* Action Buttons */
.action-btns-group {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
}

.btn-act {
    padding: 5px 10px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.15s ease;
}

.act-approve {
    background: #f0fdf4;
    border-color: #bbf7d0;
    color: #16a34a;
}

.act-approve:hover {
    background: #dcfce7;
}

.act-dismiss {
    background: #f8fafc;
    border-color: #cbd5e1;
    color: #475569;
}

.act-dismiss:hover {
    background: #f1f5f9;
    color: #0f172a;
}

.act-hide {
    background: #fef2f2;
    border-color: #fecaca;
    color: #dc2626;
}

.act-hide:hover {
    background: #fee2e2;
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
