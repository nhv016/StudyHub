<!-- src/features/auth/LoginPage.vue -->
<template>
    <div class="auth-page-wrapper">
        <div class="auth-card-shell">

            <button v-if="isOnboarding" type="button" class="back-home-button" @click="cancelOnboarding">
                <Icon name="arrow" :size="14" class="icon-reverse" />
                <span>Quay lại đăng nhập</span>
            </button>

            <!-- ==================== KHUNG 1: ĐĂNG NHẬP CHUNG ==================== -->
            <section v-if="!isOnboarding" class="auth-card" role="dialog" aria-modal="true">

                <span class="modal-eyebrow">TRANG ĐĂNG NHẬP {{ siteName }}</span>
                <h2 class="auth-title">Chào mừng bạn trở lại</h2>
                <p class="modal-intro">
                    Đăng nhập để chia sẻ tài liệu, thảo luận và truy cập bảng tin học tập.
                </p>

                <p v-if="systemSettings.maintenanceMode" class="auth-error-banner" role="status">
                    {{ siteName }} đang bảo trì.
                </p>

                <!-- Thông báo lỗi nếu có -->
                <div v-if="errorMessage || route.query.unavailable === '1'" class="auth-error-banner" role="alert">
                    {{ errorMessage || 'Chưa thể xác minh phiên đăng nhập. Vui lòng thử lại.' }}
                </div>

                <form class="post-form" @submit.prevent="handleLogin">
                    <label>
                        Tên đăng nhập hoặc Email
                        <input v-model="loginForm.account" type="text" required
                            placeholder="Nhập MSSV, username hoặc email CTU..." autocomplete="username" />
                    </label>

                    <label>
                        Mật khẩu
                        <input v-model="loginForm.password" type="password" required
                            placeholder="Nhập mật khẩu của bạn..." autocomplete="current-password" />
                    </label>

                    <button class="primary-button modal-submit" type="submit" :disabled="loading">
                        <span>{{ loading ? 'Đang xác thực...' : 'Đăng nhập' }}</span>
                        <Icon name="arrow" :size="15" />
                    </button>
                </form>

                <div class="custom-divider">
                    <span>HOẶC TIẾP TỤC VỚI</span>
                </div>

                <!-- Nút Đăng nhập Google CTU -->
                <div class="google-action-box">
                    <div id="googleBtn"></div>
                </div>
            </section>

            <!-- ==================== KHUNG 2: ONBOARDING LẦN ĐẦU ==================== -->
            <section v-else class="auth-card onboarding-mode" role="dialog" aria-modal="true">

                <span class="modal-eyebrow">THIẾT LẬP TÀI KHOẢN MỚI</span>

                <!-- 👉 HÀNG TIÊU ĐỀ: TÊN BƯỚC + SỐ BƯỚC (1/2 HOẶC 2/2 BÊN PHẢI) -->
                <div class="title-with-step">
                    <h2 class="auth-title">
                        {{ onboardingStep === 1 ? 'Thông tin thành viên' : 'Đăng nhập nhanh tiện lợi' }}
                    </h2>
                    <!-- Huy hiệu hiển thị 1/2 hoặc 2/2 -->
                    <span class="step-counter-badge">{{ onboardingStep }}/2</span>
                </div>

                <!-- Thanh tiến trình liền mạch (giữ nguyên) -->
                <div class="stepper-continuous-nav">
                    <!-- Thanh vạch liền 100% -->
                    <div class="progress-track">
                        <div class="progress-fill" :style="{ width: onboardingStep === 1 ? '50%' : '100%' }"></div>
                    </div>

                    <!-- 2 nhãn bấm chuyển bước bên dưới -->
                    <div class="step-labels-row">
                        <button type="button" class="step-label-btn"
                            :class="{ active: onboardingStep === 1, completed: onboardingStep > 1 }"
                            @click="goToStep(1)">
                            1. Thông tin cá nhân
                        </button>

                        <button type="button" class="step-label-btn" :class="{ active: onboardingStep === 2 }"
                            @click="goToStep(2)">
                            2. Đăng nhập nhanh
                        </button>
                    </div>
                </div>

                <div v-if="errorMessage" class="auth-error-banner" role="alert">
                    {{ errorMessage }}
                </div>

                <!-- 👉 KHUNG SLIDER VIEWPORT (CHỨA HIỆU ỨNG TRƯỢT SLIDE VÀ QUẸT CHUỘT) -->
                <div class="slider-viewport" :class="{ 'step-two-active': onboardingStep === 2 }"
                    @pointerdown="handlePointerDown" @pointerup="handlePointerUp">
                    <div class="slider-track"
                        :style="{ transform: `translateX(${onboardingStep === 1 ? '0%' : '-50%'})` }">
                        <!-- ==================== SLIDE BƯỚC 1 ==================== -->
                        <div class="slide-pane">
                            <div class="post-form">
                                <!-- Họ và tên -->
                                <label>
                                    <span class="label-text">Họ và tên sinh viên / cán bộ <span
                                            class="req">*</span></span>
                                    <input v-model="onboardingForm.name" type="text" autocomplete="name" required
                                        placeholder="Nhập họ và tên" />
                                </label>

                                <!-- Giới tính -->
                                <div class="field-block">
                                    <span class="label-text">Giới tính</span>
                                    <div class="gender-pill-group">
                                        <button type="button" class="gender-pill"
                                            :class="{ active: onboardingForm.gender === 'Nam' }"
                                            @click="onboardingForm.gender = onboardingForm.gender === 'Nam' ? '' : 'Nam'">
                                            Nam
                                        </button>
                                        <button type="button" class="gender-pill"
                                            :class="{ active: onboardingForm.gender === 'Nữ' }"
                                            @click="onboardingForm.gender = onboardingForm.gender === 'Nữ' ? '' : 'Nữ'">
                                            Nữ
                                        </button>
                                        <button type="button" class="gender-pill"
                                            :class="{ active: onboardingForm.gender === 'Khác' }"
                                            @click="onboardingForm.gender = onboardingForm.gender === 'Khác' ? '' : 'Khác'">
                                            Khác
                                        </button>
                                    </div>
                                </div>

                                <!-- Ngày sinh chuẩn 3 ô -->
                                <div class="field-block">
                                    <span class="label-text">Ngày tháng năm sinh</span>

                                    <div class="birth-date-row">
                                        <OnboardingSelect v-model="birthDay" :options="dayOptions" label="Ngày sinh"
                                            placeholder="Ngày" :inactive="onboardingStep !== 1" />
                                        <OnboardingSelect v-model="birthMonth" :options="monthOptions"
                                            label="Tháng sinh" placeholder="Tháng" :inactive="onboardingStep !== 1" />
                                        <OnboardingSelect v-model="birthYear" :options="yearsList" label="Năm sinh"
                                            placeholder="Năm" :inactive="onboardingStep !== 1" />
                                    </div>
                                </div>

                                <div class="form-row-2 onboarding-contact-row">
                                    <label>
                                        <span class="label-text">Số điện thoại</span>
                                        <VietnamPhoneInput v-model="onboardingForm.phoneNumber" />
                                    </label>
                                    <div class="field-block">
                                        <span class="label-text">Khoa / Trường / Viện</span>
                                        <OnboardingSelect v-model="onboardingForm.faculty" :options="faculties"
                                            label="Khoa / Trường / Viện"
                                            :placeholder="facultiesLoading ? 'Đang tải…' : 'Chọn khoa / trường / viện'"
                                            searchable :disabled="facultiesLoading" :inactive="onboardingStep !== 1"
                                            @open="facultiesFailed && loadFaculties()" />
                                    </div>
                                </div>

                                <!-- Tỉnh / Thành phố tìm kiếm -->
                                <div class="field-block">
                                    <span class="label-text">Tỉnh / Thành phố</span>
                                    <OnboardingSelect v-model="onboardingForm.address" :options="VIETNAM_PROVINCES"
                                        label="Tỉnh / Thành phố" placeholder="Chọn hoặc tìm Tỉnh / Thành phố…"
                                        searchable :inactive="onboardingStep !== 1" />
                                </div>

                                <button class="primary-button modal-submit" type="button" @click="goToStep(2)">
                                    <span>Tiếp tục sang Bước 2</span>
                                    <Icon name="arrow" :size="15" />
                                </button>
                            </div>
                        </div>

                        <!-- ==================== SLIDE BƯỚC 2 ==================== -->
                        <div class="slide-pane">
                            <div class="post-form">
                                <!-- Tên đăng nhập (MSSV) -->
                                <label>
                                    Tên đăng nhập (MSSV / username)
                                    <input v-model="onboardingForm.username" type="text" disabled tabindex="-1"
                                        class="readonly-input" />
                                </label>

                                <!-- Email CTU -->
                                <label>
                                    Email tài khoản CTU
                                    <input v-model="onboardingForm.email" type="text" disabled tabindex="-1"
                                        class="readonly-input" />
                                </label>

                                <SetupPasswordInput v-model="onboardingForm.password" label="Mật khẩu mới"
                                    placeholder="Nhập mật khẩu (8 - 32 ký tự)..." />
                                <SetupPasswordInput v-model="confirmPassword" label="Xác nhận lại mật khẩu"
                                    placeholder="Nhập lại mật khẩu để xác nhận..." />

                                <div class="onboarding-actions">
                                    <button class="skip-button" type="button" :disabled="loading"
                                        @click="finishOnboarding(true)">
                                        Để sau
                                    </button>

                                    <button class="primary-button modal-submit" type="button" :disabled="loading"
                                        @click="finishOnboarding(false)">
                                        <span>{{ loading ? 'Đang lưu...' : 'Hoàn thành' }}</span>
                                        <Icon name="arrow" :size="15" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </div>
