/** Use RMU's own chip once per dialog. Players retain control on later renders. */
export function applyInitialFilter(app, root, filter, applied) {
  if (applied.has(app)) return;
  const selector = `.rmu-pick-filter__chip[data-filter="${filter}"]`;
  if (!root.querySelector(selector)) return;
  applied.add(app);
  requestAnimationFrame(() => {
    if (!root.isConnected) return;
    // RMU may have replaced the chip between render and the next frame.
    const chip = root.querySelector(selector);
    if (chip && !chip.classList.contains("rmu-pick-filter__chip--active")) chip.click();
  });
}

/** Reconcile only the non-selectable headings. Never reorder native RMU rows. */
export function decoratePickerGroups(root, {filter, headingClass, groups, labels}) {
  const list = root.querySelector(".rmu-spec-skill-list");
  if (!list) return;
  const active = root.querySelector(
    `.rmu-pick-filter__chip[data-filter="${filter}"].rmu-pick-filter__chip--active`
  );
  const firstRows = new Map();
  if (active) {
    for (const item of list.querySelectorAll(":scope > .rmu-spec-skill-item[data-uuid]")) {
      const group = groups.get(item.dataset.uuid);
      if (group && !firstRows.has(group)) firstRows.set(group, item);
    }
  }

  // Removing stale headings first also handles filtering within the same group.
  for (const heading of list.querySelectorAll(`:scope > .${headingClass}`)) {
    if (heading.nextElementSibling !== firstRows.get(heading.dataset.group)) heading.remove();
  }
  for (const [group, first] of firstRows) {
    const previous = first.previousElementSibling;
    if (previous?.classList.contains(headingClass) && previous.dataset.group === group) {
      // Avoid retriggering the MutationObserver on every pass.
      if (previous.textContent !== labels[group]) previous.textContent = labels[group];
      continue;
    }
    const heading = list.ownerDocument.createElement("div");
    heading.className = headingClass;
    heading.dataset.group = group;
    heading.textContent = labels[group];
    heading.setAttribute("role", "heading");
    heading.setAttribute("aria-level", "3");
    first.before(heading);
  }
}
