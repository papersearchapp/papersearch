import { Sidebar } from "@papersearch/ui";
import type { ReactNode } from "react";
import { Resizable } from "react-resizable";
import { m } from "../paraglide/messages";

const minimum = 220;
const maximum = 380;
const initial = 254;
const storageKey = "papersearch.sidebarWidth";

export function readSidebarWidth() {
  try {
    const width = Number(localStorage.getItem(storageKey));
    if (width >= minimum && width <= maximum) {
      return width;
    }
  } catch {
    // Storage is optional in private browsing.
  }
  return initial;
}

export function ResizableSidebar({
  children,
  width,
  setWidth,
}: {
  children: ReactNode;
  width: number;
  setWidth: (width: number) => void;
}) {
  function commit(next: number) {
    const size = Math.min(maximum, Math.max(minimum, next));
    setWidth(size);
    try {
      localStorage.setItem(storageKey, String(size));
    } catch {
      // Keep the in-memory width when storage is disabled.
    }
  }
  return (
    <Sidebar
      closeLabel={m["common.close"]()}
      label={m["workspace.workspace"]()}
    >
      <Resizable
        axis="x"
        handle={
          <button
            aria-label={m["navigation.resizeSidebar"]()}
            className="sidebar-resize"
            onClick={(event) => {
              if (event.detail === 0) {
                commit(initial);
              }
            }}
            onDoubleClick={() => commit(initial)}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                commit(width + (event.key === "ArrowLeft" ? -10 : 10));
              }
            }}
            title={m["navigation.resizeSidebar"]()}
            type="button"
          />
        }
        height={0}
        maxConstraints={[maximum, 0]}
        minConstraints={[minimum, 0]}
        onResize={(_, data) => setWidth(data.size.width)}
        onResizeStop={(_, data) => commit(data.size.width)}
        resizeHandles={["e"]}
        width={width}
      >
        <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
      </Resizable>
    </Sidebar>
  );
}