</template>

<script setup>
import SetupPasswordInput from '../../components/SetupPasswordInput.vue'
import { setupPasswordError } from '../../utils/setupPassword.js'
import VietnamPhoneInput from '../../components/VietnamPhoneInput.vue'
import { phoneNumberError } from '../../utils/phoneNumber.js'
import { normalizeProfileName, profileNameError } from '../../utils/profileName.js'
import { inject, ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { loginDestination } from '../../router/loginDestination.js'
import { VIETNAM_PROVINCES } from '../../utils/vietnamProvinces.js'
import OnboardingSelect from './OnboardingSelect.vue'
import Icon from '../../components/Icon.vue'
import { login, googleLogin, submitOnboarding, saveToken, saveAdminToken, getCategories } from '../../api/index.js'

defineProps({ siteName: String })

const router = useRouter()
const route = useRoute()
const systemSettings = inject('systemSettings')

const loading = ref(false)
const errorMessage = ref('')
const isOnboarding = ref(false)
const onboardingStep = ref(1)
const tempToken = ref('')
const faculties = ref([])
const facultiesLoading = ref(false)
const facultiesFailed = ref(false)

async function loadFaculties() {
    if (facultiesLoading.value || faculties.value.length) return
    facultiesLoading.value = true
    facultiesFailed.value = false
    try {
        const categories = await getCategories()
        faculties.value = categories.map(({ name }) => name).filter(name => name && name !== 'Tất cả')
            .sort((a, b) => a.localeCompare(b, 'vi'))
    } catch {
        facultiesFailed.value = true
    } finally {
        facultiesLoading.value = false
    }
}

watch(isOnboarding, (open) => {
    if (open) loadFaculties()
})

const loginForm = ref({ account: '', password: '' })
const onboardingForm = ref({
    name: '',
    email: '',
    dateOfBirth: '',
    phoneNumber: '',
    faculty: '',
    gender: '',
    address: '',
    username: '',
    password: '',
})

const confirmPassword = ref('')

// 👉 THÊM VÀO PHẦN <script setup> CỦA LoginPage.vue

// 1. Logic cho Ngày - Tháng - Năm sinh
const birthDay = ref('')
const birthMonth = ref('')
const birthYear = ref('')
const dayOptions = Array.from({ length: 31 }, (_, index) => index + 1)
const monthOptions = Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: `Tháng ${index + 1}` }))

