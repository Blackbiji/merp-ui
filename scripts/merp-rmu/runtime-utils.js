/** Small shared runtime helpers. No hooks, writes or top-level Foundry access. */
export function readableText(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function htmlRoot(html) {
  if (html instanceof HTMLElement) return html;
  if (html?.[0] instanceof HTMLElement) return html[0];
  if (html?.element instanceof HTMLElement) return html.element;
  return null;
}

export function actorCultureName(actor) {
  return [...(actor?.items ?? [])].find((item) => item.type === "culture")?.name ?? "";
}
