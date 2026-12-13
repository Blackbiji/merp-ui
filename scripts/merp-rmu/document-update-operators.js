/** Foundry V14 data operators; retain the V13 update syntax as a fallback.
 * Only add deletion operations for explicitly selected fields. Never replace
 * the entire flags object or serialize an operator through plain JSON.
 */
export function addForcedFieldDeletion(patch, path) {
  const ForcedDeletion = globalThis.foundry?.data?.operators?.ForcedDeletion;
  if (typeof ForcedDeletion === "function") {
    patch[path] = new ForcedDeletion();
  } else {
    const dot = path.lastIndexOf(".");
    const prefix = dot === -1 ? "" : path.slice(0, dot + 1);
    patch[`${prefix}-=${path.slice(dot + 1)}`] = null;
  }
  return patch;
}
