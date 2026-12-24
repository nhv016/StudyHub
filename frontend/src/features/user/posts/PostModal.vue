<!-- src/features/user/posts/PostModal.vue -->
<script setup>
import { computed, inject, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import ComposerEmojiPicker from '../composer/ComposerEmojiPicker.vue'
import { emojiInsertion, prepareComposerImages } from '../composer/composerMedia.js'
import Icon from '../../../components/Icon.vue'
import BaseModal from '../../../components/BaseModal.vue'
import PostDocumentViewer from './PostDocumentViewer.vue'
import PostImageGallery from './PostImageGallery.vue'
import { searchCourses, searchDiscussionTags } from '../../../api/index.js'

const props = defineProps({
    categories: { type: Array, required: true },
    isSubmitting: Boolean,
    apiAvailable: Boolean,
    canAnnounce: Boolean,
    defaultFaculty: String,
})

const emit = defineEmits(['close', 'submit'])
const systemSettings = inject('systemSettings')

const TITLE_MAX_LENGTH = 180
const POST_BODY_MAX_LENGTH = 12000
const DOCUMENT_BODY_MAX_LENGTH = 2000
const MAX_IMAGES = 10
const MAX_DOCUMENTS = 3
const MAX_DISCUSSION_TAGS = 3
const MAX_TAG_LENGTH = 30



const availableCategories = computed(() =>
    props.categories.filter((c) => c && c !== 'Tất cả')
)

const postTypes = [
    { value: 'Hỏi đáp', label: 'Hỏi đáp', icon: 'question' },
    { value: 'Thảo luận', label: 'Thảo luận', icon: 'message' },
    { value: 'Tài liệu', label: 'Chia sẻ tài liệu', icon: 'book' },
]

const documentTypes = [
    'Bài giảng & slide',
    'Ghi chú & tóm tắt',
    'Bài tập & thực hành',
    'Đề thi & ôn tập',
    'Báo cáo & đồ án',
    'Tài liệu tham khảo',
]

const draft = reactive({
    type: 'Hỏi đáp',
    title: '',
    body: '',
    category: '',
    documentType: '',
    academicYear: '',
    isAcademic: false,
    notifyEveryone: false,
})

const images = ref([])
const previewUrls = computed(() => images.value.map(({ url }) => url))
const documentFiles = ref([])
const documentViewer = ref(null)
const academicYearOpen = ref(false)
const academicYearQuery = ref('')
const academicYearInput = ref(null)
const now = new Date()
const currentAcademicYear = now.getFullYear() - (now.getMonth() < 8 ? 1 : 0)
const academicYears = Array.from({ length: currentAcademicYear - 1999 }, (_, index) => {
    const year = currentAcademicYear - index
    return `${year}–${year + 1}`
})
const matchingAcademicYears = computed(() => {
    const query = academicYearQuery.value.replace(/[-–—\s]/g, '')
    return academicYears.filter((year) => year.replace('–', '').includes(query))
})

function chooseAcademicYear(year) {
    draft.academicYear = year
    if (year) fieldErrors.academicYear = ''
    academicYearInput.value?.focus()
    academicYearOpen.value = false
    academicYearQuery.value = ''
}

const documentTypeOpen = ref(false)
const documentTypeTrigger = ref(null)
const scrollArea = ref(null)
const dropdownListeners = new WeakMap()
const vDropdownOverlay = {
    mounted(menu) {
        if (typeof menu.showPopover !== 'function') return

        const anchor = menu.parentElement.firstElementChild
        const area = menu.closest('.composer-scroll-area')
        const listeners = new AbortController()
        dropdownListeners.set(menu, listeners)

        function positionMenu() {
            const field = anchor.getBoundingClientRect()
            const bounds = area.getBoundingClientRect()
            const top = field.bottom + 6
            const availableHeight = window.innerHeight - top - 8
            menu.style.top = `${top}px`
            menu.style.left = `${field.left}px`
            menu.style.width = `${field.width}px`
            menu.style.maxHeight = `${Math.max(0, Math.min(220, availableHeight))}px`
            menu.style.visibility = field.bottom <= bounds.top || field.top >= bounds.bottom
                || availableHeight <= 0 ? 'hidden' : ''
        }

        menu.setAttribute('popover', 'manual')
        positionMenu()
        menu.showPopover()
        const options = { passive: true, signal: listeners.signal }
        area.addEventListener('scroll', positionMenu, options)
        window.addEventListener('resize', positionMenu, options)
    },
    beforeUnmount(menu) {
        dropdownListeners.get(menu)?.abort()
    },
}

function chooseDocumentType(type) {
    draft.documentType = type
    documentTypeOpen.value = false
    documentTypeTrigger.value?.focus()
    errorMsg.value = ''
}
const isDragging = ref(false)
const activeField = ref('title')
const errorMsg = ref('')
const pendingImageBatches = ref(0)
let imageQueue = Promise.resolve()
let composerUnmounted = false
const fieldErrors = reactive({ title: '', body: '', course: '', academicYear: '', attachment: '' })
const categoryOpen = ref(false)
const categoryTrigger = ref(null)

function closeCategory(restoreFocus = false) {
    categoryOpen.value = false
    if (restoreFocus) categoryTrigger.value?.focus()
}

function onCategoryFocusOut(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) closeCategory()
}

function onCategoryEscape(event) {
    if (!categoryOpen.value) return
    event.stopPropagation()
    closeCategory(true)
}

function chooseCategory(category) {
    categoryChoices.set(draft.type, category ?? 'Tất cả')
    if (isDiscussion.value) discussionCategory.value = category
    else draft.category = category
    closeCategory(true)
}
const errorBannerRef = ref(null)

watch(errorMsg, (message) => {
    if (message) errorBannerRef.value?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })

const titleInputRef = ref(null)
const bodyInputRef = ref(null)
const imageInputRef = ref(null)
const docInputRef = ref(null)


onBeforeUnmount(() => {
    composerUnmounted = true
    images.value.forEach(({ url }) => URL.revokeObjectURL(url))
})

const isDiscussion = computed(() => draft.type === 'Thảo luận')
const discussionCategory = ref(null)
const defaultFaculty = computed(() => availableCategories.value.includes(props.defaultFaculty) ? props.defaultFaculty : '')
const categoryChoices = new Map()
watch([availableCategories, () => draft.type, defaultFaculty], ([list, type, faculty]) => {
    const chosen = categoryChoices.get(type)
    const category = list.includes(chosen) || (type !== 'Tài liệu' && chosen === 'Tất cả') ? chosen
        : faculty || (type === 'Tài liệu' ? list[0] || '' : 'Tất cả')
    if (type === 'Thảo luận') discussionCategory.value = category === 'Tất cả' ? null : category
    else draft.category = category
}, { immediate: true })
const categoryOptions = computed(() => isDiscussion.value
    ? [null, ...availableCategories.value.filter((category) => category !== 'Chung')]
    : isQaMode.value ? ['Tất cả', ...availableCategories.value] : availableCategories.value)
