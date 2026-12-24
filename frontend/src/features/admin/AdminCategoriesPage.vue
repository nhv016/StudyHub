<!-- src/features/admin/AdminCategoriesPage.vue -->
<script setup>
import { ref, onMounted, watch } from 'vue'
import AdminPagination from './AdminPagination.vue'
import AdminCoursesTab from './AdminCoursesTab.vue'
import Icon from '../../components/Icon.vue'
import {
    getAdminCategories,
    createAdminCategory,
    updateAdminCategory,
    deleteAdminCategory,
    syncAdminCtuCategories,
    uploadAdminCategoryBanner,
} from '../../api/admin.js'

const activeTab = ref('categories') // 'categories' | 'courses'
const coursesTabRef = ref(null)
const coursesTotal = ref(0)

const categories = ref([])
const allFacultyNames = ref([])
const loading = ref(false)
const error = ref('')

// Bộ lọc & Phân trang Khoa/Trường
const search = ref('')
const type = ref('all')
const status = ref('all')
const page = ref(1)
const pagination = ref({ page: 1, limit: 15, total: 0, totalPages: 0 })

// Modal Thêm / Chỉnh sửa Khoa/Trường
const isModalOpen = ref(false)
const editingCategory = ref(null)
const categoryForm = ref({
    name: '',
    description: '',
    type: 'both',
    color: '#10b981',
})
const isSubmitting = ref(false)
const uploadingBanner = ref(false)
async function loadAllFacultyNames() {
    try {
        const res = await getAdminCategories({ page: 1, limit: 100 })
        allFacultyNames.value = (res.categories || [])
            .filter((c) => c.active !== false && c.name !== 'Đại cương & Môn chung')
            .map((c) => c.name)
    } catch { }
}

async function loadCategories() {
    loading.value = true
    error.value = ''
    try {
        const result = await getAdminCategories({
            page: page.value,
            limit: pagination.value.limit,
            search: search.value,
            type: type.value,
            status: status.value,
        })
        categories.value = result.categories || []
        pagination.value = result.pagination || pagination.value
    } catch (err) {
        error.value = err.message || 'Không thể tải danh mục'
    } finally {
        loading.value = false
    }
}

function openCreateModal() {
    editingCategory.value = null
    categoryForm.value = { name: '', description: '', type: 'both', color: '#10b981', bannerUrl: '' }
    isModalOpen.value = true
}

function openEditModal(category) {
    editingCategory.value = category
    categoryForm.value = {
        name: category.name,
        description: category.description || '',
        type: category.type || 'both',
        color: category.color || '#10b981',
        bannerUrl: ''
    }
    isModalOpen.value = true
}

async function handleSaveCategory() {
    const name = categoryForm.value.name.trim()
    if (!name) return

    isSubmitting.value = true
    try {
        const payload = {
            name,
            description: categoryForm.value.description.trim(),
            type: categoryForm.value.type,
            color: categoryForm.value.color || '#10b981',
            bannerUrl: (categoryForm.value.bannerUrl || '').trim(),
        }
        if (editingCategory.value) {
            await updateAdminCategory(editingCategory.value._id, payload)
        } else {
            await createAdminCategory(payload)
        }
        isModalOpen.value = false
        await Promise.all([loadCategories(), loadAllFacultyNames()])
    } catch (err) {
        alert(err.message || 'Thao tác không thành công')
    } finally {
        isSubmitting.value = false
    }
}

async function handleBannerFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    uploadingBanner.value = true
    try {
        const res = await uploadAdminCategoryBanner(file)
        categoryForm.value.bannerUrl = res.url
    } catch (err) {
        alert(err.message || 'Không thể tải ảnh lên')
    } finally {
        uploadingBanner.value = false
        e.target.value = ''
    }
}

async function toggleCategory(category) {
    try {
        await updateAdminCategory(category._id, {
            active: category.active === false,
        })
        category.active = category.active === false
    } catch (err) {
        alert(err.message || 'Không thể cập nhật trạng thái')
    }
}

async function removeCategory(category) {
    if (!window.confirm(`Bạn có chắc muốn xóa danh mục "${category.name}"?`)) return
    try {
        await deleteAdminCategory(category._id)
        await Promise.all([loadCategories(), loadAllFacultyNames()])
    } catch (err) {
        alert(err.message || 'Không thể xóa danh mục')
    }
}

