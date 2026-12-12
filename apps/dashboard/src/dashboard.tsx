import type { Home, Paper } from "@papersearch/contracts";
import {
  detail,
  documentProgress,
  home,
  id,
  listing,
} from "@papersearch/contracts";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@papersearch/ui";
import {
  CalendarDays,
  ChevronLeft,
  Clock3,
  Download,
  Files,
  FileText,
  FolderPlus,
  LayoutGrid,
  List,
  LogOut,
  MessageCircle,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import type { ReactNode, SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Brand, Login } from "./auth";
import { m } from "./paraglide/messages";
import { getLocale, setLocale } from "./paraglide/runtime";
import { documentAsset } from "./paths";
import { call, message, uploadFile } from "./request";

function Preferences() {
  const [dark, toggle] = useState(() =>
    localStorage.theme
      ? localStorage.theme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.lang = getLocale();
  }, [dark]);
  return (
    <div className="prefs">
      <Button
        onClick={() => setLocale(getLocale() === "de" ? "en" : "de")}
        size="compact"
      >
        {getLocale() === "de" ? "EN" : "DE"}
      </Button>
      <Button
        aria-label={m.theme()}
        onClick={() => {
          localStorage.theme = dark ? "light" : "dark";
          toggle(!dark);
        }}
        size="icon"
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
    </div>
  );
}
export function Dashboard({
  initial,
  recovery,
}: {
  initial: Home | null;
  recovery: boolean;
}) {
  return (
    <>
      <div className="warning">
        <Monitor />
        {m.warning()}
      </div>
      <Preferences />
      {initial ? (
        <Workspace initial={initial} />
      ) : (
        <Login recovery={recovery} />
      )}
    </>
  );
}
function Dialog({
  close,
  children,
}: {
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog onClose={close} ref={ref}>
      <Button
        aria-label={m.close()}
        className="close"
        onClick={close}
        size="icon"
      >
        <X />
      </Button>
      {children}
    </dialog>
  );
}
function Workspace({ initial }: { initial: Home }) {
  const [profile, set] = useState(initial);
  const [active, select] = useState(localStorage.currentSpace);
  const [modal, show] = useState<"members" | "create" | "join" | null>(null);
  const [people, update] = useState<string[]>([]);
  const [notice, notify] = useState("");
  const space =
    profile.spaces.find((s) => s.id === active) ?? profile.spaces[0];
  const root = `spaces/${space.id}`;
  function change(key: string) {
    localStorage.currentSpace = key;
    select(key);
    show(null);
    notify("");
  }
  async function refresh() {
    set(home.parse(await call("home")));
  }
  async function members(email?: string) {
    const rows = await call(`${root}/members`, email ? { email } : undefined);
    if (Array.isArray(rows)) {
      update(rows.map((r) => String(r.email)));
    }
    if (email && rows && typeof rows === "object" && "code" in rows) {
      notify(`${m.sent()} ${id.parse(rows.code)}`);
    }
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = String(new FormData(form).get("value"));
    try {
      if (modal === "create") {
        const result = await call("spaces", { name: value });
        if (result && typeof result === "object" && "id" in result) {
          await refresh();
          change(id.parse(result.id));
        }
      } else if (modal === "join") {
        await call("invites", { code: value.trim() });
        await refresh();
        show(null);
        notify("");
      } else {
        await members(value);
        form.reset();
      }
    } catch (e) {
      notify(message(e));
    }
  }
  return (
    <div className="shell">
      <aside>
        <Brand />
        <Select onValueChange={change} value={space.id}>
          <SelectTrigger aria-label={m.workspace()} className="switch">
            <span aria-hidden="true" className="initial">
              {space.name[0].toUpperCase()}
            </span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {profile.spaces.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name === "Personal" ? m.personal() : s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          onClick={() => {
            notify("");
            show("create");
          }}
        >
          <FolderPlus />
          {m.create()}
        </Button>
        {space.admin && (
          <Button
            onClick={() => {
              show("members");
              notify("");
              members().catch(() => notify(m.failure()));
            }}
          >
            <Users />
            {m.members()}
          </Button>
        )}
        <Button
          onClick={() => {
            notify("");
            show("join");
          }}
        >
          <Users />
          {m.join()}
        </Button>
        {profile.invites.map((inv) => (
          <Button
            key={inv.id}
            onClick={() =>
              call("invites", { code: inv.id })
                .then(refresh)
                .catch(() => notify(m.failure()))
            }
            variant="outline"
          >
            {m.join()} · {inv.name}
          </Button>
        ))}
        <div id="navigation" />
        <div className="bottom">
          <small>
            <ShieldCheck />
            {m.local()}
          </small>
          <footer>
            <span className="avatar">{profile.email[0].toUpperCase()}</span>
            <span className="clip">{profile.email}</span>
            <Button
              aria-label={m.signout()}
              onClick={() =>
                call("auth/sign-out", {})
                  .then(() => location.replace("/"))
                  .catch(() => notify(m.failure()))
              }
              size="icon"
            >
              <LogOut />
            </Button>
          </footer>
        </div>
        {notice && !modal && <p role="status">{notice}</p>}
      </aside>
      <Library base={`${root}/documents`} key={space.id} />
      {modal && (
        <Dialog
          close={() => {
            show(null);
            notify("");
          }}
        >
          <h2>{m[modal]()}</h2>
          {modal === "members" &&
            people.map((email) => <p key={email}>{email}</p>)}
          <form onSubmit={submit}>
            <Input
              aria-label={
                modal === "join"
                  ? m.code()
                  : modal === "create"
                    ? m.name()
                    : m.email()
              }
              name="value"
              placeholder={
                modal === "join"
                  ? m.code()
                  : modal === "create"
                    ? m.name()
                    : m.email()
              }
              required
              type={modal === "members" ? "email" : "text"}
            />
            <Button type="submit" variant="default">
              {modal === "members" ? m.send() : modal ? m[modal]() : ""}
            </Button>
          </form>
          {notice && <p role="status">{notice}</p>}
        </Dialog>
      )}
    </div>
  );
}

type Section = "documents" | "deadlines" | "chat" | "processing";
function Library({ base }: { base: string }) {
  const [section, go] = useState<Section>("documents");
  const [rows, set] = useState<Paper[]>([]);
  const [selected, select] = useState("");
  const [query, search] = useState("");
  const [list, view] = useState(false);
  const [old, sort] = useState(false);
  const [error, alert] = useState("");
  const [transfer, updateTransfer] = useState<{
    name: string;
    index: number;
    count: number;
    fraction?: number;
  } | null>(null);
  const busy = Boolean(transfer);
  const [version, bump] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const [nav, mount] = useState<HTMLElement | null>(null);
  useEffect(() => mount(document.querySelector("#navigation")), []);
  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const data = listing.parse(
          await call(
            `${base}?q=${encodeURIComponent(query)}`,
            undefined,
            abort.signal
          )
        );
        if (abort.signal.aborted) {
          return;
        }
        set(data);
        timer = setTimeout(load, data.some((r) => pending(r)) ? 1000 : 18_000);
      } catch {
        if (!abort.signal.aborted) {
          alert(m.failure());
          timer = setTimeout(load, 5000);
        }
      }
    }
    if (version >= 0) {
      timer = setTimeout(load, query ? 220 : 0);
    }
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [base, query, version]);
  const current = rows.find((d) => d.id === selected);
  const dated = rows.filter((d) => d.dates.length);
  const filtered =
    section === "deadlines"
      ? dated
      : section === "processing"
        ? rows.filter((r) => r.status !== "ready")
        : rows;
  const data = old ? [...filtered].reverse() : filtered;
  async function upload(files: FileList | null) {
    if (!files?.length || busy) {
      return;
    }
    alert("");
    go("documents");
    search("");
    const batch = Array.from(files);
    for (const [index, file] of batch.entries()) {
      const currentFile = {
        name: file.name,
        index: index + 1,
        count: batch.length,
      };
      updateTransfer(currentFile);
      try {
        await uploadFile(base, file, (fraction) =>
          updateTransfer({ ...currentFile, fraction })
        );
        bump((v) => v + 1);
      } catch (e) {
        alert(`${file.name} · ${message(e)}`);
      }
    }
    updateTransfer(null);
    if (input.current) {
      input.current.value = "";
    }
  }
  function link(s: Section, icon: ReactNode, count?: number) {
    return (
      <Button
        className={s === section ? "active" : ""}
        onClick={() => {
          go(s);
          select("");
          search("");
        }}
      >
        {icon}
        {m[s]()}
        <small>{count}</small>
      </Button>
    );
  }
  return (
    <>
      {nav &&
        createPortal(
          <>
            <h3>{m.library()}</h3>
            {link("documents", <Files />, rows.length)}
            {link("deadlines", <CalendarDays />, dated.length)}
            {link(
              "processing",
              <Clock3 />,
              rows.filter((d) => d.status !== "ready").length
            )}
            {link("chat", <MessageCircle />)}
          </>,
          nav
        )}
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: keyboard accessible upload button below */}
      <main
        className="library"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files);
        }}
      >
        <header>
          <span>{m[section]()}</span>
          <div className="search">
            <Search />
            <input
              aria-label={m.search()}
              onChange={(e) => {
                search(e.target.value);
                if (section === "chat") {
                  go("documents");
                }
              }}
              placeholder={m.search()}
              value={query}
            />
          </div>
        </header>
        <input
          accept=".pdf,.txt,.png,.jpg,.jpeg,.tif,.tiff,.webp"
          hidden
          multiple
          onChange={(e) => upload(e.target.files)}
          ref={input}
          type="file"
        />
        {transfer && (
          <div className="transfer">
            <div>
              <b className="clip">{transfer.name}</b>
              <span>
                {transfer.count > 1 && `${transfer.index}/${transfer.count} · `}
                {transfer.fraction === 1 ? m.saving() : m.uploading()}{" "}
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
        {error && (
          <button className="error" onClick={() => alert("")} type="button">
            {error} ×
          </button>
        )}
        {section === "chat" ? (
          <section className="chat">
            <MessageCircle />
            <h1>{m.chat()}</h1>
            <p>{m.disabled()}</p>
            <textarea disabled placeholder={m.ask()} />
          </section>
        ) : (
          <section className="collection">
            <footer>
              <h1>{section === "documents" ? m.all() : m[section]()}</h1>
              <Button
                disabled={busy}
                onClick={() => input.current?.click()}
                variant="accent"
              >
                <Plus />
                {busy ? m.uploading() : m.upload()}
              </Button>
            </footer>
            <footer className="tools">
              <Select
                onValueChange={(value) => sort(value === "old")}
                value={old ? "old" : "recent"}
              >
                <SelectTrigger aria-label={m.sortBy()} size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">{m.recent()}</SelectItem>
                  <SelectItem value="old">{m.old()}</SelectItem>
                </SelectContent>
              </Select>
              <div>
                <Button
                  aria-label={m.gallery()}
                  aria-pressed={!list}
                  onClick={() => view(false)}
                  size="icon"
                >
                  <LayoutGrid />
                </Button>
                <Button
                  aria-label={m.list()}
                  aria-pressed={list}
                  onClick={() => view(true)}
                  size="icon"
                >
                  <List />
                </Button>
              </div>
            </footer>
            {data.length ? (
              <div className={list ? "rows" : "grid"}>
                {data.map((d) => (
                  <button
                    aria-pressed={selected === d.id}
                    className="paper"
                    key={d.id}
                    onClick={() => select(d.id)}
                    type="button"
                  >
                    <div className="sheet">
                      {d.preview ? (
                        <img
                          alt=""
                          loading="lazy"
                          src={documentAsset(`${base}/${d.id}`, "thumbnail")}
                        />
                      ) : (
                        <FileText />
                      )}
                    </div>
                    <div className="caption">
                      <b className="clip">{d.name}</b>
                      <DocumentStatus paper={d} />
                    </div>
                  </button>
                ))}
              </div>
            ) : busy ? null : (
              <button
                className="empty"
                onClick={() => input.current?.click()}
                type="button"
              >
                <UploadCloud />
                <b>
                  {query || section !== "documents" ? m.nothing() : m.empty()}
                </b>
                <span>{m.drop()}</span>
              </button>
            )}
          </section>
        )}
      </main>
      <aside className="inspector">
        <header>{m.details()}</header>
        {current ? (
          <Inspector
            back={() => select("")}
            key={current.id + current.status}
            paper={current}
            reload={() => bump((v) => v + 1)}
            rows={rows}
            select={select}
            url={`${base}/${current.id}`}
          />
        ) : (
          <section>
            <h2>
              <CalendarDays />
              {m.upcoming()}
            </h2>
            {dated.length ? (
              dated.map((d) => (
                <button
                  className="date"
                  key={d.id}
                  onClick={() => select(d.id)}
                  type="button"
                >
                  <b>{d.dates.join(", ")}</b>
                  <span className="clip">{d.name}</span>
                </button>
              ))
            ) : (
              <p>{m.nodates()}</p>
            )}
            {dated.length > 0 && <small>{m.verify()}</small>}
          </section>
        )}
      </aside>
    </>
  );
}
function pending(d: Paper) {
  return ["uploading", "queued", "running"].includes(d.status);
}
function Inspector({
  rows,
  select,
  paper,
  url,
  back,
  reload,
}: {
  rows: Paper[];
  select: (id: string) => void;
  paper: Paper;
  url: string;
  back: () => void;
  reload: () => void;
}) {
  const [data, set] = useState<ReturnType<typeof detail.parse>>();
  const text = data?.pages ?? [];
  const [zoom, open] = useState(false);
  const [mode, choose] = useState("all");
  const related = rows.filter((r) =>
    data?.result?.neighbors?.some((n) => n.id === r.id)
  );
  const reason = paper.reason;
  const [error, fail] = useState(false);
  useEffect(() => {
    call(`${url}/detail`)
      .then((payload) => set(detail.parse(payload)))
      .catch(() => fail(true));
  }, [url]);
  return (
    <section>
      <Button onClick={back} size="compact">
        <ChevronLeft />
        {m.deadlines()}
      </Button>
      <h2>{paper.name}</h2>
      {paper.preview && (
        <button className="preview" onClick={() => open(true)} type="button">
          <img alt={m.preview()} src={documentAsset(url, "thumbnail")} />
        </button>
      )}
      {zoom && (
        <Dialog close={() => open(false)}>
          <img
            alt={paper.name}
            className="large"
            src={documentAsset(url, "thumbnail")}
          />
        </Dialog>
      )}
      {paper.status === "failed" && (
        <p role="status">
          {reason === "limits"
            ? m.limits()
            : reason === "encrypted" || reason === "locked_or_corrupt"
              ? m.locked()
              : m.unreadable()}
        </p>
      )}
      {data?.result?.generated?.values.summary && (
        <p>{data.result.generated.values.summary}</p>
      )}
      <DocumentStatus inspector paper={paper} />
      <p>
        {[paper.kind, paper.issuer, ...paper.tags].filter(Boolean).join(" · ")}
      </p>
      {!!paper.dates.length && (
        <p>
          {m.deadlines()} · {paper.dates.join(", ")}
        </p>
      )}
      <Button asChild variant="outline">
        <a download={paper.name} href={documentAsset(url, "original")}>
          <Download />
          {m.download()}
        </a>
      </Button>
      {!pending(paper) && (
        <Select onValueChange={choose} value={mode}>
          <SelectTrigger aria-label={m.reprocess()}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(["all", "ocr", "metadata", "embeddings"] as const).map(
              (value) => (
                <SelectItem key={value} value={value}>
                  {value === "all" ? m.reprocess() : m[value]()}
                </SelectItem>
              )
            )}
          </SelectContent>
        </Select>
      )}
      {!pending(paper) && (
        <Button
          onClick={() =>
            call(`${url}/retry?mode=${mode}`, {})
              .then(reload)
              .catch(() => fail(true))
          }
        >
          <RefreshCw />
          {m.retry()}
        </Button>
      )}
      {error && <p>{m.failure()}</p>}
      {related.length > 0 && <h3>{m.related()}</h3>}
      {related.map((row) => (
        <Button key={row.id} onClick={() => select(row.id)}>
          <span className="clip">{row.name}</span>
        </Button>
      ))}
      {data?.result?.fields.length ? (
        <details>
          <summary>{m.evidence()}</summary>
          {data.result.fields.slice(0, 40).map((f) => (
            <p key={`${f.type}-${f.source.page}-${f.source.offset}`}>
              <small>
                {m.page()} {f.source.page}
              </small>
              {f.source.line}
            </p>
          ))}
        </details>
      ) : null}
      {text.length > 0 && <h3>{m.text()}</h3>}
      {text.map((p) => (
        <article key={p.number}>
          <small>
            {m.page()} {p.number}
          </small>
          <pre>{p.normalized}</pre>
        </article>
      ))}
    </section>
  );
}

function DocumentStatus({
  paper,
  inspector = false,
}: {
  paper: Paper;
  inspector?: boolean;
}) {
  const progress = documentProgress(paper);
  if (progress) {
    const label = m[progress.stage]();
    return (
      <small className="processing-stage">
        {label}
        <progress
          aria-label={paper.name}
          aria-valuetext={label}
          max={progress.total}
          value={progress.completed}
        />
      </small>
    );
  }
  if (inspector) {
    return (
      <small>
        {m[paper.status]()} · {paper.mime.split("/")[1].toUpperCase()}
      </small>
    );
  }
  return (
    <small>
      {paper.status === "ready"
        ? new Date(paper.created).toLocaleDateString(getLocale(), {
            dateStyle: "medium",
          })
        : m[paper.status]()}
    </small>
  );
}
