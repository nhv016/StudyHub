<script setup>
import { useVoiceSearch } from '../../composables/useVoiceSearch.js'
import { inject, computed, defineAsyncComponent, onMounted, ref, watch, nextTick } from 'vue'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import Icon from '../../components/Icon.vue'
import {
    askAi,
    initials,
    colorFor,
    getAiHistory,
    saveAiHistory,
    deleteAiHistory,
    clearAllAiHistory
} from '../../api/index.js'

const AiSummary = defineAsyncComponent(() => import('./AiSummary.vue'))

const props = defineProps({
    user: { type: Object, default: null },
    apiAvailable: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'require-login', 'toast'])

// Điều hướng màn hình: 'main' (Làm việc chính) hoặc 'history' (Xem lịch sử)
const currentScreen = ref('main')

// 3 Tab chức năng: summarize (Tóm tắt), quiz (Trắc nghiệm), chat (Hỏi đáp)
const aiAction = ref('summarize')
const aiPrompt = ref('')
const aiResult = ref(false)
const aiResponse = ref(null)

// Khai báo biến tham chiếu tới Bảng điểm
const scoreBoardRef = ref(null)

// Quản lý nhiều tệp tài liệu
const aiFiles = ref([])
const aiFileBusy = ref(false)

// Cấu hình Quiz
const aiQuestionCount = ref(5)
const systemSettings = inject('systemSettings')
const questionCounts = computed(() => {
    const max = systemSettings.maxQuizQuestions
    const counts = Array.from({ length: Math.floor(max / 5) }, (_, index) => (index + 1) * 5)
    if (counts.at(-1) !== max) counts.push(max)
    return counts
})
watch(questionCounts, (options) => {
    if (!options.includes(aiQuestionCount.value)) aiQuestionCount.value = options.at(-1)
}, { immediate: true })
const quizAnswers = ref({})
const quizSubmitted = ref(false)

function hasQuizOptionText(text) {
    return typeof text === 'string' && /[^\s\p{Default_Ignorable_Code_Point}]/u.test(text)
}

function hasGradableQuiz(questions) {
    return Array.isArray(questions) && questions.length > 0 && questions.every((question) =>
        Array.isArray(question?.options) && Number.isInteger(question.answer) &&
        hasQuizOptionText(question.options[question.answer])
    )
}

// Cấu hình Chatbot Hỏi đáp
const chatMessages = ref([
    {
        role: 'assistant',
        content: 'Chào bạn! Mình là Trợ lý AI StudyHub. Bạn có thể tải tài liệu lên để hỏi sâu về bài học, hoặc đặt bất kỳ câu hỏi nào về môn học nhé!'
    }
])
const chatInput = ref('')
const chatLoading = ref(false)

// 👉 BỔ SUNG LẠI CÁC BIẾN QUẢN LÝ NÀY:
const activeHistoryId = ref(null)      // Ghi nhớ mục lịch sử đang chat/làm bài tiếp
const openMenuHistoryId = ref(null)    // Quản lý menu 3 chấm trong lịch sử
const historySort = ref('newest')      // Sắp xếp lịch sử
const historyFilterType = ref('all')   // Bộ lọc thể loại lịch sử

// Tái sử dụng composable useVoiceSearch cực kỳ ngắn gọn
const {
    isListening: isChatVoiceListening,
    transcript: chatVoiceTranscript,
    startListening: startChatVoice,
    stopAndSubmit: stopChatVoice
} = useVoiceSearch({
    onResult: (text) => {
        chatInput.value = text
    }
})

function toggleChatVoice() {
    if (isChatVoiceListening.value) {
        stopChatVoice(chatVoiceTranscript.value)
    } else {
        startChatVoice()
    }
}

function cancelChatVoice() {
    stopChatVoice('')
}

function confirmChatVoice() {
    if (chatVoiceTranscript.value.trim()) {
        chatInput.value = chatVoiceTranscript.value.trim()
    }
    stopChatVoice(chatVoiceTranscript.value)
}

// ========================================================
// 👉 QUẢN LÝ LỊCH SỬ AI (100% ĐỒNG BỘ VỚI MONGODB)
// ========================================================
const historyList = ref([])

// 1. Tải lịch sử từ MongoDB
async function loadHistory() {
    if (!props.user || !props.apiAvailable) {
        historyList.value = []
        return
    }

    try {
        historyList.value = await getAiHistory()
    } catch (error) {
        emit('toast', 'Không thể tải lịch sử AI từ máy chủ.')
    }
}

// 2. Lưu mới hoặc Cập nhật tiếp vào MongoDB
async function saveOrUpdateHistory(type, title, data) {
    if (!props.user || !props.apiAvailable) return

    const cleanTitle = (title || '').replace(/^(Trò chuyện|Trắc nghiệm|Tóm tắt):\s*/i, '').trim()

    try {
        const saved = await saveAiHistory({
            historyId: activeHistoryId.value,
            type,
            title: cleanTitle,
            data,
        })

        activeHistoryId.value = saved.id

        // Cập nhật ngay trên giao diện danh sách
        const existIdx = historyList.value.findIndex((item) => item.id === saved.id)
        if (existIdx !== -1) {
            historyList.value[existIdx] = saved
        } else {
            historyList.value.unshift(saved)
        }
    } catch (error) {
        console.error('Lỗi lưu lịch sử AI:', error)
    }
}

// 3. Xóa 1 mục lịch sử trên MongoDB
async function deleteSingleHistory(id) {
    openMenuHistoryId.value = null
    try {
        await deleteAiHistory(id)
        historyList.value = historyList.value.filter((item) => item.id !== id)
        if (activeHistoryId.value === id) activeHistoryId.value = null
        emit('toast', 'Đã xóa mục lịch sử.')
    } catch (error) {
        emit('toast', 'Lỗi khi xóa lịch sử trên máy chủ.')
    }
}

// 4. Xóa sạch toàn bộ lịch sử trên MongoDB
async function clearAllHistory() {
    if (!confirm('Bạn có chắc chắn muốn xóa toàn bộ lịch sử AI không?')) return
    try {
        await clearAllAiHistory()
        historyList.value = []
        activeHistoryId.value = null
        emit('toast', 'Đã xóa toàn bộ lịch sử.')
    } catch (error) {
        emit('toast', 'Lỗi khi dọn dẹp lịch sử.')
    }
}

// Danh sách lịch sử sau khi Lọc & Sắp xếp
const filteredHistoryList = computed(() => {
    let list = [...historyList.value]

    if (historyFilterType.value !== 'all') {
        list = list.filter(item => item.type === historyFilterType.value)
    }

    if (historySort.value === 'oldest') {
        return list.sort((a, b) => (a.updatedAt || a.createdAt) - (b.updatedAt || b.createdAt))
    }
    return list.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
})

