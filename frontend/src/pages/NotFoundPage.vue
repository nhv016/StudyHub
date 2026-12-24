<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
    <main class="not-found">
        <div class="not-found-content">
            <div class="not-found-brand">
                <span class="brand-name">study<span>hub</span></span>
            </div>

            <div class="error-code">404</div>

            <div class="error-icon">🔎</div>

            <h1>Oops! Không tìm thấy trang</h1>

            <p>
                Trang bạn đang tìm kiếm không tồn tại, đã được di chuyển
                hoặc đường dẫn không chính xác.
            </p>

            <div class="error-actions">
                <button class="home-button" @click="router.push('/')">
                    ← Về diễn đàn
                </button>

                <button class="back-button" @click="router.back()">
                    Quay lại
                </button>
            </div>

            <small class="error-footer">
                StudyHub · Không gian học tập và chia sẻ kiến thức
            </small>
        </div>
    </main>
</template>

<style scoped>
.not-found {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: #f5f7ff;
    color: #172033;
    text-align: center;
}

.not-found-content {
    width: 100%;
    max-width: 560px;
}

.not-found-brand {
    margin-bottom: 12px;
}

.brand-name {
    font-size: 28px;
    font-weight: 800;
    letter-spacing: -1px;
}

.brand-name span {
    color: #6366f1;
}

.error-code {
    color: #6366f1;
    font-size: clamp(100px, 25vw, 180px);
    font-weight: 900;
    line-height: 1.1;
    letter-spacing: -8px;
}

.error-icon {
    margin: 8px 0 16px;
    font-size: 36px;
}

.not-found h1 {
    margin: 0 0 12px;
    font-size: clamp(24px, 5vw, 32px);
}

.not-found p {
    max-width: 440px;
    margin: 0 auto;
    color: #64748b;
    line-height: 1.8;
}

.error-actions {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 28px;
}

.error-actions button {
    padding: 12px 20px;
    border: 1px solid #dbe1ef;
    border-radius: 10px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    transition: 0.2s;
}

.home-button {
    color: white;
    background: #6366f1;
    border-color: #6366f1 !important;
}

.home-button:hover {
    background: #4f46e5;
}

.back-button {
    color: #334155;
    background: white;
}

.back-button:hover {
    background: #eef2ff;
}

.error-footer {
    display: block;
    margin-top: 48px;
    color: #94a3b8;
}

@media (max-width: 480px) {
    .error-actions {
        flex-direction: column;
    }

    .error-actions button {
        width: 100%;
    }
}
</style>