// Tạo danh sách năm từ 2012 lùi về 1965 (phù hợp cả sinh viên lẫn giảng viên)
const currentYear = new Date().getFullYear()
const yearsList = Array.from({ length: currentYear - 1965 - 10 }, (_, i) => currentYear - 12 - i)

// 👉 1. HÀM XÓA TRẮNG TOÀN BỘ DỮ LIỆU CŨ TRÊN FORM ONBOARDING
function resetOnboarding() {
    onboardingForm.value = {
        name: '',
        email: '',
        dateOfBirth: '',
        phoneNumber: '',
        faculty: '',
        gender: '',
        address: '',
        username: '',
        password: '',
    }
    birthDay.value = ''
    birthMonth.value = ''
    birthYear.value = ''
    confirmPassword.value = ''
    onboardingStep.value = 1
    errorMessage.value = ''
}

// 👉 2. SỬA LẠI HÀM cancelOnboarding (Xóa sạch khi quay lại đăng nhập)
function cancelOnboarding() {
    saveToken(null)
    saveAdminToken(null)
    localStorage.removeItem('user')
    tempToken.value = ''
    resetOnboarding() // 👉 Xóa trắng toàn bộ form cũ!
    isOnboarding.value = false

    nextTick(() => {
        initGoogleButton()
    })
}

