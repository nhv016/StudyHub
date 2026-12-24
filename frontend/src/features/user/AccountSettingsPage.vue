<script setup>
import { bannerStorageKey, isBannerVisible } from '../../utils/bannerVisibility.js'
import SetupPasswordInput from '../../components/SetupPasswordInput.vue'
import { setupPasswordError } from '../../utils/setupPassword.js'
import VietnamPhoneInput from '../../components/VietnamPhoneInput.vue'
import { phoneNumberError } from '../../utils/phoneNumber.js'
import { normalizeProfileName, profileNameError } from '../../utils/profileName.js'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import OnboardingSelect from '../auth/OnboardingSelect.vue'
import { VIETNAM_PROVINCES } from '../../utils/vietnamProvinces.js'
import Icon from '../../components/Icon.vue'
import PostEditModal from './posts/PostEditModal.vue'
import BackNavButton from './BackNavButton.vue'
import { getStudentNumber } from '../../utils/formatters.js'
import { getCurrentUser, colorFor, initials } from '../../api/index.js'
import { saveAccount, setupPassword, changePassword, loadAccountPosts } from '../../api/account.js'

const props = defineProps({ user: Object, available: Boolean, categories: { type: Array, default: () => [] }, deletePost: Function, unsavePost: Function })
const emit = defineEmits(['update:user', 'open-post', 'favorite-topics', 'posts-updated', 'toast', 'login'])
const router = useRouter()
const tabs = [
    { id: 'profile', label: 'Hồ sơ', icon: 'user' },
    { id: 'security', label: 'Mật khẩu', icon: 'lock' },
    { id: 'preferences', label: 'Tùy chỉnh', icon: 'spark' },
    { id: 'posts', label: 'Bài viết', icon: 'chat' },
]
const statuses = {
    all: 'Tất cả trạng thái', published: 'Đã đăng', pending: 'Chờ duyệt', hidden: 'Đã ẩn', rejected: 'Từ chối',
}
const activeTab = ref('profile')
const profile = ref(null)
const studentNumber = computed(() => getStudentNumber(profile.value))
const profileLoading = ref(false)
const profileError = ref('')
const draft = reactive({ name: '', dateOfBirth: '', gender: '', phoneNumber: '', address: '', faculty: '' })
const password = reactive({ current: '', next: '', confirmation: '' })
const passwordError = ref('')
watch([activeTab, () => props.user?.id || props.user?._id], () => {
    password.current = password.next = password.confirmation = ''
    passwordError.value = ''
})
const savingAccount = ref(false)
const savingPassword = ref(false)
const accountId = computed(() => props.user?.id || props.user?._id)
const today = new Date(Date.now() + 7 * 60 * 60_000).toISOString().slice(0, 10)
const birth = reactive({ day: '', month: '', year: '' })
const dayOptions = Array.from({ length: 31 }, (_, index) => index + 1)
const monthOptions = Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: `Tháng ${index + 1}` }))
const currentYear = Number(today.slice(0, 4))
const yearOptions = computed(() => {
    const firstYear = Math.min(1900, birth.year || 1900)
    return Array.from({ length: currentYear - firstYear + 1 }, (_, index) => currentYear - index)
})
const facultyOptions = computed(() => [...new Set([draft.faculty, ...props.categories])]
    .filter(name => name && name !== 'Tất cả'))
const provinceOptions = computed(() => [...new Set([...VIETNAM_PROVINCES, draft.address])].filter(Boolean))
const scope = ref('mine')
const status = ref('all')
const page = ref(1)
const rows = ref([])
const hasMore = ref(false)
const postsLoading = ref(false)
const postsError = ref('')
const editedPost = ref(null)
const removing = ref('')
let postRequest

