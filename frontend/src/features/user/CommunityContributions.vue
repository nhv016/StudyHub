<script setup>
import { computed, ref, watch } from 'vue'
import BaseModal from '../../components/BaseModal.vue'
import { getCommunityContributions } from '../../api/community.js'

defineEmits(['close'])

const periods = [
    { value: 'week', label: 'Tuần' },
    { value: 'month', label: 'Tháng' },
    { value: 'quarter', label: 'Quý' },
    { value: 'year', label: 'Năm' },
    { value: 'all', label: 'Tất cả' },
]
const series = [
    { name: 'Tài liệu', color: '#187a5a' },
    { name: 'Hỏi đáp', color: '#406abd' },
    { name: 'Thảo luận', color: '#a95a22' },
]
const period = ref('week')
const rows = ref([])
const loading = ref(false)
const error = ref(false)
const maxTotal = computed(() => Math.max(1, ...rows.value.map((row) => row.total)))
const format = new Intl.NumberFormat('vi-VN')

watch(period, async (value, _previous, onCleanup) => {
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    rows.value = []
    error.value = false
    loading.value = true
    try {
        const result = await getCommunityContributions(value, controller.signal)
        if (!controller.signal.aborted) rows.value = result
    } catch {
        if (!controller.signal.aborted) error.value = true
    } finally {
        if (!controller.signal.aborted) loading.value = false
    }
}, { immediate: true })

function describe(row) {
    return series.map(({ name }) => `${name} ${format.format(row.counts[name] ?? 0)}`).join(' · ')
}
</script>

<template>
    <BaseModal title="Đóng góp theo khoa, trường" intro="Bài viết công khai theo ngày đăng" icon="" max-width="880px"
        @close="$emit('close')">
        <div class="period-filters" role="group" aria-label="Khoảng thời gian">
            <button v-for="option in periods" :key="option.value" type="button" :aria-pressed="period === option.value"
                @click="period = option.value">
                {{ option.label }}
            </button>
        </div>
        <p v-if="loading" role="status">Đang tải số liệu…</p>
        <p v-else-if="error" role="status">Chưa tải được số liệu đóng góp.</p>
        <p v-else-if="!rows.length" role="status">Chưa có đóng góp trong khoảng thời gian này.</p>
        <template v-else>
            <ul class="chart-legend" aria-label="Chú giải">
                <li v-for="item in series" :key="item.name">
                    <span :style="{ backgroundColor: item.color }"></span>{{ item.name }}
                </li>
            </ul>
            <div class="chart-scroll" tabindex="0" aria-label="Biểu đồ cột đóng góp theo khoa, trường">
                <ul class="chart-columns">
                    <li v-for="row in rows" :key="row.name" class="chart-column" :title="describe(row)">
                        <div class="bar-area" aria-hidden="true">
                            <div class="bar-stack" :style="{ height: `${row.total / maxTotal * 100}%` }">
                                <strong class="bar-total">{{ format.format(row.total) }}</strong>
                                <div v-for="item in series" :key="item.name"
                                    :style="{ flexGrow: row.counts[item.name] ?? 0, backgroundColor: item.color }">
                                </div>
                            </div>
                        </div>
                        <span class="category-name">{{ row.name }}</span>
                        <span class="sr-only">{{ describe(row) }}</span>
                    </li>
                </ul>
            </div>
        </template>
    </BaseModal>
</template>

<style scoped>
.period-filters,
.chart-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
}

.period-filters button {
    border: 1px solid #d9e6dc;
    border-radius: 8px;
    background: #fff;
    color: #40564a;
    padding: 6px 12px;
    cursor: pointer;
}

.period-filters button[aria-pressed="true"] {
    background: #e8f7ee;
    border-color: #64a988;
    color: #166640;
    font-weight: 700;
}

.chart-legend,
.chart-columns {
    padding: 0;
    list-style: none;
}

.chart-legend li {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
}

.chart-legend span {
    width: 10px;
    height: 10px;
    border-radius: 2px;
}

.chart-scroll {
    overflow-x: auto;
}

.chart-columns {
    display: flex;
    gap: 10px;
    margin: 0;
    width: max-content;
    min-width: 100%;
}

.chart-column {
    width: 108px;
    flex: 1 0 108px;
    min-width: 0;
    text-align: center;
}

.bar-area {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    height: 184px;
    padding-top: 24px;
    border-bottom: 1px solid #d9e6dc;
}

.bar-stack {
    position: relative;
    display: flex;
    flex-direction: column-reverse;
    width: 38px;
}

.bar-stack>div {
    flex-basis: 0;
}

.bar-total {
    position: absolute;
    bottom: 100%;
    width: 100%;
    font-size: 12px;
}

.category-name {
    display: block;
    padding: 6px 4px;
    font-size: 12px;
    overflow-wrap: anywhere;
}

.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
}
</style>
