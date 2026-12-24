<script setup>
const model = defineModel({ type: String, default: '' })

function subscriberNumber(value) {
    return value.trim().replace(/^\+84/, '').replace(/\D/g, '').replace(/^0/, '').slice(0, 9)
}

function onInput(event) {
    const input = event.target
    const digits = subscriberNumber(input.value)
    if (digits !== input.value) input.value = digits
    model.value = digits ? '+84' + digits : ''
}
</script>

<template>
    <span class="phone-input">
        <span class="phone-prefix" aria-hidden="true">+84</span>
        <input :value="subscriberNumber(model)" type="tel" inputmode="numeric" autocomplete="tel-national"
            aria-label="Số điện thoại, mã quốc gia +84" placeholder="Nhập số điện thoại" @input="onInput" />
    </span>
</template>

<style scoped>
.phone-input {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    min-width: 0;
    min-height: var(--phone-height, 38px);
    padding-inline: 10px;
    border: var(--phone-border, 1px solid #cddfd4);
    border-radius: var(--phone-radius, 8px);
    background: var(--phone-background, #f8fbf9);
}

.phone-prefix {
    padding-inline-end: 8px;
    border-inline-end: 1px solid #cddfd4;
    white-space: nowrap;
}

.phone-input>input[type='tel'] {
    width: 100%;
    min-width: 0;
    padding: 9px 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    font-weight: 400;
    outline: none;
    box-shadow: none;
}

.phone-input:focus-within {
    border-color: #84cba6;
    box-shadow: 0 0 0 2px #84cba6;
}
</style>