function readProfile(account) {
    profile.value = account
    for (const field of Object.keys(draft)) {
        const value = account[field] || ''
        const legacyDate = field === 'dateOfBirth' && value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
        draft[field] = legacyDate ? `${legacyDate[3]}-${legacyDate[2]}-${legacyDate[1]}` : value
    }
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(draft.dateOfBirth)
    birth.year = parts ? Number(parts[1]) : ''
    birth.month = parts ? Number(parts[2]) : ''
    birth.day = parts ? Number(parts[3]) : ''

}

async function loadProfile() {
    if (!accountId.value || !props.available) return
    const id = accountId.value
    profileLoading.value = true
    profileError.value = ''
    try {
        const account = await getCurrentUser()
        if (account.id === id && id === accountId.value) readProfile(account)
    } catch (error) {
        if (id === accountId.value) profileError.value = error.message
    } finally {
        profileLoading.value = false
    }
}
watch([accountId, () => props.available], loadProfile, { immediate: true })

async function updateAccount(fields, message) {
    if (savingAccount.value) return
    savingAccount.value = true
    profileError.value = ''
    try {
        const account = await saveAccount(fields)
        if (account.id !== accountId.value) return
        if (fields.showBanner === undefined) readProfile(account)
        else {
            sessionStorage.removeItem(bannerStorageKey(account.id))
            profile.value = account
        }
        emit('update:user', account)
        emit('toast', message)
    } catch (error) {
        profileError.value = error.message
    } finally {
        savingAccount.value = false
    }
}
function setBanner(value) {
    updateAccount({ showBanner: value }, 'Đã lưu tùy chỉnh banner.')
}
function submitProfile() {
    const name = normalizeProfileName(draft.name)
    const phoneNumber = draft.phoneNumber.trim().replace(/^0(?=[0-9]{9}$)/, '+84')
    profileError.value = profileNameError(name) || phoneNumberError(phoneNumber, { required: true })
    if (profileError.value) return
    let dateOfBirth = ''
    if (birth.day || birth.month || birth.year) {
        if (!birth.day || !birth.month || !birth.year) {
            profileError.value = 'Vui lòng chọn đủ ngày, tháng và năm sinh.'
            return
        }
        dateOfBirth = `${birth.year}-${String(birth.month).padStart(2, '0')}-${String(birth.day).padStart(2, '0')}`
        const date = new Date(dateOfBirth + 'T00:00:00Z')
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dateOfBirth || dateOfBirth > today) {
            profileError.value = 'Vui lòng chọn ngày sinh hợp lệ.'
            return
        }
    }
    const { faculty, ...fields } = draft
    return updateAccount({
        ...fields, name, phoneNumber, dateOfBirth,
        ...(faculty !== (profile.value?.faculty || '') && { faculty })
    }, 'Đã lưu hồ sơ.')
}
async function submitPassword() {
    if (savingPassword.value) return
    passwordError.value = ''
    const settingUp = !profile.value.hasPassword
    const id = accountId.value
    if (settingUp) {
        passwordError.value = setupPasswordError(password.next, password.confirmation)
    } else if (!password.current || password.next.length < 8 || new TextEncoder().encode(password.next).length > 72) {
        passwordError.value = 'Nhập mật khẩu hiện tại và mật khẩu mới từ 8 ký tự, tối đa 72 byte.'
    } else if (password.next !== password.confirmation) {
        passwordError.value = 'Xác nhận mật khẩu mới chưa khớp.'
    }
    if (passwordError.value) return
    savingPassword.value = true
    try {
        if (settingUp) {
            const account = await setupPassword(password.next)
            if (id !== accountId.value) return
            profile.value = account
            emit('update:user', account)
        } else {
            await changePassword(password.current, password.next)
            if (id !== accountId.value) return
        }
        password.current = password.next = password.confirmation = ''
        emit('toast', settingUp ? 'Đã thiết lập mật khẩu.' : 'Đã đổi mật khẩu.')
    } catch (error) {
        if (id === accountId.value) passwordError.value = error.message
    } finally {
        savingPassword.value = false
    }
}
const bannerShown = computed(() =>
    isBannerVisible(bannerStorageKey(accountId.value), profile.value?.showBanner)
)

