<!-- src/features/admin/AdminSettingsPage.vue -->
<script setup>
import { computed, ref, onMounted } from 'vue'
import Icon from '../../components/Icon.vue'
import { getAdminSettings, updateAdminSetting } from '../../api/admin.js'

const emit = defineEmits(['setting-updated'])
const loading = ref(false)
const savingKey = ref(null)
const activeTab = ref('all') // 'all' | 'general' | 'moderation' | 'storage' | 'ai' | 'security'
const searchTerm = ref('')
const toast = ref({ text: '', type: 'success' })
let toastTimer = null

function showToast(text, type = 'success') {
    toast.value = { text, type }
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
        toast.value = { text: '', type: 'success' }
    }, 3000)
}

// Bảng cấu hình hệ thống
const defaults = {
    // 1. Cấu hình chung & Thương hiệu
    siteName: 'StudyHub CTU',
    siteTagline: 'Cùng nhau học hỏi, chia sẻ và tiến bộ mỗi ngày.',
    contactEmail: 'admin@ctu.edu.vn',
    maintenanceMode: false,

    // 2. Kiểm duyệt & Cộng đồng
    autoApprovePosts: true,
    autoApproveDocuments: false,
    reportThresholdToHide: 5,

    // 3. Tệp tin & Lưu trữ
    maxUploadSizeMB: 15,
    allowedFileTypes: '.pdf, .docx, .txt',
    enableDocPreview: true,

    // 4. Trợ lý AI StudyHub (MỚI)
    enableAiAssistant: true,
    aiDefaultModel: 'openai/gpt-oss-20b',
    maxQuizQuestions: 30,
    aiRateLimitPerHour: 60,

    // 5. Tài khoản & Bảo mật CTU
    requireStudentEmail: true,
}
const settings = ref({ ...defaults })

// Tải cấu hình từ Backend MongoDB
async function loadSettings() {
    loading.value = true
    try {
        const res = await getAdminSettings()
        if (res) {
            // Xử lý dữ liệu trả về dạng mảng [{key, value}] hoặc object
            if (Array.isArray(res)) {
                res.forEach((item) => {
                    if (item.key && item.key in settings.value) {
                        settings.value[item.key] = item.value
                    }
                })
            } else if (typeof res === 'object') {
                const data = res.settings || res
                Object.keys(data).forEach((key) => {
                    if (key in settings.value) {
                        settings.value[key] = data[key]
                    }
                })
            }
        }
    } catch (err) {
        showToast(err.message || 'Không thể tải cấu hình từ máy chủ', 'error')
    } finally {
        loading.value = false
    }
}

// Lưu từng tham số cụ thể vào MongoDB
async function saveField(key) {
    if (savingKey.value || loading.value) return false
    savingKey.value = key
    try {
        const saved = await updateAdminSetting(key, settings.value[key])
        settings.value[key] = saved.value
        emit('setting-updated', saved)
        showToast('Đã lưu cài đặt.')
        return true
    } catch (err) {
        showToast(err.message || `Lưu "${key}" thất bại`, 'error')
        return false
    } finally {
        savingKey.value = null
    }
}

// Bật/tắt công tắc và tự động lưu ngay
async function handleToggle(key) {
    if (savingKey.value || loading.value) return
    const previous = settings.value[key]
    settings.value[key] = !previous
    if (!await saveField(key)) settings.value[key] = previous
}

// Nạp lại cấu hình khuyến nghị cho ĐH Cần Thơ
async function restoreCtuDefaults() {
    if (!window.confirm('Khôi phục toàn bộ thông số về mặc định?')) return

    loading.value = true
    try {
        for (const [key, val] of Object.entries(defaults)) {
            const saved = await updateAdminSetting(key, val)
            settings.value[key] = saved.value
            emit('setting-updated', saved)
        }
        showToast('Đã khôi phục cấu hình mặc định thành công!')
    } catch (err) {
        showToast(err.message || 'Chưa khôi phục được toàn bộ cài đặt.', 'error')
    } finally {
        loading.value = false
    }
}

