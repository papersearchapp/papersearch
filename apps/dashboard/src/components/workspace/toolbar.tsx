import { SidebarTrigger } from "@papersearch/ui";
import { IconSearch as Search } from "@tabler/icons-react";
import type { ComponentProps } from "react";
import { ViewOptions } from "../../library/collection";
import { m } from "../../paraglide/messages";

export function WorkspaceToolbar({
  title,
  controls,
}: {
  title?: string;
  controls?: ComponentProps<typeof ViewOptions> & {
    query: string;
    search: (query: string) => void;
  };
}) {
  return (
    <header>
      <SidebarTrigger
        aria-label={m["navigation.toggleSidebar"]()}
        className="md:aria-expanded:hidden"
      />
      <h1>{title ?? m["library.nothing"]()}</h1>
      {controls && (
        <>
          <ViewOptions {...controls} />
          <div className="search-box">
            <Search />
            <input
              aria-label={m["library.search"]()}
              className="w-full outline-none"
              maxLength={200}
              onChange={(e) => {
                controls.search(e.target.value);
              }}
              placeholder={m["library.searchHint"]()}
              value={controls.query}
            />
          </div>
        </>
      )}
    </header>
  );
}
