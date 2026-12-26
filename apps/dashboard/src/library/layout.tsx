import {
  Button,
  SidebarGroup,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useSidebar,
} from "@papersearch/ui";
import {
  IconCalendar as CalendarDays,
  IconLoader2 as Clock3,
  IconFiles as Files,
  IconCloudUpload,
  IconX,
  IconSparkles as MessageCircle,
  IconSearch as Search,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  useLocation,
  useMatches,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { uploadFile } from "../lib/documents/transport";
import { message } from "../lib/result";
import { m } from "../paraglide/messages";
import { ViewOptions } from "./collection";
import { LibraryContext } from "./context";
import { folders } from "./examples";
import { Folders } from "./folders";
import { Inspector } from "./inspector";
import { documents } from "./queries";

const targets = {
  documents: "/",
  deadlines: "/deadlines",
  processing: "/processing",
  chat: "/chat",
  demoUpload: "/upload",
} as const;

type Section = keyof typeof targets | "folders";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    section?: Section;
  }
}

export function Library({
  spaceName,
  spaceId,
  children,
}: {
  spaceName: string;
  spaceId: string;
  children: (navigation: ReactNode, upload: ReactNode) => ReactNode;
}) {
  const [dragging, drag] = useState(false);
  const { setOpenMobile } = useSidebar();
  useEffect(() => {
    function enter(e: DragEvent) {
      if (e.dataTransfer?.types.includes("Files")) {
        drag(true);
      }
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) {
        drag(false);
      }
    }
    function end() {
      drag(false);
    }
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", end);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", end);
    };
  }, []);
  const navigate = useNavigate();
  const section = useMatches({
    select: (matches) => matches.at(-1)?.staticData.section ?? "documents",
  });
  const { folder, topic } = useParams({ strict: false });
  const branch = folders[Number(folder)];
  const title =
    section === "folders"
      ? topic === undefined
        ? branch?.title()
        : branch?.topics[Number(topic)]?.title()
      : m[`navigation.${section}`]();
  const demo = section === "folders" || section === "demoUpload";
  const [uploads, setUploads] = useState<{ id: string; file: File }[]>([]);
  const [bookmarks, save] = useState<string[]>([]);
  function previewFiles(files: FileList | null) {
    if (!files?.length) {
      return;
    }
    const incoming = Array.from(files, (file) => ({
      id: crypto.randomUUID(),
      file,
    }));
    setUploads((previous) => [...incoming, ...previous]);
    setOpenMobile(false);
    navigate({ to: "/upload" });
  }
  const [list, view] = useState(false);
  const [old, sort] = useState(false);
  const [selected, select] = useState("");
  const [query, search] = useState("");

  const pathname = useLocation({ select: (location) => location.pathname });
  const [previousPath, setPath] = useState(pathname);
  if (previousPath !== pathname) {
    setPath(pathname);
    search("");
    select("");
  }
  const [error, alert] = useState("");
  const [transfer, updateTransfer] = useState<{
    name: string;
    index: number;
    count: number;
    fraction?: number;
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const {
    data: rows = [],
    refetch,
    isError,
  } = useQuery(documents(spaceId, demo ? "" : query));

  const current = rows.find((d) => d.id === selected);

  const upload = useMutation({
    onMutate: () => {
      setOpenMobile(false);
      alert("");
      navigate({ to: "/" });
      search("");
    },
    mutationFn: async (files: File[]) => {
      for (const [index, file] of files.entries()) {
        const currentFile = {
          name: file.name,
          index: index + 1,
          count: files.length,
        };
        updateTransfer(currentFile);
        try {
          await uploadFile(spaceId, file, (fraction) =>
            updateTransfer({ ...currentFile, fraction })
          );
          void client.invalidateQueries({ queryKey: ["documents", spaceId] });
        } catch (cause) {
          alert(`${file.name} · ${message(cause)}`);
        }
      }
    },
    onSettled: () => {
      updateTransfer(null);
      if (input.current) {
        input.current.value = "";
      }
      upload.reset();
    },
  });

  function addFiles(files: FileList | null) {
    if (files?.length && !upload.isPending) {
      upload.mutate(Array.from(files));
    }
  }

  function link(s: keyof typeof targets, icon: ReactNode, count?: number) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          className="nav-link"
          isActive={section === s}
          render={
            <Link
              activeOptions={{ exact: true }}
              onClick={() => {
                setOpenMobile(false);
                select("");
                search("");
              }}
              to={targets[s]}
            >
              {icon}
              {s === "documents" ? m["library.all"]() : m[`navigation.${s}`]()}
            </Link>
          }
        />
        {count !== undefined && (
          <SidebarMenuBadge className="top-[5px]! rounded-md bg-neutral-500/15 px-1.5 text-[11px]">
            {count}
          </SidebarMenuBadge>
        )}
      </SidebarMenuItem>
    );
  }

  return (
    <>
      {children(
        <LibraryNavigation>
          <SidebarGroup className="p-0">
            <SidebarMenu className="gap-[2px]">
              {link("chat", <MessageCircle />)}
              {link("documents", <Files />)}
              {link("demoUpload", <IconCloudUpload />)}
              {link(
                "processing",
                <Clock3 />,
                rows.filter((d) => d.status !== "ready").length
              )}
              {link("deadlines", <CalendarDays />)}
            </SidebarMenu>
          </SidebarGroup>
          <Folders close={() => setOpenMobile(false)} />
        </LibraryNavigation>,
        <button
          className={dragging ? "upload-zone expanded" : "upload-zone"}
          disabled={upload.isPending}
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            drag(false);
            addFiles(e.dataTransfer.files);
          }}
          type="button"
        >
          <span>
            <IconCloudUpload />
            {dragging ? m["upload.dropHere"]() : m["upload.uploadFiles"]()}
          </span>
          <small>
            {dragging ? m["upload.releaseHint"]() : m["upload.browseHint"]()}
          </small>
        </button>
      )}
      <div className="grid min-w-0 flex-1 grid-cols-1 max-md:grid-rows-[minmax(0,1fr)_auto] md:has-[aside]:grid-cols-[minmax(0,1fr)_clamp(245px,22vw,380px)]">
        <SidebarInset
          className="library min-h-0 min-w-0"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (demo) {
              previewFiles(e.dataTransfer.files);
            } else {
              addFiles(e.dataTransfer.files);
            }
          }}
        >
          <header>
            <SidebarTrigger
              aria-label={m["navigation.toggleSidebar"]()}
              className="md:aria-expanded:hidden"
            />
            <h1>{title ?? m["library.nothing"]()}</h1>
            {section !== "chat" && section !== "demoUpload" && (
              <>
                <ViewOptions list={list} old={old} sort={sort} view={view} />
                <div className="search-box">
                  <Search />
                  <input
                    aria-label={m["library.search"]()}
                    className="w-full outline-none"
                    maxLength={200}
                    onChange={(e) => {
                      search(e.target.value);
                    }}
                    placeholder={m["library.searchHint"]()}
                    value={query}
                  />
                </div>
              </>
            )}
          </header>
          <input
            accept=".pdf,.txt,.png,.jpg,.jpeg,.tif,.tiff,.webp"
            hidden
            multiple
            onChange={(e) => addFiles(e.target.files)}
            ref={input}
            type="file"
          />
          {transfer && (
            <div className="border-line bg-bg [&_span]:text-sub mx-6 mt-[18px] flex-none rounded-xl border px-4 py-[13px] text-[13px] [&_span]:whitespace-nowrap [&_span]:tabular-nums [&>div]:flex [&>div]:justify-between [&>div]:gap-3">
              <div>
                <b className="block truncate">{transfer.name}</b>
                <span>
                  {transfer.count > 1 &&
                    `${transfer.index}/${transfer.count} · `}
                  {transfer.fraction === 1
                    ? m["processing.saving"]()
                    : m["processing.uploading"]()}{" "}
                  {transfer.fraction !== undefined &&
                    transfer.fraction < 1 &&
                    `${Math.floor(transfer.fraction * 100)}%`}
                </span>
              </div>
              <progress
                aria-label={transfer.name}
                max={1}
                value={transfer.fraction}
              />
            </div>
          )}
          {(error || isError) && (
            <button
              className="bg-error-bg text-error-text rounded-lg p-3"
              onClick={() => {
                setOpenMobile(false);
                alert("");
                if (isError) {
                  void refetch();
                }
              }}
              type="button"
            >
              {error || m["errors.failure"]()} ×
            </button>
          )}
          <LibraryContext.Provider
            value={{
              spaceName,
              previewFiles,
              uploads,
              bookmarks,
              save,
              list,
              old,
              rows,
              spaceId,
              busy: upload.isPending,
              input,
              query,
              selected,
              select,
              alert,
            }}
          >
            <Outlet />
          </LibraryContext.Provider>
        </SidebarInset>
        {current && (
          <aside className="border-line bg-surface flex min-w-0 flex-col overflow-auto border-l max-md:max-h-[48dvh] max-md:border-t [&_details_p]:my-3 [&_section]:p-[23px] [&_section]:wrap-anywhere [&_section>*]:mb-[15px] [&_summary]:font-[550]">
            <header className="bg-surface sticky top-0 z-10 pr-3">
              <DetailsTitle key={current.name} name={current.name} />
              <Button
                aria-label={m["document.closeDetails"]()}
                className="shrink-0"
                onClick={() => select("")}
                size="icon"
                title={m["document.closeDetails"]()}
              >
                <IconX />
              </Button>
            </header>
            <Inspector
              key={current.id + current.status}
              paper={current}
              rows={rows}
              select={select}
              spaceId={spaceId}
            />
          </aside>
        )}
      </div>
    </>
  );
}

