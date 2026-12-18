import type { ReactElement } from "react";
import { useEffect, useRef, useState } from "react";

export function DocumentGrid({
  children,
  list,
}: {
  children: ReactElement[];
  list: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);
  useEffect(() => {
    const element = container.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setColumns(width < 440 ? 1 : width < 830 ? 2 : 3);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={list ? "group" : "group masonry"}
      data-list={list}
      ref={container}
    >
      {list
        ? children
        : ["left", "middle", "right"].slice(0, columns).map((key, index) => (
            <div className="flex min-w-0 flex-col gap-[18px]" key={key}>
              {children.filter((_, position) => position % columns === index)}
            </div>
          ))}
    </div>
  );
}
