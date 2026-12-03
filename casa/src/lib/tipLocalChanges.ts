// Ids of tips changed on this device recently, so we don't notify ourselves.
const recent = new Map<string, number>();
export function markLocalTipChange(id: string) {
  recent.set(id, Date.now());
}
export function isLocalTipChange(id: string) {
  const t = recent.get(id);
  return !!t && Date.now() - t < 15000;
}
