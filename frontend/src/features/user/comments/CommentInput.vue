<script setup>
import PostImageGallery from '../posts/PostImageGallery.vue'
import Icon from '../../../components/Icon.vue'
import ComposerEmojiPicker from '../composer/ComposerEmojiPicker.vue'
import { emojiInsertion, prepareComposerImages } from '../composer/composerMedia.js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
    modelValue: { type: String, default: '' },
    mention: { type: String, default: '' },
    placeholder: { type: String, default: 'Thêm bình luận...' },
    submitText: { type: String, default: 'Gửi' },
    user: { type: Object, default: null },
    submitting: { type: Boolean, default: false },
    initialFocus: { type: Boolean, default: false },
    allowImages: Boolean,
    collapsed: Boolean,
    existingImages: { type: Array, default: null },
    autoCloseOnOutside: { type: Boolean, default: true },
})

const COMMENT_MAX_LENGTH = 3000
const characterCount = computed(() => props.modelValue.length)

const emit = defineEmits(['update:modelValue', 'submit', 'cancel', 'remove-mention', 'activate'])

const isFocused = ref(props.initialFocus)
const boxRef = ref(null)
const textareaRef = ref(null)
const imageInput = ref(null)
const images = ref([])
const imageError = ref('')
const preparing = ref(false)
const sending = ref(false)
const removedImageIds = ref([])
const retainedImages = computed(() => props.existingImages?.filter(image => !removedImageIds.value.includes(image.publicId)) ?? [])
const previews = computed(() => images.value.length ? images.value : retainedImages.value)
const imageButtonLabel = computed(() => previews.value.length ? 'Thay ảnh' : 'Thêm ảnh')
const hasContent = computed(() => Boolean(props.modelValue.trim() || previews.value.length))
let disposed = false
let imageSelectionVersion = 0

function removeImage(index) {
    if (!images.value.length) {
        removedImageIds.value.push(retainedImages.value[index].publicId)
        return
    }
    const [image] = images.value.splice(index, 1)
    URL.revokeObjectURL(image.url)
}

function clearImages() {
    images.value.forEach(({ url }) => URL.revokeObjectURL(url))
    images.value = []
    imageError.value = ''
}

async function selectImages(event) {
    const files = [...event.target.files]
    event.target.value = ''
    if (!files.length || preparing.value || sending.value) return
    preparing.value = true
    const version = imageSelectionVersion
    try {
        const result = await prepareComposerImages(files, [], 1)
        if (disposed || version !== imageSelectionVersion) return
        if (result.files.length) {
            clearImages()
            if (props.existingImages) {
                removedImageIds.value = props.existingImages.map(({ publicId }) => publicId)
            }
            images.value = result.files.map(file => ({ file, url: URL.createObjectURL(file) }))
        }
        imageError.value = result.message
    } catch {
        if (!disposed && version === imageSelectionVersion) imageError.value = 'Không thể đọc ảnh đã chọn.'
    } finally {
        preparing.value = false
    }
}

async function insertEmoji(emoji) {
    const field = textareaRef.value
    const { value, caret } = emojiInsertion(props.modelValue, emoji, field)
    if (value.length > COMMENT_MAX_LENGTH) return
    emit('update:modelValue', value)
    await nextTick()
    field?.focus()
    field?.setSelectionRange(caret, caret)
}


defineExpose({
    focus() {
        const textarea = textareaRef.value
        textarea?.focus({ preventScroll: true })
        textarea?.scrollIntoView({ block: 'center', inline: 'nearest' })
    },
})

function autoResize() {
    const el = textareaRef.value
    if (!el) return
    el.style.height = 'auto'
    el.style.height = el.scrollHeight + 'px'
}

function handleFocus() {
    emit('activate')
    isFocused.value = true
    nextTick(() => autoResize())
}

function handleInput(e) {
    emit('update:modelValue', e.target.value)
    autoResize()
}

function handleBackspace(event) {
    const { selectionStart, selectionEnd } = event.currentTarget
    if (!props.mention || selectionStart !== 0 || selectionEnd !== 0) return
    event.preventDefault()
    emit('remove-mention')
}

function handleCancel() {
    if (sending.value || preparing.value) return
    clearImages()
    isFocused.value = false
    emit('update:modelValue', '') // 👈 XÓA HẾT CHỮ ĐỂ KHUNG TỰ ĐỘNG THU GỌN LẠI!
    emit('cancel')
    if (textareaRef.value) {
        textareaRef.value.style.height = 'auto'
        textareaRef.value.blur() // Bỏ con trỏ chuột ra khỏi ô
    }
}

function handleSubmit() {
    if (!hasContent.value || props.submitting || preparing.value || sending.value) return
    if (props.allowImages) {
        sending.value = true
        emit('submit', {
            images: images.value.map(({ file }) => file),
            removedImageIds: removedImageIds.value.slice(),
            finish(success) {
                sending.value = false
                if (success) clearImages()
            },
        })
    } else {
        emit('submit')
    }
    isFocused.value = false
    if (textareaRef.value) textareaRef.value.style.height = 'auto'
}

function handleClickOutside(event) {
    if (!props.autoCloseOnOutside || props.collapsed) return
    if (boxRef.value && !boxRef.value.contains(event.target)) {
        isFocused.value = false
        if (!hasContent.value && !preparing.value && !sending.value && !props.submitting) {
            handleCancel()
        }
    }
}

watch(() => props.collapsed, (collapsed) => {
    if (!collapsed) return
    imageSelectionVersion += 1
    clearImages()
    isFocused.value = false
    emit('update:modelValue', '')
})

