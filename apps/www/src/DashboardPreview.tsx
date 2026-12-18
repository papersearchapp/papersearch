import {
  DocumentGrid,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@papersearch/ui";
import {
  IconAtom as Atom,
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
  IconLeaf as Leaf,
  IconMountain as Mountain,
  IconPalette as Palette,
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
import alps from "../../dashboard/public/examples/0.jpg?url";
import forest from "../../dashboard/public/examples/1.jpg?url";
import building from "../../dashboard/public/examples/2.jpg?url";
import lake from "../../dashboard/public/examples/3.jpg?url";
import sky from "../../dashboard/public/examples/4.jpg?url";
import ocean from "../../dashboard/public/examples/5.jpg?url";
import clouds from "../../dashboard/public/examples/6.jpg?url";
import plant from "../../dashboard/public/examples/paper.svg?url";
import poster from "../../dashboard/public/examples/poster.svg?url";
import wave from "../../dashboard/public/examples/wave.svg?url";
import { m } from "./paraglide/messages";
import type { Locale } from "./paraglide/runtime";

interface Paper {
  due?: string;
  folder: { name: string; icon: typeof Atom; color: string };
  image: string;
  note: string;
  title: string;
}

function samples(locale: Locale) {
  const o = { locale };
  const folders = [
    { name: m.geography({}, o), icon: Mountain, color: "#428aca" },
    { name: m.physics({}, o), icon: Atom, color: "#976acc" },
    { name: m.arthistory({}, o), icon: Palette, color: "#d57a37" },
    { name: m.biology({}, o), icon: Leaf, color: "#51996b" },
  ];
  const papers: Paper[] = [
    {
      image: alps,
      title: m.sampleTitle0({}, o),
      note: m.sampleTitle0Note({}, o),
      folder: folders[0],
    },
    {
      image: wave,
      due: "2027-01-21",
      title: m.sampleTitle9({}, o),
      note: m.sampleTitle9Note({}, o),
      folder: folders[1],
    },
    {
      image: poster,
      title: m.sampleTitle3({}, o),
      note: m.preview_poster({}, o),
      folder: folders[2],
    },
    {
      image: plant,
      due: "2027-02-08",
      title: m.sampleTitle5({}, o),
      note: m.preview_plant({}, o),
      folder: folders[3],
    },
    {
      image: building,
      title: m.sampleTitle2({}, o),
      note: m.sampleTitle2Note({}, o),
      folder: folders[2],
    },
    {
      image: forest,
      title: m.sampleTitle4({}, o),
      note: m.sampleTitle4Note({}, o),
      folder: folders[3],
    },
    {
      image: sky,
      title: m.sampleTitle6({}, o),
      note: m.sampleTitle6Note({}, o),
      folder: folders[1],
    },
    {
      image: lake,
      title: m.sampleTitle7({}, o),
      note: m.sampleTitle7Note({}, o),
      folder: folders[0],
    },
    {
      image: ocean,
      title: m.sampleTitle8({}, o),
      note: m.preview_ocean({}, o),
      folder: folders[0],
    },
    {
      image: clouds,
      title: m.sampleTitle10({}, o),
      note: m.preview_clouds({}, o),
      folder: folders[0],
    },
  ];
  return { folders, papers };
}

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
  const sidebarToggle = (
    <button
      aria-controls={sidebarId}
      aria-label={m.toggleSidebar({}, o)}
      className="demo-toggle"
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
      <span
        className="demo-art"
        data-cover={
          paper.image === alps
            ? "atlas"
            : paper.image === sky
              ? "night"
              : undefined
        }
      >
        <img alt="" loading="lazy" src={paper.image} />
        {paper.image === alps && (
          <span aria-hidden="true" className="demo-atlas">
            <span>
              {m.preview_atlas({}, o)} <span>✳</span> {m.preview_issue({}, o)}
            </span>
            <strong>Alpen</strong>
            <small>46°31′ N &nbsp; 08°02′ E</small>
          </span>
        )}
        {paper.image === sky && (
          <span aria-hidden="true" className="demo-stars">
            <span>✶</span> 01 — 06
            <br />
            Via Lactea
          </span>
        )}
      </span>
    );
  }
  return (
    <div className="demo-stage mt-16 mb-24 sm:mt-24">
      <section
        aria-label={m.preview_demo({}, o)}
        className="demo text-left"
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
        <div className="demo-side" id={sidebarId}>
          <div className="demo-space">
            {m.personal({}, o)}
            {sidebarToggle}
          </div>
          {items.map(({ id, name, icon: Icon }) => (
            <button
              aria-pressed={id === filter}
              className="demo-nav"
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
              {id === "processing" && <small>{classifying ? 1 : 0}</small>}
            </button>
          ))}
          <h3>{m.preview_folders({}, o)}</h3>
          {folders.map(({ name, icon: Icon, color }) => (
            <div key={name}>
              <div
                className="demo-folder"
                data-highlight={
                  playing && step === 3 && name === folders[0].name
                }
              >
                <button
                  aria-pressed={filter === name}
                  className="demo-nav"
                  onClick={() => navigate(name)}
                  type="button"
                >
                  <span style={{ background: color }}>
                    <Icon />
                  </span>
                  {name}
                </button>
                <button
                  aria-expanded={expanded === name}
                  aria-label={name}
                  onClick={() => expand(expanded === name ? "" : name)}
                  type="button"
                >
                  <IconChevronDown />
                </button>
              </div>
              {expanded === name && (
                <div className="demo-branches">
                  {examples
                    .filter((paper) => paper.folder.name === name)
                    .map((paper) => (
                      <button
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
            className="demo-drop"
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
            <small>{m.preview_local({}, o)}</small>
          </button>
          <div className="demo-account">
            <span>A</span>alex@example.com
          </div>
        </div>
        <div className="demo-library">
          <div className="demo-bar">
            {sidebarToggle}
            <h2>{heading}</h2>
            {filter !== "processing" && (
              <>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger aria-label={m.viewOptions({}, o)}>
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
                <label data-highlight={searching}>
                  <Search />
                  <input
                    aria-label={m.preview_search({}, o)}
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
            <div className="demo-empty">
              <Files />
              <p>
                {filter === "processing"
                  ? m.preview_emptyQueue({}, o)
                  : m.preview_empty({}, o)}
              </p>
              <button onClick={() => navigate("all")} type="button">
                {m.preview_reset({}, o)}
              </button>
            </div>
          )}
          <DocumentGrid list={list || deadlines}>
            {result.map((paper) => (
              <div className="demo-sheet" key={paper.image}>
                <button
                  aria-expanded={selected === paper.image}
                  className="demo-file"
                  onClick={() =>
                    select(selected === paper.image ? undefined : paper.image)
                  }
                  type="button"
                >
                  {artwork(paper)}
                  {playing && step > 0 && paper.image === alps && (
                    <span className="demo-status" data-phase={step} key={step}>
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
                  <span className="demo-caption">
                    <span>{paper.title}</span>
                    <small>{paper.folder.name}</small>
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
                  className="demo-pin"
                  onClick={() => toggle(paper.image)}
                  type="button"
                >
                  <Bookmark
                    fill={saved.includes(paper.image) ? "currentColor" : "none"}
                  />
                </button>
                {selected === paper.image && (
                  <div className="demo-note">
                    <p>{paper.note}</p>
                    {paper.due && (
                      <small>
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