async function loadPosts() {
    postRequest?.abort()
    if (activeTab.value !== 'posts' || !accountId.value || !props.available) {
        postsLoading.value = false
        return
    }
    const controller = new AbortController()
    postRequest = controller
    postsLoading.value = true
    postsError.value = ''
    try {
        const result = await loadAccountPosts({
            scope: scope.value, status: status.value,
            page: page.value, userId: accountId.value, signal: controller.signal
        })
        if (controller.signal.aborted) return
        rows.value = result.items
        hasMore.value = result.hasMore
        if (!result.items.length && page.value > 1) page.value--
    } catch (error) {
        if (!controller.signal.aborted) postsError.value = error.message
    } finally {
        if (!controller.signal.aborted) postsLoading.value = false
    }
}
watch([activeTab, scope, status, page, accountId, () => props.available], loadPosts, { immediate: true })
onBeforeUnmount(() => postRequest?.abort())
function showScope(value) {
    scope.value = value
    status.value = 'all'
    page.value = 1
}
function openEditor(post) {
    editedPost.value = post
}

async function handlePostSaved(post) {
    editedPost.value = null
    emit('posts-updated', post)
    emit('toast', 'Đã cập nhật bài viết.')
    await loadPosts()
}

async function removePost(post) {
    if (removing.value) return
    removing.value = post.id
    try {
        const changed = scope.value === 'saved' ? await props.unsavePost(post) : await props.deletePost(post)
        if (changed) await loadPosts()
    } finally {
        removing.value = ''
    }
}
</script>

