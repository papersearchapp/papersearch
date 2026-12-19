import {
  DocumentGrid,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@papersearch/ui";
import {
  IconBookmark as Bookmark,
  IconFiles as Files,
  IconCalendar,
  IconChevronDown,
  IconCloudUpload,
  IconHash,
  IconLayoutSidebar,
  IconLoader2,
  IconPhoto,
  IconSparkles,
  IconMountain as Mountain,
  IconSearch as Search,
} from "@tabler/icons-react";
import {
  ArrowDown,
  ArrowUp,
  LayoutGrid,
  List,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import alps from "../../../../dashboard/public/examples/0.jpg?url";
import forest from "../../../../dashboard/public/examples/1.jpg?url";
import sky from "../../../../dashboard/public/examples/4.jpg?url";
import wave from "../../../../dashboard/public/examples/wave.svg?url";
import { m } from "../../paraglide/messages";
import type { Locale } from "../../paraglide/runtime";
import type { Paper } from "./samples";
import { samples } from "./samples";

export function DashboardPreview({ language }: { language: Locale }) {
  const o = { locale: language };
  const { folders, papers: examples } = samples(language);
  const [query, search] = useState("");
  const [filter, choose] = useState("all");
  const [saved, setSaved] = useState([wave, forest]);
  const [selected, select] = useState<string>();
  const [list, setList] = useState(false);
  const [collapsed, collapse] = useState(false);
  const [mobile, showMenu] = useState(false);
  const [expanded, expand] = useState("");
  const [old, reverse] = useState(false);
  const [uploads, add] = useState<Paper[]>([]);
  const [invalid, warn] = useState(false);
  const urls = useRef(new Set<string>());
  const picker = useRef<HTMLInputElement>(null);
  const sidebarId = useId();
  const stage = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const term = m.preview_term({}, o);
  const uploading = playing && step === 1;
  const classifying = playing && step === 2;
  const searching = playing && step >= 4;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const stop = () => setPlaying(false);
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.intersectionRatio >= 0.35);
      },
      { threshold: 0.35 }
    );
    if (stage.current) {
      observer.observe(stage.current);
    }
    motion.addEventListener("change", stop);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", stop);
    };
  }, []);

  useEffect(() => {
    if (!(playing && visible)) {
      return;
    }
    const finish = step === term.length + 4;
    const delay = [850, 2100, 1700, 1900][step] ?? (finish ? 2600 : 210);
    const timer = window.setTimeout(() => {
      if (finish) {
        setPlaying(false);
        search("");
        return;
      }
      if (step >= 4) {
        search(term.slice(0, step - 3));
      }
      setStep(step + 1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, visible, step, term]);

  useEffect(() => {
    const element = stage.current;
    if (!(element && playing)) {
      return;
    }
    const controller = new AbortController();
    const options = { capture: true, passive: true, signal: controller.signal };
    for (const event of [
      "pointerdown",
      "focusin",
      "click",
      "dragenter",
      "wheel",
      "keydown",
    ]) {
      element.addEventListener(event, () => setPlaying(false), options);
    }
    document.addEventListener(
      "click",
      (event) => {
        if (event.target instanceof Element && event.target.closest("a")) {
          setPlaying(false);
        }
      },
      options
    );
    return () => controller.abort();
  }, [playing]);

  const papers = [...uploads, ...examples];
  const deadlines = filter === "deadlines";
  const items = [
    { id: "chat", name: m.chat({}, o), icon: IconSparkles },
    { id: "all", name: m.preview_all({}, o), icon: Files },
    { id: "upload", name: m.demoUpload({}, o), icon: IconCloudUpload },
    { id: "processing", name: m.processing({}, o), icon: IconLoader2 },
    { id: "deadlines", name: m.deadlines({}, o), icon: IconCalendar },
    { id: "saved", name: m.preview_saved({}, o), icon: Bookmark },
  ];
  const heading = [
    ...items,
    ...folders.map((folder) => ({ ...folder, id: folder.name })),
  ].find((item) => item.id === filter)?.name;
  const result = papers.filter(({ image, title, note, folder, due }) => {
    const matches =
      filter === "all" ||
      filter === folder.name ||
      (filter === "saved" && saved.includes(image)) ||
      (deadlines && due);
    return (
      matches &&
      [title, note, folder.name, due]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  if (old) {
    result.reverse();
  }
  useEffect(() => {
    const active = urls.current;
    return () => {
      for (const url of active) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);
  function navigate(id: string) {
    if (id === "upload") {
      picker.current?.click();
      return;
    }
    select(undefined);
    choose(id);
    search("");
    warn(false);
    showMenu(false);
  }
  function receive(files: FileList) {
    const incoming = Array.from(files)
      .filter((file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
      .map((file) => {
        const image = URL.createObjectURL(file);
        urls.current.add(image);
        return {
          image,
          title: file.name,
          note: m.preview_local({}, o),
          folder: {
            name: m.personal({}, o),
            color: "#5282ca",
            icon: IconPhoto,
          },
        };
      });
    if (incoming.length) {
      add((previous) => [...incoming, ...previous]);
      navigate("all");
      reverse(false);
    }
    warn(incoming.length !== files.length);
    showMenu(false);
  }
  function toggle(image: string) {
    setSaved((previous) =>
      previous.includes(image)
        ? previous.filter((item) => item !== image)
        : [...previous, image]
    );
  }
  const navButton =
    "flex w-full min-h-7.5 justify-start gap-[9px] px-2.5 py-1 aria-pressed:bg-(--active) aria-pressed:font-[550]";
  const sidebarToggle = (
    <button
      aria-controls={sidebarId}
      aria-label={m.toggleSidebar({}, o)}
      className="demo-toggle text-sub"
      onClick={() => {
        if (window.matchMedia("(max-width: 760px)").matches) {
          showMenu(!mobile);
        } else {
          collapse(!collapsed);
        }
      }}
      type="button"
    >
      <IconLayoutSidebar />
    </button>
  );
  function artwork(paper: Paper) {
    return (
      <span className="demo-art in-list:w-[54px] in-list:flex-none in-list:[&_span]:hidden @container relative block w-full">
        <img
          alt=""
          className="in-list:h-[46px] in-list:rounded-[7px] h-auto max-h-[62vh] w-full object-cover data-atlas:aspect-[1.12]"
          data-atlas={paper.image === alps ? "" : undefined}
          loading="lazy"
          src={paper.image}
        />
        {paper.image === alps && (
          <span
            aria-hidden="true"
            className="demo-cover font-[system-ui] text-[3.2cqw] leading-[1.1] font-medium tracking-[.04em]"
          >
            <span className="flex items-center justify-between border-b pb-[2%] uppercase">
              {m.preview_atlas({}, o)} <span className="text-[6cqw]">✳</span>{" "}
              {m.preview_issue({}, o)}
            </span>
            <strong className="-ml-[1.6%] font-[Georgia,serif] text-[33cqw] leading-[.96] font-normal tracking-[-.085em]">
              Alpen
            </strong>
            <small className="mt-auto font-[monospace] text-[3.3cqw] leading-[normal] font-normal">
              46°31′ N &nbsp; 08°02′ E
            </small>
          </span>
        )}
        {paper.image === sky && (
          <span
            aria-hidden="true"
            className="demo-cover justify-end font-[Georgia,serif] text-[10cqw] leading-none tracking-tighter italic"
          >
            <span className="absolute top-[5%] right-[6%] text-[18cqw]">✶</span>{" "}
            01 — 06
            <br />
            Via Lactea
          </span>
        )}
      </span>
    );
  }
  return (
    <div className="demo-stage relative isolate mt-16 mb-24 py-[clamp(0px,30%_-_360px,112px)] sm:mt-24">
      <section
        aria-label={m.preview_demo({}, o)}
        className="demo border-line dark:text-ink mx-auto flex h-150 w-full max-w-300 overflow-hidden rounded-[20px] border bg-(--panel) text-left font-[system-ui,sans-serif] text-[14px] leading-[1.4] tracking-[-0.015em] max-[761px]:h-157.5 max-[761px]:rounded-[15px] dark:[--ink:#e0dfdc]"
        data-collapsed={collapsed}
        data-mobile={mobile}
        ref={stage}
      >
        <input
          accept="image/png,image/jpeg,image/webp"
          hidden
          multiple
          onChange={(event) => {
            if (event.target.files) {
              receive(event.target.files);
            }
            event.target.value = "";
          }}
          ref={picker}
          type="file"
        />
        <div
          className="demo-side flex w-[clamp(205px,18vw,230px)] flex-none flex-col gap-0.5 overflow-auto px-3.5 pt-5 pb-3.5 text-[13px] max-[761px]:w-full"
          id={sidebarId}
        >
          <div className="mb-3 flex items-center justify-between gap-[9px] pl-[9px] text-[18px] font-medium tracking-[-0.04em]">
            {m.personal({}, o)}
            {sidebarToggle}
          </div>
          {items.map(({ id, name, icon: Icon }) => (
            <button
              aria-pressed={id === filter}
              className={navButton}
              data-highlight={
                (uploading && id === "upload") ||
                (classifying && id === "processing")
              }
              disabled={id === "chat"}
              key={id}
              onClick={() => navigate(id)}
              type="button"
            >
              <Icon />
              {name}
              {id === "processing" && (
                <small className="ml-auto rounded-[5px] bg-(--active) px-1.5 py-px">
                  {classifying ? 1 : 0}
                </small>
              )}
            </button>
          ))}
          <h3 className="text-sub mx-2.5 mt-[21px] mb-1.5 text-[12px] font-medium">
            {m.preview_folders({}, o)}
          </h3>
          {folders.map(({ name, icon: Icon, color }) => (
            <div className="has-[+.demo-drop]:mb-5" key={name}>
              <div
                className="flex items-center gap-0.5 [&_svg]:size-3.5 motion-safe:[&_svg]:transition-transform"
                data-highlight={
                  playing && step === 3 && name === folders[0].name
                }
              >
                <button
                  aria-pressed={filter === name}
                  className={navButton}
                  onClick={() => navigate(name)}
                  type="button"
                >
                  <span
                    className="grid size-[19px] place-items-center rounded-[5px] text-white"
                    style={{ background: color }}
                  >
                    <Icon />
                  </span>
                  {name}
                </button>
                <button
                  aria-expanded={expanded === name}
                  aria-label={name}
                  className="text-sub aria-[expanded=false]:[&_svg]:-rotate-90"
                  onClick={() => expand(expanded === name ? "" : name)}
                  type="button"
                >
                  <IconChevronDown />
                </button>
              </div>
              {expanded === name && (
                <div className="border-line text-sub mt-1 mb-1.5 ml-[19px] border-l pl-1.5">
                  {examples
                    .filter((paper) => paper.folder.name === name)
                    .map((paper) => (
                      <button
                        className="min-h-7.5 w-full min-w-0 justify-start gap-1 px-2.5 py-1 text-[12px]"
                        key={paper.image}
                        onClick={() => {
                          navigate(name);
                          search(paper.title);
                          select(paper.image);
                        }}
                        type="button"
                      >
                        <IconHash />
                        <span className="truncate">{paper.title}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          ))}
          <button
            className="demo-drop border-sub/48 mt-auto flex-none flex-col gap-[3px] rounded-[14px] border border-dashed px-1 py-4 font-medium"
            onClick={() => picker.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              receive(event.dataTransfer.files);
            }}
            type="button"
          >
            <IconCloudUpload />
            {m.preview_images({}, o)}
            <small className="text-sub text-[12px] font-normal">
              {m.preview_local({}, o)}
            </small>
          </button>
          <div className="flex items-center gap-[9px] px-[5px] pt-3.5 pb-[3px] font-medium">
            <span className="bg-ink text-surface grid size-[19px] place-items-center rounded-full text-[11px]">
              A
            </span>
            alex@example.com
          </div>
        </div>
        <div className="demo-library border-line bg-surface min-w-0 flex-1 scroll-pt-21.5 overflow-auto rounded-l-2xl border-l px-[clamp(16px,2vw,40px)] pb-[25px] max-[761px]:scroll-pt-30 max-[761px]:rounded-none max-[761px]:border-0 max-[761px]:px-3">
          <div className="demo-bar bg-surface sticky top-0 z-2 flex items-center gap-[9px] pt-5 pb-[25px] max-[761px]:flex-wrap max-[761px]:gap-1.5 max-[761px]:pt-3 max-[761px]:pb-4">
            {sidebarToggle}
            <h2 className="text-[20px] font-normal tracking-[-0.035em] max-[761px]:text-[17px]">
              {heading}
            </h2>
            {filter !== "processing" && (
              <>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger
                    aria-label={m.viewOptions({}, o)}
                    className="text-sub"
                  >
                    <SlidersHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="min-w-44 border [--dropdown-border:1px]">
                    {!deadlines && (
                      <DropdownMenuItem
                        icon={list ? LayoutGrid : List}
                        onClick={() => setList(!list)}
                      >
                        {list ? m.preview_grid({}, o) : m.preview_list({}, o)}
                      </DropdownMenuItem>
                    )}
                    {!deadlines && <DropdownMenuSeparator />}
                    <DropdownMenuItem
                      icon={old ? ArrowDown : ArrowUp}
                      onClick={() => reverse(!old)}
                    >
                      {old ? m.recent({}, o) : m.old({}, o)}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <label
                  className="border-line text-sub focus-within:ring-sub ml-auto flex h-[35px] w-[min(42%,240px)] items-center gap-2.5 rounded-full border px-3.5 text-[13px] focus-within:ring-2 max-[761px]:w-full"
                  data-highlight={searching}
                >
                  <Search />
                  <input
                    aria-label={m.preview_search({}, o)}
                    className="text-ink w-full min-w-0 focus-visible:outline-none!"
                    onChange={(event) => search(event.target.value)}
                    placeholder={m.searchHint({}, o)}
                    type="search"
                    value={query}
                  />
                </label>
              </>
            )}
          </div>
          {invalid && <p role="alert">{m.preview_error({}, o)}</p>}
          {result.length === 0 && (
            <div className="text-sub grid justify-items-center gap-3 py-[15%] [&_svg]:size-9">
              <Files />
              <p>
                {filter === "processing"
                  ? m.preview_emptyQueue({}, o)
                  : m.preview_empty({}, o)}
              </p>
              <button
                className="text-ink px-2.5 underline"
                onClick={() => navigate("all")}
                type="button"
              >
                {m.preview_reset({}, o)}
              </button>
            </div>
          )}
          <DocumentGrid list={list || deadlines}>
            {result.map((paper) => (
              <div
                className="demo-sheet in-list:border-line in-list:border-b relative min-w-0"
                key={paper.image}
              >
                <button
                  aria-expanded={selected === paper.image}
                  className="demo-file in-gallery:relative in-gallery:rounded-[15px] in-gallery:bg-(--panel) in-gallery:shadow-[0_1px_4px_#19160c09] in-list:py-2.5 in-list:pr-[54px] in-list:pl-2 w-full min-w-0 gap-3.5 overflow-hidden text-left"
                  onClick={() =>
                    select(selected === paper.image ? undefined : paper.image)
                  }
                  type="button"
                >
                  {artwork(paper)}
                  {playing && step > 0 && paper.image === alps && (
                    <span
                      className="demo-status bg-surface text-ink [&_svg]:text-brand absolute top-2.5 left-2.5 flex items-center gap-1.5 overflow-hidden rounded-lg px-2.5 py-[7px] text-[12px] font-medium shadow-[0_2px_8px_#0002]"
                      data-phase={step}
                      key={step}
                    >
                      {uploading && (
                        <>
                          <IconCloudUpload />
                          {m.preview_uploading({}, o)}
                        </>
                      )}
                      {classifying && (
                        <>
                          <IconSparkles />
                          {m.preview_classifying({}, o)}
                        </>
                      )}
                      {step >= 3 && (
                        <>
                          <Mountain />
                          {paper.folder.name}
                        </>
                      )}
                    </span>
                  )}
                  <span className="demo-caption min-w-0 flex-1">
                    <span className="block truncate">{paper.title}</span>
                    <small className="text-sub in-gallery:hidden mt-[3px] block">
                      {paper.folder.name}
                    </small>
                  </span>
                  {deadlines && paper.due && (
                    <time dateTime={paper.due}>
                      {new Date(paper.due).toLocaleDateString(language, {
                        timeZone: "UTC",
                        day: "numeric",
                        month: "short",
                      })}
                    </time>
                  )}
                </button>
                <button
                  aria-label={`${m.preview_save({}, o)} · ${paper.title}`}
                  aria-pressed={saved.includes(paper.image)}
                  className="demo-pin in-gallery:bg-surface in-gallery:top-[9px] in-gallery:right-[9px] in-gallery:translate-y-0 in-gallery:shadow-[0_1px_4px_#0001] in-gallery:hover:bg-(--hover) absolute top-[33px] right-2 -translate-y-1/2 aria-pressed:text-[light-dark(#b7370f,#ffa078)]"
                  onClick={() => toggle(paper.image)}
                  type="button"
                >
                  <Bookmark
                    fill={saved.includes(paper.image) ? "currentColor" : "none"}
                  />
                </button>
                {selected === paper.image && (
                  <div className="px-[9px] pt-2.5 pb-3.5 text-[13px] leading-normal wrap-anywhere">
                    <p>{paper.note}</p>
                    {paper.due && (
                      <small className="text-sub mt-[5px] block">
                        {m.preview_due({}, o)} ·{" "}
                        {new Date(paper.due).toLocaleDateString(language, {
                          timeZone: "UTC",
                        })}
                      </small>
                    )}
                  </div>
                )}
              </div>
            ))}
          </DocumentGrid>
        </div>
      </section>
    </div>
  );
}
