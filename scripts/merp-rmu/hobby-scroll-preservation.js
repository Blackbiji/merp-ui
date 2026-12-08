/**
 * Preserve the Hobby panel's scroll context across RMU sheet rerenders.
 * The outer sheet and the Hobby list can scroll independently.
 * No document data or native RMU scroll settings are modified.
 */
function scrollNodes(slot, root) {
  const nodes = [];
  if (!slot || !root?.contains(slot)) return nodes;
  const list = slot.querySelector(".merp-whitford-hobbies__list");
  if (list) nodes.push({ key: "list", node: list });
  for (let node = slot, depth = 0; node && root.contains(node); node = node.parentElement, depth++) {
    nodes.push({ key: depth, node });
    if (node === root) break;
  }
  return nodes;
}

export function captureHobbyScroll(slot, root, styleOf = getComputedStyle) {
  return scrollNodes(slot, root).filter(({node}) =>
    node.clientHeight > 0 && node.scrollHeight > node.clientHeight + 1 &&
    (node.scrollTop > 0 || /auto|scroll|overlay/.test(styleOf(node).overflowY))
  ).map(({key, node}) => ({key, top: node.scrollTop, tag: node.tagName}));
}

export function restoreHobbyScroll(slot, root, snapshot) {
  const current = new Map(scrollNodes(slot, root).map(({key, node}) => [key, node]));
  // Restore outer ancestors first, then the independent inner list.
  for (const {key, top, tag} of [...snapshot].reverse()) {
    const node = current.get(key);
    if (!node || node.tagName !== tag || !node.clientHeight) continue;
    const target = Math.max(0, Math.min(top, node.scrollHeight - node.clientHeight));
    if (Math.abs(node.scrollTop - target) > 1) node.scrollTop = target;
  }
}
