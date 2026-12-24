<script setup>
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'

const props = defineProps({ text: { type: String, required: true } })

const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image')

// AI thường dùng <br> trong ô bảng. Chỉ chuyển thẻ xuống dòng, các thẻ khác vẫn được hiển thị dưới dạng chữ.
markdown.renderer.rules.text = (tokens, index) => markdown.utils.escapeHtml(tokens[index].content)
    .replace(/&lt;br[ \t]*\/?&gt;/gi, '<br>')

markdown.renderer.rules.table_open = (tokens, index, options, _env, renderer) =>
    `<div class="summary-table-scroll">${renderer.renderToken(tokens, index, options)}`
markdown.renderer.rules.table_close = () => '</table></div>\n'

const formattedSummary = computed(() => markdown.render(props.text))
</script>

<template>
    <div class="ai-summary-body" v-html="formattedSummary"></div>
</template>

<style scoped>
.ai-summary-body {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    color: #1e293b;
    font-size: 14.5px;
    line-height: 1.65;
    overflow-wrap: anywhere;
}

.ai-summary-body :deep(:is(h1, h2, h3, h4, h5, h6)) {
    margin: 1.1em 0 .45em;
    color: #193c33;
    font-size: 1.05em;
    line-height: 1.4;
}

.ai-summary-body :deep(:is(h1, h2)) {
    font-size: 1.2em;
}

.ai-summary-body :deep(:is(p, ul, ol, blockquote, pre, .summary-table-scroll)) {
    margin: .65em 0;
}

.ai-summary-body :deep(:is(ul, ol)) {
    padding-inline-start: 1.5em;
}

.ai-summary-body :deep(ul) {
    list-style: disc;
}

.ai-summary-body :deep(ol) {
    list-style: decimal;
}

.ai-summary-body :deep(li + li) {
    margin-top: .2em;
}

.ai-summary-body :deep(li > :is(ul, ol)) {
    margin: .2em 0;
}

.ai-summary-body> :deep(:first-child) {
    margin-top: 0;
}

.ai-summary-body> :deep(:last-child) {
    margin-bottom: 0;
}

.ai-summary-body :deep(hr) {
    margin: 1em 0;
    border: 0;
    border-top: 1px solid #dbe4ec;
}

.ai-summary-body :deep(blockquote) {
    padding-inline-start: .85em;
    border-inline-start: 3px solid #b8d0c3;
}

.ai-summary-body :deep(a) {
    color: #16614b;
    text-decoration: underline;
}

.ai-summary-body :deep(pre) {
    max-width: 100%;
    overflow-x: auto;
    padding: .6em;
    border-radius: 6px;
    background: #edf2f6;
}

.ai-summary-body :deep(.summary-table-scroll) {
    max-width: 100%;
    overflow-x: auto;
}

.ai-summary-body :deep(table) {
    width: 100%;
    border-collapse: collapse;
    background: #fff;
}

.ai-summary-body :deep(:is(th, td)) {
    padding: 7px 10px;
    border: 1px solid #dce4ec;
    text-align: start;
    vertical-align: top;
}

.ai-summary-body :deep(th) {
    background: #eef5f2;
    color: #193c33;
    font-weight: 650;
}
</style>
