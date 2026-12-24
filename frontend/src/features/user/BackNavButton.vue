<script setup>
import Icon from '../../components/Icon.vue'

defineProps({
    label: { type: String, default: 'Quay lại' },
    direction: { type: String, default: 'left' },
})
</script>

<template>
    <button class="back-nav-button" :class="`direction-${direction}`" type="button" :aria-label="label" :title="label">
        <Icon name="chevron" :size="22" />
    </button>
</template>

<style scoped>
.back-nav-button {
    display: grid;
    place-items: center;
    background: linear-gradient(145deg, #ffffff, #eaf7ef);
    border: 1px solid #c4e2d3;
    border-radius: 14px;
    color: #17684f;
    box-shadow: 0 5px 15px #15362d2b;
    cursor: pointer;
    padding: 0;
    width: 36px;
    height: 36px;
    transition: background .18s ease, color .18s ease, box-shadow .18s ease;
}

.direction-left {
    position: sticky;
    top: 84px;
    z-index: 10;
    align-self: start;
    justify-self: start;
}

.back-nav-button svg {
    display: block;
}

.direction-left svg {
    rotate: 180deg;
}

.direction-up svg {
    rotate: -90deg;
}

@media (min-width: 651px) {
    .direction-left {
        grid-area: 1 / 1;
        margin-inline-start: -40px;
    }
}

@media (min-width: 1191px) {
    .back-nav-button {
        width: 44px;
        height: 44px;
    }

    .direction-left {
        margin-inline-start: -52px;
    }
}

@media (max-width: 650px) {
    .direction-left {
        top: 70px;
    }
}

.back-nav-button:hover {
    background: #17684f;
    color: #fff;
    box-shadow: 0 6px 16px #17684f47;
}

.back-nav-button:focus-visible {
    outline: 2px solid #17684f;
    outline-offset: 3px;
}
</style>
