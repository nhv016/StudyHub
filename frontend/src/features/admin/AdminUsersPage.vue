<!-- src/features/admin/AdminUsersPage.vue -->
<script setup>
import AdminPagination from './AdminPagination.vue'
import Icon from '../../components/Icon.vue'
import { getStudentNumber } from '../../utils/formatters.js'

const props = defineProps({
    users: { type: Array, required: true },
    pagination: { type: Object, required: true },
    filters: { type: Object, required: true },
    busy: { type: Boolean, default: false },
    scope: { type: String, default: 'all' },
    currentUserId: { type: String, default: '' },
})
const emit = defineEmits(['update:filters', 'user-update', 'refresh', 'page'])

const userTypes = [
    { value: 'all', label: 'Tất cả' },
    { value: 'student', label: 'Sinh viên' },
    { value: 'ctu_personnel', label: 'Cán bộ' },
]

function isCtuPersonnel(member) {
    return ['ctu_personnel', 'staff'].includes(member.userType)
}

function requestMemberUpdate(member, field, event) {
    const value = event.target.value
    event.target.value = member[field]
    emit('user-update', member, { [field]: value })
}

function updateFilter(key, value) {
    emit('update:filters', { ...props.filters, [key]: value })
}

function formatDate(dateStr) {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
</script>

<template>
    <section class="admin-shell">
        <!-- Header -->
        <div class="admin-header-row">
            <div>
                <h1 class="admin-page-heading">{{ scope === 'management' ? 'Quản lý nhân viên' : 'Quản lý người dùng' }}
                </h1>
                <p class="admin-page-subheading">
                    {{ scope === 'management' ? 'Quản lý tài khoản Quản trị viên và Kiểm duyệt viên.' : 'Quản lý tài khoản sinh viên, cán bộ và quyền hệ thống.' }}
                </p>
            </div>
            <div class="header-action-btns">
                <button class="btn-refresh" :disabled="busy" @click="emit('refresh')">
                    <Icon name="history" :size="15" />
                    <span>Làm mới danh sách</span>
                </button>
            </div>
        </div>

        <!-- Bảng dữ liệu & Bộ lọc -->
        <div class="posts-card">
            <div class="top-pagination-bar">
                <AdminPagination :pagination="pagination" :disabled="busy" @change="emit('page', $event)" />
            </div>

            <div v-if="scope === 'all'" class="user-type-tabs" role="group" aria-label="Loại tài khoản">
                <button v-for="item in userTypes" :key="item.value" type="button"
                    :aria-pressed="filters.userType === item.value" @click="updateFilter('userType', item.value)">{{
                    item.label }}</button>
            </div>

            <div class="filter-bar">
                <div class="search-box">
                    <Icon name="search" :size="16" class="search-icon" />
                    <input :value="filters.search" placeholder="Tìm theo họ tên, email, MSSV hoặc tên tài khoản..."
                        @input="updateFilter('search', $event.target.value)" />
                    <button v-if="filters.search" class="clear-search" @click="updateFilter('search', '')">×</button>
                </div>

                <div class="filter-actions">
                    <select :value="filters.role" class="custom-select"
                        @change="updateFilter('role', $event.target.value)">
                        <option value="all">Mọi vai trò</option>
                        <option v-if="scope === 'all'" value="student">Thành viên</option>
                        <option value="moderator">Kiểm duyệt viên (Mod)</option>
                        <option value="admin">Quản trị viên (Admin)</option>
                    </select>

                    <select :value="filters.status" class="custom-select"
                        @change="updateFilter('status', $event.target.value)">
                        <option value="all">Mọi trạng thái</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="suspended">Đã tạm khóa</option>
                    </select>

                    <button class="btn-reset"
                        @click="emit('update:filters', { search: '', role: 'all', status: 'all', userType: 'all' })">
                        Đặt lại
                    </button>
                </div>
            </div>

            <div v-if="busy && !users.length" class="empty-state">Đang tải danh sách người dùng...</div>
            <div v-else-if="!users.length" class="empty-state">Không tìm thấy tài khoản nào khớp với bộ lọc.</div>

            <!-- Bảng tài khoản Table -->
            <div v-else class="table-container">
                <table class="posts-table">
                    <thead>
                        <tr>
                            <th class="col-user">
                                <div class="col-header-flex">
                                    <span>THÀNH VIÊN</span>
                                    <span class="count-pill">{{ pagination.total }}</span>
                                </div>
                            </th>
                            <th>ĐỊA CHỈ EMAIL</th>
                            <th>LOẠI TÀI KHOẢN</th>
                            <th>QUYỀN HỆ THỐNG</th>
                            <th>TRẠNG THÁI</th>
                            <th style="text-align: right;">NGÀY THAM GIA</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="member in users" :key="member._id" class="post-row">
                            <!-- Avatar & Tên & MSSV -->
                            <td class="col-user">
                                <div class="user-cell-flex">
                                    <span class="user-avatar-box">
                                        {{ (member.name || 'SV').slice(0, 2).toUpperCase() }}
                                    </span>
                                    <div>
                                        <strong class="user-name-text">{{ member.name }}</strong>
                                        <div class="user-sub-info">
                                            <span v-if="getStudentNumber(member)" class="mssv-tag">{{
                                                getStudentNumber(member) }}</span>
                                            <small v-else-if="member.username" class="user-username">@{{ member.username
                                                }}</small>
                                        </div>
                                    </div>
                                </div>
                            </td>

                            <!-- Email -->
                            <td>
                                <span class="email-text">{{ member.email }}</span>
                            </td>

                            <td>
                                <span class="account-type" :class="{ 'is-staff': isCtuPersonnel(member) }">
                                    {{ isCtuPersonnel(member) ? 'Cán bộ' : 'Sinh viên' }}
                                </span>
                            </td>

                            <!-- Vai trò (Role Select) -->
                            <td>
                                <select :value="member.role" class="role-select" :class="`role-${member.role}`"
                                    :disabled="busy || String(member._id) === currentUserId"
                                    :aria-label="`Quyền hệ thống của ${member.name}`"
                                    @change="requestMemberUpdate(member, 'role', $event)">
                                    <option value="student">● Thành viên</option>
                                    <option value="moderator">● Kiểm duyệt viên</option>
                                    <option value="admin">● Quản trị viên</option>
                                </select>
                            </td>

                            <!-- Trạng thái (Status Select) -->
                            <td>
                                <select :value="member.status" class="status-select"
                                    :class="`user-status-${member.status}`"
                                    :disabled="busy || String(member._id) === currentUserId"
                                    :aria-label="`Trạng thái tài khoản của ${member.name}`"
                                    @change="requestMemberUpdate(member, 'status', $event)">
                                    <option value="active">● Hoạt động</option>
                                    <option value="suspended">● Tạm khóa</option>
                                </select>
                            </td>

                            <!-- Ngày tham gia -->
                            <td style="text-align: right; color: #64748b; font-size: 13px;">
                                {{ formatDate(member.createdAt) }}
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
.user-type-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 12px 18px 0;
}

