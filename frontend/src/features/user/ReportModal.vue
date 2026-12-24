<script setup>
import { computed, nextTick, ref } from 'vue'
import BaseModal from '../../components/BaseModal.vue'
import Icon from '../../components/Icon.vue'
import { createReport } from '../../api/index.js'

const props = defineProps({
    target: { type: Object, required: true },
})
const emit = defineEmits(['close', 'submitted', 'already-reported'])
const reasons = [
    ['spam', 'Spam hoặc quảng cáo', 'Đăng lặp lại, quảng bá dịch vụ hoặc kéo tương tác ngoài chủ đề.'],
    ['scam', 'Lừa đảo hoặc liên kết nguy hiểm', 'Dụ chuyển tiền, lấy thông tin đăng nhập hoặc phát tán trang giả mạo.'],
    ['harassment', 'Quấy rối, xúc phạm hoặc kỳ thị', 'Công kích cá nhân, bắt nạt hoặc miệt thị một người hay một nhóm.'],
    ['harm', 'Bạo lực, đe dọa hoặc nội dung nhạy cảm', 'Đe dọa gây hại hoặc đăng hình ảnh bạo lực, tình dục không phù hợp.'],
    ['privacy', 'Tiết lộ thông tin cá nhân', 'Chia sẻ số điện thoại, địa chỉ hoặc thông tin riêng tư khi chưa được phép.'],
    ['copyright', 'Vi phạm bản quyền hoặc đạo văn', 'Sao chép bài viết hoặc chia sẻ tài liệu trái quyền sử dụng.'],
    ['off-topic', 'Sai chuyên mục hoặc không phù hợp diễn đàn', 'Nội dung lạc đề hoặc vi phạm nội quy cộng đồng.'],
    ['other', 'Lý do khác', 'Dùng khi các lý do trên chưa mô tả đúng vấn đề bạn gặp.'],
]
const detailsStep = ref(false)
const detailsInput = ref(null)
const reportHeading = ref(null)
const selected = ref('')
const details = ref('')
const error = ref('')
const sending = ref(false)
const selectedReason = computed(() => reasons.find(([key]) => key === selected.value))
const selectedLabel = computed(() => selectedReason.value?.[1] ?? '')
const detailsLimit = computed(() => 500 - (selectedLabel.value ? selectedLabel.value.length + 2 : 0))

function close() {
    if (!sending.value) emit('close')
}

async function goBack() {
    detailsStep.value = false
    error.value = ''
    await nextTick()
    reportHeading.value?.focus({ preventScroll: true })
}

async function chooseReason(key) {
    selected.value = key
    error.value = ''
    detailsStep.value = true
    await nextTick()
    detailsInput.value?.focus()
}

async function submit() {
    if (sending.value || !detailsStep.value) return
    const note = details.value.trim()
    if (!selectedLabel.value || (selected.value === 'other' && !note)) {
        error.value = selectedLabel.value ? 'Vui lòng mô tả lý do báo cáo.' : 'Vui lòng chọn một lý do báo cáo.'
        return
    }
    const reason = note ? `${selectedLabel.value}: ${note}` : selectedLabel.value
    if (reason.length > 500) {
        error.value = `Chi tiết chỉ được dài tối đa ${detailsLimit.value} ký tự với lý do này.`
        return
    }

    error.value = ''
    sending.value = true
    try {
        await createReport({ targetType: props.target.type, targetId: props.target.id, reason })
        emit('submitted')
    } catch (err) {
        if (err.code === 'ALREADY_REPORTED') return emit('already-reported')
        error.value = err.message || 'Không thể gửi báo cáo. Bạn có thể thử lại.'
    } finally {
        sending.value = false
    }
}
</script>