// Lọc tìm kiếm cài đặt
const filteredKeys = computed(() => {
    const term = searchTerm.value.trim().toLowerCase()
    return (keys) => {
        if (!term) return true
        return keys.some((k) => k.toLowerCase().includes(term) || String(settings.value[k]).toLowerCase().includes(term))
    }
})

onMounted(loadSettings)
</script>

<template>
    <section class="admin-shell">
        <!-- 1. Header -->
        <div class="admin-header-row">
            <div>
                <h1 class="admin-page-heading">Cài đặt & Thông số hệ thống</h1>
                <p class="admin-page-subheading">Quản lý tham số vận hành, chính sách kiểm duyệt, lưu trữ và mô hình Trí
                    tuệ nhân tạo (AI).</p>
            </div>
            <div class="header-action-btns">
                <button class="btn-seed" :disabled="loading || Boolean(savingKey)"
                    title="Đặt lại các thông số chuẩn CTU" @click="restoreCtuDefaults">
                    <span>Mặc định</span>
                </button>
                <button class="btn-refresh" :disabled="loading || Boolean(savingKey)" @click="loadSettings">
                    <Icon name="history" :size="15" />
                    <span>Làm mới</span>
                </button>
            </div>
        </div>

        <!-- Thông báo Toast -->
        <div v-if="toast.text" class="alert-banner" :class="toast.type">
            <span>{{ toast.type === 'error' ? '✕' : '✓' }}</span>
            <span>{{ toast.text }}</span>
        </div>

        <!-- 2. Thẻ Tabs & Bộ lọc -->
        <div class="posts-card">
            <div class="filter-bar">
                <div class="settings-nav-tabs">
                    <button type="button" class="tab-btn" :class="{ active: activeTab === 'all' }"
                        @click="activeTab = 'all'">
                        Tất cả cấu hình
                    </button>
                    <button type="button" class="tab-btn" :class="{ active: activeTab === 'general' }"
                        @click="activeTab = 'general'">
                        <Icon name="settings" :size="14" /> Chung
                    </button>
                    <button type="button" class="tab-btn" :class="{ active: activeTab === 'moderation' }"
                        @click="activeTab = 'moderation'">
                        <Icon name="flag" :size="14" /> Kiểm duyệt
                    </button>
                    <button type="button" class="tab-btn" :class="{ active: activeTab === 'storage' }"
                        @click="activeTab = 'storage'">
                        <Icon name="upload" :size="14" /> Tải lên & File
                    </button>
                    <button type="button" class="tab-btn tab-ai" :class="{ active: activeTab === 'ai' }"
                        @click="activeTab = 'ai'">
                        <Icon name="spark" :size="14" /> Trí tuệ nhân tạo AI
                    </button>
                    <button type="button" class="tab-btn" :class="{ active: activeTab === 'security' }"
                        @click="activeTab = 'security'">
                        <Icon name="users" :size="14" /> Xác thực CTU
                    </button>
                </div>

                <div class="search-box">
                    <Icon name="search" :size="16" class="search-icon" />
                    <input v-model="searchTerm" placeholder="Tìm kiếm nhanh thông số cài đặt..." />
                    <button v-if="searchTerm" class="clear-search" @click="searchTerm = ''">×</button>
                </div>
            </div>

            <div v-if="loading" class="empty-state">Đang tải cấu hình hệ thống...</div>

            <!-- 3. DANH SÁCH CÁC MỤC CÀI ĐẶT -->
            <div v-else class="settings-content-wrapper">

                <!-- NHÓM 1: CẤU HÌNH NỀN TẢNG & THƯƠNG HIỆU -->
                <section
                    v-if="['all', 'general'].includes(activeTab) && filteredKeys(['siteName', 'siteTagline', 'contactEmail', 'maintenanceMode'])"
                    class="setting-group-box">
                    <div class="group-header">
                        <div class="group-icon-wrap blue">
                            <Icon name="settings" :size="18" />
                        </div>
                        <div>
                            <h3>Thông tin nền tảng & Thương hiệu</h3>
                            <p>Tên diễn đàn, khẩu hiệu và chế độ hoạt động chung</p>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Tên nền tảng (Site Name)</strong>
                            <small>Hiển thị trên thanh đầu trang, tiêu đề tab và trang đăng nhập</small>
                        </div>
                        <div class="row-control">
                            <input v-model="settings.siteName" class="custom-input" maxlength="60"
                                aria-label="Tên nền tảng" />
                            <button class="btn-save-item" :disabled="Boolean(savingKey)" @click="saveField('siteName')">
                                {{ savingKey === 'siteName' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Khẩu hiệu diễn đàn (Tagline)</strong>
                            <small>Mô tả ngắn gọn mục đích cộng đồng học tập sinh viên</small>
                        </div>
                        <div class="row-control">
                            <input v-model="settings.siteTagline" maxlength="160" class="custom-input wide" />
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('siteTagline')">
                                {{ savingKey === 'siteTagline' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Email hỗ trợ sinh viên</strong>
                            <small>Địa chỉ hiển thị trong mục Email hỗ trợ ở chân cột phải của Bảng tin.</small>
                        </div>
                        <div class="row-control">
                            <input v-model="settings.contactEmail" type="email" class="custom-input" />
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('contactEmail')">
                                {{ savingKey === 'contactEmail' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                    <div class="setting-row highlight-danger">
                        <div class="row-info">
                            <strong class="text-danger">Chế độ bảo trì diễn đàn (Maintenance Mode)</strong>
                            <small>Khi bật, chỉ Quản trị viên mới được đăng nhập, sinh viên sẽ thấy thông báo bảo
                                trì</small>
                        </div>
                        <div class="row-control">
                            <label class="switch-toggle">
                                <input type="checkbox" :disabled="Boolean(savingKey)"
                                    :checked="settings.maintenanceMode" @change="handleToggle('maintenanceMode')" />
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>
                </section>

                <!-- NHÓM 2: KIỂM DUYỆT BÀI ĐĂNG & CỘNG ĐỒNG -->
                <section
                    v-if="['all', 'moderation'].includes(activeTab) && filteredKeys(['autoApprovePosts', 'autoApproveDocuments', 'reportThresholdToHide'])"
                    class="setting-group-box">
                    <div class="group-header">
                        <div class="group-icon-wrap amber">
                            <Icon name="flag" :size="18" />
                        </div>
                        <div>
                            <h3>Kiểm duyệt nội dung & Báo cáo</h3>
                            <p>Quy tắc phê duyệt bài viết, tài liệu và xử lý phản ánh vi phạm</p>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Tự động xuất bản Hỏi đáp & Thảo luận</strong>
                            <small>Bài viết mới của sinh viên xuất hiện ngay lập tức mà không cần Admin duyệt
                                trước</small>
                        </div>
                        <div class="row-control">
                            <label class="switch-toggle">
                                <input type="checkbox" :disabled="Boolean(savingKey)"
                                    :checked="settings.autoApprovePosts" @change="handleToggle('autoApprovePosts')" />
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Tự động xuất bản tài liệu tải lên</strong>
                            <small>Khi tắt, tài liệu mới chuyển vào hàng đợi kiểm duyệt.</small>
                        </div>
                        <div class="row-control">
                            <label class="switch-toggle">
                                <input type="checkbox" :disabled="Boolean(savingKey)"
                                    :checked="settings.autoApproveDocuments"
                                    @change="handleToggle('autoApproveDocuments')" />
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Ngưỡng báo cáo tự động ẩn bài</strong>
                            <small>Số lượt sinh viên cắm cờ vi phạm để hệ thống tự động tạm ẩn bài viết (Mặc định: 5
                                lượt)</small>
                        </div>
                        <div class="row-control">
                            <input v-model.number="settings.reportThresholdToHide" type="number" min="1" max="50"
                                class="custom-input number-input" />
                            <span class="unit-text">lượt</span>
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('reportThresholdToHide')">
                                {{ savingKey === 'reportThresholdToHide' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                </section>

                <!-- NHÓM 3: TÀI LIỆU & LƯU TRỮ TỆP -->
                <section
                    v-if="['all', 'storage'].includes(activeTab) && filteredKeys(['maxUploadSizeMB', 'allowedFileTypes', 'enableDocPreview'])"
                    class="setting-group-box">
                    <div class="group-header">
                        <div class="group-icon-wrap green">
                            <Icon name="upload" :size="18" />
                        </div>
                        <div>
                            <h3>Giới hạn tệp tin & Bộ nhớ Cloudinary</h3>
                            <p>Quy định dung lượng và định dạng tài liệu học tập được chia sẻ</p>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Dung lượng tối đa mỗi tệp (MB)</strong>
                            <small>Áp dụng cho từng tệp tài liệu, từ 1 đến 15 MB.</small>
                        </div>
                        <div class="row-control">
                            <input v-model.number="settings.maxUploadSizeMB" type="number" min="1" max="15"
                                class="custom-input number-input" />
                            <span class="unit-text">MB</span>
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('maxUploadSizeMB')">
                                {{ savingKey === 'maxUploadSizeMB' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Định dạng tệp được phép tải lên</strong>
                            <small>Nhập các định dạng được phép trong .pdf, .docx, .txt, cách nhau bằng dấu
                                phẩy.</small>
                        </div>
                        <div class="row-control">
                            <input v-model="settings.allowedFileTypes" class="custom-input wide" />
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('allowedFileTypes')">
                                {{ savingKey === 'allowedFileTypes' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Xem trước tài liệu trực tuyến</strong>
                            <small>Cho phép xem trực tiếp tệp PDF hoặc Word mà không bắt buộc phải tải về máy</small>
                        </div>
                        <div class="row-control">
                            <label class="switch-toggle">
                                <input type="checkbox" :disabled="Boolean(savingKey)"
                                    :checked="settings.enableDocPreview" @change="handleToggle('enableDocPreview')" />
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>
                </section>

                <!-- NHÓM 4: CẤU HÌNH TRÍ TUỆ NHÂN TẠO (AI ASSISTANT) - ĐẶC BIỆT ĂN ĐIỂM LUẬN VĂN -->
                <section
                    v-if="['all', 'ai'].includes(activeTab) && filteredKeys(['enableAiAssistant', 'aiDefaultModel', 'maxQuizQuestions', 'aiRateLimitPerHour'])"
                    class="setting-group-box highlight-ai">
                    <div class="group-header">
                        <div class="group-icon-wrap purple">
                            <Icon name="spark" :size="18" />
                        </div>
                        <div>
                            <h3>Trợ lý học tập Trí tuệ nhân tạo (Groq Cloud AI)</h3>
                            <p>Cấu hình mô hình ngôn ngữ lớn (LLM), hạn mức gọi API và tạo câu hỏi ôn tập</p>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Kích hoạt Trợ lý AI toàn hệ thống</strong>
                            <small>Mở tính năng Tóm tắt, Luyện trắc nghiệm và Chatbot hỏi đáp cho sinh viên CTU</small>
                        </div>
                        <div class="row-control">
                            <label class="switch-toggle">
                                <input type="checkbox" :disabled="Boolean(savingKey)"
                                    :checked="settings.enableAiAssistant" @change="handleToggle('enableAiAssistant')" />
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Mô hình AI mặc định (Groq Model)</strong>
                            <small>Mô hình được ưu tiên khi gửi yêu cầu tới Groq.</small>
                        </div>
                        <div class="row-control">
                            <select v-model="settings.aiDefaultModel" class="custom-select"
                                :disabled="Boolean(savingKey)" @change="saveField('aiDefaultModel')">
                                <option value="openai/gpt-oss-120b">GPT-OSS 120B (Khuyên dùng - Cực thông minh)</option>
                                <option value="openai/gpt-oss-20b">GPT-OSS 20B (Phản hồi tức thì, siêu nhẹ)</option>
                            </select>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Số câu hỏi trắc nghiệm tối đa</strong>
                            <small>Giới hạn số lượng câu trắc nghiệm AI sinh ra trong 1 lần tải tài liệu</small>
                        </div>
                        <div class="row-control">
                            <input v-model.number="settings.maxQuizQuestions" type="number" min="5" max="50"
                                class="custom-input number-input" />
                            <span class="unit-text">câu</span>
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('maxQuizQuestions')">
                                {{ savingKey === 'maxQuizQuestions' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Giới hạn lượt gọi AI mỗi giờ (Rate Limit)</strong>
                            <small>Số yêu cầu tạo nội dung AI tối đa mỗi giờ cho mỗi tài khoản.</small>
                        </div>
                        <div class="row-control">
                            <input v-model.number="settings.aiRateLimitPerHour" type="number" min="10" max="300"
                                class="custom-input number-input" />
                            <span class="unit-text">lượt/h</span>
                            <button class="btn-save-item" :disabled="Boolean(savingKey)"
                                @click="saveField('aiRateLimitPerHour')">
                                {{ savingKey === 'aiRateLimitPerHour' ? '...' : 'Lưu' }}
                            </button>
                        </div>
                    </div>
                </section>

                <!-- NHÓM 5: TÀI KHOẢN & XÁC THỰC SINH VIÊN CTU -->
                <section v-if="['all', 'security'].includes(activeTab) && filteredKeys(['requireStudentEmail'])"
                    class="setting-group-box">
                    <div class="group-header">
                        <div class="group-icon-wrap teal">
                            <Icon name="users" :size="18" />
                        </div>
                        <div>
                            <h3>Xác thực danh tính Sinh viên ĐH Cần Thơ</h3>
                            <p>Quy định cổng đăng nhập và tiêu chuẩn email trường</p>
                        </div>
                    </div>

                    <div class="setting-row">
                        <div class="row-info">
                            <strong>Chỉ chấp nhận email CTU</strong>
                            <small>Giới hạn đăng nhập của thành viên theo email sinh viên hoặc cán bộ CTU.</small>
                        </div>
                        <div class="row-control">
                            <label class="switch-toggle">
                                <input type="checkbox" :disabled="Boolean(savingKey)"
                                    :checked="settings.requireStudentEmail"
                                    @change="handleToggle('requireStudentEmail')" />
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>


                </section>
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
    flex-wrap: wrap;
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
    gap: 10px;
    align-items: center;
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

/* Alert Banner */
.alert-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    border-radius: 8px;
    font-size: 13.5px;
    font-weight: 600;
    margin-bottom: 16px;
    animation: fadeIn 0.2s ease-out;
}

.alert-banner.success {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    color: #16a34a;
}

.alert-banner.error {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #dc2626;
}

/* Thẻ Card */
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
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    padding: 14px 20px;
    border-bottom: 1px solid #e2e8f0;
    background: #fafafa;
}

.settings-nav-tabs {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #64748b;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
}

.tab-btn:hover {
    background: #f8fafc;
    color: #0f172a;
}

.tab-btn.active {
    background: #2563eb !important;
    border-color: #2563eb !important;
    color: #ffffff !important;
    box-shadow: 0 2px 6px rgba(37, 99, 235, 0.2);
}

.tab-btn.active svg {
    color: #ffffff !important;
}

.tab-btn.tab-ai.active {
    background: #7c3aed !important;
    border-color: #7c3aed !important;
}

.search-box {
    position: relative;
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
    font-size: 13px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    outline: none;
    background: #ffffff;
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

/* Khối Nội Dung Cài Đặt */
.settings-content-wrapper {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 20px;
}

.setting-group-box {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 18px 20px;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}

.setting-group-box.highlight-ai {
    border-color: #ddd6fe;
    background: #fcfaff;
}

.group-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid #f1f5f9;
}

.group-header h3 {
    margin: 0 0 2px 0;
    font-size: 15.5px;
    font-weight: 700;
    color: #0f172a;
}

.group-header p {
    margin: 0;
    font-size: 12.5px;
    color: #64748b;
}

.group-icon-wrap {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.group-icon-wrap.blue {
    background: #eff6ff;
    color: #2563eb;
}

.group-icon-wrap.amber {
    background: #fffbeb;
    color: #d97706;
}

.group-icon-wrap.green {
    background: #ecfdf5;
    color: #059669;
}

.group-icon-wrap.purple {
    background: #f5f3ff;
    color: #7c3aed;
}

.group-icon-wrap.teal {
    background: #f0fdfa;
    color: #0d9488;
}

/* Từng dòng Setting */
.setting-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 0;
    border-bottom: 1px solid #f8fafc;
    gap: 16px;
}

.setting-row:last-child {
    border-bottom: none;
}

.setting-row.highlight-danger {
    background: #fff8f8;
    padding: 12px 14px;
    border-radius: 8px;
    margin-top: 6px;
}

.row-info {
    display: flex;
    flex-direction: column;
    gap: 3px;
    max-width: 65%;
}

.row-info strong {
    font-size: 13.5px;
    color: #1e293b;
}

.row-info small {
    font-size: 12.5px;
    color: #64748b;
    line-height: 1.4;
}

.row-control {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
}

.custom-input {
    padding: 7px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 13.5px;
    color: #0f172a;
    outline: none;
    transition: border-color 0.2s;
    background: #ffffff;
}

.custom-input:focus {
    border-color: #2563eb;
}

.custom-input.wide {
    width: 320px;
}

.custom-input.number-input {
    width: 75px;
    text-align: center;
}

.custom-select {
    padding: 7px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    color: #1e293b;
    background: #ffffff;
    outline: none;
    cursor: pointer;
}

.unit-text {
    font-size: 13px;
    font-weight: 600;
    color: #64748b;
}

.btn-save-item {
    padding: 7px 14px;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 600;
    color: #334155;
    cursor: pointer;
    transition: all 0.15s;
}

.btn-save-item:hover {
    background: #2563eb;
    color: #ffffff;
    border-color: #2563eb;
}

/* CÔNG TẮC BẬT / TẮT (IOS TOGGLE SWITCH) */
.switch-toggle {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
    flex-shrink: 0;
}

.switch-toggle input {
    opacity: 0;
    width: 0;
    height: 0;
}

.slider {
    position: absolute;
    cursor: pointer;
    inset: 0;
    background-color: #cbd5e1;
    transition: 0.25s ease;
    border-radius: 24px;
}

.slider:before {
    position: absolute;
    content: "";
    height: 18px;
    width: 18px;
    left: 3px;
    bottom: 3px;
    background-color: white;
    transition: 0.25s ease;
    border-radius: 50%;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

input:checked+.slider {
    background-color: #10b981;
}

input:checked+.slider:before {
    transform: translateX(20px);
}

.empty-state {
    padding: 48px 20px;
    text-align: center;
    color: #94a3b8;
}

.text-danger {
    color: #dc2626 !important;
}

@media (max-width: 768px) {
    .setting-row {
        flex-direction: column;
        align-items: flex-start;
    }

    .row-info {
        max-width: 100%;
        margin-bottom: 8px;
    }

    .custom-input.wide {
        width: 100%;
    }
}
</style>
