/** Compare HTML fragments without altering authored text. Use an inert
 * native template first: Foundry saves fragments, not complete HTML pages.
 * Fall back to DOMParser in environments without an HTML document. */
export function equivalentJournalHtml(stored, source) {
  if (stored === source) return true;
  if (typeof stored !== 'string' || typeof source !== 'string') return false;
  const normalizeStyles = root => {
    for (const element of root.querySelectorAll('[style]')) {
      const css = element.style?.cssText;
      if (css) element.setAttribute('style', css);
    }
  };
  const canonicalTemplate = html => {
    const template = document.createElement('template');
    template.innerHTML = html;
    normalizeStyles(template.content);
    return template.innerHTML;
  };
  const canonicalDocument = html => {
    const dom = new DOMParser().parseFromString(
      `<div data-merp-ui-html-compare="1">${html}</div>`, 'text/html'
    );
    const root = dom.querySelector('[data-merp-ui-html-compare]');
    if (!root || root.parentNode !== dom.body || dom.body.childNodes.length !== 1) return undefined;
    normalizeStyles(root);
    return root.innerHTML;
  };
  // Avoid guessing about strings if neither native parser is available.
  // The fragment comparison preserves tags, attributes, and text; real edits
  // must still trigger a write. No whitespace or punctuation stripping.
  if (typeof document !== 'undefined' && document.createElement) {
    try { return canonicalTemplate(stored) === canonicalTemplate(source); }
    catch (_) { /* use the independent parser below */ }
  }
  if (typeof DOMParser !== 'undefined') {
    try {
      const left = canonicalDocument(stored), right = canonicalDocument(source);
      return left !== undefined && right !== undefined && left === right;
    } catch (_) { return false; }
  }
  return false;
}