const activeCategory = computed(() => isDiscussion.value ? discussionCategory.value : draft.category)
function categoryLabel(category) {
    return category === null ? 'Tất cả' : category
}

const tagQuery = ref('')
const discussionTags = ref([])
const tagPickerOpen = ref(false)
const suggestedTags = ref([])
const tagsAreFull = computed(() => discussionTags.value.length >= MAX_DISCUSSION_TAGS)
const matchingTags = computed(() => {
    const selected = new Set(discussionTags.value.map((tag) => tag.toLowerCase()))
    return suggestedTags.value.filter(({ tag }) => !selected.has(tag.toLowerCase())).slice(0, 8)
})

watch([tagPickerOpen, tagQuery, tagsAreFull, () => props.apiAvailable], ([open, query, full, available], _, onCleanup) => {
    suggestedTags.value = []
    if (!open || full || !available) return

    const controller = new AbortController()
    const timer = setTimeout(async () => {
        try {
            const search = query.trim().replace(/^#+/, '').normalize('NFC')
            const tags = await searchDiscussionTags(search, controller.signal)
            if (!controller.signal.aborted) suggestedTags.value = Array.isArray(tags) ? tags : []
        } catch {
            // Người dùng vẫn có thể tự nhập tag khi không tải được gợi ý.
        }
    }, 150)
    onCleanup(() => {
        clearTimeout(timer)
        controller.abort()
    })
})

function addDiscussionTag(rawTag) {
    const tag = rawTag.trim().replace(/^#+/, '').trim().normalize('NFC')
    if (!tag) {
        if (!rawTag.trim()) return true
        errorMsg.value = 'Vui lòng nhập tên tag sau dấu #.'
        return false
    }
    if (tag.length > MAX_TAG_LENGTH || /[,\s#]/.test(tag)) {
        errorMsg.value = `Tag tối đa ${MAX_TAG_LENGTH} ký tự, không chứa khoảng trắng, dấu phẩy hoặc dấu # ở giữa.`
        return false
    }
    if (!discussionTags.value.some((item) => item.toLowerCase() === tag.toLowerCase())) {
        if (tagsAreFull.value) {
            errorMsg.value = `Chỉ được chọn tối đa ${MAX_DISCUSSION_TAGS} tag.`
            return false
        }
        discussionTags.value.push(tag)
        if (tagsAreFull.value) tagPickerOpen.value = false
    }
    errorMsg.value = ''
    tagQuery.value = ''
    return true
}

const isQaMode = computed(() => draft.type === 'Hỏi đáp')
const allQuestionCategories = computed(() => isQaMode.value && draft.category === 'Tất cả')
const courseDisabled = computed(() => !draft.category || allQuestionCategories.value)
const isDocumentMode = computed(() => draft.type === 'Tài liệu')
const titleCount = computed(() => draft.title.length)
const bodyMaxLength = computed(() => isDocumentMode.value ? DOCUMENT_BODY_MAX_LENGTH : POST_BODY_MAX_LENGTH)
const bodyCount = computed(() => draft.body.length)

watch([bodyInputRef, bodyCount], ([field]) => {
    if (!field || CSS.supports('field-sizing', 'content')) return
    const scrollTop = field.scrollTop
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`
    field.scrollTop = scrollTop
}, { flush: 'post' })


const submitLabel = computed(() => {
    if (draft.type === 'Tài liệu') return 'Gửi duyệt tài liệu'
    if (draft.type === 'Thảo luận') return 'Đăng thảo luận'
    return 'Đăng câu hỏi'
})

function formatFileSize(bytes = 0) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

// ---------- CHÈN EMOJI VÀO Ô ĐANG NHẬP ----------
async function insertEmoji(emoji) {
    const field = activeField.value === 'body' ? 'body' : 'title'
    const el = field === 'body' ? bodyInputRef.value : titleInputRef.value
    const currentVal = draft[field] || ''

    const { value: nextVal, caret } = emojiInsertion(currentVal, emoji, el)
    const limit = field === 'title' ? TITLE_MAX_LENGTH : bodyMaxLength.value
    if (nextVal.length > limit) {
        fieldErrors[field] = `${field === 'title' ? 'Tiêu đề' : 'Mô tả'} chỉ cho phép tối đa ${limit.toLocaleString('vi-VN')} ký tự.`
        await nextTick()
        document.getElementById(`post-${field}-error`)?.scrollIntoView({ block: 'nearest' })
        el?.focus()
        return
    }

    fieldErrors[field] = ''
    draft[field] = nextVal

    await nextTick()
    if (el) {
        el.focus()
        el.setSelectionRange(caret, caret)
    }
}

// ---------- XỬ LÝ ẢNH ----------
function addImages(files) {
    if (!files.length) return

    pendingImageBatches.value += 1
    imageQueue = imageQueue.then(() => addUniqueImages(files)).catch(() => {
        if (!composerUnmounted && !isDocumentMode.value) {
            errorMsg.value = 'Không thể đọc ảnh. Vui lòng chọn lại.'
        }
    }).finally(() => {
        pendingImageBatches.value -= 1
    })
}

async function addUniqueImages(files) {
    if (composerUnmounted || isDocumentMode.value) return
    const result = await prepareComposerImages(files, images.value.map(({ file }) => file), MAX_IMAGES)
    if (composerUnmounted || isDocumentMode.value) return
    errorMsg.value = result.message
    if (!result.files.length) return
    images.value.push(...result.files.map((file) => ({ file, url: URL.createObjectURL(file) })))
    await nextTick()
    const area = scrollArea.value
    if (!area) return
    await Promise.allSettled(Array.from(area.querySelectorAll('.post-feed-image'), (image) => image.decode()))
    if (area.isConnected && !isDocumentMode.value) area.scrollTop = area.scrollHeight
}

function onImageChange(event) {
    addImages(Array.from(event.target.files))
    event.target.value = ''
}

function clearImage(index) {
    const [{ url }] = images.value.splice(index, 1)
    URL.revokeObjectURL(url)
    errorMsg.value = ''
}

function handlePaste(event) {
    if (isDocumentMode.value) return
    const files = Array.from(event.clipboardData?.items ?? [])
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean)
    if (!files.length) return
    event.preventDefault()
    addImages(files)
}

// ---------- XỬ LÝ TỆP TÀI LIỆU ----------
async function addDocuments(files) {
    if (!files.length) return
    errorMsg.value = ''
    if (documentFiles.value.length + files.length > MAX_DOCUMENTS) {
        errorMsg.value = `Chỉ được đính kèm tối đa ${MAX_DOCUMENTS} tài liệu.`
        return
    }
    if (files.some((file) => file.size > systemSettings.maxUploadSizeMB * 1024 * 1024)) {
        errorMsg.value = `Mỗi tệp tài liệu chỉ được tối đa ${systemSettings.maxUploadSizeMB} MB.`
        return
    }
    const allowedExt = systemSettings.allowedFileTypes.split(', ')
    if (files.some((file) => !allowedExt.some((ext) => file.name.toLowerCase().endsWith(ext)))) {
        errorMsg.value = `Định dạng được phép: ${systemSettings.allowedFileTypes}.`
        return
    }
    fieldErrors.attachment = ''
    documentFiles.value.push(...files)
    await nextTick()
    const area = scrollArea.value
    if (area && isDocumentMode.value) area.scrollTop = area.scrollHeight
}

function onDocChange(event) {
    addDocuments(Array.from(event.target.files))
    event.target.value = ''
}

function onDropFile(event) {
    isDragging.value = false
    const files = Array.from(event.dataTransfer?.files ?? [])
    if (isDocumentMode.value) addDocuments(files)
    else addImages(files)
}

function switchTab(nextType) {
    draft.type = nextType
    documentTypeOpen.value = false
    fieldErrors.title = ''
    fieldErrors.body = ''
    fieldErrors.course = ''
    fieldErrors.attachment = ''
    closeCategory()
    isCourseDropdownOpen.value = false
    tagPickerOpen.value = false
    errorMsg.value = ''
    isDragging.value = false
}

// ---------- GỬI FORM ----------
async function handleSubmit() {
    if (props.isSubmitting || pendingImageBatches.value) return
    fieldErrors.title = ''
    fieldErrors.body = ''
    fieldErrors.course = ''
    fieldErrors.attachment = ''
    errorMsg.value = ''

    const cleanTitle = draft.title.replace(/\s+/g, ' ').trim()
    const cleanBody = draft.body.trim()

    if (!cleanTitle) {
        fieldErrors.title = isQaMode.value
            ? 'Vui lòng nhập câu hỏi của bạn.'
            : isDocumentMode.value
                ? 'Vui lòng nhập tên tài liệu.'
                : 'Vui lòng nhập tiêu đề thảo luận.'
    }

    if (bodyCount.value > bodyMaxLength.value) {
        fieldErrors.body = `Mô tả chỉ cho phép tối đa ${bodyMaxLength.value.toLocaleString('vi-VN')} ký tự.`
    } else if (!isQaMode.value && !cleanBody) {
        fieldErrors.body = isDocumentMode.value
            ? 'Vui lòng nhập mô tả ngắn cho tài liệu.'
            : 'Vui lòng nhập nội dung thảo luận.'
    }

    if (fieldErrors.title || fieldErrors.body) {
        const field = fieldErrors.title ? 'title' : 'body'
        await nextTick()
        const input = field === 'title' ? titleInputRef.value : bodyInputRef.value
        input?.focus({ preventScroll: true })
        document.getElementById(`post-${field}-error`)?.scrollIntoView({ block: 'nearest' })
        return
    }

    if (isDocumentMode.value && !draft.documentType) {
        errorMsg.value = 'Vui lòng chọn loại tài liệu.'
        return
    }

    if (isDocumentMode.value && !availableCategories.value.length) {
        errorMsg.value = 'Chưa có danh mục Khoa / Trường. Vui lòng liên hệ quản trị viên nạp dữ liệu CTU.'
        return
    }

    if (!isDiscussion.value && !categoryOptions.value.includes(draft.category)) {
        errorMsg.value = 'Vui lòng chọn danh mục Khoa / Trường.'
        return
    }

    if (isDocumentMode.value) {
        if (!selectedCourse.value) fieldErrors.course = 'Vui lòng chọn học phần cho tài liệu.'
        fieldErrors.academicYear = draft.academicYear ? '' : 'Vui lòng chọn năm học cho tài liệu.'
        if (!documentFiles.value.length) fieldErrors.attachment = 'Vui lòng đính kèm tệp tài liệu.'
        if (fieldErrors.course || fieldErrors.academicYear || fieldErrors.attachment) {
            const id = fieldErrors.course ? 'post-course-error'
                : fieldErrors.academicYear ? 'post-academic-year-error' : 'post-attachment-error'
            await nextTick()
            document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
            return
        }
    }

    if (isDiscussion.value && !addDiscussionTag(tagQuery.value)) return

    emit('submit', {
        type: draft.type,
        title: cleanTitle,
        body: cleanBody,
        category: activeCategory.value,
        ...(isQaMode.value && { isAcademic: draft.isAcademic }),
        ...(props.canAnnounce && draft.notifyEveryone && { notifyEveryone: true }),
        ...(isDocumentMode.value && { documentType: draft.documentType, academicYear: draft.academicYear }),
        ...(isDiscussion.value
            ? { tags: discussionTags.value.join(',') }
            : { courseCode: (!courseDisabled.value && selectedCourse.value?.code) || '', courseName: (!courseDisabled.value && selectedCourse.value?.name) || '' }),
        ...(isDocumentMode.value && { files: documentFiles.value.slice() }),
        images: isDocumentMode.value ? [] : images.value.map(({ file }) => file),
    })

}

const selectedCourse = ref(null)
const selectedCourseLabel = computed(() => selectedCourse.value
    ? `${selectedCourse.value.code} · ${selectedCourse.value.name}`
    : '')
const courseQuery = ref('')
const courseOptions = ref([])
const isCourseDropdownOpen = ref(false)
const loadingCourses = ref(false)
const courseLoadError = ref('')

let courseTimer = null
watch(() => draft.category, () => {
    selectedCourse.value = null
    courseQuery.value = ''
    isCourseDropdownOpen.value = false
    clearTimeout(courseTimer)
})

async function fetchCourseSuggestions() {
    if (courseDisabled.value) {
        loadingCourses.value = false
        courseOptions.value = []
        courseLoadError.value = ''
        return
    }
    loadingCourses.value = true
    courseLoadError.value = ''
    try {
        const res = await searchCourses({
            search: courseQuery.value,
            category: draft.category,
        })
        if (!Array.isArray(res)) {
            throw new Error('API học phần trả về dữ liệu không đúng định dạng.')
        }
        courseOptions.value = res
    } catch (err) {
        courseOptions.value = []
        courseLoadError.value = err.message || 'Không thể tải danh sách học phần.'
    } finally {
        loadingCourses.value = false
    }
}

watch([courseQuery, () => draft.category], () => {
    if (!isCourseDropdownOpen.value) return
    clearTimeout(courseTimer)
    courseTimer = setTimeout(fetchCourseSuggestions, 180)
})

function openCourseDropdown() {
    if (courseDisabled.value || isCourseDropdownOpen.value) return
    isCourseDropdownOpen.value = true
    fetchCourseSuggestions()
}

function selectCourse(course) {
    if (courseDisabled.value) return
    fieldErrors.course = ''
    selectedCourse.value = course
    courseQuery.value = ''
    isCourseDropdownOpen.value = false
}
</script>

<template>
    <BaseModal variant="composer" max-width="660px" @close="emit('close')">
        <form class="composer-shell" :class="{ 'is-dragging-over': isDragging }" @submit.prevent="handleSubmit"
            @paste="handlePaste" @dragover.prevent="isDragging = true" @dragleave.prevent="isDragging = false"
            @drop.prevent="onDropFile" @keydown.ctrl.enter.prevent="handleSubmit"
            @keydown.meta.enter.prevent="handleSubmit">
            <!-- 1. HEADER + TABS -->
            <header class="composer-header">
                <div class="composer-header-top">
                    <div class="composer-title-group">
                        <span class="composer-badge-icon">
                            <Icon name="chat" :size="18" />
                        </span>
                        <div>
                            <h2>
                                {{ isQaMode ? 'Đặt câu hỏi mới' : (isDocumentMode ? 'Chia sẻ tài liệu học tập' : 'Tạo bài thảo luận') }}
                            </h2>
                            <p>Chia sẻ kiến thức & tài liệu cùng cộng đồng sinh viên CTU</p>
                        </div>
                    </div>

                    <button type="button" class="composer-close-btn" aria-label="Đóng" @click="emit('close')">
                        <Icon name="close" :size="16" />
                    </button>
                </div>

                <div class="composer-type-tabs" role="tablist">
                    <button v-for="item in postTypes" :key="item.value" type="button" role="tab"
                        :aria-selected="draft.type === item.value" class="type-tab-btn"
                        :class="{ active: draft.type === item.value }" @click="switchTab(item.value)">
                        <Icon :name="item.icon" :size="15" />
                        <span>{{ item.label }}</span>
                    </button>
                </div>
            </header>

            <!-- 2. VÙNG SOẠN THẢO (KHÔNG LABEL THỪA - DÙNG PLACEHOLDER) -->
            <div ref="scrollArea" class="composer-scroll-area">
                <!-- Hàng 1: Khoa & Mã học phần đồng bộ 100% -->
                <!-- Hàng 1: Khoa/Trường & Chọn Học phần (Chỉ cho chọn từ danh sách) -->
                <div class="composer-meta-grid">
                    <div class="course-picker-wrapper" @focusout="onCategoryFocusOut" @keydown.esc="onCategoryEscape">
                        <button ref="categoryTrigger" type="button"
                            class="field-control field-input-wrap category-trigger" :disabled="!categoryOptions.length"
                            :aria-expanded="categoryOpen" aria-controls="post-category-options"
                            @click="categoryOpen = !categoryOpen">
                            <span class="field-prefix-text">Khoa/Trường/Viện:</span>
                            <span class="category-value">{{ categoryLabel(activeCategory) || 'Chưa có lựa chọn'
                            }}</span>
                            <Icon name="chevron" :size="16" class="category-chevron" />
                        </button>
                        <div v-if="categoryOpen" v-dropdown-overlay id="post-category-options" class="course-dropdown"
                            role="group" aria-label="Chọn Khoa/Trường/Viện">
                            <div class="course-dropdown-scroll">
                                <button v-for="category in categoryOptions" :key="category ?? 'all-discussions'"
                                    type="button" class="course-option-item category-option"
                                    :aria-pressed="activeCategory === category" @click="chooseCategory(category)">
                                    <span>{{ categoryLabel(category) }}</span>
                                    <span v-if="activeCategory === category" class="course-opt-code">✓</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div v-if="isDiscussion && !tagsAreFull" class="course-picker-wrapper"
                        @focusout="tagPickerOpen = $event.currentTarget.contains($event.relatedTarget)">
                        <div class="field-control field-input-wrap">
                            <input v-model="tagQuery" type="text" :maxlength="MAX_TAG_LENGTH + 1"
                                :placeholder="`Thêm tag (tối đa ${MAX_DISCUSSION_TAGS})`" aria-label="Tag thảo luận"
                                @focus="tagPickerOpen = true" @input="tagPickerOpen = true"
                                @keydown.enter.exact.prevent="addDiscussionTag(tagQuery)" />
                            <button v-if="tagQuery.trim()" type="button" class="course-opt-code tag-add-button"
                                aria-label="Thêm tag" @click="addDiscussionTag(tagQuery)">
                                <Icon name="plus" :size="16" />
                            </button>
                        </div>
                        <div v-if="tagPickerOpen && matchingTags.length" v-dropdown-overlay class="course-dropdown">
                            <div class="course-dropdown-scroll">
                                <button v-for="item in matchingTags" :key="item.tag" type="button"
                                    class="course-option-item" @click="addDiscussionTag(item.tag)">
                                    <span class="course-opt-name">#{{ item.tag }}</span>
                                    <span class="course-opt-badge">{{ item.count }} bài</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div v-else-if="!isDiscussion" class="course-picker-wrapper"
                        :class="{ 'course-picker-disabled': courseDisabled }">
                        <div class="field-control field-input-wrap" @click="openCourseDropdown">
                            <span class="field-prefix-text">HP:</span>
                            <input type="text" :value="isCourseDropdownOpen ? courseQuery : selectedCourseLabel"
                                :class="{ 'selected-picker-value': selectedCourse && !isCourseDropdownOpen }"
                                :title="!isCourseDropdownOpen ? selectedCourseLabel : undefined"
                                :placeholder="allQuestionCategories ? 'Chọn một khoa, viện hoặc trường để tìm học phần' : 'Tìm học phần (VD: CT177)...'"
                                aria-label="Chọn học phần" :aria-invalid="Boolean(fieldErrors.course)"
                                :aria-describedby="fieldErrors.course ? 'post-course-error' : undefined"
                                :disabled="courseDisabled" @focus="openCourseDropdown"
                                @input="courseQuery = $event.target.value" />
                            <button v-if="selectedCourse && !isCourseDropdownOpen" type="button"
                                class="course-clear-button" aria-label="Bỏ học phần" title="Bỏ học phần"
                                @click.stop="selectedCourse = null">
                                <Icon name="close" :size="15" />
                            </button>
                        </div>

                        <div v-if="isCourseDropdownOpen && !courseDisabled" class="course-backdrop"
                            @click="isCourseDropdownOpen = false; courseQuery = ''"></div>

                        <div v-if="isCourseDropdownOpen && !courseDisabled" v-dropdown-overlay class="course-dropdown">
                            <div class="course-dropdown-scroll">
                                <div v-if="loadingCourses" class="course-empty">Đang tìm học phần...</div>
                                <div v-else-if="courseLoadError" class="course-empty" role="alert">
                                    {{ courseLoadError }}
                                </div>
                                <div v-else-if="!courseOptions.length" class="course-empty">
                                    Không tìm thấy học phần phù hợp.
                                </div>
                                <button v-for="c in courseOptions" :key="c._id || c.code" type="button"
                                    class="course-option-item" @click="selectCourse(c)">
                                    <span class="course-opt-code">{{ c.code }}</span>
                                    <span class="course-opt-name">{{ c.name }}</span>
                                    <span v-if="c.isGeneral" class="course-opt-badge">Đại cương</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div v-if="isDiscussion && discussionTags.length" class="selected-courses-bar">
                    <span v-for="(tag, index) in discussionTags" :key="tag" class="selected-course-chip">
                        #{{ tag }}
                        <button type="button" :aria-label="`Bỏ tag ${tag}`"
                            @click="discussionTags.splice(index, 1)">×</button>
                    </span>
                </div>
                <!-- Hàng 2: Câu hỏi / Tiêu đề + Bộ đếm ký tự nằm gọn bên trong -->
                <div v-if="fieldErrors.title" id="post-title-error" class="composer-error-banner" role="alert">
                    {{ fieldErrors.title }}
                </div>
                <div v-if="fieldErrors.course" id="post-course-error" class="composer-error-banner" role="alert">
                    {{ fieldErrors.course }}
                </div>
                <div class="field-title-wrap">
                    <textarea ref="titleInputRef" v-model="draft.title" :aria-invalid="Boolean(fieldErrors.title)"
                        :aria-describedby="fieldErrors.title ? 'post-title-error' : undefined"
                        @input="fieldErrors.title = ''" autofocus rows="2" :maxlength="TITLE_MAX_LENGTH"
                        class="field-control field-title-box" :placeholder="isQaMode
                            ? 'Câu hỏi của bạn *'
                            : isDocumentMode
                                ? 'Tên tài liệu *'
                                : 'Tiêu đề bài viết *'" @focus="activeField = 'title'"
                        @keydown.enter.prevent="handleSubmit"></textarea>

                    <span class="char-counter composer-character-count" :class="{
                        'is-warn': titleCount >= 150 && titleCount < TITLE_MAX_LENGTH,
                        'is-limit': titleCount >= TITLE_MAX_LENGTH
                    }">
                        {{ titleCount }}/{{ TITLE_MAX_LENGTH }}
                    </span>
                </div>

                <div v-if="fieldErrors.body" id="post-body-error" class="composer-error-banner" role="alert">
                    {{ fieldErrors.body }}
                </div>
                <div class="field-body-wrap">
                    <textarea ref="bodyInputRef" v-model="draft.body" class="field-control field-body-box" rows="3"
                        :maxlength="bodyMaxLength" aria-label="Nội dung mô tả" :aria-invalid="Boolean(fieldErrors.body)"
                        :aria-describedby="fieldErrors.body ? 'post-body-error post-body-count' : 'post-body-count'"
                        @input="fieldErrors.body = ''" :placeholder="isQaMode
                            ? 'Mô tả chi tiết câu hỏi của bạn'
                            : isDocumentMode
                                ? 'Mô tả ngắn gọn nội dung tài liệu, tác giả,... *'
                                : 'Viết nội dung thảo luận hoặc kinh nghiệm bạn muốn chia sẻ cùng mọi người... *'"
                        @focus="activeField = 'body'"></textarea>
                    <span id="post-body-count" class="char-counter composer-character-count" :class="{
                        'is-warn': bodyCount >= bodyMaxLength * 0.9 && bodyCount < bodyMaxLength,
                        'is-limit': bodyCount >= bodyMaxLength
                    }">{{ bodyCount.toLocaleString('vi-VN') }}/{{ bodyMaxLength.toLocaleString('vi-VN') }}</span>
                </div>

                <div v-if="errorMsg" ref="errorBannerRef" class="composer-error-banner" role="alert">
                    {{ errorMsg }}
                </div>

                <div v-if="canAnnounce">
                    <label class="composer-academic-option">
                        <input v-model="draft.notifyEveryone" type="checkbox" />
                        Gửi thông báo toàn diễn đàn
                    </label>
                </div>

                <label v-if="isQaMode" class="composer-academic-option">
                    <input v-model="draft.isAcademic" type="checkbox" />
                    Câu hỏi học thuật
                </label>

                <PostImageGallery v-if="!isDocumentMode && images.length" removable :image-urls="previewUrls"
                    title="Ảnh đính kèm" @remove="clearImage" />

                <!-- Vùng chọn tệp tài liệu (Chỉ hiện ở tab Chia sẻ tài liệu) -->
                <div v-if="isDocumentMode && fieldErrors.academicYear" id="post-academic-year-error"
                    class="composer-error-banner" role="alert">{{ fieldErrors.academicYear }}</div>
                <div v-if="isDocumentMode" class="composer-meta-grid">
                    <div class="course-picker-wrapper"
                        @focusout="!$event.currentTarget.contains($event.relatedTarget) && (documentTypeOpen = false)"
                        @keydown.esc="documentTypeOpen && ($event.stopPropagation(), documentTypeOpen = false, documentTypeTrigger?.focus())">
                        <button ref="documentTypeTrigger" type="button"
                            class="field-control field-input-wrap category-trigger" :aria-expanded="documentTypeOpen"
                            aria-controls="post-document-type-options" @click="documentTypeOpen = !documentTypeOpen">
                            <span class="field-prefix-text">Loại tài liệu:</span>
                            <span class="category-value" :class="{ 'category-placeholder': !draft.documentType }">
                                {{ draft.documentType || 'Chọn loại tài liệu' }}
                            </span>
                            <Icon name="chevron" :size="16" class="category-chevron" />
                        </button>
                        <div v-if="documentTypeOpen" v-dropdown-overlay id="post-document-type-options"
                            class="course-dropdown" role="group" aria-label="Loại tài liệu">
                            <div class="course-dropdown-scroll">
                                <button v-for="type in documentTypes" :key="type" type="button"
                                    class="course-option-item category-option"
                                    :aria-pressed="draft.documentType === type" @click="chooseDocumentType(type)">
                                    <span>{{ type }}</span>
                                    <span v-if="draft.documentType === type" class="course-opt-code">✓</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="course-picker-wrapper"
                        @focusout="!$event.currentTarget.contains($event.relatedTarget) && (academicYearOpen = false, academicYearQuery = '')"
                        @keydown.esc="academicYearOpen && ($event.stopPropagation(), chooseAcademicYear(draft.academicYear))">
                        <div class="field-control field-input-wrap"
                            @click="academicYearInput?.focus(); academicYearOpen = true">
                            <span class="field-prefix-text">Năm học:</span>
                            <input ref="academicYearInput" type="text" autocomplete="off"
                                :value="academicYearOpen ? academicYearQuery : draft.academicYear"
                                :class="{ 'selected-picker-value': draft.academicYear && !academicYearOpen }"
                                :placeholder="draft.academicYear || 'Chọn hoặc tìm năm học'" aria-label="Năm học"
                                :aria-expanded="academicYearOpen" aria-controls="post-academic-year-options"
                                role="combobox" aria-haspopup="listbox" aria-required="true"
                                :aria-invalid="Boolean(fieldErrors.academicYear)"
                                :aria-describedby="fieldErrors.academicYear ? 'post-academic-year-error' : undefined"
                                @focus="academicYearOpen = true"
                                @input="academicYearQuery = $event.target.value; academicYearOpen = true"
                                @keydown.enter.prevent="matchingAcademicYears.length && chooseAcademicYear(matchingAcademicYears[0])" />
                            <Icon name="chevron" :size="16" class="category-chevron" />
                        </div>
                        <div v-if="academicYearOpen" v-dropdown-overlay id="post-academic-year-options"
                            class="course-dropdown" aria-label="Chọn năm học">
                            <div class="course-dropdown-scroll" role="listbox">
                                <button v-for="year in matchingAcademicYears" :key="year" type="button"
                                    class="course-option-item category-option" role="option"
                                    :aria-selected="draft.academicYear === year" @click="chooseAcademicYear(year)">{{
                                        year }}</button>
                                <div v-if="!matchingAcademicYears.length" class="course-empty">Không tìm thấy năm học.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div v-if="isDocumentMode" class="composer-doc-section">
                    <input ref="docInputRef" type="file" class="sr-only-input" multiple
                        :accept="systemSettings.allowedFileTypes" @change="onDocChange" />

                    <div v-if="fieldErrors.attachment" id="post-attachment-error" class="composer-error-banner"
                        role="alert">
                        {{ fieldErrors.attachment }}
                    </div>
                    <button v-if="documentFiles.length < MAX_DOCUMENTS" type="button" class="upload-dropzone"
                        :aria-describedby="fieldErrors.attachment ? 'post-attachment-error' : undefined"
                        @click="docInputRef?.click()">
                        <div class="upload-icon-circle">
                            <Icon name="upload" :size="18" />
                        </div>
                        <div class="upload-copy">
                            <strong>Bấm để chọn tệp hoặc kéo thả vào đây</strong>
                            <span>{{ systemSettings.allowedFileTypes.toUpperCase() }} · {{
                                systemSettings.maxUploadSizeMB }} MB mỗi tệp · {{ documentFiles.length }}/{{
                                MAX_DOCUMENTS }}
                                tệp</span>
                        </div>
                    </button>

                    <div v-for="(documentFile, index) in documentFiles" :key="index" class="uploaded-file-pill">
                        <span class="file-pill-icon">📄</span>
                        <button type="button" class="file-pill-info" :disabled="!systemSettings.enableDocPreview"
                            @click="documentViewer.open(documentFile.name, documentFile)">
                            <strong :title="documentFile.name">
                                <span class="file-name-stem">{{ documentFile.name.replace(/\.(pdf|docx|txt)$/i, '')
                                }}</span>
                                <span class="file-name-extension">{{ documentFile.name.match(/\.(pdf|docx|txt)$/i)?.[0]
                                }}</span>
                            </strong>
                            <span>{{ formatFileSize(documentFile.size) }}</span>
                        </button>
                        <button type="button" class="file-remove-btn" title="Xóa tệp" aria-label="Xóa tệp"
                            @click="documentFiles.splice(index, 1); errorMsg = ''">
                            <Icon name="close" :size="14" />
                        </button>
                    </div>
                    <PostDocumentViewer ref="documentViewer" />
                </div>

            </div>

            <!-- 3. FOOTER: ICON ẢNH + ICON EMOJI + NÚT HỦY / ĐĂNG -->
            <footer class="composer-footer">
                <div class="footer-left-tools">
                    <template v-if="!isDocumentMode">
                        <input ref="imageInputRef" type="file" multiple class="sr-only-input"
                            accept="image/png,image/jpeg,image/webp,image/gif" @change="onImageChange" />
                        <button type="button" class="footer-icon-btn" :class="{ 'has-file': Boolean(images.length) }"
                            title="Thêm ảnh, kéo thả hoặc dán ảnh"
                            :aria-label="`Thêm ảnh (${images.length}/${MAX_IMAGES})`" @click="imageInputRef?.click()">
                            <Icon name="image" :size="18" />
                            <span>{{ images.length }}/{{ MAX_IMAGES }}</span>
                        </button>
                    </template>

                    <!-- Nút Emoji kế bên nút chọn ảnh -->
                    <ComposerEmojiPicker @select="insertEmoji" />
                </div>

                <div class="composer-actions">
                    <button type="button" class="btn-cancel" @click="emit('close')">Hủy</button>
                    <button type="submit" class="btn-publish" :disabled="isSubmitting || pendingImageBatches > 0">
                        <span>{{ isSubmitting ? 'Đang gửi...' : submitLabel }}</span>
                        <Icon name="send" :size="15" />
                    </button>
                </div>
            </footer>
        </form>

    </BaseModal>
</template>

<style scoped>
.course-picker-disabled .field-input-wrap {
    opacity: .6;
    cursor: not-allowed;
}

.course-picker-disabled input:disabled {
    cursor: inherit;
}

.composer-shell {
    display: flex;
    flex-direction: column;
    max-height: min(90vh, 720px);
    background: #ffffff;
    color: #1e293b;
    transition: box-shadow 0.2s ease;
}

.composer-shell.is-dragging-over {
    box-shadow: inset 0 0 0 2px #25875b;
}

/* ================= 1. HEADER ================= */
.composer-header {
    padding: 16px 22px 14px;
    border-bottom: 1px solid #eef2ef;
    background: #fcfdfc;
    flex-shrink: 0;
}

.composer-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
}

.composer-title-group {
    display: flex;
    align-items: center;
    gap: 11px;
}

.composer-badge-icon {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: #e9f6ee;
    color: #25875b;
    display: grid;
    place-items: center;
    flex-shrink: 0;
}

.composer-title-group h2 {
    margin: 0;
    font-size: 16.5px;
    font-weight: 700;
    color: #172b20;
    letter-spacing: -0.3px;
    line-height: 1.25;
}

.composer-title-group p {
    margin: 2px 0 0;
    font-size: 12px;
    color: #64748b;
}

.composer-close-btn {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 0;
    background: #f1f5f9;
    color: #64748b;
    display: grid;
    place-items: center;
    cursor: pointer;
    flex-shrink: 0;
}

.composer-close-btn:hover {
    background: #e2e8f0;
    color: #0f172a;
}

.composer-type-tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    padding: 4px;
    background: #f1f5f4;
    border-radius: 10px;
}

.type-tab-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 34px;
    padding: 0 10px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: #5b6b62;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.16s ease;
    white-space: nowrap;
}

.type-tab-btn.active {
    background: #ffffff;
    color: #1f7a50;
    font-weight: 700;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}

/* ================= 2. VÙNG SOẠN THẢO ================= */
.composer-scroll-area {
    flex: 1;
    overflow-y: auto;
    padding: 16px 22px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
}

/* Lưới 2 cột cân đối cho Khoa & Mã học phần */
.composer-meta-grid {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 10px;
}

.field-control {
    width: 100%;
    border: 1px solid #e2e8f0;
    border-radius: 9px;
    background: #f8fafc;
    color: #0f172a;
    transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.field-control:hover {
    border-color: #cbd5e1;
}

.field-input-wrap {
    height: 38px;
    padding: 0 11px;
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

.field-input-wrap:focus-within {
    background: #ffffff;
    border-color: #25875b;
    box-shadow: 0 0 0 3px rgba(37, 135, 91, 0.12);
}

.field-prefix-text {
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
    white-space: nowrap;
    user-select: none;
}

.field-prefix {
    font-size: 13.5px;
    font-weight: 700;
    color: #25875b;
    user-select: none;
}

.category-trigger {
    color: var(--post-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
}

.category-trigger:disabled {
    cursor: default;
}

.category-value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.category-placeholder {
    color: var(--post-muted);
    font-weight: 400;
}

.field-input-wrap input.selected-picker-value {
    font-weight: 600;
    text-overflow: ellipsis;
}

.course-clear-button {
    display: grid;
    flex: 0 0 28px;
    place-items: center;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #4c655d;
    cursor: pointer;
}

.course-clear-button:hover {
    background: #e1f2e8;
    color: #14543e;
}

.category-chevron {
    flex-shrink: 0;
    rotate: 90deg;
}

.category-trigger[aria-expanded="true"] .category-chevron {
    rotate: -90deg;
}

.category-option {
    justify-content: space-between;
}

.category-option[aria-pressed="true"] {
    background: #e1f2e8;
    color: #14543e;
    font-weight: 700;
}

.field-input-wrap input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: transparent;
    font-size: 13px;
    color: #0f172a;
}

.field-input-wrap input:focus-visible {
    outline: none;
}

.field-input-wrap input::placeholder {
    color: #94a3b8;
}

/* Ô Câu hỏi / Tiêu đề + bộ đếm bên trong góc phải */
.field-title-wrap {
    position: relative;
}

.field-title-box {
    padding: 10px 58px 10px 12px;
    min-height: 58px;
    max-height: 76px;
    resize: none;
    overflow-y: auto;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.45;
    outline: none;
    display: block;
}

.field-title-box:focus,
.field-title-box:focus-visible {
    outline: none;
    background: #ffffff;
    border-color: #25875b;
    box-shadow: 0 0 0 3px rgba(37, 135, 91, 0.12);
}

.field-title-box::placeholder {
    color: #94a3b8;
    font-weight: 500;
    font-size: 13.5px;
}

.char-counter {
    position: absolute;
    right: 12px;
    bottom: 6px;
    background: #fff;
    pointer-events: none;
}

/* Ô Mô tả chi tiết / Nội dung */
.field-body-box {
    padding: 10px 12px;
    resize: none;
    overflow-y: auto;
    font-size: 13.5px;
    line-height: 1.6;
    color: #334155;
    outline: none;
    display: block;
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
}

.field-body-box:focus,
.field-body-box:focus-visible {
    outline: none;
    background: #ffffff;
    border-color: #25875b;
    box-shadow: 0 0 0 3px rgba(37, 135, 91, 0.12);
}

.field-body-box::placeholder {
    color: #94a3b8;
}

.field-body-box::-webkit-scrollbar,
.field-title-box::-webkit-scrollbar {
    width: 5px;
}

.field-body-box::-webkit-scrollbar-thumb,
.field-title-box::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 10px;
}

/* Tệp tài liệu */
.sr-only-input {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
}

.upload-dropzone {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border: 1.5px dashed #cbd5e1;
    border-radius: 10px;
    background: #f8fafc;
    cursor: pointer;
    transition: all 0.2s ease;
}

.upload-dropzone:hover {
    border-color: #25875b;
    background: #f0fdf4;
}

.upload-icon-circle {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    background: #e6f4ec;
    color: #25875b;
    display: grid;
    place-items: center;
    flex-shrink: 0;
}

.upload-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.upload-copy strong {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
}

.upload-copy span {
    font-size: 11.5px;
    color: #64748b;
}

.uploaded-file-pill {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: 1px solid #bbf7d0;
    background: #f0fdf4;
    border-radius: 10px;
}

.file-pill-icon {
    font-size: 18px;
    line-height: 1;
}

.file-pill-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
}

.file-pill-info:hover strong {
    text-decoration: underline;
}

.file-pill-info strong {
    display: flex;
    font-size: 12.5px;
    color: #14532d;
    white-space: nowrap;
}

.file-name-stem {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}

.file-name-extension {
    flex-shrink: 0;
}

.file-pill-info>span {
    font-size: 11px;
    color: #166534;
}

.file-remove-btn {
    box-sizing: border-box;
    padding: 0;
    flex: 0 0 26px;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 0;
    background: #ffffff;
    color: #64748b;
    display: grid;
    place-items: center;
    cursor: pointer;
}

.file-remove-btn svg {
    display: block;
}

.file-remove-btn:hover {
    background: #fee2e2;
    color: #dc2626;
}

.composer-error-banner {
    padding: 8px 12px;
    border-radius: 8px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    font-size: 12.5px;
    font-weight: 500;
}

/* ================= 3. FOOTER ================= */
.composer-footer {
    padding: 11px 22px;
    border-top: 1px solid #eef2ef;
    background: #fafbfa;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
}

.footer-left-tools {
    display: flex;
    align-items: center;
    gap: 8px;
}

.footer-icon-btn {
    width: 34px;
    height: 34px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #475569;
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: all 0.15s ease;
    flex-shrink: 0;
    padding: 0;
}

.footer-icon-btn:hover {
    border-color: #25875b;
    background: #f0fdf4;
    color: #25875b;
}

.footer-icon-btn.has-file {
    border-color: #10b981;
    background: #ecfdf5;
    color: #059669;
}

/* Emoji Popover */


.composer-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
}

.btn-cancel {
    height: 36px;
    padding: 0 14px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #475569;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.btn-cancel:hover {
    background: #f1f5f9;
    color: #0f172a;
}

.btn-publish {
    height: 36px;
    padding: 0 16px;
    border-radius: 8px;
    border: 0;
    background: #25875b;
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(37, 135, 91, 0.25);
    transition: all 0.15s ease;
}

.btn-publish:hover:not(:disabled) {
    background: #176c46;
    transform: translateY(-1px);
}

.btn-publish:disabled {
    opacity: 0.6;
    cursor: wait;
}

@media (max-width: 640px) {

    .composer-header,
    .composer-scroll-area,
    .composer-footer {
        padding-left: 16px;
        padding-right: 16px;
    }

    .composer-type-tabs {
        grid-template-columns: 1fr;
    }

    .composer-meta-grid {
        grid-template-columns: 1fr;
    }
}

.course-picker-wrapper {
    position: relative;
    min-width: 0;
}

.course-backdrop {
    position: fixed;
    inset: 0;
    z-index: 44;
}

.course-dropdown {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    z-index: 45;
    display: flex;
    max-height: 220px;
    overflow: hidden;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 0;
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
}

.course-dropdown[popover]:not(:popover-open) {
    display: none;
}

.course-dropdown[popover] {
    position: fixed;
    inset: auto;
    margin: 0;
    box-sizing: border-box;
}

.course-dropdown-scroll {
    flex: 1;
    min-width: 0;
    min-height: 0;
    margin: 4px;
    padding: 1px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: #a9b7af transparent;
}

.course-option-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    border: 0;
    background: transparent;
    border-radius: 7px;
    text-align: left;
    cursor: pointer;
    font-size: 12.5px;
    color: #1e293b;
}

.course-option-item:hover {
    background: #f0fdf4;
}

.tag-add-button {
    display: grid;
    place-items: center;
    border: 0;
    cursor: pointer;
}

.course-opt-code {
    font-weight: 700;
    font-size: 11.5px;
    padding: 2px 6px;
    border-radius: 5px;
    background: #eff6ff;
    color: #2563eb;
    flex-shrink: 0;
}

.course-opt-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.course-opt-badge {
    font-size: 10.5px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 5px;
    background: #e0f2fe;
    color: #0369a1;
    flex-shrink: 0;
}

.course-empty {
    padding: 12px;
    text-align: center;
    font-size: 12px;
    color: #94a3b8;
}

.selected-courses-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.selected-course-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: 7px;
    background: #eff6ff;
    border: 1px solid #dbeafe;
    color: #1d4ed8;
    font-size: 12px;
}

.selected-course-chip button {
    border: 0;
    background: transparent;
    color: #64748b;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    padding: 0 2px;
}

.selected-course-chip button:hover {
    color: #dc2626;
}

.composer-shell {
    --post-ink: #15362d;
    --post-muted: #4c655d;
    --post-line: #d8e5df;
    --post-accent: #17684f;
    --post-tint: #edf7f1;
    max-height: min(90dvh, 760px);
    color: var(--post-ink);
}

.composer-header {
    padding: 24px 28px 16px;
    background: linear-gradient(120deg, #eaf6ef, #f8fbf9 82%);
    border-color: var(--post-line);
}

.composer-header-top {
    align-items: flex-start;
    margin-bottom: 18px;
}

.composer-title-group {
    gap: 12px;
}

.composer-title-group h2 {
    color: var(--post-ink);
    font-size: clamp(19px, 4vw, 26px);
    line-height: 1.2;
}

.composer-title-group p {
    margin-top: 5px;
    color: var(--post-muted);
    line-height: 1.45;
}

.composer-badge-icon {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    background: var(--post-accent);
    color: white;
}

.composer-close-btn {
    width: 38px;
    height: 38px;
    background: #fff;
    color: var(--post-ink);
}

.composer-type-tabs {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    padding: 0;
    background: transparent;
}

.type-tab-btn {
    min-height: 46px;
    height: auto;
    padding: 7px;
    border: 1px solid var(--post-line);
    border-radius: 10px;
    background: #fff;
    color: var(--post-muted);
    line-height: 1.2;
    white-space: normal;
}

.type-tab-btn:hover,
.type-tab-btn.active {
    background: #e1f2e8;
    border-color: #71a990;
    color: #14543e;
    box-shadow: none;
}

.type-tab-btn.active {
    box-shadow: inset 0 -2px 0 var(--post-accent);
}

.composer-scroll-area {
    min-height: 0;
    padding: 20px 28px;
    gap: 14px;
    overscroll-behavior: contain;
    scrollbar-width: thin;
}

.composer-scroll-area>* {
    flex-shrink: 0;
}

.composer-meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}

.field-control {
    box-sizing: border-box;
    border-color: var(--post-line);
    border-radius: 11px;
    background: #fff;
}

.field-input-wrap {
    height: 44px;
    background: #f7faf8;
}

.field-prefix-text,
.field-input-wrap input::placeholder,
.field-title-box::placeholder,
.field-body-box::placeholder {
    color: var(--post-muted);
    opacity: 1;
}

.field-title-box {
    min-height: 66px;
    max-height: none;
    padding: 10px 12px 24px;
}

.field-body-box {
    field-sizing: content;
    min-height: 96px;
    max-height: 230px;
    padding: 12px;
}

.field-body-wrap {
    position: relative;
}

.field-body-wrap .field-body-box {
    padding-bottom: 30px;
}

.composer-doc-section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
}

.composer-doc-section .upload-dropzone {
    width: 100%;
    text-align: left;
}

.upload-dropzone {
    border-color: var(--post-line);
    border-radius: 12px;
    background: var(--post-tint);
}

.upload-dropzone {
    padding: 15px;
}

.composer-footer {
    gap: 8px;
    padding: 13px 28px;
    border-color: var(--post-line);
    background: #f7faf8;
}

.footer-icon-btn,
.btn-cancel,
.btn-publish {
    min-height: 42px;
    border-radius: 10px;
}

.footer-icon-btn {
    width: 42px;
}

.btn-publish {
    justify-content: center;
    background: var(--post-accent);
    box-shadow: none;
}

.btn-publish:hover:not(:disabled) {
    background: #10523e;
    transform: none;
}

.composer-shell button:focus-visible {
    outline: 2px solid var(--post-accent);
    outline-offset: 2px;
}

@media (max-width: 600px) {

    .composer-header,
    .composer-scroll-area,
    .composer-footer {
        padding-left: 14px;
        padding-right: 14px;
    }

    .composer-meta-grid {
        grid-template-columns: 1fr;
    }

    .type-tab-btn {
        flex-direction: column;
        font-size: 12px;
    }
}

@media (max-width: 400px) {
    .composer-footer {
        flex-wrap: wrap;
    }

    .composer-actions {
        margin-left: auto;
    }

    .btn-cancel,
    .btn-publish {
        padding-inline: 10px;
    }
}

.composer-academic-option {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0 10px;
    color: #334155;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}

.composer-academic-option input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: #2563eb;
}

.footer-icon-btn:has(> span) {
    display: flex;
    align-items: center;
    gap: 5px;
    width: auto;
    padding-inline: 8px;
    font-size: 11px;
}
</style>
