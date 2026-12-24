export async function fetchDocumentBlob(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Không thể tải tệp tài liệu.");
  return response.blob();
}

export async function downloadDocumentFile(post, onToast = null) {
  if (!post?.documentUrl) {
    onToast?.("Tệp tài liệu không khả dụng.");
    return;
  }

  try {
    if (onToast) onToast("Đang chuẩn bị tải tài liệu...");
    const blob = await fetchDocumentBlob(post.documentUrl);
    const blobUrl = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = post.file || "tai-lieu-ctu.docx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);

    if (onToast) onToast("Tải tài liệu thành công!");
  } catch {
    onToast?.("Không thể tải tệp tài liệu.");
  }
}
