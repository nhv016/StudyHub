<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import BaseModal from '../../../components/BaseModal.vue'
import { editAccountPost } from '../../../api/account.js'
import { searchCourses } from '../../../api/index.js'
import { mapPost } from '../../../utils/formatters.js'

const props = defineProps({
    post: { type: Object, required: true },
    userId: { type: String, required: true },
    categories: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'saved'])
const isDocument = props.post.type === 'Tài liệu'
const isDiscussion = props.post.type === 'Thảo luận'
const isQuestion = props.post.type === 'Hỏi đáp'
const postLabel = isDocument ? 'tài liệu' : isDiscussion ? 'thảo luận' : 'câu hỏi'
const draft = reactive({
    title: props.post.title,
    body: props.post.body || '',
    category: props.post.category || '',
    tags: (props.post.tags ?? []).join(', '),
    courseCode: props.post.courseCodes?.[0] || '',
    documentType: props.post.documentType || '',
    academicYear: props.post.academicYear || '',
    isAcademic: props.post.isAcademic === true,
})
const allQuestionCategories = computed(() => isQuestion && draft.category === 'Tất cả')
const categories = computed(() => [...new Set([...(isQuestion ? ['Tất cả'] : []), draft.category, ...props.categories])]
    .filter((category) => category && (isQuestion || category !== 'Tất cả')))
const documentTypes = ['Bài giảng & slide', 'Ghi chú & tóm tắt', 'Bài tập & thực hành',
    'Đề thi & ôn tập', 'Báo cáo & đồ án', 'Tài liệu tham khảo']
const courses = ref([])
const saving = ref(false)
const error = ref('')

onMounted(async () => {
    if (!isDiscussion) {
        try {
            courses.value = await searchCourses()
        } catch { /* Vẫn cho nhập mã học phần. */ }
    }
})

function close() {
    if (!saving.value) emit('close')
}

async function save() {
    if (saving.value) return
    error.value = ''
    const title = draft.title.trim()
    const body = draft.body.trim()
    if (!title || ((isDocument || isDiscussion) && !body)) {
        error.value = 'Vui lòng nhập tiêu đề và nội dung theo loại bài viết.'
        return
    }
    saving.value = true
    try {
        const updated = await editAccountPost(props.post.id, {
            title,
            body,
            category: draft.category,
            ...(isDiscussion ? { tags: draft.tags } : { courseCode: allQuestionCategories.value ? '' : draft.courseCode }),
            ...(isQuestion ? { isAcademic: draft.isAcademic } : {}),
            ...(isDocument ? {
                documentType: draft.documentType,
                academicYear: draft.academicYear.trim().replace(/[-–—]/g, '–').replace(/\s+/g, ''),
            } : {}),
        })
        emit('saved', mapPost(updated, props.userId))
    } catch (err) {
        error.value = err.message || 'Không thể lưu chỉnh sửa.'
    } finally {
        saving.value = false
    }
}
</script>

<template>
    <BaseModal :title="`Sửa ${postLabel}`" icon="edit" max-width="620px" @close="close">
        <form class="post-edit-form" @submit.prevent="save">
            <label>Tiêu đề
                <input v-model="draft.title" required maxlength="180" autofocus />
            </label>
            <label>{{ isDocument ? 'Mô tả' : 'Nội dung' }}
                <textarea v-model="draft.body" rows="5" :required="isDocument || isDiscussion"
                    :maxlength="isDocument ? 2000 : 12000"></textarea>
            </label>
            <label>Danh mục
                <select v-model="draft.category" :required="!isDiscussion">
                    <option value="">{{ isDiscussion ? 'Chung' : 'Chọn danh mục' }}</option>
                    <option v-for="category in categories" :key="category">{{ category }}</option>
                </select>
            </label>
            <label v-if="isDiscussion">Tag
                <input v-model="draft.tags" placeholder="Tối đa 3 tag, cách nhau bằng dấu phẩy" maxlength="96" />
            </label>
            <label v-else>Học phần
                <input v-model="draft.courseCode" list="edit-post-courses" placeholder="Nhập mã học phần"
                    :disabled="allQuestionCategories" :required="isDocument" maxlength="30" />
                <datalist id="edit-post-courses">
                    <option v-for="course in courses" :key="course.code" :value="course.code">{{ course.name }}</option>
                </datalist>
            </label>
            <div v-if="isDocument" class="post-edit-metadata">
                <label>Loại tài liệu
                    <select v-model="draft.documentType" required>
                        <option disabled value="">Chọn loại tài liệu</option>
                        <option v-for="type in documentTypes" :key="type">{{ type }}</option>
                    </select>
                </label>
                <label>Năm học
                    <input v-model="draft.academicYear" placeholder="2026–2027" maxlength="11" required />
                </label>
            </div>
            <label v-if="isQuestion" class="edit-academic-option">
                <input v-model="draft.isAcademic" type="checkbox" />
                Câu hỏi học thuật
            </label>
            <p v-if="error" class="edit-error" role="alert">{{ error }}</p>
            <div class="post-edit-actions">
                <button type="button" :disabled="saving" @click="close">Hủy</button>
                <button type="submit" :disabled="saving">{{ saving ? 'Đang lưu…' : 'Lưu chỉnh sửa' }}</button>
            </div>
        </form>
    </BaseModal>
</template>

<style scoped>
.post-edit-form .edit-academic-option {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    cursor: pointer;
}

.edit-academic-option input[type="checkbox"] {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: #2563eb;
}

.post-edit-form,
.post-edit-form label {
    display: grid;
    gap: 6px;
}

.post-edit-form {
    gap: 13px;
    font-size: 13px;
    color: #294139;
}

.post-edit-form label {
    font-weight: 650;
}

.post-edit-metadata {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}

.post-edit-form :is(input:not([type="checkbox"]), textarea, select, button) {
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid #d5e5db;
    border-radius: 8px;
    background: #fff;
    color: inherit;
    font: inherit;
    font-weight: 400;
}

.post-edit-form input:disabled {
    opacity: .6;
    cursor: not-allowed;
}

.post-edit-form textarea {
    resize: vertical;
}

.post-edit-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
}

.post-edit-actions button {
    cursor: pointer;
}

.post-edit-actions button[type="submit"] {
    background: #20684d;
    color: #fff;
    border-color: #20684d;
}

.post-edit-actions button:disabled {
    opacity: 0.65;
    cursor: default;
}

.edit-error {
    margin: 0;
    padding: 8px;
    color: #a72c29;
    background: #fff1f0;
    border-radius: 7px;
}
</style>
