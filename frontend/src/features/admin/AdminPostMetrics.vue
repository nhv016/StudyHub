<script setup>
import Icon from '../../components/Icon.vue'

defineProps({
    stats: { type: Object, required: true },
    activeFilter: { type: String, default: 'all' },
    totalLabel: { type: String, default: 'Tổng bài viết' },
})
const emit = defineEmits(['filter'])

const metrics = [
    { filter: 'all', stat: 'total', icon: 'book', tone: 'blue' },
    { filter: 'pending', stat: 'pending', label: 'Chờ duyệt', icon: 'history', tone: 'amber' },
    { filter: 'published', stat: 'published', label: 'Đã duyệt', symbol: '✓', tone: 'green' },
    { filter: 'hidden', stat: 'hidden', label: 'Đã ẩn', icon: 'minus', tone: 'slate' },
    { filter: 'reported', stat: 'reported', label: 'Báo cáo vi phạm', icon: 'flag', tone: 'red' },
]
</script>

<template>
    <div class="metrics-grid" role="group" aria-label="Lọc theo thống kê">
        <button v-for="metric in metrics" :key="metric.filter" type="button" class="metric-card" :class="metric.tone"
            :aria-pressed="activeFilter === metric.filter" @click="emit('filter', metric.filter)">
            <span class="metric-icon" aria-hidden="true">
                <Icon v-if="metric.icon" :name="metric.icon" :size="18" />
                <span v-else>{{ metric.symbol }}</span>
            </span>
            <span class="metric-info">
                <span class="metric-label">{{ metric.label || totalLabel }}</span>
                <strong class="metric-value">{{ (stats[metric.stat] ?? 0).toLocaleString('vi-VN') }}</strong>
            </span>
        </button>
    </div>
</template>

<style scoped>
.metrics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr));
    gap: 10px;
    margin-bottom: 8px;
}

.metric-card {
    display: flex;
    align-items: center;
    min-width: 0;
    min-height: 70px;
    gap: 10px;
    padding: 10px 12px;
    border: 1px solid #dfe7f2;
    border-radius: 10px;
    background: #fff;
    box-shadow: 0 1px 2px rgb(15 23 42 / 4%);
    color: #334155;
    text-align: left;
    font: inherit;
    cursor: pointer;
    transition: border-color 150ms ease, background-color 150ms ease;
}

.metric-card:hover {
    border-color: var(--metric-accent);
}

.metric-card[aria-pressed="true"] {
    border-color: var(--metric-accent);
    background: var(--metric-surface);
}

.metric-card.blue {
    --metric-accent: #2857a0;
    --metric-surface: #eef4ff;
}

.metric-card.amber {
    --metric-accent: #a05213;
    --metric-surface: #fff6e7;
}

.metric-card.green {
    --metric-accent: #166534;
    --metric-surface: #edf8f0;
}

.metric-card.slate {
    --metric-accent: #475569;
    --metric-surface: #eef2f6;
}

.metric-card.red {
    --metric-accent: #ad303b;
    --metric-surface: #fff0f1;
}

.metric-icon {
    display: grid;
    flex: 0 0 36px;
    height: 36px;
    place-items: center;
    border-radius: 8px;
    background: var(--metric-surface);
    color: var(--metric-accent);
    font-size: 18px;
    font-weight: 700;
}

.metric-info {
    display: grid;
    gap: 3px;
    min-width: 0;
}

.metric-label {
    color: #52647a;
    font-size: 12px;
    line-height: 1.25;
}

.metric-value {
    color: #172941;
    font-size: 22px;
    font-weight: 750;
    font-variant-numeric: tabular-nums;
    line-height: 1;
}
</style>
