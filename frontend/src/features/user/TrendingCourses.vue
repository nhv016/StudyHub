<script setup>
import { computed, ref, watch } from 'vue'
import Icon from '../../components/Icon.vue'
import { getTrendingCourses } from '../../api/community.js'

const props = defineProps({ apiAvailable: Boolean })
const emit = defineEmits(['select'])
const courses = ref([])
const loading = ref(false)
const error = ref(false)
const expanded = ref(false)
const previewSize = 3
const visibleCourses = computed(() => expanded.value ? courses.value : courses.value.slice(0, previewSize))
const numberFormat = new Intl.NumberFormat('vi-VN')

watch(() => props.apiAvailable, async (available, _previous, onCleanup) => {
    if (!available) {
        courses.value = []
        loading.value = false
        return
    }

    const controller = new AbortController()
    onCleanup(() => controller.abort())
    loading.value = true
    error.value = false
    try {
        const result = await getTrendingCourses(controller.signal)
        if (!controller.signal.aborted) courses.value = result
    } catch {
        if (!controller.signal.aborted) error.value = true
    } finally {
        if (!controller.signal.aborted) loading.value = false
    }
}, { immediate: true })
</script>

<template>
    <section class="side-widget">
        <div class="widget-title">
            <h3>Được quan tâm</h3>
            <button v-if="courses.length > previewSize" type="button" :aria-expanded="expanded"
                @click="expanded = !expanded">
                {{ expanded ? 'Thu gọn' : 'Xem tất cả' }}
                <Icon name="arrow" :size="13" />
            </button>
        </div>
        <p v-if="loading" class="trending-status" role="status">Đang tải học phần…</p>
        <p v-else-if="error || !apiAvailable" class="trending-status" role="status">Chưa tải được danh sách học phần.
        </p>
        <p v-else-if="!courses.length" class="trending-status" role="status">Chưa có bài viết theo học phần tuần này.
        </p>
        <div v-else class="trending-list" :class="{ 'is-expanded': expanded }">
            <button v-for="(course, index) in visibleCourses" :key="course.code" type="button"
                @click="emit('select', course.code)">
                <span class="trend-icon" :class="`trend-${index % 3 + 1}`">
                    <Icon name="book" :size="14" />
                </span>
                <span>
                    <strong>{{ course.code }} · {{ course.name }}</strong>
                    <small>{{ numberFormat.format(course.count) }} bài viết tuần này</small>
                </span>
                <Icon name="chevron" :size="15" class="course-chevron" />
            </button>
        </div>
    </section>
</template>

<style scoped>
.trending-list.is-expanded {
    max-height: 320px;
    overflow-y: auto;
}

.trending-list strong {
    line-height: 1.35;
    overflow-wrap: anywhere;
}

.trending-status {
    color: var(--side-muted);
    font-size: var(--side-detail-size);
    margin-bottom: 0;
}

.course-chevron {
    flex-shrink: 0;
}
</style>