// 👉 Tự động vẽ lại nút Google mỗi khi quay về màn hình đăng nhập
watch(isOnboarding, (val) => {
    if (!val) {
        nextTick(() => {
            initGoogleButton()
        })
    }
})

// Tự động gom Ngày/Tháng/Năm thành chuỗi YYYY-MM-DD khi người dùng chọn
watch([birthDay, birthMonth, birthYear], ([d, m, y]) => {
    if (d && m && y) {
        onboardingForm.value.dateOfBirth = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    } else {
        onboardingForm.value.dateOfBirth = ''
    }
})

// Điều hướng theo quyền
const handleAuthSuccess = (token, user) => {
    saveToken(token)
    localStorage.setItem('user', JSON.stringify(user))

    const isAdminOrMod = ['admin', 'moderator'].includes(user.role)
    if (isAdminOrMod) {
        saveAdminToken(token)
    } else {
        saveAdminToken(null)
    }

    return router.replace(loginDestination(router, route.query.redirect, user.role))
}

// 1. Đăng nhập qua tài khoản / mật khẩu
const handleLogin = async () => {
    loading.value = true
    errorMessage.value = ''
    try {
        const data = await login(loginForm.value)
        handleAuthSuccess(data.token, data.user)
    } catch (err) {
        errorMessage.value = err.message
    } finally {
        loading.value = false
    }
}

// 2. Nhận kết quả từ Google OAuth
// 👉 Trong LoginPage.vue: Sửa lại hàm handleGoogleResponse
const handleGoogleResponse = async (response) => {
    loading.value = true
    errorMessage.value = ''
    try {
        const data = await googleLogin(response.credential)

        // Nếu LẦN ĐẦU CHƯA XONG ONBOARDING:
        // Trong handleGoogleResponse:
        if (!data.user.isProfileCompleted) {
            resetOnboarding() // 👉 Xóa sạch form trước khi điền thông tin tài khoản Google mới vào
            tempToken.value = data.token

            const rawName = data.user.name || ''
            onboardingForm.value.name = rawName.replace(/\s+[a-zA-Z]\d{7}$/i, '').trim()
            onboardingForm.value.email = data.user.email || ''
            onboardingForm.value.faculty = data.user.faculty || ''

            let defaultUsername = data.user.username
            if (data.user.email && data.user.email.endsWith('@student.ctu.edu.vn')) {
                const prefix = data.user.email.split('@')[0]
                const match = prefix.match(/([a-z]\d{7})$/i)
                defaultUsername = match ? match[1].toLowerCase() : prefix
            }
            onboardingForm.value.username = defaultUsername

            isOnboarding.value = true
            onboardingStep.value = 1
        } else {
            // Đã xong Onboarding từ trước -> Cho đăng nhập chính thức
            handleAuthSuccess(data.token, data.user)
        }
    } catch (err) {
        console.error('Lỗi đăng nhập Google:', err)
        errorMessage.value = err.message
    } finally {
        loading.value = false
    }
}

