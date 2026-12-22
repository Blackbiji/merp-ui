/**
 * Display-only treatment of the structured MERP Herbs & Substances notes.
 * Keep the canonical HTML and the actual embedded Item intact. RMU flattens
 * notes into a short inventory preview, including their first section heading.
 */
const SECTION_TITLES = [
  "Description botanique", "Habitat et recherche", "Caractéristiques sensorielles", "Propriétés et usages",
  "Botanical description", "Habitat and gathering", "Sensory characteristics", "Properties and uses"
];
const compact = value => String(value ?? "").normalize("NFC").replace(/\s+/gu, " ").trim();
const fold = value => compact(value).toLocaleLowerCase();
const withoutSpaces = value => fold(value).replace(/\s+/gu, "");
const sections = new Set(SECTION_TITLES.map(fold));
const introductory = new Set([SECTION_TITLES[0], SECTION_TITLES[4]].map(fold));
const openings = [...introductory].map(withoutSpaces);
const uses = new Set([SECTION_TITLES[3], SECTION_TITLES[7]].map(fold));
const HEADING = "h1,h2,h3,h4,h5,h6";
const RICH_CONTENT = [
  ".editor", ".editor-content", ".rmu-prose-editor", ".rmu-prose-content", ".rmu-prose",
  ".ProseMirror", ".prosemirror", ".tiptap",
  "[contenteditable]", "textarea", "input", "select", "script", "style", "button"
].join(",");
const MUTABLE_EDITOR = "[contenteditable],.ProseMirror,.prosemirror,.tiptap";

export function isHerbSectionHeading(value) {
  return sections.has(fold(value));
}

/** Read the actual Item's current language and effects, including GM edits. */
export function readHerbPresentation(notes, doc = globalThis.document) {
  if (!notes || !doc?.createElement) return null;
  const template = doc.createElement("template");
  template.innerHTML = String(notes);
  const fragments = template.content;
  const headings = [...fragments.querySelectorAll(HEADING)];
  const first = headings[0];
  const properties = headings.find(heading => uses.has(fold(heading.textContent)));
  if (!first || !introductory.has(fold(first.textContent)) || !properties) return null;
  const body = [];
  for (let block = properties.nextElementSibling; block; block = block.nextElementSibling) {
    if (block.matches(HEADING)) break;
    const value = compact(block.textContent);
    if (value) body.push(value);
  }
  if (!body.length) return null;
  const opening = withoutSpaces(first.textContent);
  const flattened = withoutSpaces(fragments.textContent);
  // Only process the familiar structured notes, never an arbitrary herb.
  if (!flattened.startsWith(opening)) return null;
  return { opening, flattened, summary: body[0] };
}

/** Respect RMU's existing preview length where it has already truncated notes. */
export function herbPreviewText(summary, nativeText) {
  const clean = compact(summary);
  if (!clean) return null;
  const original = compact(nativeText);
  const limit = /(?:…|\.{3})$/u.test(original)
    ? Math.max(12, Math.min(110, original.replace(/(?:…|\.{3})$/u, "").trimEnd().length))
    : 110;
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return cut.slice(0, lastSpace > limit * .6 ? lastSpace : limit).trimEnd() + "…";
}

function matchesPreview(nativeText, record) {
  const visible = withoutSpaces(compact(nativeText).replace(/(?:…|\.{3})$/u, ""));
  return visible.startsWith(record.opening) &&
    visible.length >= record.opening.length + 3 &&
    record.flattened.startsWith(visible);
}

/** For rows without a document ID, never guess between differing herb effects. */
export function summaryForNativePreview(nativeText, records) {
  if (!nativeText || !records?.length) return null;
  const matches = records.filter(record => matchesPreview(nativeText, record));
  if (!matches.length || new Set(matches.map(record => record.summary)).size !== 1) return null;
  return herbPreviewText(matches[0].summary, nativeText);
}

function itemId(element) {
  return element?.getAttribute?.("data-item-id") ??
    element?.getAttribute?.("data-document-id") ??
    element?.getAttribute?.("data-entry-id") ??
    element?.getAttribute?.("data-id") ?? null;
}

function containingItem(element, root, byId) {
  for (let candidate = element; candidate && candidate !== root; candidate = candidate.parentElement) {
    const id = itemId(candidate);
    if (id && byId.has(id)) return byId.get(id);
    // Some RMU inventory rows put the ID on a control rather than the row.
    if (candidate.matches?.("tr,li,[class*='inventory-row'],[class*='equipment-row']")) {
      const rowItems = new Set([...candidate.querySelectorAll("[data-item-id],[data-document-id],[data-entry-id],[data-id]")]
        .map(itemId).filter(id => byId.has(id)));
      if (rowItems.size === 1) return byId.get([...rowItems][0]);
      if (rowItems.size > 1) return null;
    }
  }
  return null;
}

export function polishHerbSheet(root) {
  root.classList.add("merp-ui-herb-sheet");
  // The scoped CSS also styles active rich-text editors without touching their
  // document model. The extra class covers RMU read-only heading containers.
  for (const heading of root.querySelectorAll(HEADING)) {
    if (heading.closest(MUTABLE_EDITOR)) continue;
    if (isHerbSectionHeading(heading.textContent)) heading.classList.add("merp-ui-herb-section-heading");
  }
}

export function polishHerbInventory(actor, root) {
  const items = [...(actor?.items?.contents ?? actor?.items ?? [])];
  const byId = new Map(items.map(item => [item.id ?? item._id, item]));
  const records = new Map();
  const doc = root.ownerDocument ?? globalThis.document;
  for (const item of items) {
    if (item.type !== "herb") continue;
    const record = readHerbPresentation(item.system?.notes, doc);
    if (record) records.set(item, record);
  }
  if (!records.size) return 0;
  // Do not touch editors, Item data, row controls, or the native full-notes
  // tooltip. Target the plain text only, and match the actual herb's notes.
  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let count = 0;
  for (const node of nodes) {
    const parent = node.parentElement;
    if (!parent || parent.closest(RICH_CONTENT + "," + HEADING)) continue;
    const nativeText = node.nodeValue;
    const visible = withoutSpaces(nativeText);
    if (!openings.some(title => visible.startsWith(title))) continue;
    const item = containingItem(parent, root, byId);
    const candidates = item ? (records.has(item) ? [records.get(item)] : []) : [...records.values()];
    const replacement = summaryForNativePreview(nativeText, candidates);
    if (!replacement || replacement === compact(nativeText)) continue;
    node.nodeValue = replacement;
    count++;
  }
  return count;
}

export function enhanceMerpHerbPresentation(app, html, getApplicationRoots) {
  const document = app?.document ?? app?.actor ?? app?.item ?? app?.object;
  const name = document?.documentName ?? document?.constructor?.documentName;
  if (!(name === "Actor" || (name === "Item" && document?.type === "herb"))) return;
  const roots = getApplicationRoots(app, html);
  const root = roots.find(element => element.matches?.(".application, .window-app")) ?? roots[0];
  if (!root) return;
  if (name === "Actor") polishHerbInventory(document, root);
  else polishHerbSheet(root);
}