// MỞ LẠI MỤC LỊCH SỬ CŨ ĐỂ XEM HOẶC LÀM TIẾP
function restoreHistoryItem(item) {
    openMenuHistoryId.value = null
    aiAction.value = item.type
    aiFiles.value = item.data.files || []

    if (item.type === 'summarize') {
        // Tóm tắt chỉ xem lại, không tiếp tục cập nhật
        activeHistoryId.value = null
        aiPrompt.value = item.data.prompt || ''
        aiResponse.value = { summary: item.data.summary }
        emit('toast', 'Đang xem lại bản tóm tắt.')
    } else if (item.type === 'quiz') {
        aiPrompt.value = item.data.prompt || ''
        if (hasGradableQuiz(item.data.questions)) {
            // Dùng chung ID để khi làm lại hoặc nộp bài sẽ cập nhật đúng mục này.
            activeHistoryId.value = item.id
            aiResponse.value = { questions: item.data.questions }
            quizAnswers.value = item.data.answers || {}
            quizSubmitted.value = item.data.submitted || false
            emit('toast', 'Đã mở lại bài trắc nghiệm.')
        } else {
            activeHistoryId.value = null
            quizAnswers.value = {}
            quizSubmitted.value = false
            aiResponse.value = { error: 'Bài trắc nghiệm đã lưu có đáp án không hợp lệ. Vui lòng tạo lại bộ câu hỏi.' }
        }
    } else if (item.type === 'chat') {
        // Chat: Dùng chung ID để khi nhắn thêm sẽ đẩy lịch sử này lên mới nhất
        activeHistoryId.value = item.id
        aiPrompt.value = item.data.documentContext || ''
        chatMessages.value = item.data.messages || []
        emit('toast', 'Đã mở lại đoạn trò chuyện.')
    }

    currentScreen.value = 'main'
}

// ========================================================
// TÍNH ĐIỂM TRẮC NGHIỆM
// ========================================================
const totalQuestions = computed(() => aiResponse.value?.questions?.length || 0)
const correctCount = computed(() => {
    const questions = aiResponse.value?.questions || []
    return questions.reduce((score, q, idx) => score + (quizAnswers.value[idx] === q.answer ? 1 : 0), 0)
})
const scoreOnTen = computed(() => {
    if (!totalQuestions.value) return '0.0'
    return ((correctCount.value / totalQuestions.value) * 10).toFixed(1)
})

const quizFeedback = computed(() => {
    const score = parseFloat(scoreOnTen.value)
    if (score >= 8.5) return { title: 'Xuất sắc! 🎉', note: 'Bạn nắm rất vững các kiến thức cốt lõi.', color: 'text-success' }
    if (score >= 6.5) return { title: 'Khá tốt! 👏', note: 'Bạn đã hiểu hầu hết nội dung, lưu ý các câu sai nhé.', color: 'text-primary' }
    if (score >= 5.0) return { title: 'Đạt yêu cầu! 📖', note: 'Hãy đọc lại những câu sai để củng cố thêm nhé.', color: 'text-warning' }
    return { title: 'Cần cố gắng hơn! 💪', note: 'Hãy ôn lại tài liệu và thử sức lại nhé!', color: 'text-danger' }
})

// Bổ sung thêm computed này bên dưới quizFeedback:
const scoreTone = computed(() => {
    const s = parseFloat(scoreOnTen.value)
    if (s >= 8.5) return 'tone-excellent'
    if (s >= 6.5) return 'tone-good'
    if (s >= 5.0) return 'tone-average'
    return 'tone-poor'
})

const incorrectQuestions = computed(() => {
    if (!quizSubmitted.value || !aiResponse.value?.questions) return []
    return aiResponse.value.questions
        .map((q, idx) => ({ ...q, originalIndex: idx, selectedAnswer: quizAnswers.value[idx] }))
        .filter((q) => q.selectedAnswer !== q.answer)
})

// Đọc nhiều tệp tài liệu
async function extractMultipleFiles(event) {
    const files = Array.from(event.target.files || [])
    if (!files.length) return

    aiFileBusy.value = true
    try {
        for (const file of files) {
            if (file.size > 15 * 1024 * 1024) {
                emit('toast', `Tệp ${file.name} vượt quá 15 MB.`)
                continue
            }

            let text = ''
            const ext = file.name.split('.').pop()?.toLowerCase()
            if (ext === 'txt') {
                text = await file.text()
            } else if (ext === 'docx') {
                const mammoth = (await import('mammoth')).default
                const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
                text = result.value
            } else if (ext === 'pdf') {
                const pdfjsLib = await import('pdfjs-dist')
                pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
                const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
                const pages = []
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i)
                    const content = await page.getTextContent()
                    pages.push(content.items.map((item) => item.str).join(' '))
                }
                text = pages.join('\n\n')
            }

            if (text.trim()) {
                aiFiles.value.push({ name: file.name, size: (file.size / 1024).toFixed(0) + ' KB', text: text.trim() })
            }
        }
        syncPromptFromFiles()
        emit('toast', `Đã tải ${files.length} tệp tài liệu!`)
    } catch (err) {
        emit('toast', err.message || 'Lỗi khi đọc tệp.')
    } finally {
        aiFileBusy.value = false
        event.target.value = ''
    }
}

function removeFile(index) {
    aiFiles.value.splice(index, 1)
    syncPromptFromFiles()
}

function syncPromptFromFiles() {
    aiPrompt.value = aiFiles.value.map(f => `--- TÀI LIỆU: ${f.name} ---\n${f.text}`).join('\n\n').slice(0, 12000)
}

// Xử lý Tóm tắt / Tạo Quiz
async function runAi(event) {
    if (event) event.preventDefault()
    if (!aiPrompt.value.trim() || aiPrompt.value.trim().length < 40) {
        aiResponse.value = { error: 'Vui lòng cung cấp ít nhất 40 ký tự nội dung để AI phân tích.' }
        return
    }

    aiResult.value = true
    aiResponse.value = null
    quizAnswers.value = {}
    quizSubmitted.value = false

    if (!props.user) {
        aiResult.value = false
        emit('require-login', 'Vui lòng đăng nhập để sử dụng Trợ lý AI.')
        return
    }

    const action = aiAction.value
    const requestedCount = aiQuestionCount.value
    try {
        const res = await askAi(action, aiPrompt.value, { count: requestedCount })
        if (action === 'quiz') {
            if (!hasGradableQuiz(res?.questions)) {
                throw new Error('AI trả về dữ liệu không hợp lệ. Vui lòng thử lại.')
            }
            if (res.questions.length !== requestedCount) {
                throw new Error(`Đã nhận ${res.questions.length}/${requestedCount} câu hỏi. Vui lòng thử lại.`)
            }
        }
        aiResponse.value = res

        const shortTitle = aiFiles.value[0]?.name
            ? `Tài liệu: ${aiFiles.value[0].name}`
            : aiPrompt.value.trim().slice(0, 45) + '...'

        // 👉 Tự động lưu vào lịch sử
        if (action === 'summarize' && res?.summary) {
            saveOrUpdateHistory('summarize', shortTitle, {
                prompt: aiPrompt.value,
                summary: res.summary,
                files: [...aiFiles.value]
            })
        } else if (action === 'quiz') {
            activeHistoryId.value = null // Tạo mới bộ quiz
            saveOrUpdateHistory('quiz', shortTitle, {
                prompt: aiPrompt.value,
                questions: res.questions,
                answers: {},
                submitted: false,
                files: [...aiFiles.value]
            })
        }
    } catch (error) {
        aiResponse.value = { error: error.message || 'Lỗi xử lý yêu cầu AI.' }
    } finally {
        aiResult.value = false
    }
}

