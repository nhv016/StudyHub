<script setup>
import { computed, ref } from 'vue'
import Icon from '../../components/Icon.vue'

const props = defineProps({
    minimumDate: { type: String, required: true },
    today: { type: String, required: true },
    hours: { type: Array, required: true },
    minutes: { type: Array, required: true },
})
const emit = defineEmits(['picker-open'])
const date = defineModel('date', { type: String, required: true })
const hour = defineModel('hour', { type: String, required: true })
const minute = defineModel('minute', { type: String, required: true })
const open = ref('')
const month = ref('')
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const monthFormatter = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const activeMonth = computed(() => month.value || props.minimumDate.slice(0, 7))
const monthStart = computed(() => new Date(`${activeMonth.value}-01T00:00:00Z`))
const monthDays = computed(() => {
    const first = monthStart.value
    const offset = (first.getUTCDay() + 6) % 7
    const year = first.getUTCFullYear()
    const monthIndex = first.getUTCMonth()
    const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
    return Array.from({ length: offset + count }, (_, index) => {
        const day = index - offset + 1
        return day < 1 ? null : {
            day,
            value: `${activeMonth.value}-${String(day).padStart(2, '0')}`,
            label: dateFormatter.format(new Date(Date.UTC(year, monthIndex, day))),
        }
    })
})
const dateLabel = computed(() => date.value?.split('-').reverse().join('/') || 'Chọn ngày')
const options = computed(() => open.value === 'hour' ? props.hours : props.minutes)

function togglePicker(picker) {
    if (open.value === picker) {
        open.value = ''
        return
    }
    if (picker === 'date') month.value = (date.value >= props.minimumDate ? date.value : props.minimumDate).slice(0, 7)
    open.value = picker
    emit('picker-open')
}

function changeMonth(step) {
    const start = monthStart.value
    const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + step, 1)).toISOString().slice(0, 7)
    if (next >= props.minimumDate.slice(0, 7)) month.value = next
}

function chooseDate(value) {
    if (value !== date.value) {
        date.value = value
        hour.value = ''
        minute.value = ''
    }
    open.value = ''
}

function chooseTime(value) {
    if (open.value === 'hour') {
        if (hour.value !== value) minute.value = ''
        hour.value = value
    } else {
        minute.value = value
    }
    open.value = ''
}

function closePicker(event) {
    if (!open.value) return
    event.stopPropagation()
    open.value = ''
}
</script>

<template>
    <div class="date-time-picker" @keydown.esc="closePicker">
        <div class="picker-fields">
            <button type="button" :aria-expanded="open === 'date'" @click="togglePicker('date')">
                <small>Ngày hẹn</small><strong>{{ dateLabel }}</strong>
                <Icon name="calendar" :size="16" />
            </button>
            <button type="button" :aria-expanded="open === 'hour'" :disabled="!date || !hours.length"
                @click="togglePicker('hour')">
                <small>Giờ</small><strong>{{ hour || '—' }}</strong>
                <Icon name="chevron" :size="14" class="down" />
            </button>
            <button type="button" :aria-expanded="open === 'minute'" :disabled="!hour || !minutes.length"
                @click="togglePicker('minute')">
                <small>Phút</small><strong>{{ minute || '—' }}</strong>
                <Icon name="chevron" :size="14" class="down" />
            </button>
        </div>

        <div v-if="open === 'date'" class="picker-panel" role="group" aria-label="Lịch chọn ngày hẹn">
            <div class="calendar-header">
                <button type="button" aria-label="Tháng trước" :disabled="activeMonth <= minimumDate.slice(0, 7)"
                    @click="changeMonth(-1)">
                    <Icon name="chevron" :size="16" class="left" />
                </button>
                <strong>{{ monthFormatter.format(monthStart) }}</strong>
                <button type="button" aria-label="Tháng sau" @click="changeMonth(1)">
                    <Icon name="chevron" :size="16" />
                </button>
            </div>
            <div class="calendar-grid">
                <span v-for="weekday in weekdays" :key="weekday" class="weekday">{{ weekday }}</span>
                <template v-for="(cell, index) in monthDays" :key="index">
                    <button v-if="cell" type="button" :aria-label="cell.label" :aria-pressed="date === cell.value"
                        :disabled="cell.value < minimumDate" @click="chooseDate(cell.value)">{{ cell.day }}</button>
                    <span v-else aria-hidden="true"></span>
                </template>
            </div>
            <div class="calendar-footer">
                <button type="button" :disabled="today < minimumDate" @click="chooseDate(today)">Hôm nay</button>
            </div>
        </div>
        <div v-else-if="open" class="picker-panel time-grid" role="group"
            :aria-label="open === 'hour' ? 'Chọn giờ' : 'Chọn phút'">
            <button v-for="value in options" :key="value" type="button"
                :aria-pressed="value === (open === 'hour' ? hour : minute)" @click="chooseTime(value)">{{ value
                }}</button>
        </div>
    </div>
</template>

<style scoped>
.date-time-picker {
    display: grid;
    gap: 8px;
}

.picker-fields {
    display: grid;
    grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr));
    gap: 8px;
}

button {
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: #174b38;
    font: inherit;
    cursor: pointer;
}

button:disabled {
    opacity: .38;
    cursor: default;
}

button:focus-visible {
    outline: 2px solid #238362;
    outline-offset: 1px;
}

.picker-fields button {
    position: relative;
    display: grid;
    text-align: left;
    gap: 3px;
    min-width: 0;
    border-color: #cddfd4;
    background: #f7faf8;
    padding: 8px 22px 8px 8px;
}

.picker-fields button[aria-expanded="true"] {
    border-color: #379575;
    background: #eaf6ef;
}

.picker-fields small {
    color: #526d5d;
    font-size: 11px;
}

.picker-fields strong {
    font-size: 13px;
    white-space: nowrap;
}

.picker-fields svg {
    position: absolute;
    right: 5px;
    bottom: 9px;
}

.down {
    transform: rotate(90deg);
}

.left {
    transform: rotate(180deg);
}

.picker-panel {
    border: 1px solid #d7e7dc;
    border-radius: 10px;
    background: #fff;
    padding: 8px;
}

.calendar-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: #17392d;
    text-transform: capitalize;
}

.calendar-header button {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
}

.calendar-footer {
    display: flex;
    justify-content: flex-end;
    margin-top: 6px;
    border-top: 1px solid #e8f0eb;
    padding-top: 5px;
}

.calendar-footer button {
    padding: 4px 8px;
    font-size: 13px;
    font-weight: 650;
}

.calendar-grid,
.time-grid {
    display: grid;
    gap: 3px;
}

.calendar-grid {
    grid-template-columns: repeat(7, minmax(0, 1fr));
}

.weekday {
    text-align: center;
    padding: 5px 0;
    color: #526d5d;
    font-size: 11px;
}

.calendar-grid button,
.time-grid button {
    min-height: 30px;
    padding: 2px;
    font-size: 13px;
}

.time-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    max-height: 158px;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
}

.picker-panel button:hover:not(:disabled) {
    background: #edf7f0;
}

.picker-panel button[aria-pressed="true"] {
    background: #17684f;
    color: #fff;
}
</style>
