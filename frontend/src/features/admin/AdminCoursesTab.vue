<!-- src/features/admin/AdminCoursesTab.vue -->
<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import AdminPagination from './AdminPagination.vue'
import Icon from '../../components/Icon.vue'
import {
    getAdminCourses,
    createAdminCourse,
    updateAdminCourse,
    deleteAdminCourse,
    syncAdminCtuCourses,
} from '../../api/admin.js'

const props = defineProps({
    facultyNames: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:total'])

const courses = ref([])
const loading = ref(false)
const error = ref('')

// Bộ lọc & phân trang
const search = ref('')
const category = ref('all')
const scope = ref('all') // 'all' | 'general' | 'faculty'
const status = ref('all')
const page = ref(1)
const pagination = ref({ page: 1, limit: 15, total: 0, totalPages: 0 })

// Modal Thêm / Sửa học phần
const isModalOpen = ref(false)
const editingCourse = ref(null)
const isSubmitting = ref(false)
const courseForm = ref({
    code: '',
    name: '',
    credits: 3,
    faculties: [],
    isGeneral: false,
})

const selectableFaculties = computed(() =>
    props.facultyNames.filter((n) => n && n !== 'Tất cả' && n !== 'Đại cương & Môn chung')
)

async function loadCourses() {
    loading.value = true
    error.value = ''
    try {
        const result = await getAdminCourses({
            page: page.value,
            limit: pagination.value.limit,
            search: search.value,
            category: category.value,
            scope: scope.value,
            status: status.value,
        })
        courses.value = result.courses || []
        pagination.value = result.pagination || pagination.value
        emit('update:total', pagination.value.total || 0)
    } catch (err) {
        error.value = err.message || 'Không thể tải danh sách học phần'
    } finally {
        loading.value = false
    }
}

function openCreateModal() {
    editingCourse.value = null
    courseForm.value = {
        code: '',
        name: '',
        credits: 3,
        faculties: selectableFaculties.value.slice(0, 1),
        isGeneral: false,
    }
    isModalOpen.value = true
}

function openEditModal(course) {
    editingCourse.value = course
    const faculties = Array.isArray(course.faculties) && course.faculties.length
        ? course.faculties
        : (course.category && course.category !== 'Đại cương & Môn chung' ? [course.category] : [])
    courseForm.value = {
        code: course.code,
        name: course.name,
        credits: course.credits ?? 3,
        faculties: [...faculties],
        isGeneral: Boolean(course.isGeneral),
    }
    isModalOpen.value = true
}

async function handleSaveCourse() {
    const code = courseForm.value.code.trim().toUpperCase()
    const name = courseForm.value.name.trim()
    if (!code || !name) return
    if (!courseForm.value.faculties.length) {
        alert('Hãy chọn ít nhất một Khoa / Trường áp dụng học phần này.')
        return
    }

    isSubmitting.value = true
    try {
        const payload = {
            code,
            name,
            credits: Number(courseForm.value.credits) || 3,
            isGeneral: Boolean(courseForm.value.isGeneral),
            faculties: [...courseForm.value.faculties],
            category: courseForm.value.faculties[0],
        }

        if (editingCourse.value) {
            await updateAdminCourse(editingCourse.value._id, payload)
        } else {
            await createAdminCourse(payload)
        }
        isModalOpen.value = false
        await loadCourses()
    } catch (err) {
        alert(err.message || 'Không thể lưu học phần')
    } finally {
        isSubmitting.value = false
    }
}

async function toggleCourse(course) {
    try {
        await updateAdminCourse(course._id, { active: course.active === false })
        course.active = course.active === false
    } catch (err) {
        alert(err.message || 'Không thể cập nhật trạng thái')
    }
}

async function removeCourse(course) {
    if (!window.confirm(`Bạn có chắc muốn xóa học phần "${course.code} - ${course.name}"?`)) return
    try {
        await deleteAdminCourse(course._id)
        await loadCourses()
    } catch (err) {
        alert(err.message || 'Không thể xóa học phần')
    }
}

async function handleSyncCtuCourses() {
    if (!window.confirm('Hệ thống sẽ nạp/cập nhật danh sách Học phần chuẩn CTU (gồm các Môn chung và môn cốt lõi). Tiếp tục?')) return
    loading.value = true
    try {
        const res = await syncAdminCtuCourses()
        await loadCourses()
        alert(res.message || 'Đã đồng bộ học phần CTU thành công!')
    } catch (err) {
        alert(err.message || 'Lỗi khi đồng bộ học phần CTU')
    } finally {
        loading.value = false
    }
}

watch([search, category, scope, status], () => { page.value = 1 })
watch([search, category, scope, status, page], (_v, _o, onCleanup) => {
    const timer = window.setTimeout(loadCourses, 250)
    onCleanup(() => window.clearTimeout(timer))
})

onMounted(loadCourses)

defineExpose({
    handleSyncCtuCourses,
    openCreateModal,
    loadCourses,
})
</script>

<template>
    <div>
        <div v-if="error" class="admin-alert-error">{{ error }}</div>

        <div class="posts-card">
            <div class="top-pagination-bar">
                <AdminPagination :pagination="pagination" :disabled="loading" @change="page = $event" />
            </div>

            <!-- Thanh lọc học phần -->
            <div class="filter-bar">
                <div class="search-box">
                    <Icon name="search" :size="16" class="search-icon" />
                    <input v-model="search" type="text" placeholder="Tìm theo mã học phần (CT177) hoặc tên môn..." />
                    <button v-if="search" class="clear-search" @click="search = ''">×</button>
                </div>

                <div class="filter-actions">
                    <select v-model="scope" class="custom-select">
                        <option value="all">Mọi phạm vi</option>
                        <option value="general">Chỉ môn đại cương</option>
                        <option value="faculty">Môn theo Khoa / Trường</option>
                    </select>

                    <select v-model="category" class="custom-select" style="max-width: 210px;">
                        <option value="all">Mọi Khoa / Trường</option>
                        <option v-for="fac in selectableFaculties" :key="fac" :value="fac">
                            {{ fac }}
                        </option>
                    </select>

                    <select v-model="status" class="custom-select">
                        <option value="all">Mọi trạng thái</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="inactive">Đã tạm ẩn</option>
                    </select>

                    <button class="btn-reset" @click="search = ''; category = 'all'; scope = 'all'; status = 'all'">
                        Đặt lại
                    </button>
                </div>
            </div>

            <div v-if="loading && !courses.length" class="empty-state">Đang tải danh sách học phần…</div>
            <div v-else-if="!courses.length" class="empty-state">
                <p>Chưa có học phần nào phù hợp trong CSDL.</p>
                <button class="btn-seed-inline" @click="handleSyncCtuCourses">
                    Bấm vào đây để nạp học phần mẫu CTU
                </button>
            </div>

            <div v-else class="table-container">
                <table class="posts-table">
                    <thead>
                        <tr>
                            <th>
                                <div class="col-header-flex">
                                    <span>MÃ HỌC PHẦN</span>
                                    <span class="count-pill">{{ pagination.total }}</span>
                                </div>
                            </th>
                            <th>TÊN HỌC PHẦN</th>
                            <th>TÍN CHỈ</th>
                            <th>PHẠM VI / KHOA TRƯỜNG</th>
                            <th>TRẠNG THÁI</th>
                            <th style="text-align: right;">THAO TÁC</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="c in courses" :key="c._id" class="post-row">
                            <td>
                                <span class="course-code-badge">{{ c.code }}</span>
                            </td>
                            <td>
                                <strong class="course-name-text">{{ c.name }}</strong>
                            </td>
                            <td>
                                <span class="credits-text">{{ c.credits ?? 3 }} TC</span>
                            </td>
                            <td>
                                <span v-if="c.isGeneral" class="scope-pill scope-general">
                                    ★ Môn đại cương
                                </span>
                                <span v-else class="scope-pill scope-faculty">
                                    {{ c.faculties?.length ? c.faculties.join(' · ') : c.category }}
                                </span>
                                <small v-if="c.isGeneral && c.faculties?.length" class="course-faculty-list">
                                    {{ c.faculties.join(' · ') }}
                                </small>
                            </td>
                            <td>
                                <button type="button" class="status-toggle-btn"
                                    :class="c.active === false ? 'is-inactive' : 'is-active'" @click="toggleCourse(c)">
                                    <span class="status-dot"></span>
                                    <span>{{ c.active === false ? 'Đã tạm ẩn' : 'Hoạt động' }}</span>
                                </button>
                            </td>
                            <td style="text-align: right; white-space: nowrap;">
                                <button class="action-btn edit-btn" @click="openEditModal(c)">
                                    <Icon name="arrow" :size="13" /> Sửa
                                </button>
                                <button class="action-btn delete-btn" @click="removeCourse(c)">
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

        <!-- MODAL THÊM / SỬA HỌC PHẦN -->
        <div v-if="isModalOpen" class="modal-backdrop" @mousedown.self="isModalOpen = false">
            <div class="modal-card-custom">
                <div class="modal-head">
                    <h3>{{ editingCourse ? 'Chỉnh sửa học phần' : 'Thêm học phần mới' }}</h3>
                    <button class="btn-close-modal" @click="isModalOpen = false">×</button>
                </div>

                <form class="modal-form" @submit.prevent="handleSaveCourse">
                    <div class="form-row-2">
                        <label>
                            Mã học phần *
                            <input v-model="courseForm.code" placeholder="VD: CT177" required autofocus
                                style="text-transform: uppercase;" />
                        </label>
                        <label>
                            Số tín chỉ
                            <input v-model.number="courseForm.credits" type="number" min="0" max="20" />
                        </label>
                    </div>

                    <label>
                        Tên học phần *
                        <input v-model="courseForm.name" placeholder="VD: Cấu trúc dữ liệu" required />
                    </label>

                    <label class="checkbox-inline">
                        <input v-model="courseForm.isGeneral" type="checkbox" />
                        <span>Đây là <b>môn đại cương</b></span>
                    </label>

                    <div class="faculty-selector-field">
                        <span class="faculty-selector-title">Thuộc Khoa / Trường *</span>
                        <div class="faculty-selector">
                            <label v-for="fac in selectableFaculties" :key="fac" class="faculty-option">
                                <input v-model="courseForm.faculties" type="checkbox" :value="fac" />
                                <span>{{ fac }}</span>
                            </label>
                        </div>
                    </div>

                    <div class="modal-actions">
                        <button type="button" class="btn-cancel" @click="isModalOpen = false">Hủy</button>
                        <button type="submit" class="primary-button btn-save"
                            :disabled="isSubmitting || !courseForm.code.trim() || !courseForm.name.trim()">
                            {{ isSubmitting ? 'Đang lưu...' : (editingCourse ? 'Lưu thay đổi' : 'Thêm học phần') }}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>

<style scoped>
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
    gap: 10px;
    padding: 14px 20px;
    border-bottom: 1px solid #e2e8f0;
}

.search-box {
    position: relative;
    flex: 1;
    min-width: 220px;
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
    flex-wrap: wrap;
    gap: 8px;
}

.custom-select {
    padding: 8px 10px;
    font-size: 13px;
    color: #334155;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    cursor: pointer;
}

.btn-reset {
    padding: 8px 12px;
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

.course-faculty-list {
    display: block;
    margin-top: 4px;
    color: #64748b;
}

.faculty-selector-field {
    display: grid;
    gap: 8px;
}

.faculty-selector-title {
    font-weight: 600;
}

.faculty-selector {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 6px 12px;
    max-height: 180px;
    overflow-y: auto;
    padding: 10px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
}

.faculty-option {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-weight: 400;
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
    padding: 12px 16px;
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

.course-code-badge {
    display: inline-block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12.5px;
    font-weight: 700;
    padding: 4px 9px;
    border-radius: 6px;
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #dbeafe;
}

.course-name-text {
    font-size: 13.5px;
    color: #0f172a;
}

.credits-text {
    font-size: 13px;
    font-weight: 600;
    color: #475569;
}

.scope-pill {
    display: inline-block;
    font-size: 12px;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 6px;
}

.scope-general {
    background: #e0f2fe;
    color: #0369a1;
    border: 1px solid #bae6fd;
}

.scope-faculty {
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #e2e8f0;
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
    padding: 6px 11px;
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

.delete-btn {
    background: #fef2f2;
    border-color: #fee2e2;
    color: #dc2626;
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

/* Modal */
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
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.12);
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

.form-row-2 {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 12px;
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

.modal-form label.checkbox-inline {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    font-weight: 500;
    cursor: pointer;
}

.checkbox-inline input[type="checkbox"] {
    width: 16px;
    height: 16px;
    accent-color: #2563eb;
}

.import-guide {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.5;
    color: #475569;
    background: #f8fafc;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
}

.modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 4px;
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
</style>