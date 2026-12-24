<script setup>
import { computed, ref, useId } from 'vue'
import Icon from '../../components/Icon.vue'

const props = defineProps({
    label: { type: String, required: true },
    min: { type: String, default: '' },
    max: { type: String, default: '' },
})
const value = defineModel({ type: String, default: '' })
const pickerId = useId()
const trigger = ref(null)
const picker = ref(null)
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
const now = ref(today())
const month = ref(now.value.slice(0, 7))
const monthStart = computed(() => new Date(`${month.value}-01T00:00:00Z`))
const monthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

const days = computed(() => {
    const start = monthStart.value
    const offset = (start.getUTCDay() + 6) % 7
    return Array.from({ length: 42 }, (_, index) => {
        const date = new Date(start)
        date.setUTCDate(1 + index - offset)
        if (date.getUTCMonth() !== start.getUTCMonth()) return null
        return { key: date.toISOString().slice(0, 10), day: date.getUTCDate(), label: dayFormat.format(date) }
    })
})

function available(date) {
    return (!props.min || date >= props.min) && (!props.max || date <= props.max)
}

function preparePicker(event) {
    if (event.newState !== 'open') return
    now.value = today()
    const initialDate = props.min && now.value < props.min ? props.min
        : props.max && now.value > props.max ? props.max : now.value
    month.value = (value.value || initialDate).slice(0, 7)

    const anchor = trigger.value.getBoundingClientRect()
    const width = Math.min(304, window.innerWidth - 16)
    const openAbove = window.innerHeight - anchor.bottom < 362 && anchor.top >= 362
    const space = openAbove ? anchor.top : window.innerHeight - anchor.bottom
    Object.assign(picker.value.style, {
        width: `${width}px`,
        left: `${Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8))}px`,
        top: openAbove ? 'auto' : `${anchor.bottom + 6}px`,
        bottom: openAbove ? `${window.innerHeight - anchor.top + 6}px` : 'auto',
        maxHeight: `${Math.max(0, space - 14)}px`,
    })
}

function changeMonth(step) {
    const date = new Date(monthStart.value)
    date.setUTCMonth(date.getUTCMonth() + step)
    month.value = date.toISOString().slice(0, 7)
}

function selectDate(date) {
    if (date && !available(date)) return
    value.value = date
    picker.value.hidePopover()
    trigger.value.focus()
}
</script>

<template>
    <button ref="trigger" type="button" class="date-trigger" :popovertarget="pickerId">
        <span class="date-label">{{ label }}</span>
        <span class="date-value" :class="{ empty: !value }">{{ value ? value.split('-').reverse().join('/') : 'Chọn ngày' }}</span>
        <Icon name="calendar" :size="15" />
    </button>
    <div :id="pickerId" ref="picker" popover="auto" class="date-picker" role="group" :aria-label="label"
        @beforetoggle="preparePicker">
        <div class="month-heading">
            <button type="button" aria-label="Tháng trước" @click="changeMonth(-1)">
                <Icon name="chevron" :size="15" class="previous" />
            </button>
            <strong aria-live="polite">{{ monthFormat.format(monthStart) }}</strong>
            <button type="button" aria-label="Tháng sau" @click="changeMonth(1)">
                <Icon name="chevron" :size="15" />
            </button>
        </div>
        <div class="calendar-grid">
            <span v-for="day in weekdays" :key="day" class="weekday">{{ day }}</span>
            <template v-for="(day, index) in days" :key="index">
                <button v-if="day" type="button" :disabled="!available(day.key)" :aria-label="day.label"
                    :aria-pressed="day.key === value" :aria-current="day.key === now ? 'date' : undefined"
                    @click="selectDate(day.key)">{{ day.day }}</button>
                <span v-else></span>
            </template>
        </div>
        <div class="calendar-footer">
            <button type="button" :disabled="!value" @click="selectDate('')">Xóa ngày</button>
            <button type="button" :disabled="!available(now)" @click="selectDate(now)">Hôm nay</button>
        </div>
    </div>
</template>

<style scoped>
.date-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 7px;
    min-height: 36px;
    padding: 5px 8px;
    border: 1px solid #dbe3ee;
    border-radius: 8px;
    background: #fff;
    color: #53657b;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
}

.date-label {
    font-weight: 600;
}

.date-value {
    min-width: 72px;
    color: #22354d;
    font-variant-numeric: tabular-nums;
}

.date-value.empty {
    color: #687b90;
}

.date-trigger svg {
    flex-shrink: 0;
}

.date-picker {
    position: fixed;
    inset: auto;
    box-sizing: border-box;
    margin: 0;
    padding: 10px;
    overflow: auto;
    border: 1px solid #dce5ef;
    border-radius: 12px;
    background: #fff;
    color: #243851;
    box-shadow: 0 10px 30px rgb(15 23 42 / 16%);
    font-size: 13px;
}

.month-heading,
.calendar-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
}

.month-heading strong {
    text-transform: capitalize;
}

.previous {
    transform: rotate(180deg);
}

.calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 2px;
    margin: 6px 0;
    text-align: center;
}

.weekday {
    padding: 5px 0;
    color: #62758c;
    font-size: 11px;
    font-weight: 600;
}

.date-picker button {
    display: inline-grid;
    min-height: 30px;
    place-items: center;
    padding: 2px 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
}

.date-picker button:enabled:hover,
.date-picker button[aria-current="date"] {
    background: #eef4fc;
    color: #204c8e;
}

.date-picker button[aria-pressed="true"] {
    background: #2857a0;
    color: #fff;
    font-weight: 700;
}

.date-picker button:disabled {
    color: #8493a5;
    cursor: default;
}

.calendar-footer {
    border-top: 1px solid #e7edf4;
    padding-top: 5px;
    color: #245494;
}
</style>