function submitQuiz() {
    quizSubmitted.value = true
    if (activeHistoryId.value) {
        saveOrUpdateHistory('quiz', null, {
            answers: quizAnswers.value,
            submitted: true,
            score: scoreOnTen.value
        })
    }

    // 👉 TỰ ĐỘNG CUỘN MƯỢT MÀ ĐẾN BẢNG ĐIỂM NGAY KHI NỘP BÀI:
    nextTick(() => {
        scoreBoardRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
}

// Khi người dùng chọn làm lại bài trắc nghiệm -> Reset đáp án và cập nhật lại mốc thời gian
function resetQuizAnswers() {
    quizAnswers.value = {}
    quizSubmitted.value = false
    if (activeHistoryId.value) {
        saveOrUpdateHistory('quiz', null, {
            answers: {},
            submitted: false
        })
        emit('toast', 'Đã đặt lại bài làm, bắt đầu làm lại!')
    }
}

// Gửi tin nhắn Chat
async function sendChatMessage() {
    const text = chatInput.value.trim()
    if (!text || chatLoading.value) return
    if (!props.user) {
        emit('require-login', 'Vui lòng đăng nhập để trò chuyện với AI.')
        return
    }

    chatMessages.value.push({ role: 'user', content: text })
    chatInput.value = ''
    chatLoading.value = true

    // 👉 SỬA ĐOẠN CATCH TRONG HÀM sendChatMessage:
    try {
        const res = await askAi('chat', text, {
            documentContext: aiPrompt.value || undefined,
            messages: chatMessages.value
        })
        const replyText = res.reply || res.summary || 'Đã nhận câu trả lời.'
        chatMessages.value.push({ role: 'assistant', content: replyText })

        saveOrUpdateHistory('chat', `Trò chuyện: ${text.slice(0, 40)}...`, {
            documentContext: aiPrompt.value,
            messages: [...chatMessages.value],
            files: [...aiFiles.value]
        })
    } catch (err) {
        let errMsg = '⚠️ Xin lỗi, tạm thời chưa kết nối được máy chủ AI.'

        if (err.message && (err.message.includes('giới hạn') || err.message.includes('429') || err.message.includes('Too many requests') || err.message.includes('rate limit'))) {
            errMsg = '⚠️ Bạn đã vượt quá giới hạn, vui lòng thử lại sau.'
        }

        chatMessages.value.push({ role: 'assistant', content: errMsg })

        // Đảm bảo lưu lại toàn bộ đoạn chat vào Lịch sử kể cả khi AI báo lỗi hoặc vượt quá giới hạn!
        saveOrUpdateHistory('chat', `Trò chuyện: ${text.slice(0, 40)}...`, {
            documentContext: aiPrompt.value,
            messages: [...chatMessages.value],
            files: [...aiFiles.value]
        })
    } finally {
        chatLoading.value = false
    }
}

function startNewChat() {
    activeHistoryId.value = null
    chatMessages.value = [
        {
            role: 'assistant',
            content: 'Chào bạn! Cuộc trò chuyện mới đã bắt đầu. Bạn có thể hỏi bất kỳ điều gì!'
        }
    ]
    emit('toast', 'Đã bắt đầu cuộc trò chuyện mới!')
}

function formatHistoryTime(timestamp) {
    if (!timestamp) return 'Vừa xong'
    const diffMin = Math.floor((Date.now() - timestamp) / 60000)
    if (diffMin < 1) return 'Vừa xong'
    if (diffMin < 60) return `${diffMin} phút trước`
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours} giờ trước`
    return new Date(timestamp).toLocaleDateString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
}

// Tự động bỏ các tiền tố thừa ở đầu tiêu đề (áp dụng cho cả lịch sử cũ đã lưu trong máy)
function formatCleanTitle(title = '') {
    return title.replace(/^(Trò chuyện|Trắc nghiệm|Tóm tắt):\s*/i, '').trim()
}

async function copyAiSummary() {
    try {
        await navigator.clipboard.writeText(aiResponse.value?.summary || '')
        emit('toast', 'Đã sao chép bản tóm tắt!')
    } catch {
        emit('toast', 'Không thể sao chép.')
    }
}

onMounted(() => {
    loadHistory()
})

watch(() => props.user?.id, () => {
    loadHistory()
})
</script>

<template>
    <div class="modal-backdrop" @mousedown.self="emit('close')">
        <section class="modal-card ai-modal-large" role="dialog" aria-modal="true">
            <button class="modal-close" aria-label="Đóng" @click="emit('close')">
                <Icon name="close" />
            </button>

            <!-- HEADER MODAL VỚI NÚT LỊCH SỬ RIÊNG BIỆT -->
            <div class="modal-header-compact">
                <div class="modal-header-left">
                    <div class="modal-icon ai-icon">
                        <Icon name="spark" :size="24" />
                    </div>
                    <div>
                        <span class="modal-eyebrow">STUDYHUB AI ASSISTANT</span>
                        <h2 class="ai-modal-title">Trợ lý Học tập Thông minh</h2>
                    </div>
                </div>

                <!-- 👉 NÚT LỊCH SỬ RIÊNG BIỆT -->
                <button type="button" class="btn-open-history" :class="{ active: currentScreen === 'history' }"
                    @click="currentScreen = currentScreen === 'history' ? 'main' : 'history'">
                    <Icon name="history" :size="16" />
                    <span>Lịch sử</span>
                    <span v-if="historyList.length" class="history-count-badge">{{ historyList.length }}</span>
                </button>
            </div>

            <!-- ======================================================== -->
            <!-- 📁 MÀN HÌNH 1: XEM DANH SÁCH LỊCH SỬ                     -->
            <!-- ======================================================== -->
            <div v-if="currentScreen === 'history'" class="history-view-container">
                <!-- Thanh công cụ lọc & sắp xếp lịch sử -->
                <div class="history-toolbar">
                    <div class="history-filter-group">
                        <span class="toolbar-label">Lọc theo:</span>
                        <select v-model="historyFilterType" class="history-select">
                            <option value="all">Tất cả thể loại</option>
                            <option value="summarize">Tóm tắt</option>
                            <option value="quiz">Trắc nghiệm</option>
                            <option value="chat">Trò chuyện</option>
                        </select>

                        <select v-model="historySort" class="history-select">
                            <option value="newest">Mới nhất</option>
                            <option value="oldest">Cũ nhất</option>
                        </select>
                    </div>

                    <div class="history-actions-top">
                        <button v-if="historyList.length" class="btn-clear-all" @click="clearAllHistory">
                            Xóa tất cả
                        </button>
                        <button class="btn-back-main" @click="currentScreen = 'main'">
                            ← Quay lại
                        </button>
                    </div>
                </div>

                <!-- Danh sách các dòng lịch sử -->
                <div class="history-list-stream">
                    <div v-for="item in filteredHistoryList" :key="item.id" class="history-row-item"
                        @click="restoreHistoryItem(item)">
                        <!-- Badge loại hình -->
                        <span class="history-type-chip" :class="`chip-${item.type}`">
                            <Icon v-if="item.type === 'summarize'" name="spark" :size="12" />
                            <Icon v-else-if="item.type === 'quiz'" name="question" :size="12" />
                            <Icon v-else name="message" :size="12" />
                            <span>{{ item.type === 'summarize' ? 'Tóm tắt' : item.type === 'quiz' ? 'Trắc nghiệm' : 'Trò chuyện' }}</span>
                        </span>

                        <!-- Tên ngắn gọn & Thời gian -->
                        <div class="history-text-col">
                            <!-- Dùng formatCleanTitle để xóa tiền tố thừa -->
                            <strong class="history-item-title">{{ formatCleanTitle(item.title) }}</strong>
                            <small class="history-item-time">{{ formatHistoryTime(item.updatedAt || item.createdAt)
                            }}</small>
                        </div>

                        <!-- Nút tùy chọn 3 chấm -->
                        <div class="history-item-actions" @click.stop>
                            <button type="button" class="btn-item-more"
                                @click.stop="openMenuHistoryId = openMenuHistoryId === item.id ? null : item.id">
                                ···
                            </button>

                            <div v-if="openMenuHistoryId === item.id" class="history-dropdown-menu">
                                <button type="button" class="hist-opt-btn" @click="restoreHistoryItem(item)">
                                    <Icon name="arrow" :size="13" /> Xem lại
                                </button>
                                <button type="button" class="hist-opt-btn text-danger"
                                    @click="deleteSingleHistory(item.id)">
                                    <Icon name="close" :size="13" /> Xóa dòng này
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Trạng thái trống -->
                    <div v-if="!filteredHistoryList.length" class="empty-history-box">
                        <span>⌛</span>
                        <p>Chưa có lịch sử nào phù hợp.</p>
                    </div>
                </div>
            </div>

            <!-- ======================================================== -->
            <!-- ⚡ MÀN HÌNH 2: GIAO DIỆN LÀM VIỆC CHÍNH VỚI AI            -->
            <!-- ======================================================== -->
            <template v-else>
                <!-- THANH ĐIỀU HƯỚNG 3 TÍNH NĂNG -->
                <div class="ai-tabs-nav">
                    <button :class="{ active: aiAction === 'summarize' }"
                        @click="aiAction = 'summarize'; aiResponse = null; activeHistoryId = null">
                        <Icon name="spark" :size="15" />
                        <span>Tóm tắt kiến thức</span>
                    </button>

                    <button :class="{ active: aiAction === 'quiz' }"
                        @click="aiAction = 'quiz'; aiResponse = null; activeHistoryId = null">
                        <Icon name="question" :size="15" />
                        <span>Luyện trắc nghiệm</span>
                    </button>

                    <button :class="{ active: aiAction === 'chat' }" @click="aiAction = 'chat'; aiResponse = null">
                        <Icon name="message" :size="15" />
                        <span>Trò chuyện</span>
                    </button>

                    <button v-if="aiAction === 'chat'" class="btn-new-chat" title="Bắt đầu hội thoại mới"
                        @click="startNewChat">
                        <Icon name="plus" :size="15" />
                        <span>Cuộc trò chuyện mới</span>
                    </button>
                </div>

                <!-- TẢI LÊN NHIỀU TÀI LIỆU CÙNG LÚC -->
                <div class="file-section">
                    <label class="ai-file-picker">
                        <Icon name="upload" :size="18" />
                        <span>
                            <strong>{{ aiFileBusy ? 'Đang đọc tài liệu…' : 'Thêm một hoặc nhiều tài liệu (PDF, Word, TXT)' }}</strong>
                            <small>Hệ thống tự động trích xuất nội dung học tập</small>
                        </span>
                        <input type="file" multiple accept=".pdf,.docx,.txt" :disabled="aiFileBusy"
                            @change="extractMultipleFiles" />
                    </label>

                    <!-- DANH SÁCH TÀI LIỆU CÓ NÚT X ĐỂ BỎ CHỌN -->
                    <div v-if="aiFiles.length" class="selected-files-list">
                        <div v-for="(file, idx) in aiFiles" :key="idx" class="file-chip">
                            <Icon name="book" :size="15" />
                            <span class="file-chip-name">{{ file.name }} ({{ file.size }})</span>
                            <button type="button" class="btn-remove-file" title="Bỏ chọn tệp này"
                                @click="removeFile(idx)">
                                <Icon name="close" :size="12" />
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 1. GIAO DIỆN TRÒ CHUYỆN HỎI ĐÁP -->
                <div v-if="aiAction === 'chat'" class="ai-chat-container">
                    <div class="chat-messages-scroll">
                        <!-- (Giữ nguyên danh sách tin nhắn chat) -->
                        <div v-for="(msg, i) in chatMessages" :key="i" :class="`chat-bubble-row ${msg.role}`">
                            <div class="chat-avatar"
                                :class="msg.role === 'assistant' ? 'assistant-avatar' : `user-avatar avatar-${colorFor(user?.name || '')}`">
                                <Icon v-if="msg.role === 'assistant'" name="spark" :size="16" />
                                <span v-else>{{ initials(user?.name || 'SV') }}</span>
                            </div>
                            <div class="chat-text-content">{{ msg.content }}</div>
                        </div>
                        <div v-if="chatLoading" class="chat-bubble-row assistant">
                            <div class="chat-avatar assistant-avatar">
                                <Icon name="spark" :size="16" />
                            </div>
                            <div class="chat-text-content typing">AI đang soạn câu trả lời…</div>
                        </div>
                    </div>

                    <!-- 👉 GIAO DIỆN THÔNG BÁO THU ÂM SÓNG ÂM TRỰC QUAN (TỰ HIỆN KHI BẬT MIC) -->
                    <div v-if="isChatVoiceListening" class="voice-recording-banner">
                        <div class="voice-recording-left">
                            <span class="mic-live-dot">
                                <Icon name="mic" :size="15" />
                            </span>
                            <div class="voice-mini-waves">
                                <i></i><i></i><i></i><i></i><i></i>
                            </div>
                            <span class="voice-live-text">
                                {{ chatVoiceTranscript ? `"${chatVoiceTranscript}"` : 'Đang lắng nghe... Hãy nói câu hỏi vào micro' }}
                            </span>
                        </div>

                        <div class="voice-recording-actions">
                            <button type="button" class="btn-voice-act btn-voice-cancel"
                                @click="cancelChatVoice">Hủy</button>
                            <button type="button" class="btn-voice-act btn-voice-done"
                                @click="confirmChatVoice">Xong</button>
                        </div>
                    </div>

                    <!-- HÀNG NHẬP TEXT VÀ CÁC NÚT BẤM -->
                    <div class="chat-input-row">
                        <input v-model="chatInput"
                            :placeholder="isChatVoiceListening ? 'Đang lắng nghe giọng nói của bạn…' : 'Đặt câu hỏi về bài học hoặc tài liệu vừa tải lên...'"
                            @keyup.enter="sendChatMessage" />

                        <button type="button" class="chat-mic-btn" :class="{ 'is-listening': isChatVoiceListening }"
                            :title="isChatVoiceListening ? 'Đang thu âm (bấm để dừng)' : 'Nói câu hỏi bằng giọng nói'"
                            @click="toggleChatVoice">
                            <Icon name="mic" :size="17" />
                        </button>

                        <button type="button" class="primary-button chat-send-btn"
                            :disabled="chatLoading || !chatInput.trim()" @click="sendChatMessage">
                            Gửi
                        </button>
                    </div>

                </div>

                <!-- 2. GIAO DIỆN FORM TÓM TẮT & TẠO QUIZ -->
                <form v-else class="ai-form" @submit="runAi">
                    <textarea v-model="aiPrompt"
                        placeholder="Dán nội dung bài học hoặc đề tài vào đây (tối thiểu 40 ký tự)..."
                        rows="4"></textarea>

                    <div class="ai-form-footer">
                        <small>{{ aiPrompt.length.toLocaleString('vi-VN') }} / 12.000 ký tự</small>

                        <label v-if="aiAction === 'quiz'" class="ai-count-control">
                            <span>Số lượng câu:</span>
                            <select v-model.number="aiQuestionCount" :disabled="aiResult">
                                <option v-for="count in questionCounts" :key="count" :value="count">{{ count }} câu
                                </option>
                            </select>
                        </label>

                        <button type="submit" class="primary-button submit-btn"
                            :disabled="aiResult || aiFileBusy || aiPrompt.trim().length < 40">
                            <Icon name="spark" :size="15" />
                            {{ aiResult ? 'AI đang phân tích…' : (aiAction === 'quiz' ? 'Bắt đầu tạo bài trắc nghiệm' :
                                'Bắt đầu tóm tắt') }}
                        </button>
                    </div>
                </form>

                <p v-if="aiAction !== 'chat' && aiResponse?.error" class="ai-result-error" role="alert">{{
                    aiResponse.error }}</p>

                <!-- KẾT QUẢ TÓM TẮT (READ-ONLY) -->
                <div v-if="aiAction === 'summarize' && aiResponse?.summary" class="ai-response-box">
                    <div class="response-header">
                        <strong style="display: inline-flex; align-items: center; gap: 6px;">
                            <Icon name="spark" :size="16" />
                            <span>Bản tóm tắt kiến thức cốt lõi</span>
                        </strong>
                        <button type="button" class="copy-btn" @click="copyAiSummary">Sao chép</button>
                    </div>

                    <AiSummary :text="aiResponse.summary" />
                </div>

                <!-- KẾT QUẢ BÀI THI TRẮC NGHIỆM -->
                <div v-if="aiAction === 'quiz' && aiResponse?.questions" class="quiz-container">
                    <!-- BẢNG ĐIỂM THANG ĐIỂM 10 KHI NỘP BÀI -->
                    <div v-if="quizSubmitted" ref="scoreBoardRef" class="quiz-score-board">
                        <!-- 1. BANNER ĐIỂM SỐ TỰ ĐỔI MÀU THEO KẾT QUẢ -->
                        <div class="score-banner" :class="scoreTone">
                            <div class="score-circle">
                                <span class="score-val">{{ scoreOnTen }}</span>
                                <span class="score-max">/10</span>
                            </div>
                            <div class="score-info">
                                <div class="score-title-row">
                                    <h3 :class="quizFeedback.color">{{ quizFeedback.title }}</h3>
                                    <span class="score-tag">{{ correctCount }}/{{ totalQuestions }} câu</span>
                                </div>
                                <p class="score-advice">{{ quizFeedback.note }}</p>
                            </div>
                        </div>

                        <!-- 2. DANH SÁCH CÂU SAI DẠNG THẺ CARD RIÊNG BIỆT (KHÔNG DÙNG DẤU CHẤM TRÒN) -->
                        <div v-if="incorrectQuestions.length" class="mistakes-section">
                            <div class="mistakes-heading">
                                <Icon name="flag" :size="16" />
                                <span>Những câu cần xem lại ({{ incorrectQuestions.length }} câu)</span>
                            </div>

                            <div class="mistakes-cards-grid">
                                <div v-for="iq in incorrectQuestions" :key="iq.originalIndex" class="mistake-item-card">
                                    <div class="mistake-card-top">
                                        <span class="mistake-q-badge">Câu {{ iq.originalIndex + 1 }}</span>
                                        <strong class="mistake-question-text">{{ iq.question }}</strong>
                                    </div>

                                    <div class="mistake-compare-grid">
                                        <div class="ans-box ans-wrong">
                                            <span class="ans-label">Bạn chọn:</span>
                                            <span class="ans-text">{{ iq.options[iq.selectedAnswer] || '' }}</span>
                                        </div>
                                        <div class="ans-box ans-correct">
                                            <span class="ans-label">Đáp án đúng:</span>
                                            <span class="ans-text">{{ iq.options[iq.answer] }}</span>
                                        </div>
                                    </div>

                                    <div v-if="iq.explanation" class="mistake-expl-box">
                                        <Icon name="spark" :size="13" />
                                        <span><strong>Giải thích:</strong> {{ iq.explanation }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- 3. CỤM NÚT HÀNH ĐỘNG DÙNG SVG ICON ĐỒNG BỘ -->
                        <div class="quiz-post-actions">
                            <button type="button" class="btn-quiz-retry" @click="resetQuizAnswers">
                                <Icon name="history" :size="15" />
                                <span>Làm lại bài này</span>
                            </button>
                            <button type="button" class="primary-button btn-quiz-new" @click="runAi">
                                <Icon name="spark" :size="15" />
                                <span>Tạo bộ câu hỏi khác</span>
                            </button>
                        </div>
                    </div>

                    <!-- DANH SÁCH CÂU HỎI TRẮC NGHIỆM -->
                    <div class="quiz-questions-list">
                        <div v-for="(q, index) in aiResponse.questions" :key="index" class="quiz-card-item">
                            <div class="quiz-card-title">
                                <span class="q-number">Câu {{ index + 1 }}</span>
                                <span>{{ q.question }}</span>
                            </div>

                            <div class="quiz-options-group">
                                <template v-for="(opt, optIdx) in q.options" :key="optIdx">
                                    <label v-if="hasQuizOptionText(opt)" class="quiz-option-label" :class="{
                                        'is-correct': quizSubmitted && optIdx === q.answer,
                                        'is-wrong': quizSubmitted && quizAnswers[index] === optIdx && optIdx !== q.answer
                                    }">
                                        <input type="radio" :name="`q_${index}`" :value="optIdx"
                                            v-model="quizAnswers[index]" :disabled="quizSubmitted" />
                                        <span>{{ opt }}</span>
                                    </label>
                                </template>
                            </div>

                            <div v-if="quizSubmitted" class="quiz-explanation-box">
                                <strong>💡 Giải thích chi tiết:</strong> {{ q.explanation }}
                            </div>
                        </div>
                    </div>

                    <!-- NÚT NỘP BÀI (CHO PHÉP BỎ TRỐNG VẪN NỘP ĐƯỢC) -->
                    <div v-if="!quizSubmitted" class="quiz-footer-actions">
                        <button type="button" class="primary-button btn-submit-quiz" @click="submitQuiz">
                            Nộp bài và xem kết quả
                        </button>
                    </div>
                </div>
            </template>
        </section>
    </div>
</template>

<style scoped>
.ai-modal-large {
    max-width: 780px !important;
    width: 95% !important;
    max-height: 90vh !important;
    overflow-y: auto !important;
    padding: 1.75rem !important;
}

.modal-header-compact {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.25rem;
    padding-right: 48px !important;
}

.modal-header-left {
    display: flex;
    align-items: center;
    gap: 12px;
}

.ai-modal-title {
    margin: 0;
    font-size: 1.35rem;
    color: #0f172a;
    font-weight: 700;
}

/* NÚT LỊCH SỬ RIÊNG */
.btn-open-history {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: #ffffff;
    border: 1.5px solid #cbd5e1;
    padding: 6px 14px;
    border-radius: 9px;
    font-size: 13.5px;
    font-weight: 600;
    color: #334155;
    cursor: pointer;
    transition: all 0.2s ease;
}

.btn-open-history:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
}

.btn-open-history.active {
    background: #059669;
    color: #ffffff;
    border-color: #059669;
}

.history-count-badge {
    background: #e2e8f0;
    color: #0f172a;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 999px;
    font-weight: 700;
}

.btn-open-history.active .history-count-badge {
    background: rgba(255, 255, 255, 0.25);
    color: #ffffff;
}

/* GIAO DIỆN LỊCH SỬ */
.history-view-container {
    background: #f8fafc;
    border: 1.5px solid #e2e8f0;
    border-radius: 14px;
    padding: 1.25rem;
}

.history-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid #e2e8f0;
}

.history-filter-group {
    display: flex;
    align-items: center;
    gap: 8px;
}

.toolbar-label {
    font-size: 13.5px;
    color: #64748b;
    font-weight: 600;
}

.history-select {
    padding: 6px 10px;
    border-radius: 7px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    font-size: 13px;
    color: #1e293b;
    cursor: pointer;
}

.history-actions-top {
    display: flex;
    gap: 8px;
}

.btn-clear-all {
    background: transparent;
    border: none;
    color: #ef4444;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.btn-clear-all:hover {
    text-decoration: underline;
}

.btn-back-main {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    padding: 6px 12px;
    border-radius: 7px;
    font-size: 13px;
    font-weight: 600;
    color: #059669;
    cursor: pointer;
}

/* STREAM LỊCH SỬ */
.history-list-stream {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 480px;
    overflow-y: auto;
}

.history-row-item {
    display: flex;
    align-items: center;
    gap: 12px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    padding: 10px 14px;
    border-radius: 10px;
    cursor: pointer;
    transition: all 0.15s ease;
}

.history-row-item:hover {
    background: #f0fdf4;
    border-color: #86efac;
}

/* Đảm bảo icon trong nhãn lịch sử căn giữa đẹp mắt */
.history-type-chip {
    width: 108px !important;
    min-width: 108px !important;
    flex-shrink: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 5px !important;
    font-size: 11.5px !important;
    font-weight: 700 !important;
    padding: 4px 8px !important;
    border-radius: 6px !important;
    white-space: nowrap !important;
    box-sizing: border-box !important;
}

.chip-summarize {
    background: #eff6ff;
    color: #2563eb;
}

.chip-quiz {
    background: #f5f3ff;
    color: #7c3aed;
}

.chip-chat {
    background: #ecfdf5;
    color: #059669;
}

.history-text-col {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.history-item-title {
    font-size: 14px;
    color: #1e293b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.history-item-time {
    font-size: 12px;
    color: #94a3b8;
}

.history-item-actions {
    position: relative;
}

.btn-item-more {
    background: transparent;
    border: none;
    font-size: 16px;
    color: #94a3b8;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 4px;
}

.btn-item-more:hover {
    background: #f1f5f9;
    color: #0f172a;
}

.history-dropdown-menu {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
    z-index: 10;
    width: 140px;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.hist-opt-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    padding: 6px 10px;
    background: transparent;
    border: none;
    border-radius: 5px;
    font-size: 12.5px;
    font-weight: 500;
    color: #334155;
    cursor: pointer;
    text-align: left;
}

.hist-opt-btn:hover {
    background: #f8fafc;
}

.hist-opt-btn.text-danger {
    color: #ef4444;
}

.hist-opt-btn.text-danger:hover {
    background: #fef2f2;
}

.empty-history-box {
    text-align: center;
    padding: 2.5rem 0;
    color: #94a3b8;
}

.empty-history-box span {
    font-size: 28px;
    display: block;
    margin-bottom: 6px;
}

/* TABS */
.ai-tabs-nav {
    display: flex;
    gap: 8px;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 8px;
    align-items: center;
}

/* Đảm bảo icon và chữ trong tab thẳng hàng */
.ai-tabs-nav button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: transparent;
    border: none;
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
    transition: all 0.2s ease;
}

.ai-tabs-nav button.active {
    background: #ecfdf5;
    color: #059669;
}

.btn-new-chat {
    margin-left: auto;
    font-size: 14.5px !important;
    font-weight: 600 !important;
    background: #f0fdf4 !important;
    color: #059669 !important;
    border: 1.5px dashed #86efac !important;
    border-radius: 8px !important;
    padding: 8px 16px !important;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transition: all 0.2s ease;
}

.btn-new-chat:hover {
    background: #ecfdf5 !important;
    border-color: #059669 !important;
    transform: translateY(-1px);
}

/* FILE PICKER */
.ai-file-picker {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border: 1.5px dashed #cbd5e1;
    border-radius: 12px;
    cursor: pointer;
    background: #f8fafc;
    transition: all 0.2s ease;
}

.ai-file-picker:hover {
    border-color: #10b981;
    background: #f0fdf4;
}

.ai-file-picker input {
    display: none;
}

.ai-file-picker strong {
    font-size: 14px;
    color: #1e293b;
    display: block;
}

.ai-file-picker small {
    font-size: 12px;
    color: #64748b;
}

.selected-files-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
}

/* THẺ TÀI LIỆU: MÀU NỀN XANH MINT NHẠT GIỐNG TAB TÓM TẮT & ICON SẮC NÉT */
.file-chip {
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
    background: #ecfdf5 !important;
    /* Xanh mint ngọc bích giống tab Tóm tắt */
    border: 1px solid #a7f3d0 !important;
    padding: 6px 12px !important;
    border-radius: 8px !important;
    font-size: 13.5px !important;
    color: #065f46 !important;
    font-weight: 600 !important;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
}

.file-chip svg {
    color: #059669 !important;
    flex-shrink: 0 !important;
}

.file-chip-name {
    max-width: 320px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* NÚT XÓA FILE NHỎ GỌN TINH TẾ */
.btn-remove-file {
    background: transparent !important;
    border: none !important;
    color: #ef4444 !important;
    cursor: pointer !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 20px !important;
    height: 20px !important;
    border-radius: 50% !important;
    padding: 0 !important;
    margin-left: 2px !important;
    transition: all 0.15s ease !important;
}

.btn-remove-file:hover {
    background: rgba(239, 68, 68, 0.15) !important;
}

/* FORM TEXTAREA */
.ai-form textarea {
    width: 100%;
    margin-top: 12px;
    padding: 12px;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 14.5px;
    line-height: 1.6;
    color: #1e293b;
    box-sizing: border-box;
}

.ai-form-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 10px;
    flex-wrap: wrap;
    gap: 10px;
}

/* TĂNG CỠ CHỮ VÀ KIỂU DÁNG CHO DROPDOWN CHỌN SỐ CÂU */
.ai-count-control {
    font-size: 14.5px !important;
    font-weight: 600 !important;
    color: #334155 !important;
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
}

.ai-count-control select {
    padding: 6px 12px !important;
    border-radius: 8px !important;
    border: 1.5px solid #cbd5e1 !important;
    background: #ffffff !important;
    font-size: 14px !important;
    font-weight: 600 !important;
    color: #0f172a !important;
    outline: none !important;
    cursor: pointer !important;
    transition: all 0.2s ease !important;
}

.ai-count-control select:focus {
    border-color: #10b981 !important;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15) !important;
}

/* CHATBOT */
.ai-chat-container {
    display: flex;
    flex-direction: column;
    height: 380px;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    margin-top: 12px;
}

.chat-messages-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: #f8fafc;
}

.chat-bubble-row {
    display: flex;
    gap: 10px;
    max-width: 85%;
}

.chat-bubble-row.user {
    align-self: flex-end;
    flex-direction: row-reverse;
}

.chat-avatar {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    flex-shrink: 0;
}

/* Avatar của AI */
.chat-avatar.assistant-avatar {
    background: #ecfdf5 !important;
    color: #059669 !important;
    font-size: 14px;
}

/* Avatar của Sinh viên */
.chat-avatar.user-avatar {
    color: #ffffff !important;
    letter-spacing: -0.3px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
}

.chat-bubble-row.assistant .chat-avatar {
    background: #ecfdf5;
    color: #059669;
}

.chat-text-content {
    background: #ffffff;
    padding: 10px 14px;
    border-radius: 12px;
    font-size: 14.5px;
    line-height: 1.55;
    color: #1e293b;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.chat-bubble-row.user .chat-text-content {
    background: #10b981;
    color: #ffffff;
}

.chat-input-row {
    display: flex;
    padding: 8px 12px;
    background: #ffffff;
    border-top: 1px solid #e2e8f0;
    gap: 8px;
}

.chat-input-row input {
    flex: 1;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 14px;
}

/* NÚT MICRO KẾ BÊN NÚT GỬI */
.chat-mic-btn {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    border: 1.5px solid #cbd5e1;
    background: #ffffff;
    color: #475569;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.2s ease;
}

.chat-mic-btn:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #0f172a;
}

/* KHI ĐANG THU ÂM: CHUYỂN ĐỎ VÀ NHẤP NHÁY SÓNG ÂM */
.chat-mic-btn.is-listening {
    background: #ef4444 !important;
    border-color: #ef4444 !important;
    color: #ffffff !important;
    animation: micPulse 1.2s infinite ease-in-out;
}

@keyframes micPulse {
    0% {
        box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
    }

    70% {
        box-shadow: 0 0 0 8px rgba(239, 68, 68, 0);
    }

    100% {
        box-shadow: 0 0 0 0 rgba(239, 68, 68, 0);
    }
}

.chat-send-btn {
    height: 38px;
    padding: 0 16px;
    font-size: 14px;
    border-radius: 8px;
}

/* QUIZ STYLES */
.quiz-container {
    margin-top: 1.5rem;
}

/* BẢNG TỔNG KẾT ĐIỂM HIỆN ĐẠI */
.quiz-score-board {
    background: #ffffff;
    border: 1.5px solid #e2e8f0;
    border-radius: 16px;
    padding: 1.25rem;
    margin-bottom: 1.75rem;
    box-shadow: 0 4px 15px rgba(15, 23, 42, 0.04);
}

/* BANNER ĐIỂM SỐ VỚI NỀN TUYẾN TÍNH CÓ CHIỀU SÂU */
.score-banner {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 1.35rem 1.5rem;
    border-radius: 14px;
    position: relative;
    overflow: hidden;
    transition: all 0.25s ease;
}

/* 1. MỨC YẾU (< 5.0 ĐIỂM): Gradient chuyển từ Hồng phấn sang Cam san hô nhẹ */
.score-banner.tone-poor {
    background: linear-gradient(135deg, #fff1f2 0%, #ffe4e6 45%, #fed7aa 100%) !important;
    border: 1.5px solid #fecdd3 !important;
    box-shadow: 0 4px 18px rgba(244, 63, 94, 0.08);
}

/* 2. MỨC TRUNG BÌNH (5.0 - 6.4 ĐIỂM): Gradient Vàng mơ sang Hổ phách */
.score-banner.tone-average {
    background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #fed7aa 100%) !important;
    border: 1.5px solid #fde68a !important;
    box-shadow: 0 4px 18px rgba(245, 158, 11, 0.08);
}

/* 3. MỨC KHÁ (6.5 - 8.4 ĐIỂM): Gradient Xanh băng sang Xanh lam dịu */
.score-banner.tone-good {
    background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 50%, #bae6fd 100%) !important;
    border: 1.5px solid #bae6fd !important;
    box-shadow: 0 4px 18px rgba(14, 165, 233, 0.08);
}

/* 4. MỨC XUẤT SẮC (>= 8.5 ĐIỂM): Gradient Xanh Mint sang Ngọc lục bảo StudyHub */
.score-banner.tone-excellent {
    background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 45%, #bbf7d0 100%) !important;
    border: 1.5px solid #a7f3d0 !important;
    box-shadow: 0 4px 18px rgba(16, 185, 129, 0.1);
}

/* Vòng tròn điểm nổi khối rõ trên nền gradient */
.score-circle {
    width: 68px;
    height: 68px;
    border-radius: 50%;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
    border: 2px solid #ffffff;
    flex-shrink: 0;
}

.score-val {
    font-size: 24px;
    font-weight: 800;
    line-height: 1;
}

/* Màu số điểm đồng bộ theo kết quả */
.tone-poor .score-val {
    color: #dc2626;
}

.tone-average .score-val {
    color: #d97706;
}

.tone-good .score-val {
    color: #2563eb;
}

.tone-excellent .score-val {
    color: #059669;
}

.score-max {
    font-size: 11px;
    color: #94a3b8;
    font-weight: 700;
}

.score-info {
    flex: 1;
    min-width: 0;
}

.score-title-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 4px;
}

.score-title-row h3 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
}

.score-tag {
    background: #ffffff;
    border: 1px solid rgba(0, 0, 0, 0.08);
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
}

.score-advice {
    margin: 0;
    font-size: 13.5px;
    color: #64748b;
}

/* KHỐI CÁC CÂU HỎI SAI DẠNG CARD */
.mistakes-section {
    margin-top: 1.25rem;
    padding-top: 1.25rem;
    border-top: 1px solid #e2e8f0;
}

.mistakes-heading {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 14px;
    font-weight: 700;
    color: #dc2626;
    margin-bottom: 12px;
}

.mistakes-cards-grid {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.mistake-item-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.mistake-card-top {
    display: flex;
    align-items: flex-start;
    gap: 8px;
}

.mistake-q-badge {
    background: #e2e8f0;
    color: #334155;
    font-size: 11.5px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 5px;
    flex-shrink: 0;
}

.mistake-question-text {
    font-size: 14px;
    color: #0f172a;
    line-height: 1.45;
}

/* So sánh đáp án 2 cột */
.mistake-compare-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
}

.ans-box {
    padding: 8px 12px;
    border-radius: 8px;
    font-size: 13px;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.ans-box.ans-wrong {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
}

.ans-box.ans-correct {
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #065f46;
}

.ans-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    opacity: 0.8;
}

.ans-text {
    font-weight: 600;
}

.mistake-expl-box {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    padding: 8px 10px;
    border-radius: 6px;
    font-size: 12.5px;
    color: #475569;
    line-height: 1.45;
}

.mistake-expl-box svg {
    color: #10b981;
    flex-shrink: 0;
    margin-top: 2px;
}

/* NÚT THAO TÁC DƯỚI CÙNG */
.quiz-post-actions {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 10px;
    margin-top: 1.25rem;
    padding-top: 1rem;
    border-top: 1px solid #e2e8f0;
}

.btn-quiz-retry {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 16px;
    background: #ffffff;
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    color: #334155;
    cursor: pointer;
    transition: all 0.2s ease;
}

.btn-quiz-retry:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #0f172a;
}

.btn-quiz-new {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 18px;
    font-size: 14px;
    border-radius: 8px;
}


.ai-result-error {
    margin: 1rem 0;
    padding: 10px 12px;
    border: 1px solid #fecaca;
    border-radius: 8px;
    background: #fef2f2;
    color: #991b1b;
    font-size: 14px;
}

/* QUIZ CARD ITEM */
.quiz-card-item {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 1.25rem;
    margin-bottom: 1rem;
}

.quiz-card-title {
    font-size: 15.5px;
    font-weight: 600;
    color: #0f172a;
    line-height: 1.45;
    margin-bottom: 12px;
}

.q-number {
    color: #059669;
    margin-right: 6px;
}

.quiz-options-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.quiz-option-label {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    font-size: 14.5px;
    cursor: pointer;
    transition: all 0.15s ease;
}

.quiz-option-label:hover {
    background: #f8fafc;
}

.quiz-option-label.is-correct {
    background: #ecfdf5 !important;
    border-color: #10b981 !important;
    color: #065f46 !important;
    font-weight: 600;
}

.quiz-option-label.is-wrong {
    background: #fef2f2 !important;
    border-color: #ef4444 !important;
    color: #991b1b !important;
}

.quiz-explanation-box {
    margin-top: 10px;
    padding: 10px 12px;
    background: #f1f5f9;
    border-radius: 8px;
    font-size: 13.5px;
    color: #334155;
    line-height: 1.5;
}

.quiz-footer-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 1.5rem;
}

/* TÓM TẮT */
.ai-response-box {
    margin-top: 1.25rem;
    padding: 1.25rem;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
}

.response-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    font-size: 15px;
    color: #059669;
}

.copy-btn {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    padding: 4px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 12.5px;
    font-weight: 600;
}

.text-success {
    color: #059669;
}

.text-primary {
    color: #2563eb;
}

.text-warning {
    color: #d97706;
}

.text-danger {
    color: #dc2626;
}

/* THANH THÔNG BÁO THU ÂM NỔI BẬT TRÊN Ô CHAT */
.voice-recording-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    background: linear-gradient(135deg, #fff5f5 0%, #fef2f2 100%);
    border-top: 1.5px solid #fecaca;
    border-bottom: 1px solid #fee2e2;
    animation: slideUpIn 0.2s ease-out;
}

@keyframes slideUpIn {
    from {
        opacity: 0;
        transform: translateY(6px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.voice-recording-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1;
}

/* Icon mic đỏ phát xung */
.mic-live-dot {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #ef4444;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    animation: micPulse 1.2s infinite ease-in-out;
}

/* Dải sóng âm nhảy nhót */
.voice-mini-waves {
    display: flex;
    align-items: center;
    gap: 3px;
    height: 18px;
    flex-shrink: 0;
}

.voice-mini-waves i {
    width: 3px;
    height: 6px;
    background: #ef4444;
    border-radius: 3px;
    animation: waveBounce 0.75s infinite alternate ease-in-out;
}

.voice-mini-waves i:nth-child(2) {
    animation-delay: 0.15s;
}

.voice-mini-waves i:nth-child(3) {
    animation-delay: 0.3s;
}

.voice-mini-waves i:nth-child(4) {
    animation-delay: 0.45s;
}

.voice-mini-waves i:nth-child(5) {
    animation-delay: 0.2s;
}

@keyframes waveBounce {
    to {
        height: 18px;
        opacity: 0.5;
    }
}

.voice-live-text {
    font-size: 13.5px;
    color: #991b1b;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

/* Cụm nút Hủy và Xong */
.voice-recording-actions {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
}

.btn-voice-act {
    padding: 5px 12px;
    border-radius: 6px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all 0.15s ease;
}

.btn-voice-cancel {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #475569;
}

.btn-voice-cancel:hover {
    background: #f1f5f9;
    color: #0f172a;
}

.btn-voice-done {
    background: #10b981;
    color: #ffffff;
}

.btn-voice-done:hover {
    background: #059669;
}
</style>
