<script setup>
import { ref } from 'vue'
import Icon from '../../components/Icon.vue/index.js'

defineProps({
    busy: { type: Boolean, default: false },
    error: { type: String, default: '' },
})

const emit = defineEmits(['close', 'submit'])
const authMode = ref('login')

function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    emit('submit', {
        mode: authMode.value,
        credentials: Object.fromEntries(form.entries()),
    })
}
</script>

<template>
    <div class="modal-backdrop" @mousedown.self="emit('close')">
        <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button class="modal-close" aria-label="Đóng" @click="emit('close')">
                <Icon name="close" />
            </button>
            <div class="modal-icon green-icon">
                <Icon name="chat" :size="22" />
            </div>
            <span class="modal-eyebrow">TÀI KHOẢN STUDYHUB</span>
            <h2 id="modal-title">{{ authMode === 'login' ? 'Chào mừng bạn trở lại' : 'Tạo tài khoản sinh viên' }}</h2>
            <p class="modal-intro">
                {{ authMode === 'login' ? 'Đăng nhập để chia sẻ và lưu nội dung học tập.' : 'Tham gia cộng đồng học tập sinh viên CTU.' }}
            </p>

            <form class="post-form" @submit="handleSubmit">
                <label v-if="authMode === 'register'">
                    Họ và tên
                    <input name="name" autocomplete="name" required placeholder="Nguyễn Văn An" />
                </label>
                <label>
                    Email
                    <input name="email" type="email" autocomplete="email" required placeholder="Nhập email" />
                </label>
                <label>
                    Mật khẩu
                    <input name="password" type="password" minlength="8"
                        :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'" required
                        placeholder="Ít nhất 8 ký tự" />
                </label>
                <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
                <button class="primary-button modal-submit" type="submit" :disabled="busy">
                    {{ busy ? 'Đang xử lý...' : authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản' }}
                    <Icon name="arrow" :size="15" />
                </button>
            </form>

            <button class="auth-switch" @click="authMode = authMode === 'login' ? 'register' : 'login'">
                {{ authMode === 'login' ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập' }}
            </button>
        </section>
    </div>
</template>