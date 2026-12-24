import { nextTick } from "vue";

export async function focusAdminRow(rowId) {
  await nextTick();
  const row = document.getElementById(rowId);
  row?.scrollIntoView({ block: "center", inline: "nearest" });
  row?.querySelector('input[type="checkbox"]')?.focus({ preventScroll: true });
}