// 3. Hoàn thành Onboarding
// 👉 Trong LoginPage.vue: Sửa lại hàm finishOnboarding
const finishOnboarding = async (skipCredentials = false) => {
    loading.value = true
    errorMessage.value = ''

    if (!skipCredentials) {
        errorMessage.value = setupPasswordError(onboardingForm.value.password, confirmPassword.value)
        if (errorMessage.value) {
            loading.value = false
            return
        }
    }

    try {
        // Gửi kèm token tạm lên server
        const data = await submitOnboarding(
            {
                ...onboardingForm.value,
                skipCredentials,
            },
            tempToken.value
        )

        // 👉 ĐẾN ĐÂY MỚI CHÍNH THỨC TÍNH LÀ ĐĂNG NHẬP VÀO HỆ THỐNG:
        handleAuthSuccess(tempToken.value, data.user)
    } catch (err) {
        errorMessage.value = err.message
    } finally {
        loading.value = false
    }
}

// 👉 THÊM VÀO <script setup> TRONG LoginPage.vue:

// Hàm chuyển bước có kiểm tra dữ liệu
function goToStep(step) {
    if (step === 2) {
        const name = normalizeProfileName(onboardingForm.value.name)
        errorMessage.value = profileNameError(name) || phoneNumberError(onboardingForm.value.phoneNumber)
        if (errorMessage.value) return
        onboardingForm.value.name = name
    }
    errorMessage.value = ''
    onboardingStep.value = step
}

// Logic quẹt chuột (Swipe) trượt qua lại giữa 2 bước
let swipeStartX = 0
let swipeStartY = 0

function handlePointerDown(e) {
    // Bỏ qua nếu bấm vào các ô input, select hoặc button
    const tag = e.target.tagName.toLowerCase()
    if (e.target.closest?.('input, select, button') || ['svg', 'path'].includes(tag)) return
    swipeStartX = e.clientX || 0
    swipeStartY = e.clientY || 0
}

function handlePointerUp(e) {
    if (!swipeStartX) return
    const endX = e.clientX || 0
    const endY = e.clientY || 0
    const diffX = endX - swipeStartX
    const diffY = endY - swipeStartY
    swipeStartX = 0
    swipeStartY = 0

    // Chỉ kích hoạt nếu quẹt ngang rõ rệt trên 50px
    if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY)) {
        if (diffX < 0 && onboardingStep.value === 1) {
            // Quẹt từ phải sang trái -> Sang Bước 2
            goToStep(2)
        } else if (diffX > 0 && onboardingStep.value === 2) {
            // Quẹt từ trái sang phải -> Quay lại Bước 1
            goToStep(1)
        }
    }
}

// 👉 SỬA LẠI HÀM initGoogleButton TRONG LoginPage.vue:

function initGoogleButton() {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId) {
        console.error('⚠️ Chưa tìm thấy VITE_GOOGLE_CLIENT_ID trong frontend/.env')
        return
    }

    // 👉 1. LUÔN GẮN HÀM XỬ LÝ MỚI NHẤT VÀO WINDOW TOÀN CỤC (Cứu tinh cho việc chuyển trang)
    window._ctuGoogleAuthCallback = handleGoogleResponse

    if (window.google?.accounts?.id) {
        // 👉 2. Khởi tạo Google đúng 1 lần nhưng luôn ủy quyền gọi hàm mới nhất trên window
        if (!window.__gsiInitialized) {
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: (response) => {
                    // Bất kể component nào đang sống trên màn hình, gọi đúng hàm đó!
                    if (typeof window._ctuGoogleAuthCallback === 'function') {
                        window._ctuGoogleAuthCallback(response)
                    }
                },
            })
            window.__gsiInitialized = true
        }

        // 👉 3. Vẽ lại nút Google vào khung
        const btnContainer = document.getElementById('googleBtn')
        if (btnContainer) {
            btnContainer.innerHTML = ''
            window.google.accounts.id.renderButton(btnContainer, {
                theme: 'outline',
                size: 'large',
                text: 'signin_with',
                shape: 'pill',
                width: 340,
            })
        }
    } else {
        setTimeout(initGoogleButton, 100)
    }
}

