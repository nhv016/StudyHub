const imageTypes = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
];

export function emojiInsertion(text, emoji, field) {
  const start = field?.selectionStart ?? text.length;
  const end = field?.selectionEnd ?? text.length;
  return {
    value: text.slice(0, start) + emoji + text.slice(end),
    caret: start + emoji.length,
  };
}

async function sameImage(left, right) {
  if (left === right) return true;
  if (left.size !== right.size) return false;
  const [a, b] = await Promise.all([left.arrayBuffer(), right.arrayBuffer()]);
  const bytes = new Uint8Array(b);
  return new Uint8Array(a).every((byte, index) => byte === bytes[index]);
}

export async function prepareComposerImages(files, existing, limit) {
  if (files.some((file) => !imageTypes.includes(file.type)))
    return { files: [], message: "Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc GIF." };
  if (files.some((file) => file.size > 10 * 1024 * 1024))
    return { files: [], message: "Mỗi ảnh tối đa 10 MB." };

  const accepted = [];
  let message = "";
  for (const file of files) {
    let duplicate = false;
    for (const other of [...existing, ...accepted]) {
      if (await sameImage(file, other)) {
        duplicate = true;
        break;
      }
    }
    if (duplicate) message = "Ảnh trùng lặp. Ảnh này đã được chọn.";
    else accepted.push(file);
  }
  if (existing.length + accepted.length > limit)
    return { files: [], message: `Chỉ được đính kèm tối đa ${limit} ảnh.` };
  return { files: accepted, message };
}
