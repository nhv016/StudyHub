<script setup>
import { ref } from 'vue'

defineProps({
    label: String,
    placeholder: String,
    current: Boolean,
    required: Boolean,
    minlength: Number,
    maxlength: { type: Number, default: 32 },
})
const password = defineModel({ type: String, default: '' })
const showPassword = ref(false)
const inputFocused = ref(false)
</script>

<template>
    <label>
        {{ label }}
        <div class="password-wrapper">
            <input v-model="password" :autocomplete="current ? 'off' : 'new-password'"
                :type="showPassword ? 'text' : 'password'" :maxlength="current ? undefined : maxlength"
                :minlength="minlength" :readonly="current && !inputFocused" :required="current || required"
                @focus="inputFocused = true" :placeholder="placeholder" />
            <button type="button" class="eye-button" :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                @click="showPassword = !showPassword">
                <svg v-if="showPassword" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
                    fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                    <line x1="2" x2="22" y1="2" y2="22" />
                </svg>
            </button>
        </div>
    </label>
</template>

<style scoped>
.password-wrapper {
    position: relative;
    display: flex;
    align-items: center;
}

.password-wrapper>input {
    width: 100%;
    min-width: 0;
    border: 1px solid #cddfd4;
    border-radius: 8px;
    background: #f8fbf9;
    padding: 9px;
    padding-inline-end: 2.8rem !important;
    font: inherit;
    font-weight: 400;
}

.password-wrapper>.eye-button {
    position: absolute;
    inset-inline-end: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    padding: 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #64748b;
    cursor: pointer;
}

.password-wrapper>.eye-button:hover {
    color: #0f172a;
    background: #f1f5f9;
}
</style>
