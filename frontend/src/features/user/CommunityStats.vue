<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from '../../components/Icon.vue'
import CommunityContributions from './CommunityContributions.vue'
import { getCommunitySummary, reportCommunityPresence } from '../../api/community.js'

const props = defineProps({
    apiAvailable: Boolean,
    signedIn: Boolean,
})

const types = ['Tài liệu', 'Hỏi đáp', 'Thảo luận']
const summary = ref(null)
const chartOpen = ref(false)
const format = new Intl.NumberFormat('vi-VN')
let timer
let refreshing = false

async function refresh() {
    if (!props.apiAvailable || document.visibilityState !== 'visible' || refreshing) return
    refreshing = true
    try {
        if (props.signedIn) await reportCommunityPresence().catch(() => { })
        summary.value = await getCommunitySummary()
    } catch {
        summary.value = null
    } finally {
        refreshing = false
    }
}

watch(() => [props.apiAvailable, props.signedIn], refresh)

onMounted(() => {
    refresh()
    timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
})
onBeforeUnmount(() => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
})
</script>

<template>
    <section class="side-widget mini-stats">
        <div class="widget-title">
            <h3>Thống kê StudyHub</h3>
            <span class="time-label">Toàn thời gian</span>
        </div>
        <div class="stats-grid community-totals">
            <div>
                <strong>{{ summary ? format.format(summary.users) : '—' }}</strong>
                <small>Người dùng</small>
            </div>
            <div v-for="type in types" :key="type">
                <strong>{{ summary ? format.format(summary.totals[type] ?? 0) : '—' }}</strong>
                <small>{{ type }}</small>
            </div>
        </div>
        <div class="online-row">
            <span class="pulse-dot" aria-hidden="true"></span>
            <span class="activity-label">
                <strong>{{ summary ? format.format(summary.activeUsers) : '—' }}</strong>
                người dùng đang hoạt động
            </span>
            <button type="button" class="activity-button" aria-label="Xem biểu đồ đóng góp theo khoa, trường"
                title="Xem biểu đồ đóng góp" @click="chartOpen = true">
                <Icon name="chevron" :size="16" />
            </button>
        </div>
        <Teleport to="body">
            <CommunityContributions v-if="chartOpen" @close="chartOpen = false" />
        </Teleport>
    </section>
</template>

<style scoped>
.time-label {
    color: var(--side-muted);
    font-size: var(--side-label-size);
}

.community-totals {
    grid-template-columns: repeat(4, minmax(0, 1fr));
}

.community-totals>div {
    padding-inline: 4px;
    align-content: start;
}

.community-totals>div:first-child {
    padding-left: 0;
}

.community-totals strong {
    overflow-wrap: anywhere;
}

.community-totals small,
.activity-label {
    color: var(--side-muted);
    font-size: var(--side-label-size);
}

.online-row .pulse-dot {
    flex: 0 0 6px;
    height: 6px;
}

.activity-label {
    flex: 1;
}

.activity-button {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid #dceae0;
    border-radius: 8px;
    color: #276445;
    background: #f1f8f3;
    cursor: pointer;
}

.activity-button:hover {
    background: #e3f2e8;
}
</style>