// 👉 TỰ ĐỘNG ĐÓNG DANH SÁCH TỈNH KHI BẤM RA NGOÀI
onMounted(initGoogleButton)

</script>

<style scoped>
/* Toàn bộ nền trang */
/* 👉 1. NỀN TOÀN TRANG: DÙNG ẢNH TRƯỜNG KÈM LỚP PHỦ XANH NAVY CTU SANG TRỌNG */
.auth-page-wrapper {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2.5rem 1.25rem;
    box-sizing: border-box;
    position: relative;

    /* Lớp 1: Phủ gradient xanh navy tối để ảnh không bị chói mắt và làm nổi bật card
     Lớp 2: Ảnh nền thư viện / khuôn viên CTU */
    background:
        linear-gradient(135deg, rgba(15, 23, 42, 0.72) 0%, rgba(10, 61, 98, 0.65) 100%),
        url('../../assets/ctu-bg.jpg') center center / cover no-repeat;

    /* Cố định ảnh nền khi cuộn trang */
    background-attachment: fixed;
}

/* 👉 2. CHIẾC CARD: BIẾN THÀNH KÍNH MỜ (GLASSMORPHISM) CAO CẤP */
.auth-card {
    width: 100%;
    max-width: 440px;
    /* Kính mờ màu trắng ngọc trai, nhìn thấy thoang thoảng ảnh nền phía sau */
    background: rgba(255, 255, 255, 0.94) !important;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);

    border-radius: 15px !important;
    padding: 2.2rem 2.2rem !important;

    /* Đổ bóng 3D mềm mại giúp card nổi hẳn lên trên mặt nền */
    box-shadow:
        0 25px 50px -12px rgba(0, 0, 0, 0.25),
        0 0 0 1px rgba(255, 255, 255, 0.4) !important;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
}

/* NÚT QUAY LẠI: NẰM GỌN GÀNG TRÊN NÓC CARD, HẾT BỊ VA CHẠM */
.back-home-button {
    align-self: flex-start;
    /* Canh thẳng hàng với mép trái của Card */
    position: static !important;
    /* 👉 BỎ absolute, không còn bị trôi tự do */
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(255, 255, 255, 0.192) !important;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.5) !important;
    color: #0f172a !important;
    padding: 0.55rem 1rem;
    border-radius: 9999px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
    transition: all 0.2s ease;
}

