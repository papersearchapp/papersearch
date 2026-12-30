import { Sidebar as SidebarRoot, useSidebar } from "@pilot/ui";
import type { ReactNode } from "react";
import { useLayoutEffect, useState } from "react";
import { Resizable } from "react-resizable";
import { m } from "@/paraglide/messages";
import { defaultWidth, maxWidth, minWidth, storageKey } from "./width";

export function ResizableSidebar({ children }: { children: ReactNode }) {
  const { open } = useSidebar();
  const [preferredWidth, setPreferredWidth] = useState<number | null>(null);
  const [maximum, setMaximum] = useState(maxWidth);
  const minimum = Math.min(minWidth, maximum);
  const width = Math.max(
    minimum,
    Math.min(preferredWidth ?? defaultWidth, maximum)
  );

  useLayoutEffect(() => {
    function fitViewport() {
      setMaximum(Math.min(maxWidth, window.innerWidth - 6));
    }

    fitViewport();
    window.addEventListener("resize", fitViewport);

    const saved = Number.parseFloat(
      document.documentElement.style.getPropertyValue("--pilot-sidebar-width")
    );

    setPreferredWidth(Number.isFinite(saved) ? saved : defaultWidth);

    return () => window.removeEventListener("resize", fitViewport);
  }, []);

  function commit(next: number) {
    const value = Math.max(minimum, Math.min(maximum, next));
    setPreferredWidth(value);
    document.documentElement.style.setProperty(
      "--pilot-sidebar-width",
      `${value}px`
    );

    try {
      localStorage.setItem(storageKey, String(value));
    } catch {
      // Resizing still works in memory when storage is disabled.
    }
  }

  return (
    <Resizable
      axis="x"
      handle={
        <hr
          aria-label={m["sidebar.resize"]()}
          aria-orientation="vertical"
          aria-valuemax={maximum}
          aria-valuemin={minimum}
          aria-valuenow={width}
          className="hover:after:bg-sub/50 active:after:bg-sub focus-visible:after:bg-ink absolute inset-y-0 -right-[6px] z-10 flex h-full w-[12px] cursor-col-resize touch-none justify-center border-0 outline-none after:w-[2px] after:transition-colors"
          onDoubleClick={() => commit(defaultWidth)}
          onKeyDown={(event) => {
            const steps: Record<string, number> = {
              ArrowLeft: width - 10,
              ArrowRight: width + 10,
              Home: minimum,
              End: maximum,
              Enter: defaultWidth,
            };
            const next = steps[event.key];

            if (typeof next !== "number") {
              return;
            }

            event.preventDefault();
            commit(next);
          }}
          tabIndex={0}
        />
      }
      height={0}
      maxConstraints={[maximum, 0]}
      minConstraints={[minimum, 0]}
      onResize={(_, { size }) => setPreferredWidth(size.width)}
      onResizeStop={(_, { size }) => commit(size.width)}
      resizeHandles={["e"]}
      width={width}
    >
      <SidebarRoot
        className={`workspace-ui workspace-sidebar bg-surface relative h-dvh max-w-full shrink-0 ${open ? "" : "hidden"}`}
        collapsible="none"
        style={{
          width:
            preferredWidth === null
              ? `min(var(--pilot-sidebar-width, ${defaultWidth}px), 100vw - 6px)`
              : width,
        }}
      >
        {children}
      </SidebarRoot>
    </Resizable>
  );
}