.user-type-tabs button {
    padding: 7px 12px;
    border: 1px solid #dce5ee;
    border-radius: 8px;
    background: #fff;
    color: #334155;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
}

.user-type-tabs button[aria-pressed="true"] {
    background: #ecfdf5;
    border-color: #91d7b1;
    color: #16684b;
    font-weight: 700;
}

.account-type {
    display: inline-flex;
    padding: 3px 8px;
    border-radius: 6px;
    background: #eef4fb;
    color: #315680;
    font-size: 12px;
    font-weight: 650;
    white-space: nowrap;
}

.account-type.is-staff {
    background: #edf7f0;
    color: #215f41;
}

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

.top-pagination-bar,
.pagination-footer {
    padding-inline: 20px;
}

.top-pagination-bar {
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
    min-width: 280px;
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

/* User Cell */
.col-user {
    min-width: 250px;
}

.user-cell-flex {
    display: flex;
    align-items: center;
    gap: 12px;
}

.user-avatar-box {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: linear-gradient(135deg, #818cf8, #6366f1);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    flex-shrink: 0;
}

.user-name-text {
    font-size: 14px;
    color: #0f172a;
    display: block;
}

.user-sub-info {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 2px;
}

.mssv-tag {
    background: #f1f5f9;
    color: #059669;
    font-size: 11px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 4px;
}

.user-username {
    color: #94a3b8;
    font-size: 12px;
}

.email-text {
    font-size: 13.5px;
    color: #475569;
}

/* Select Dropdown in Table */
.role-select,
.status-select {
    padding: 5px 10px;
    font-size: 12.5px;
    font-weight: 600;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    outline: none;
    cursor: pointer;
    background: #ffffff;
}

.role-select.role-admin {
    background: #f5f3ff;
    color: #7c3aed;
    border-color: #ddd6fe;
}

.role-select.role-moderator {
    background: #eff6ff;
    color: #2563eb;
    border-color: #bfdbfe;
}

.role-select.role-student {
    background: #f0fdf4;
    color: #16a34a;
    border-color: #bbf7d0;
}

.status-select.user-status-active {
    background: #f0fdf4;
    color: #16a34a;
    border-color: #bbf7d0;
}

.status-select.user-status-suspended {
    background: #fef2f2;
    color: #dc2626;
    border-color: #fecaca;
}

.empty-state {
    padding: 48px 20px;
    text-align: center;
    color: #94a3b8;
}

.pagination-footer {
    border-top: 1px solid #f1f5f9;
}
</style>