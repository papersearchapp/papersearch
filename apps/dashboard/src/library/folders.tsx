import {
  IconChevronDown,
  IconHash,
  IconMessageCircle,
} from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { m } from "../paraglide/messages";
import { folders } from "./examples";

export function Folders({ close }: { close: () => void }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  return (
    <div className="folders">
      <h3>{m["navigation.folders"]()}</h3>
      {folders.map(({ title, icon: Icon, color, topics, chat }, i) => {
        const id = String(i);
        const open = !!expanded[id];
        return (
          <div key={id}>
            <div className="folder-row">
              <Link
                activeOptions={{ exact: true }}
                onClick={() => {
                  setExpanded({ ...expanded, [id]: true });
                  close();
                }}
                params={{ folder: id, topic: undefined }}
                to="/folder/$folder/{-$topic}"
              >
                <span style={{ background: color }}>
                  <Icon />
                </span>
                {title()}
              </Link>
              <button
                aria-expanded={open}
                aria-label={title()}
                onClick={() => setExpanded({ ...expanded, [id]: !open })}
                type="button"
              >
                <IconChevronDown />
              </button>
            </div>
            {open && (
              <div className="branches">
                {topics.map((topic, j) => (
                  <Link
                    key={topic.title()}
                    onClick={close}
                    params={{ folder: id, topic: String(j) }}
                    to="/folder/$folder/{-$topic}"
                  >
                    <IconHash />
                    <span className="truncate">{topic.title()}</span>
                    <small>{topic.ids.length}</small>
                  </Link>
                ))}
                <Link
                  onClick={close}
                  params={{ folder: id }}
                  to="/chat/$folder"
                >
                  <IconMessageCircle />
                  <span className="truncate">{chat()}</span>
                </Link>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
