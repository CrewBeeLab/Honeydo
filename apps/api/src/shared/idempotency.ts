const seenKeys = new Set<string>();

export function claimIdempotencyKey(key: string | undefined): boolean {
  if (!key) {
    return true;
  }
  if (seenKeys.has(key)) {
    return false;
  }
  seenKeys.add(key);
  return true;
}