async function seedDefaultCategories() {
    if (!window.confirm('Hệ thống sẽ đồng bộ danh mục Khoa/Trường CTU và ẩn danh mục "Đại cương & Môn chung" khỏi danh mục user. Dữ liệu tự tạo và bài viết cũ vẫn được giữ nguyên. Tiếp tục?')) return

    loading.value = true
    try {
        const result = await syncAdminCtuCategories()
        await Promise.all([loadCategories(), loadAllFacultyNames()])
        alert(result.message || `Đã đồng bộ thành công (Thêm mới: ${result.created}, Cập nhật: ${result.updated})!`)
    } catch (err) {
        alert(err.message || 'Không thể đồng bộ danh mục CTU')
    } finally {
        loading.value = false
    }
}

watch([search, type, status], () => { page.value = 1 })
watch([search, type, status, page], (_val, _old, onCleanup) => {
    const timer = window.setTimeout(loadCategories, 250)
    onCleanup(() => window.clearTimeout(timer))
})

onMounted(() => {
    loadCategories()
    loadAllFacultyNames()
})
</script>

<template>
    <section class="admin-shell">
        <!-- 1. Header & Thanh chuyển 2 Tab -->
        <div class="admin-header-row">
            <div>
                <h1 class="admin-page-heading">Quản lý Khoa ngành & Học phần</h1>
                <p class="admin-page-subheading">
                    Quản lý các Trường/Khoa/Viện CTU và chuẩn hóa danh mục Mã học phần cho thẻ tag bài viết.
                </p>
            </div>

            <!-- Nút hành động theo từng Tab -->
            <div v-if="activeTab === 'categories'" class="header-action-btns">
                <button class="btn-seed" :disabled="loading" title="Đồng bộ Khoa/Trường ĐH Cần Thơ"
                    @click="seedDefaultCategories">
                    <span>⚡ Nạp danh mục CTU</span>
                </button>
                <button class="btn-primary-add" @click="openCreateModal">
                    <Icon name="plus" :size="15" />
                    <span>Thêm Khoa / Danh mục</span>
                </button>
            </div>

            <div v-else class="header-action-btns">
                <button class="btn-seed" title="Nạp danh sách học phần chuẩn CTU"
                    @click="coursesTabRef?.handleSyncCtuCourses()">
                    <span>⚡ Nạp học phần CTU</span>
                </button>
                <button class="btn-primary-add" @click="coursesTabRef?.openCreateModal()">
                    <Icon name="plus" :size="15" />
                    <span>Thêm học phần</span>
                </button>
            </div>
        </div>

        <!-- THANH CHUYỂN TAB -->
        <div class="section-tabs" role="tablist">
            <button type="button" role="tab" class="section-tab-btn" :class="{ active: activeTab === 'categories' }"
                @click="activeTab = 'categories'">
                <span>Khoa / Trường & Chuyên mục</span>
                <span class="tab-badge">{{ pagination.total }}</span>
            </button>

            <button type="button" role="tab" class="section-tab-btn" :class="{ active: activeTab === 'courses' }"
                @click="activeTab = 'courses'">
                <span>Học phần (Tag môn học)</span>
                <span v-if="coursesTotal" class="tab-badge">{{ coursesTotal }}</span>
            </button>
        </div>

        <!-- TAB 1: KHOA / TRƯỜNG -->
        <template v-if="activeTab === 'categories'">
            <div v-if="error" class="admin-alert-error">{{ error }}</div>

            <div class="posts-card">
                <div class="top-pagination-bar">
                    <AdminPagination :pagination="pagination" :disabled="loading" @change="page = $event" />
                </div>

                <div class="filter-bar">
                    <div class="search-box">
                        <Icon name="search" :size="16" class="search-icon" />
                        <input v-model="search" type="text"
                            placeholder="Tìm kiếm theo tên khoa, chuyên mục, mô tả..." />
                        <button v-if="search" class="clear-search" @click="search = ''">×</button>
                    </div>

                    <div class="filter-actions">
                        <select v-model="type" class="custom-select">
                            <option value="all">Mọi loại nội dung</option>
                            <option value="both">Cả hai (Bài viết & Tài liệu)</option>
                            <option value="post">Chỉ bài viết</option>
                            <option value="document">Chỉ tài liệu</option>
                        </select>

                        <select v-model="status" class="custom-select">
                            <option value="all">Mọi trạng thái</option>
                            <option value="active">Đang hoạt động</option>
                            <option value="inactive">Đã tạm ẩn</option>
                        </select>

                        <button class="btn-reset" @click="search = ''; type = 'all'; status = 'all'">Đặt lại</button>
                    </div>
                </div>

                <div v-if="loading && !categories.length" class="empty-state">Đang tải danh mục…</div>
                <div v-else-if="!categories.length" class="empty-state">
                    <p>Chưa có danh mục nào trong CSDL.</p>
                    <button class="btn-seed-inline" @click="seedDefaultCategories">
                        Bấm vào đây để nạp danh mục mẫu CTU
                    </button>
                </div>

                <div v-else class="table-container">
                    <table class="posts-table">
                        <thead>
                            <tr>
                                <th class="col-cat-name">
                                    <div class="col-header-flex">
                                        <span>CHUYÊN KHOA / DANH MỤC</span>
                                        <span class="count-pill">{{ pagination.total }}</span>
                                    </div>
                                </th>
                                <th>MÔ TẢ CHI TIẾT</th>
                                <th>ÁP DỤNG CHO</th>
                                <th>TRẠNG THÁI</th>
                                <th style="text-align: right;">THAO TÁC</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="cat in categories" :key="cat._id" class="post-row">
                                <td class="col-cat-name">
                                    <div class="cat-name-flex">
                                        <span class="cat-avatar"
                                            :style="cat.bannerUrl ? {} : { background: cat.color || 'linear-gradient(135deg, #6366f1, #4f46e5)' }">
                                            <img v-if="cat.bannerUrl" :src="cat.bannerUrl" :alt="cat.name"
                                                class="cat-avatar-img" />
                                            <template v-else>{{ (cat.name || 'DM').slice(0, 2).toUpperCase()
                                            }}</template>
                                        </span>
                                        <div>
                                            <strong class="cat-title">{{ cat.name }}</strong>
                                            <small v-if="cat.slug" class="cat-slug">/{{ cat.slug }}</small>
                                        </div>
                                    </div>
                                </td>

                                <td>
                                    <span class="cat-desc" :title="cat.description">
                                        {{ cat.description || 'Chưa thiết lập mô tả' }}
                                    </span>
                                </td>

                                <td>
                                    <span v-if="cat.type === 'both'" class="type-pill pill-both">Cả hai (Bài &
                                        File)</span>
                                    <span v-else-if="cat.type === 'post'" class="type-pill pill-post">Chỉ bài
                                        viết</span>
                                    <span v-else class="type-pill pill-doc">Chỉ tài liệu</span>
                                </td>

                                <td>
                                    <button type="button" class="status-toggle-btn"
                                        :class="cat.active === false ? 'is-inactive' : 'is-active'"
                                        @click="toggleCategory(cat)">
                                        <span class="status-dot"></span>
                                        <span>{{ cat.active === false ? 'Đã tạm ẩn' : 'Hoạt động' }}</span>
                                    </button>
                                </td>

                                <td style="text-align: right; white-space: nowrap;">
                                    <button class="action-btn edit-btn" title="Chỉnh sửa danh mục"
                                        @click="openEditModal(cat)">
                                        <Icon name="arrow" :size="13" /> Sửa
                                    </button>
                                    <button class="action-btn delete-btn" title="Xóa danh mục"
                                        @click="removeCategory(cat)">
                                        <Icon name="close" :size="13" /> Xóa
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div class="pagination-footer">
                    <AdminPagination :pagination="pagination" :disabled="loading" @change="page = $event" />
                </div>
            </div>
        </template>

        <!-- TAB 2: HỌC PHẦN (TAG MÔN HỌC) -->
        <AdminCoursesTab v-show="activeTab === 'courses'" ref="coursesTabRef" :faculty-names="allFacultyNames"
            @update:total="coursesTotal = $event" />

        <!-- MODAL THÊM / SỬA KHOA NGÀNH -->
        <div v-if="isModalOpen" class="modal-backdrop" @mousedown.self="isModalOpen = false">
            <div class="modal-card-custom">
                <div class="modal-head">
                    <h3>{{ editingCategory ? 'Chỉnh sửa chuyên khoa' : 'Thêm chuyên khoa mới' }}</h3>
                    <button class="btn-close-modal" @click="isModalOpen = false">×</button>
                </div>

                <form class="modal-form" @submit.prevent="handleSaveCategory">
                    <label>
                        Tên khoa / Chuyên mục môn học *
                        <input v-model="categoryForm.name" placeholder="Ví dụ: Trường CNTT & TT, Kinh tế..." required
                            autofocus />
                    </label>

                    <label>
                        Phạm vi áp dụng
                        <select v-model="categoryForm.type">
                            <option value="both">Cả hai (Đăng bài thảo luận & Chia sẻ tài liệu)</option>
                            <option value="post">Chỉ áp dụng cho bài viết thảo luận</option>
                            <option value="document">Chỉ áp dụng cho kho tài liệu</option>
                        </select>
                    </label>

                    <label>
                        Mô tả ngắn gọn
                        <textarea v-model="categoryForm.description"
                            placeholder="Mô tả ngành học, các bộ môn hoặc mã học phần liên quan..." rows="3"></textarea>
                    </label>

                    <label>
                        Màu sắc đại diện cho chuyên khoa
                        <div class="color-picker-row">
                            <input v-model="categoryForm.color" type="color" class="color-circle-input" />
                            <span class="color-code">{{ categoryForm.color || '#10b981' }}</span>
                        </div>
                    </label>

                    <label>
                        Ảnh nền chuyên khoa (Không bắt buộc)
                        <div class="banner-upload-row">
                            <input v-model="categoryForm.bannerUrl"
                                placeholder="Dán link ảnh hoặc bấm Tải ảnh từ máy..." />
                            <label class="btn-upload-banner">
                                {{ uploadingBanner ? 'Đang tải...' : '📷 Tải ảnh' }}
                                <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif"
                                    :disabled="uploadingBanner" @change="handleBannerFileChange" />
                            </label>
                        </div>
                        <div v-if="categoryForm.bannerUrl" class="banner-preview-wrap">
                            <img :src="categoryForm.bannerUrl" alt="Xem trước ảnh nền" />
                            <button type="button" class="banner-clear-btn" title="Xóa ảnh"
                                @click="categoryForm.bannerUrl = ''">×</button>
                        </div>
                    </label>

                    <div class="modal-actions">
                        <button type="button" class="btn-cancel" @click="isModalOpen = false">Hủy</button>
                        <button type="submit" class="primary-button btn-save"
                            :disabled="isSubmitting || !categoryForm.name.trim()">
                            {{ isSubmitting ? 'Đang lưu...' : (editingCategory ? 'Lưu thay đổi' : 'Thêm danh mục') }}
                        </button>
                    </div>
                </form>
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
    align-items: center;
    margin-bottom: 16px;
    gap: 16px;
}