<template>
    <BaseModal :title="detailsStep ? 'Chi tiết báo cáo' : 'Lý do báo cáo'" variant="composer" max-width="570px"
        @close="close">
        <form class="report-form" @submit.prevent="submit">
            <header class="report-header">
                <button v-if="detailsStep" class="report-back" type="button" aria-label="Quay lại chọn lý do"
                    :disabled="sending" @click="goBack">
                    <Icon name="chevron" :size="18" />
                </button>
                <div v-else class="report-icon">
                    <Icon name="flag" :size="20" />
                </div>
                <h2 ref="reportHeading" tabindex="-1">{{ detailsStep ? 'Chi tiết báo cáo' : 'Lý do báo cáo' }}</h2>
                <button class="report-close" type="button" aria-label="Đóng" :disabled="sending" @click="close">
                    <Icon name="close" :size="18" />
                </button>
            </header>

            <div class="report-body">
                <div v-if="!detailsStep" class="report-reasons">
                    <button v-for="[key, label, description] in reasons" :key="key" type="button" class="report-reason"
                        @click="chooseReason(key)">
                        <span class="reason-text"><strong>{{ label }}</strong><small>{{ description }}</small></span>
                        <Icon name="chevron" :size="16" />
                    </button>
                </div>
                <div v-else class="report-summary reason-text">
                    <strong>{{ selectedLabel }}</strong>
                    <small>{{ selectedReason?.[2] }}</small>
                </div>
                <label v-if="detailsStep" class="report-details">
                    <span>Chi tiết <small>{{ selected === 'other' ? '(Bắt buộc)' : '(Không bắt buộc)' }}</small></span>
                    <span class="report-detail-field">
                        <textarea ref="detailsInput" v-model="details" rows="3" :required="selected === 'other'"
                            :maxlength="detailsLimit" :disabled="sending" placeholder="Nhập để bổ sung thông tin…"
                            @input="error = ''"></textarea>
                        <small class="report-count">{{ details.length }} / {{ detailsLimit }}</small>
                    </span>
                </label>
                <p v-if="error" class="report-error" role="alert">{{ error }}</p>
            </div>

            <footer v-if="detailsStep" class="report-footer">
                <button type="button" class="report-cancel" :disabled="sending" @click="close">Hủy</button>
                <button type="submit" class="report-submit" :disabled="sending">
                    {{ sending ? 'Đang gửi…' : 'Gửi báo cáo' }}
                </button>
            </footer>
        </form>
    </BaseModal>
</template>

<style scoped>
.report-form {
    display: flex;
    flex-direction: column;
    min-height: 0;
    color: #273d35;
}

.report-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 18px 20px;
    border-bottom: 1px solid #e7eee9;
}

.report-icon,
.report-close,
.report-back {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    border-radius: 10px;
}

.report-icon {
    width: 38px;
    height: 38px;
    background: #e9f4ed;
    color: #23634b;
}

.report-header h2 {
    margin: 0;
    font-size: 24px;
}

.report-close {
    width: 32px;
    height: 32px;
    margin-inline-start: auto;
    border: 0;
    background: #f1f5f2;
    cursor: pointer;
}

.report-body {
    display: grid;
    gap: 16px;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    padding: 16px 20px;
}

.report-back {
    width: 38px;
    height: 38px;
    border: 0;
    background: #e9f4ed;
    color: #23634b;
    cursor: pointer;
}

.report-back svg {
    transform: rotate(180deg);
}

.report-summary {
    padding: 10px 12px;
    border: 1px solid #e0ebe3;
    border-radius: 9px;
    background: #f5f8f6;
}

.report-details small {
    color: #53695f;
    font-size: 12px;
}

.report-details>span:first-child {
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 650;
}

.report-reasons {
    display: grid;
    gap: 6px;
}

.report-reason {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 52px;
    padding: 8px 10px;
    background: #fff;
    text-align: left;
    font: inherit;
    border: 1px solid #dde9e1;
    border-radius: 8px;
    cursor: pointer;
    font-size: 12.5px;
    line-height: 1.35;
}

.report-reason:hover {
    border-color: #89b4a1;
    background: #edf6f0;
}

.report-reason>svg {
    flex-shrink: 0;
    color: #567769;
}

.reason-text {
    display: grid;
    gap: 3px;
}

.reason-text strong {
    font-size: 14px;
    font-weight: 650;
}

.reason-text small {
    color: #52685f;
    font-size: 12px;
}

.report-details {
    display: grid;
    margin-top: -8px;
}

.report-details small {
    margin-inline-start: 5px;
    font-weight: 400;
}

.report-detail-field {
    display: grid;
    border: 1px solid #d7e6dc;
    border-radius: 8px;
    background: #fff;
}

.report-detail-field:focus-within {
    border-color: #89b4a1;
}

.report-details textarea {
    display: block;
    width: 100%;
    height: 82px;
    padding: 8px 10px;
    border: 0;
    border-radius: 8px;
    outline: none;
    background: transparent;
    resize: none;
    color: inherit;
    font-size: 13px;
}

.report-details .report-count {
    justify-self: end;
    margin: 0;
    padding: 0 10px 6px;
}

.report-error {
    margin: 0;
    padding: 8px 10px;
    border-radius: 7px;
    background: #fff1f0;
    color: #a72c29;
    font-size: 13px;
}

.report-footer {
    display: flex;
    flex-shrink: 0;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 20px;
    border-top: 1px solid #e7eee9;
    background: #f7faf8;
}

.report-footer button {
    min-height: 35px;
    padding: 5px 14px;
    border: 1px solid #cfdfd5;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 650;
    cursor: pointer;
}

.report-cancel {
    background: #fff;
}

.report-footer .report-submit {
    background: #20684d;
    color: #fff;
    border-color: #20684d;
}

.report-footer button:disabled {
    opacity: 0.65;
    cursor: default;
}
</style>