watch(
    () => [props.modelValue, props.collapsed],
    () => {
        nextTick(() => autoResize())
    }
)

onMounted(() => {
    document.addEventListener('pointerdown', handleClickOutside)
    if (props.initialFocus && textareaRef.value) {
        textareaRef.value.focus()
        nextTick(() => autoResize())
    }
})

onBeforeUnmount(() => {
    disposed = true
    clearImages()
    document.removeEventListener('pointerdown', handleClickOutside)
})
</script>

<template>
    <div ref="boxRef" class="ci-field-box" :class="{ 'is-focused': !collapsed && (isFocused || hasContent) }">
        <div class="ci-input-line">
            <span v-if="mention" class="ci-mention" @click="textareaRef?.focus()">{{ mention }}</span>
            <textarea ref="textareaRef" :value="collapsed ? '' : modelValue" rows="1" :maxlength="COMMENT_MAX_LENGTH"
                :placeholder="placeholder" :disabled="!user || sending" @focus="handleFocus" @input="handleInput"
                @keydown.backspace="handleBackspace"></textarea>
        </div>

        <PostImageGallery v-if="!collapsed && previews.length" class="ci-image-preview" compact removable
            :image-urls="previews.map(({ url }) => url)" :remove-disabled="sending || preparing" title="Ảnh bình luận"
            @remove="removeImage" />
        <div v-if="!collapsed && (isFocused || hasContent || preparing || sending || imageError)"
            class="ci-actions-bar">
            <small v-if="imageError" class="ci-image-error" role="alert">{{ imageError }}</small>
            <template v-if="user && !sending">
                <span class="composer-character-count" :class="{
                    'is-warn': characterCount >= COMMENT_MAX_LENGTH * 0.9 && characterCount < COMMENT_MAX_LENGTH,
                    'is-limit': characterCount >= COMMENT_MAX_LENGTH,
                }" title="Số ký tự trong bình luận">{{ characterCount.toLocaleString('vi-VN') }}/{{
                    COMMENT_MAX_LENGTH.toLocaleString('vi-VN') }}</span>
                <template v-if="allowImages">
                    <input ref="imageInput" hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif"
                        @change="selectImages" />
                    <button type="button" class="ci-media-btn" :title="imageButtonLabel" :aria-label="imageButtonLabel"
                        :disabled="preparing" @click="imageInput?.click()">
                        <Icon name="image" :size="18" />
                    </button>
                </template>
                <ComposerEmojiPicker @select="insertEmoji" />
            </template>
            <button type="button" class="ci-cancel-btn" @click="handleCancel">Hủy</button>
            <button type="button" class="primary-button ci-submit-btn" :aria-busy="submitting || sending"
                :disabled="submitting || sending || preparing || !hasContent || !user" @click="handleSubmit">
                {{ submitting || sending ? 'Đang gửi...' : submitText }}
            </button>
        </div>
    </div>
</template>

<style scoped>
.ci-image-preview {
    --post-media-margin: 14px;
}

.ci-field-box:has(.ci-image-preview) textarea {
    min-height: 3.5rem;
}

.ci-field-box {
    width: 100%;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 22px;
    padding: 5px 14px;
    transition: all 0.2s ease;
    box-sizing: border-box;
}

.ci-field-box.is-focused {
    border-radius: 12px;
    border-color: var(--primary, #10b981);
    box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.1);
}

.ci-input-line {
    display: flex;
    align-items: start;
    gap: .25em;
    font-size: 13.5px;
    line-height: 1.5;
}

.ci-mention {
    max-width: 55%;
    color: #2563eb;
    font-weight: 600;
    overflow-wrap: anywhere;
}

.ci-field-box textarea {
    flex: 1;
    min-width: 0;
    padding: 0;
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font-size: 13.5px;
    font-family: inherit;
    color: #334155;
    resize: none !important;
    line-height: 1.5;
    box-sizing: border-box;
    display: block;
    min-height: 21px;
    max-height: 140px;
    overflow-y: auto;
}

.ci-field-box textarea::-webkit-scrollbar {
    width: 5px;
}

.ci-field-box textarea::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 4px;
}

.ci-actions-bar {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 10px;
    margin-top: 4px;
}

.ci-image-error {
    flex: 1 1 0;
    min-width: 0;
    color: #b91c1c;
    font-size: 12px;
    line-height: 1.4;
    text-align: left;
    overflow-wrap: anywhere;
}

.ci-actions-bar> :not(.ci-image-error) {
    flex-shrink: 0;
}

.ci-cancel-btn,
.ci-media-btn,
.ci-actions-bar :deep(.emoji-trigger) {
    background: transparent;
    border: none;
    font-size: 13px;
    color: #64748b;
    cursor: pointer;
    padding: 5px 12px;
    border-radius: 6px;
    font-weight: 500;
}

.ci-media-btn,
.ci-actions-bar :deep(.emoji-trigger) {
    display: grid;
    place-items: center;
    width: 36px;
    min-height: 34px;
    padding: 0;
}

.ci-cancel-btn:hover,
.ci-media-btn:hover:enabled,
.ci-actions-bar :deep(.emoji-trigger:hover) {
    background: #f1f5f9;
    color: #1e293b;
}

.ci-submit-btn:disabled {
    cursor: not-allowed;
}

.ci-submit-btn[aria-busy="true"] {
    cursor: wait;
}

.ci-submit-btn {
    padding: 5px 16px;
    font-size: 13px;
    border-radius: 20px;
}
</style>