.admin-header-row>div:first-child {
    flex: 1;
    min-width: 0;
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
    gap: 10px;
    align-items: center;
    flex-shrink: 0;
}

@media (max-width: 820px) {
    .admin-header-row {
        flex-direction: column;
        align-items: flex-start;
    }
}

.btn-seed {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 600;
    background: #fef3c7;
    border: 1px solid #fde68a;
    color: #b45309;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s;
}

.btn-seed:hover:not(:disabled) {
    background: #fde68a;
    transform: translateY(-1px);
}

.btn-primary-add {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px;
    font-size: 13.5px;
    font-weight: 600;
    background: #2563eb;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s;
}

.btn-primary-add:hover {
    background: #1d4ed8;
    transform: translateY(-1px);
}

/* Thanh chuyển Tab */
.section-tabs {
    display: inline-flex;
    gap: 6px;
    padding: 4px;
    background: #e2e8f080;
    border-radius: 10px;
    margin-bottom: 18px;
}

.section-tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #475569;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
}

.section-tab-btn.active {
    background: #ffffff;
    color: #0f172a;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
}

.tab-badge {
    font-size: 11.5px;
    font-weight: 700;
    padding: 1px 7px;
    border-radius: 999px;
    background: #eff6ff;
    color: #2563eb;
}