function LibraryNavigation({ children }: { children: ReactNode }) {
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav?.firstElementChild) {
      return;
    }
    const updateFade = () => {
      const remaining = nav.scrollHeight - nav.clientHeight - nav.scrollTop;
      nav.style.setProperty(
        "--fade",
        String(Math.min(1, Math.max(0, remaining / 32)))
      );
    };
    const observer = new ResizeObserver(updateFade);
    observer.observe(nav);
    observer.observe(nav.firstElementChild);
    nav.addEventListener("scroll", updateFade, { passive: true });
    return () => {
      observer.disconnect();
      nav.removeEventListener("scroll", updateFade);
    };
  }, []);
  return (
    <nav
      aria-label={m["navigation.library"]()}
      className="library-nav"
      ref={navRef}
    >
      <div className="nav-content">{children}</div>
    </nav>
  );
}

function DetailsTitle({ name }: { name: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const element = heading.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setOverflow(element.scrollWidth > element.clientWidth)
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <h2
      className="min-w-0 overflow-hidden text-sm font-medium whitespace-nowrap"
      ref={heading}
    >
      {overflow ? (
        <Tooltip>
          <TooltipTrigger className="block w-full cursor-default [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)] text-left">
            {name}
          </TooltipTrigger>
          <TooltipContent
            align="end"
            className="max-w-[min(22rem,90vw)] wrap-anywhere"
            side="bottom"
          >
            {name}
          </TooltipContent>
        </Tooltip>
      ) : (
        name
      )}
    </h2>
  );
}
