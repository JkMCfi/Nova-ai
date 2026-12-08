"use client";

import { useEffect, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";

export type Command = { id: string; label: string; group: string; run: () => void };

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const matches = commands.filter((c) => `${c.label} ${c.group}`.toLowerCase().includes(query.trim().toLowerCase()));
  const active = Math.min(index, Math.max(matches.length - 1, 0));

  useEffect(() => {
    document.getElementById(`command-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function run(command?: Command) {
    if (!command) return;
    onClose();
    command.run();
  }

  return (
    <div className="palette-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search and commands">
        <div className="palette-input">
          <Search size={18} />
          <input
            id="palette-query" autoFocus value={query} placeholder="Search chats, prompts and pages..." aria-label="Search"
            onChange={(event) => { setQuery(event.target.value); setIndex(0); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") { event.preventDefault(); setIndex(Math.min(active + 1, matches.length - 1)); }
              if (event.key === "ArrowUp") { event.preventDefault(); setIndex(Math.max(active - 1, 0)); }
              if (event.key === "Enter") { event.preventDefault(); run(matches[active]); }
              if (event.key === "Escape") onClose();
              if (event.key === "Tab") event.preventDefault();
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list">
          {matches.length === 0 && <p className="palette-empty">Nothing matches “{query}”.</p>}
          {matches.map((command, i) => (
            <button id={`command-${i}`} key={command.id} className={i === active ? "palette-active" : ""} onMouseEnter={() => setIndex(i)} onClick={() => run(command)}>
              <span>{command.label}</span><small>{command.group}</small><CornerDownLeft size={13} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
