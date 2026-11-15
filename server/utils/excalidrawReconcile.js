/**
 * Merge two Excalidraw element lists by id.
 * Higher version wins; on a tie, higher versionNonce wins.
 * Elements only present on one side are kept (so concurrent strokes survive).
 */
const reconcileExcalidrawElements = (localElements, remoteElements) => {
  const localList = Array.isArray(localElements) ? localElements : [];
  const remoteList = Array.isArray(remoteElements) ? remoteElements : [];
  const localMap = new Map(localList.map((el) => [el.id, el]));
  const merged = [];
  const seen = new Set();

  for (const remote of remoteList) {
    if (!remote?.id) continue;
    seen.add(remote.id);
    const local = localMap.get(remote.id);
    if (
      local &&
      (Number(local.version) > Number(remote.version) ||
        (Number(local.version) === Number(remote.version) &&
          Number(local.versionNonce) > Number(remote.versionNonce)))
    ) {
      merged.push(local);
    } else {
      merged.push(remote);
    }
  }

  for (const local of localList) {
    if (!local?.id || seen.has(local.id)) continue;
    merged.push(local);
  }

  return merged;
};

module.exports = {
  reconcileExcalidrawElements,
};