<template>
    <div class="account-layout">
        <BackNavButton label="Quay lại bảng tin" @click="router.push({ name: 'forum' })" />
        <section class="account-page" aria-labelledby="account-title">
            <header class="account-header">
                <span class="account-avatar" :class="user && `avatar-${colorFor(user.name)}`">
                    <template v-if="user">{{ initials(user.name) }}</template>
                    <Icon v-else name="user" :size="24" />
                </span>
                <div>
                    <h1 id="account-title">Cài đặt tài khoản</h1>
                    <p v-if="user">{{ user.name }}<span v-if="user.username"> · @{{ user.username }}</span></p>
                </div>
            </header>
            <div v-if="!user" class="account-body">
                <p>Đăng nhập để xem cài đặt tài khoản.</p>
                <button type="button" class="account-primary" @click="emit('login')">Đăng nhập</button>
            </div>
            <p v-else-if="!available" class="account-body" role="status">Chưa kết nối được máy chủ.</p>
            <template v-else>
                <nav class="account-tabs" aria-label="Mục cài đặt">
                    <button v-for="tab in tabs" :key="tab.id" type="button" :aria-pressed="tab.id === activeTab"
                        @click="activeTab = tab.id">
                        <Icon :name="tab.icon" :size="16" />{{ tab.label }}
                    </button>
                </nav>
                <div v-if="activeTab !== 'posts' && profileLoading && !profile" class="account-body" role="status">Đang
                    tải hồ sơ…</div>
                <div v-else-if="activeTab !== 'posts' && !profile" class="account-body">
                    <p class="account-error" role="alert">{{ profileError || 'Chưa tải được hồ sơ.' }}</p>
                    <button type="button" @click="loadProfile">Thử lại</button>
                </div>

                <form v-else-if="activeTab === 'profile'" class="account-body" @submit.prevent="submitProfile">
                    <h2>Thông tin cá nhân</h2>
                    <div class="account-fields">
                        <label>Họ và tên<input v-model="draft.name" autocomplete="name" /></label>
                        <label>Email đăng nhập<input :value="profile.email" disabled /></label>
                        <label>{{ studentNumber ? 'Mã sinh viên / Tên đăng nhập' : 'Tên đăng nhập' }}
                            <input :value="studentNumber?.toLowerCase() || profile.username || '—'" disabled />
                        </label>
                        <div class="account-field">
                            <span>Ngày sinh</span>
                            <div class="account-birth-fields" role="group" aria-label="Ngày sinh">
                                <OnboardingSelect v-model="birth.day" :options="dayOptions" label="Ngày sinh"
                                    placeholder="Ngày" />
                                <OnboardingSelect v-model="birth.month" :options="monthOptions" label="Tháng sinh"
                                    placeholder="Tháng" />
                                <OnboardingSelect v-model="birth.year" :options="yearOptions" label="Năm sinh"
                                    placeholder="Năm" />
                            </div>
                        </div>
                        <div class="account-field">
                            <span>Giới tính</span>
                            <OnboardingSelect v-model="draft.gender" :options="['Nam', 'Nữ', 'Khác']" label="Giới tính"
                                placeholder="Chọn giới tính" />
                        </div>
                        <label>Số điện thoại
                            <VietnamPhoneInput v-model="draft.phoneNumber" />
                        </label>
                        <div class="account-field">
                            <span>Khoa / Trường / Viện</span>
                            <OnboardingSelect v-model="draft.faculty" :options="facultyOptions"
                                label="Khoa / Trường / Viện" placeholder="Chọn khoa / trường / viện" searchable />
                        </div>
                        <div class="account-field">
                            <span>Tỉnh / Thành phố</span>
                            <OnboardingSelect v-model="draft.address" :options="provinceOptions"
                                label="Tỉnh / Thành phố" placeholder="Chọn hoặc tìm Tỉnh / Thành phố…" searchable />
                        </div>
                    </div>
                    <p v-if="profileError" class="account-error" role="alert">{{ profileError }}</p>
                    <div class="account-actions"><button type="submit" class="account-primary"
                            :disabled="savingAccount">{{ savingAccount ? 'Đang lưu…' : 'Lưu hồ sơ' }}</button></div>
                </form>

                <form v-else-if="activeTab === 'security'" class="account-body" @submit.prevent="submitPassword">
                    <h2>{{ profile.hasPassword ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu' }}</h2>
                    <div v-if="profile.hasPassword" class="account-fields">
                        <SetupPasswordInput :key="accountId" v-model="password.current" label="Mật khẩu hiện tại"
                            current />
                        <SetupPasswordInput v-model="password.next" class="password-new-field" label="Mật khẩu mới"
                            :minlength="8" :maxlength="null" required />
                        <SetupPasswordInput v-model="password.confirmation" label="Xác nhận mật khẩu mới"
                            :maxlength="null" required />
                    </div>
                    <div v-else class="account-fields">
                        <SetupPasswordInput v-model="password.next" label="Mật khẩu mới"
                            placeholder="Nhập mật khẩu (8 - 32 ký tự)..." />
                        <SetupPasswordInput v-model="password.confirmation" label="Xác nhận lại mật khẩu"
                            placeholder="Nhập lại mật khẩu để xác nhận..." />
                    </div>
                    <p v-if="passwordError" class="account-error" role="alert">{{ passwordError }}</p>
                    <div class="account-actions">
                        <button type="submit" class="account-primary" :disabled="savingPassword">
                            {{ savingPassword ? 'Đang cập nhật…' : (profile.hasPassword ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu') }}
                        </button>
                    </div>
                </form>

                <div v-else-if="activeTab === 'preferences'" class="account-body">
                    <h2>Tùy chỉnh bảng tin</h2>
                    <div class="account-preference">
                        <div><strong>Banner giới thiệu</strong>
                            <p>Hiển thị banner ở đầu Bảng tin.</p>
                        </div>
                        <button type="button" role="switch" aria-label="Hiển thị banner giới thiệu"
                            :aria-checked="bannerShown" :disabled="savingAccount" @click="setBanner(!bannerShown)">{{
                                bannerShown ? 'Đang bật' : 'Đang tắt' }}</button>
                    </div>
                    <div class="account-preference">
                        <div><strong>Chủ đề yêu thích</strong>
                            <p>Chọn tối đa 3 lối tắt ở cột trái.</p>
                        </div>
                        <button type="button" @click="emit('favorite-topics')">Chỉnh sửa</button>
                    </div>
                    <p v-if="profileError" class="account-error" role="alert">{{ profileError }}</p>
                </div>

                <div v-else class="account-body">
                    <div class="account-post-controls">
                        <div class="account-post-tabs" role="group" aria-label="Danh sách bài viết">
                            <button type="button" :aria-pressed="scope === 'mine'" @click="showScope('mine')">Bài của
                                tôi</button>
                            <button type="button" :aria-pressed="scope === 'saved'" @click="showScope('saved')">Đã
                                lưu</button>
                        </div>
                        <select v-if="scope === 'mine'" v-model="status" aria-label="Lọc theo trạng thái"
                            @change="page = 1">
                            <option v-for="(label, value) in statuses" :key="value" :value="value">{{ label }}</option>
                        </select>
                    </div>
                    <p v-if="postsLoading" role="status">Đang tải bài viết…</p>
                    <div v-else-if="postsError" role="alert">
                        <p class="account-error">{{ postsError }}</p><button type="button" @click="loadPosts">Thử
                            lại</button>
                    </div>
                    <p v-else-if="!rows.length">Chưa có bài viết trong danh sách này.</p>
                    <ul v-else class="account-post-list">
                        <li v-for="post in rows" :key="post.id">
                            <div class="account-post-info">
                                <button class="account-post-title" type="button" @click="emit('open-post', post)">{{
                                    post.title }}</button>
                                <small>{{ post.type }} · {{ statuses[post.status] || post.status }} · {{ post.time
                                    }}</small>
                            </div>
                            <div class="account-post-actions">
                                <button
                                    v-if="scope === 'mine' && !(post.type === 'Tài liệu' && ['pending', 'published'].includes(post.status))"
                                    type="button" title="Sửa" :aria-label="`Sửa ${post.title}`"
                                    @click="openEditor(post)">
                                    <Icon name="edit" :size="16" />
                                </button>
                                <button type="button" :title="scope === 'mine' ? 'Xóa' : 'Bỏ lưu'"
                                    :disabled="Boolean(removing)"
                                    :aria-label="`${scope === 'mine' ? 'Xóa' : 'Bỏ lưu'} ${post.title}`"
                                    @click="removePost(post)">
                                    <Icon :name="scope === 'mine' ? 'trash' : 'bookmark'" :size="16" />
                                </button>
                            </div>
                        </li>
                    </ul>
                    <div v-if="page > 1 || hasMore" class="account-pagination">
                        <button type="button" :disabled="page === 1 || postsLoading" @click="page--">Trước</button>
                        <span>Trang {{ page }}</span>
                        <button type="button" :disabled="!hasMore || postsLoading" @click="page++">Sau</button>
                    </div>
                </div>
            </template>
        </section>
        <Teleport to="body">
            <PostEditModal v-if="editedPost" :key="editedPost.id" :post="editedPost" :user-id="accountId"
                :categories="categories" @close="editedPost = null" @saved="handlePostSaved" />
        </Teleport>
    </div>
</template>

<style scoped>
.account-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
}

@media (min-width: 651px) {
    .account-page {
        grid-area: 1 / 1;
    }
}

.account-page {
    min-width: 0;
    overflow: hidden;
    border: 1px solid #dce8e0;
    border-radius: 18px;
    background: #fff;
    color: #19382b;
}

.account-header {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: clamp(16px, 4vw, 30px);
    background: linear-gradient(130deg, #e8f5ed, #f7fbf8);
}

.account-header h1 {
    margin: 0;
    font-size: clamp(21px, 4vw, 30px);
}

.account-header p {
    margin: 4px 0 0;
    color: #526b5d;
    overflow-wrap: anywhere;
}

.account-avatar {
    flex: 0 0 48px;
    height: 48px;
    display: grid;
    place-items: center;
    border-radius: 13px;
    background: #216b53;
    color: #fff;
    font-weight: 800;
}

.account-tabs,
.account-post-tabs,
.account-post-controls,
.account-actions,
.account-pagination {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
}

.account-tabs {
    padding: 10px clamp(12px, 3vw, 22px);
    border-bottom: 1px solid #e8f0eb;
}

.account-page button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1px solid #dae7df;
    border-radius: 9px;
    padding: 7px 10px;
    background: #fff;
    color: #20573f;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
}

.account-page button:hover:not(:disabled) {
    background: #eff8f2;
}

.account-page button[aria-pressed="true"],
.account-page button[aria-checked="true"] {
    background: #e5f3ea;
    border-color: #75b195;
    font-weight: 700;
}

.account-page button:disabled {
    opacity: .55;
    cursor: default;
}

.account-page .account-primary {
    background: #17684f;
    color: #fff;
    border-color: #17684f;
    font-weight: 700;
}

.account-page .account-primary:hover:not(:disabled) {
    background: #10523e;
}

.account-body {
    padding: clamp(14px, 3vw, 24px);
}

.account-body h2 {
    margin: 0 0 14px;
    font-size: 18px;
}

.account-body p {
    font-size: 13px;
}

.account-fields {
    display: grid;
    gap: 13px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
}

.password-new-field {
    grid-column-start: 1;
}

.span-fields {
    grid-column: 1 / -1;
}

.account-body label,
.account-field {
    display: grid;
    gap: 5px;
    font-size: 13px;
    font-weight: 650;
    min-width: 0;
}

.account-page :is(input, select) {
    min-width: 0;
    padding: 9px;
    border: 1px solid #cddfd4;
    border-radius: 8px;
    color: #17392d;
    background: #f8fbf9;
    font: inherit;
    font-weight: 400;
}

.account-page input:disabled {
    color: #64748b;
    background: #eef2f0;
    cursor: not-allowed;
    opacity: .75;
}

.account-birth-fields {
    display: grid;
    grid-template-columns: 1fr 1.2fr 1fr;
    gap: 5px;
}

.account-field :deep(.select-trigger) {
    min-height: 38px;
    border-color: #cddfd4;
    background: #f8fbf9;
    padding: 7px 9px;
    font-size: 13px;
    font-weight: 400;
}

.account-field :deep(.select-trigger:is(:hover, :focus-visible, .is-open)) {
    border-color: #10b981;
    background: #fff;
}

.account-birth-fields :deep(.select-trigger) {
    padding-inline: 6px;
    gap: 2px;
}

.account-actions {
    justify-content: flex-end;
    margin-top: 14px;
}

.account-error {
    padding: 8px 10px;
    border-radius: 8px;
    background: #fff1f2;
    color: #9d2d36;
}

.account-preference {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding-block: 12px;
    border-top: 1px solid #e8f0eb;
}

.account-preference p {
    margin: 4px 0 0;
    color: #526b5d;
}

.account-post-controls {
    justify-content: space-between;
}

.account-post-list {
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
}

.account-post-list li {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    align-items: center;
    padding: 10px 0;
    border-top: 1px solid #e8f0eb;
}

.account-post-info {
    min-width: 0;
}

.account-post-info small {
    display: block;
    color: #526b5d;
    padding-top: 4px;
}

.account-page .account-post-title {
    border: 0;
    padding: 3px 0;
    justify-content: flex-start;
    text-align: left;
    overflow-wrap: anywhere;
    font-weight: 700;
}

.account-post-actions {
    display: flex;
    gap: 5px;
    flex-shrink: 0;
}

.account-pagination {
    justify-content: center;
    margin-top: 12px;
    font-size: 13px;
}

@media (max-width: 500px) {
    .account-fields {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
