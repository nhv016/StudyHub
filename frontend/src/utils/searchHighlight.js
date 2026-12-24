export function foldVietnamese(text) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

export function splitSearchHighlights(text, query) {
  const needle = foldVietnamese(query.trim().slice(0, 120));
  if (!needle) return [{ text, match: false }];

  let folded = "";
  const spans = [];
  for (const segment of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const normalized = foldVietnamese(segment[0]);
    folded += normalized;
    for (let index = 0; index < normalized.length; index += 1) {
      spans.push([segment.index, segment.index + segment[0].length]);
    }
  }

  const parts = [];
  let searchFrom = 0;
  let textFrom = 0;
  for (
    let match = folded.indexOf(needle);
    match !== -1;
    match = folded.indexOf(needle, searchFrom)
  ) {
    const [start] = spans[match];
    const [, end] = spans[match + needle.length - 1];
    if (start > textFrom)
      parts.push({ text: text.slice(textFrom, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    textFrom = end;
    searchFrom = match + needle.length;
    while (searchFrom < spans.length && spans[searchFrom][0] < end)
      searchFrom += 1;
  }
  if (textFrom < text.length || !parts.length)
    parts.push({ text: text.slice(textFrom), match: false });
  return parts;
}