.back-home-button:hover {
    background: #ffffff !important;
    transform: translateX(-3px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}

.icon-reverse {
    transform: rotate(180deg);
}

/* Khung bao bọc cả Nút và Card */
.auth-card-shell {
    width: 100%;
    max-width: 440px;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    /* 👉 Khoảng cách thoáng đãng giữa nút và nóc Card */
    box-sizing: border-box;
}

/* Eyebrow & Title */
.modal-eyebrow {
    display: inline-block;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #059669;
    margin-bottom: 0.4rem;
}

.auth-title {
    font-size: 1.55rem;
    font-weight: 750;
    color: #0f172a;
    margin: 0 0 0.5rem;
    letter-spacing: -0.02em;
}

.modal-intro {
    color: #64748b;
    font-size: 0.9rem;
    line-height: 1.5;
    margin: 0 0 1.5rem;
}

/* Hộp báo lỗi */
.auth-error-banner {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #dc2626;
    padding: 0.75rem 1rem;
    border-radius: 10px;
    font-size: 0.88rem;
    margin-bottom: 1.25rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

/* Form inputs thiết kế chuẩn thẻ <label> */
.post-form {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
}

.post-form label {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    font-size: 0.86rem;
    font-weight: 600;
    color: #334155;
    text-align: left;
}

.req {
    color: #ef4444;
}

.post-form input,
.post-form :deep(.password-wrapper input) {
    width: 100%;
    padding: 0.75rem 0.95rem;
    background: #f8fafc;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 0.92rem;
    color: #0f172a;
    outline: none;
    box-sizing: border-box;
    transition: all 0.2s ease;
}


.onboarding-contact-row .phone-input {
    --phone-height: 48px;
    --phone-border: 1.5px solid #e2e8f0;
    --phone-radius: 10px;
    --phone-background: #f8fafc;
    font-size: 0.92rem;
}

.post-form input:focus,
.post-form :deep(.password-wrapper input:focus) {
    background: #ffffff;
    border-color: #10b981;
    box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.12);
}

/* Nút bấm Submit phong cách StudyHub */
.primary-button.modal-submit {
    margin-top: 0.4rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.85rem 1.25rem;
    background: linear-gradient(135deg, #059669 0%, #10b981 100%);
    color: #ffffff;
    border: none;
    border-radius: 10px;
    font-size: 0.95rem;
    font-weight: 650;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
    transition: all 0.2s ease;
}

.primary-button.modal-submit:hover:not(:disabled) {
    background: linear-gradient(135deg, #047857 0%, #059669 100%);
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(16, 185, 129, 0.4);
}

.primary-button.modal-submit:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
}

/* Đường gạch phân cách */
.custom-divider {
    display: flex;
    align-items: center;
    margin: 1.5rem 0 1.25rem;
    color: #94a3b8;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
}

.custom-divider::before,
.custom-divider::after {
    content: "";
    flex: 1;
    border-bottom: 1px solid #e2e8f0;
}

.custom-divider span {
    padding: 0 0.85rem;
}

/* Khung nút Google */
.google-action-box {
    display: flex;
    justify-content: center;
    margin-bottom: 1rem;
}

.auth-footer-tip {
    font-size: 0.75rem;
    color: #64748b;
    text-align: center;
    margin: 0;
    line-height: 1.45;
}

/* Nhóm nút Onboarding bước 2 */
.onboarding-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-top: 0.4rem;
}

.skip-button {
    flex: 1;
    padding: 0.85rem 1rem;
    background: #f1f5f9;
    color: #475569;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
}

.skip-button:hover:not(:disabled) {
    background: #e2e8f0;
    color: #1e293b;
}

.onboarding-actions .modal-submit {
    flex: 1.4;
    margin-top: 0;
}

/* Giao diện cho ô Username cố định */
.input-lock-wrapper {
    position: relative;
    display: flex;
    align-items: center;
}

.readonly-input {
    background-color: #f1f5f9 !important;
    /* Màu xám nhẹ */
    color: #475569 !important;
    /* Chữ tối màu chuyên nghiệp */
    border-color: #cbd5e1 !important;
    cursor: not-allowed !important;
    /* Chuột hiện biểu tượng cấm sửa */
    padding-right: 2.5rem !important;
    /* Nhường chỗ cho icon ổ khóa */
    font-weight: 600;
    letter-spacing: 0.02em;
}

.readonly-input:focus {
    border-color: #cbd5e1 !important;
    box-shadow: none !important;
    /* Không phát sáng xanh khi click */
}



/* Sửa lỗi dấu * không bị rớt dòng */
.label-text {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.86rem;
    font-weight: 600;
    color: #334155;
}

.opt-text {
    font-size: 0.75rem;
    color: #94a3b8;
    font-weight: normal;
}

/* Khối nút chọn nhanh Giới tính */
.field-block {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    text-align: left;
}

.gender-pill-group {
    display: flex;
    gap: 0.6rem;
}

.gender-pill {
    flex: 1;
    padding: 0.65rem 0.8rem;
    border-radius: 10px;
    background: #f8fafc;
    border: 1.5px solid #e2e8f0;
    color: #475569;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
}

.gender-pill:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
}

.gender-pill.active {
    background: #ecfdf5;
    border-color: #10b981;
    color: #059669;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.12);
}

/* Chia 2 cột cho Ngày sinh và Số điện thoại cho gọn form */
.form-row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
}

.onboarding-contact-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 480px) {
    .onboarding-contact-row {
        grid-template-columns: 1fr;
    }
}

/* 1. Hàng chia 3 ô Ngày / Tháng / Năm */
.birth-date-row {
    display: grid;
    grid-template-columns: 1fr 1.25fr 1.2fr;
    gap: 0.65rem;
}

