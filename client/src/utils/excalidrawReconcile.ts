import { ExcalidrawElement } from "@excalidraw/excalidraw/types/element/types";

/**
 * Merge two Excalidraw element lists by id.
 * Higher version wins; on a tie, higher versionNonce wins.
 * Elements only present on one side are kept (so concurrent strokes survive).
 */
export function reconcileExcalidrawElements(
  localElements: readonly ExcalidrawElement[],
  remoteElements: readonly ExcalidrawElement[]
): ExcalidrawElement[] {
  const localMap = new Map(localElements.map((el) => [el.id, el]));
  const merged: ExcalidrawElement[] = [];
  const seen = new Set<string>();

  for (const remote of remoteElements) {
    if (!remote?.id) continue;
    seen.add(remote.id);
    const local = localMap.get(remote.id);
    if (
      local &&
      (local.version > remote.version ||
        (local.version === remote.version &&
          local.versionNonce > remote.versionNonce))
    ) {
      merged.push(local);
    } else {
      merged.push(remote);
    }
  }

  for (const local of localElements) {
    if (!local?.id || seen.has(local.id)) continue;
    merged.push(local);
  }

  return merged;
}