.posts-card {
    background: #ffffff;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    overflow: hidden;
    margin-bottom: 40px;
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

.col-cat-name {
    min-width: 250px;
}

.cat-name-flex {
    display: flex;
    align-items: center;
    gap: 12px;
}

.cat-avatar {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    flex-shrink: 0;
}

.cat-title {
    font-size: 14px;
    color: #0f172a;
    display: block;
}

.cat-slug {
    color: #94a3b8;
    font-size: 12px;
}

.cat-desc {
    font-size: 13.5px;
    color: #64748b;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    max-width: 320px;
    line-height: 1.45;
}

.type-pill {
    font-size: 11.5px;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 6px;
}

.pill-both {
    background: #f5f3ff;
    color: #7c3aed;
    border: 1px solid #ede9fe;
}

.pill-post {
    background: #eff6ff;
    color: #2563eb;
    border: 1px solid #dbeafe;
}

.pill-doc {
    background: #ecfdf5;
    color: #059669;
    border: 1px solid #a7f3d0;
}

.status-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.2s;
}

.status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
}

.status-toggle-btn.is-active {
    background: #f0fdf4;
    border-color: #bbf7d0;
    color: #16a34a;
}

.status-toggle-btn.is-active .status-dot {
    background: #16a34a;
}

.status-toggle-btn.is-inactive {
    background: #fef2f2;
    border-color: #fecaca;
    color: #dc2626;
}

