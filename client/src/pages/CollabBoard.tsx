import { useCallback, useEffect, useRef, useState } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import { ExcalidrawElement } from "@excalidraw/excalidraw/types/element/types";
import {
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types/types";
import { debounce } from "lodash";
import { Spinner } from "@nextui-org/react";
import { useAppSelector } from "../redux/hooks";
import { getExcalidraws } from "../api/urls";
import { socket } from "../configs/SocketProvider";
import apiClient from "../api/apiClient";
import { reconcileExcalidrawElements } from "../utils/excalidrawReconcile";

type BoardScene = {
  elements: readonly ExcalidrawElement[];
  files?: BinaryFiles;
};

function CollabBoard() {
  const project = useAppSelector((state) => state.projects.currentProject);
  const projectId = project?._id;

  // Live canvas API — keep in a ref, not Redux (it is not serializable state)
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  // True while we apply a remote scene so onChange does not re-broadcast it
  const applyingRemoteRef = useRef(false);
  // Track file-map fingerprint so we only ship files when they change
  const lastFileIdsRef = useRef("");

  const [initialData, setInitialData] = useState<BoardScene | null>(null);
  const [loading, setLoading] = useState(true);

  // Debounced broadcast (~100ms) — onChange fires very often while dragging
  const broadcastDebounced = useRef(
    debounce((payload: BoardScene & { projectId: string }) => {
      socket.emit("send-data", payload);
    }, 100)
  ).current;

  // Debounced persist (~1s) — empty boards are saved too (clears stick)
  const saveDebounced = useRef(
    debounce((payload: BoardScene & { projectId: string }) => {
      socket.emit("save-draw", payload);
    }, 1000)
  ).current;

  // Join whiteboard room + cancel pending debounces on leave
  useEffect(() => {
    if (!projectId) return;
    socket.emit("join-room", projectId);
    return () => {
      broadcastDebounced.cancel();
      saveDebounced.cancel();
    };
  }, [projectId, broadcastDebounced, saveDebounced]);

  // Fetch saved scene BEFORE mounting Excalidraw so initialData works
  useEffect(() => {
    if (!projectId) return;

    let cancelled = false;
    setLoading(true);
    setInitialData(null);

    apiClient
      .get(getExcalidraws(projectId))
      .then((res) => {
        if (cancelled) return;
        const data = res?.data;
        const elements = Array.isArray(data?.elements) ? data.elements : [];
        const files =
          data?.files && typeof data.files === "object" ? data.files : {};
        setInitialData({ elements, files });
        lastFileIdsRef.current = Object.keys(files).sort().join(",");
      })
      .catch((error) => {
        console.error("Error fetching whiteboard:", error);
        if (!cancelled) {
          setInitialData({ elements: [], files: {} });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Apply a remote scene: reconcile, skip undo stack, do not re-emit
  const applyRemoteScene = useCallback((scene: BoardScene) => {
    const api = apiRef.current;
    if (!api || !Array.isArray(scene.elements)) return;

    applyingRemoteRef.current = true;
    try {
      const local = api.getSceneElementsIncludingDeleted();
      const merged = reconcileExcalidrawElements(local, scene.elements);
      // commitToHistory: false → remote edits do not pollute local undo
      api.updateScene({ elements: merged, commitToHistory: false });

      if (scene.files && typeof scene.files === "object") {
        const fileList = Object.values(scene.files).filter(Boolean);
        if (fileList.length > 0) {
          api.addFiles(fileList);
          lastFileIdsRef.current = Object.keys(api.getFiles() || {})
            .sort()
            .join(",");
        }
      }
    } finally {
      // onChange may run sync; clear on next microtask so that pulse is ignored
      queueMicrotask(() => {
        applyingRemoteRef.current = false;
      });
    }
  }, []);

  useEffect(() => {
    const handleReceiveData = (scene: BoardScene & { projectId?: string }) => {
      // Ignore updates for another project if the payload includes projectId
      if (scene?.projectId && projectId && scene.projectId !== projectId) {
        return;
      }
      applyRemoteScene(scene);
    };

    socket.on("receive-data", handleReceiveData);
    return () => {
      socket.off("receive-data", handleReceiveData);
    };
  }, [applyRemoteScene, projectId]);

  const handleDataChange = (
    elements: readonly ExcalidrawElement[],
    _appState: unknown,
    files: BinaryFiles
  ) => {
    // Skip echoes caused by our own applyRemoteScene / initial load
    if (applyingRemoteRef.current) return;
    if (!projectId || !apiRef.current) return;

    const fileIds = Object.keys(files || {}).sort().join(",");
    const filesChanged = fileIds !== lastFileIdsRef.current;
    if (filesChanged) {
      lastFileIdsRef.current = fileIds;
    }

    const payload = {
      projectId,
      elements,
      // Always persist files; only broadcast them when the map changed
      files: files || {},
    };

    broadcastDebounced({
      projectId,
      elements,
      ...(filesChanged ? { files: files || {} } : {}),
    });
    saveDebounced(payload);
  };

  return (
    <div className="flex items-center justify-center h-[90vh] transition-all duration-200 ease-out">
      <div style={{ height: "88%", width: "100%" }}>
        {loading || !initialData ? (
          <div className="flex h-full items-center justify-center">
            <Spinner size="lg" color="warning" />
          </div>
        ) : (
          <Excalidraw
            initialData={{
              elements: initialData.elements as ExcalidrawElement[],
              files: initialData.files || {},
              scrollToContent: true,
            }}
            excalidrawAPI={(api: ExcalidrawImperativeAPI) => {
              apiRef.current = api;
            }}
            onChange={handleDataChange}
          />
        )}
      </div>
    </div>
  );
}

export default CollabBoard;
