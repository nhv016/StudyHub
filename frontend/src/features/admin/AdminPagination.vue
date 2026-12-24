<script setup>
import Icon from '../../components/Icon.vue'

defineProps({
    pagination: {
        type: Object,
        required: true,
        default: () => ({ page: 1, limit: 5, total: 0, totalPages: 1 }),
    },
    visibleCount: Number,
    disabled: {
        type: Boolean,
        default: false,
    },
})

const emit = defineEmits(['change'])
</script>

<template>
    <div class="pagination-bar">
        <!-- Thông tin hiển thị bên trái -->
        <div class="pagination-info">
            Hiển thị <b>{{ visibleCount === undefined ? pagination.total : `${visibleCount} / ${pagination.total}`
                }}</b> kết quả
            <span class="dot-separator">•</span>
            Trang <b>{{ pagination.page }}</b> / <b>{{ pagination.totalPages || 1 }}</b>
        </div>

        <!-- Cụm nút chuyển trang bên phải -->
        <nav class="pagination-controls" aria-label="Phân trang">
            <button type="button" class="page-btn" aria-label="Trang đầu" title="Trang đầu"
                :disabled="disabled || pagination.page <= 1" @click="emit('change', 1)">
                <Icon name="chevrons-left" :size="16" />
            </button>
            <button type="button" class="page-btn" aria-label="Trang trước" title="Trang trước"
                :disabled="disabled || pagination.page <= 1" @click="emit('change', pagination.page - 1)">
                <Icon name="chevron" :size="16" class="page-chevron-left" />
            </button>

            <span class="current-page-pill" aria-current="page">{{ pagination.page }}</span>

            <button type="button" class="page-btn" aria-label="Trang sau" title="Trang sau"
                :disabled="disabled || pagination.page >= (pagination.totalPages || 1)"
                @click="emit('change', pagination.page + 1)">
                <Icon name="chevron" :size="16" />
            </button>
            <button type="button" class="page-btn" aria-label="Trang cuối" title="Trang cuối"
                :disabled="disabled || pagination.page >= (pagination.totalPages || 1)"
                @click="emit('change', pagination.totalPages || 1)">
                <Icon name="chevrons-right" :size="16" />
            </button>
        </nav>
    </div>
</template>

<style scoped>
.pagination-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: space-between;
    align-items: center;
    padding: 8px 4px;
}

/* Chữ bên trái: to rõ 13.5px, màu tương phản tốt */
.pagination-info {
    font-size: 13.5px;
    color: #475569;
}

.pagination-info b {
    color: #0f172a;
    font-weight: 600;
}

.dot-separator {
    margin: 0 6px;
    color: #cbd5e1;
}

.pagination-controls {
    display: flex;
    align-items: center;
    gap: 8px;
}

.page-btn {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    color: #334155;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s ease;
}

.page-chevron-left {
    rotate: 180deg;
}

.page-btn:hover:not(:disabled) {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #0f172a;
}

.page-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    background: #f8fafc;
}

/* Ô số trang hiện tại nổi bật */
.current-page-pill {
    min-width: 36px;
    height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 700;
    color: #166534;
    background: #f0fdf4;
    border: 1.5px solid #86efac;
    border-radius: 8px;
}
</style>