.status-toggle-btn.is-inactive .status-dot {
    background: #dc2626;
}

.action-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 12px;
    font-size: 12.5px;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    border: 1px solid transparent;
    margin-left: 6px;
}

.edit-btn {
    background: #eff6ff;
    border-color: #dbeafe;
    color: #2563eb;
}

.edit-btn:hover {
    background: #dbeafe;
}

.delete-btn {
    background: #fef2f2;
    border-color: #fee2e2;
    color: #dc2626;
}

.delete-btn:hover {
    background: #fee2e2;
}

.empty-state {
    padding: 48px 20px;
    text-align: center;
    color: #94a3b8;
}

.btn-seed-inline {
    margin-top: 10px;
    padding: 8px 16px;
    background: #2563eb;
    color: #fff;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-weight: 600;
}

.pagination-footer {
    padding-inline: 20px;
    border-top: 1px solid #f1f5f9;
}

.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999;
    padding: 16px;
}

.modal-card-custom {
    background: #ffffff;
    width: 100%;
    max-width: 480px;
    border-radius: 14px;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
    overflow: hidden;
}

.modal-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid #f1f5f9;
}

.modal-head h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: #0f172a;
}

.btn-close-modal {
    background: transparent;
    border: none;
    font-size: 20px;
    color: #94a3b8;
    cursor: pointer;
}

.modal-form {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.modal-form label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: #334155;
}

.modal-form input,
.modal-form select,
.modal-form textarea {
    padding: 8px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 13.5px;
    color: #0f172a;
    outline: none;
    font-family: inherit;
}

.color-picker-row {
    display: flex;
    align-items: center;
    gap: 10px;
}

.color-circle-input {
    width: 44px;
    height: 36px;
    padding: 2px !important;
    cursor: pointer;
}

.color-code {
    font-family: monospace;
    font-size: 13px;
    color: #475569;
}

.modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 8px;
}

.btn-cancel {
    padding: 8px 16px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-weight: 600;
    color: #475569;
    cursor: pointer;
}

.btn-save {
    padding: 8px 18px;
}

.top-pagination-bar {
    padding-inline: 20px;
    border-bottom: 1px solid #f1f5f9;
}

.banner-upload-row {
    display: flex;
    gap: 8px;
    align-items: center;
}

.banner-upload-row input {
    flex: 1;
    min-width: 0;
}

.btn-upload-banner {
    flex-shrink: 0;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #334155;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-direction: row !important;
}

.btn-upload-banner:hover {
    background: #e2e8f0;
}

.banner-preview-wrap {
    position: relative;
    margin-top: 6px;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid #e2e8f0;
    height: 96px;
    background: #f8fafc;
}

.banner-preview-wrap img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.banner-clear-btn {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 0;
    background: rgba(15, 23, 42, 0.7);
    color: #fff;
    cursor: pointer;
    font-size: 14px;
    line-height: 1;
    display: grid;
    place-items: center;
}

.cat-avatar {
    overflow: hidden;
    /* Thêm dòng này để bo góc ảnh thumbnail */
}

.cat-avatar-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}
</style>