/* 1. THANH TIẾN TRÌNH LIỀN MẠCH 100% */
.stepper-continuous-nav {
    width: 100%;
    margin-top: 0.25rem;
    margin-bottom: 1.5rem;
}

/* Thanh nền xám liền mạch */
.progress-track {
    width: 100%;
    height: 5px;
    background: #e2e8f0;
    border-radius: 9999px;
    overflow: hidden;
    position: relative;
}

/* Dải màu xanh ngọc lướt mượt mà từ 50% -> 100% */
.progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #059669 0%, #10b981 100%);
    border-radius: 9999px;
    transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 0 0 10px rgba(16, 185, 129, 0.4);
}

/* Hàng chữ 2 bước bên dưới */
.step-labels-row {
    display: flex;
    justify-content: space-between;
    margin-top: 0.55rem;
}

.step-label-btn {
    background: transparent;
    border: none;
    padding: 0;
    font-size: 0.78rem;
    font-weight: 700;
    color: #94a3b8;
    letter-spacing: 0.02em;
    cursor: pointer;
    transition: all 0.2s ease;
    text-align: left;
}

.step-label-btn:last-child {
    text-align: right;
}

.step-label-btn.active {
    color: #059669;
}

.step-label-btn:disabled {
    cursor: not-allowed;
    opacity: 0.45;
}

.step-label-btn:hover:not(:disabled) {
    color: #059669;
}

/* 2. HIỆU ỨNG SLIDER VIEWPORT & TRACK TRƯỢT */
.slider-viewport {
    width: 100%;
    overflow: hidden;
    /* Cắt phần slide ngoài tầm nhìn */
    touch-action: pan-y;
    /* Cho phép cuộn dọc tự nhiên, bắt thao tác quẹt ngang */
}

.slider-track {
    display: flex;
    width: 200%;
    /* Đủ chỗ cho 2 slide đặt cạnh nhau */
    transition: transform 0.4s cubic-bezier(0.25, 1, 0.5, 1);
    /* Hiệu ứng lướt mượt mà */
    align-items: flex-start;
}

.slide-pane {
    width: 50%;
    /* Mỗi bước chiếm chính xác 100% bề ngang card */
    flex-shrink: 0;
    box-sizing: border-box;
    padding: 0 2px;
}

/* 2. Tiêu đề nằm cạnh huy hiệu 1/2 và 2/2 */
.title-with-step {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.4rem;
}

.title-with-step .auth-title {
    margin: 0 !important;
    font-size: 1.45rem;
}

/* Huy hiệu số bước 1/2 và 2/2 bên phải */
.step-counter-badge {
    background: #ecfdf5;
    color: #059669;
    border: 1.5px solid #a7f3d0;
    font-size: 0.82rem;
    font-weight: 750;
    padding: 0.2rem 0.65rem;
    border-radius: 9999px;
    letter-spacing: 0.04em;
    flex-shrink: 0;
    box-shadow: 0 1px 2px rgba(16, 185, 129, 0.12);
}

/* =======================================================
   👉 CHUẨN HÓA ĐỒNG BỘ 100% CHỮ MỜ (PLACEHOLDER)
   Màu Slate-400 (#94a3b8) · Font 0.9rem · Nét 400 · Opacity 1
   ======================================================= */

/* 1. Áp dụng cho TẤT CẢ các thẻ input thông thường */
.post-form input::placeholder,
.auth-form input::placeholder {
    color: #94a3b8 !important;
    font-size: 0.9rem !important;
    font-weight: 400 !important;
    opacity: 1 !important;
    /* Chặn trình duyệt tự ý làm mờ nhạt */
}

.post-form input::-webkit-input-placeholder,
.auth-form input::-webkit-input-placeholder {
    color: #94a3b8 !important;
    font-size: 0.9rem !important;
    font-weight: 400 !important;
    opacity: 1 !important;
}

/* 2. TỰ ĐỘNG CO NGẮN CARD Ở BƯỚC 2 (XÓA SẠCH MẢNG TRẮNG DƯ THỪA) */
.slide-pane:first-child {
    max-height: 900px;
    transition: max-height 0.35s ease;
}
</style>