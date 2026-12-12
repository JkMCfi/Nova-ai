"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp, Check, Code2, Command as CommandIcon, Copy, Cpu, Image as ImageIcon, Library, Menu,
  MessageSquare, Monitor, Plus, Search, Settings2, ShieldCheck, Sparkles, Trash2, WandSparkles, X,
} from "lucide-react";
import { Command, CommandPalette } from "./palette";
import { CodeStudio, ImageStudio, PromptLibrary } from "./studios";
import { ComputerPage } from "./computer";
import { copyText, prompts, Section } from "./ui";

type Message = { id: string; role: "user" | "assistant"; text: string; createdAt: number };
type Conversation = { id: string; title: string; updatedAt: number; messages: Message[] };

const STORAGE_KEY = "nova-ai-conversations-v1";
const SETTINGS_KEY = "nova-ai-settings-v1";
const accents = [
  { id: "violet", label: "Violet" }, { id: "ocean", label: "Ocean" },
  { id: "aurora", label: "Aurora" }, { id: "sunset", label: "Sunset" },
];
const navigation: { id: Section; label: string; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "AI Chat", icon: MessageSquare },
  { id: "library", label: "Prompt library", icon: Library },
  { id: "images", label: "Image studio", icon: ImageIcon },
  { id: "code", label: "Code assistant", icon: Code2 },
  { id: "computer", label: "Computer access", icon: Monitor },
];

function shortDate(timestamp: number) {
  const date = new Date(timestamp);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? "Today"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Home() {
  const [section, setSection] = useState<Section>("chat");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [ready, setReady] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [settings, setSettings] = useState({ saveHistory: true, compact: false, accent: "violet" });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Welcome");
  const composer = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState({ chat: false, model: "", computer: { enabled: false, reason: "This is a preview. Run NOVA on your Windows PC to use computer access." } });
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [chatError, setChatError] = useState("");
  const replyAbort = useRef<AbortController | null>(null);
  const threadEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) setConversations(JSON.parse(stored) as Conversation[]);
      const preferences = window.localStorage.getItem(SETTINGS_KEY);
      if (preferences) setSettings((value) => ({ ...value, ...JSON.parse(preferences) }));
    } catch {
      // Ignore unavailable or malformed browser storage; the app remains usable for this session.
    }
    const hour = new Date().getHours();
    setGreeting(hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      if (settings.saveHistory) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be disabled or full. Nothing is sent to a remote service.
    }
  }, [conversations, settings, ready]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    // Without a local NOVA server (for example the hosted preview) this fails and the app stays a demo.
    fetch("/api/status", { headers: { "x-nova": "1" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (data?.computer) setStatus(data); })
      .catch(() => {});
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? null,
    [activeId, conversations],
  );

  function createChat() {
    setActiveId(null);
    setInput("");
    setSection("chat");
    setSidebarOpen(false);
  }

  function openSection(next: Section) {
    setSection(next);
    setSidebarOpen(false);
  }

  function startFromPrompt(text: string) {
    setActiveId(null);
    setInput(text);
    openSection("chat");
    window.setTimeout(() => composer.current?.focus(), 0);
  }

  function openConversation(id: string) {
    setActiveId(id);
    openSection("chat");
  }

  function deleteConversation(id: string) {
    setConversations((items) => items.filter((item) => item.id !== id));
    if (activeId === id) setActiveId(null);
  }

  async function copyMessage(message: Message) {
    if (!(await copyText(message.text))) return;
    setCopiedId(message.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  }

  const commands: Command[] = [
    { id: "new", label: "New conversation", group: "Action", run: createChat },
    ...navigation.map((item) => ({ id: item.id, label: item.label, group: "Page", run: () => openSection(item.id) })),
    { id: "settings", label: "Settings", group: "Page", run: () => openSection("settings") },
    ...conversations.map((item) => ({ id: item.id, label: item.title, group: "Chat", run: () => openConversation(item.id) })),
    ...prompts.map((item) => ({ id: item.title, label: item.title, group: "Prompt", run: () => startFromPrompt(item.text) })),
  ];

  async function reply(conversationId: string, history: Message[]) {
    const controller = new AbortController();
    replyAbort.current = controller;
    setReplyingTo(conversationId);
    setChatError("");
    const answer: Message = { id: crypto.randomUUID(), role: "assistant", text: "", createdAt: Date.now() };
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", "x-nova": "1" },
        body: JSON.stringify({ messages: history.map(({ role, text }) => ({ role, text })) }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Request failed (${response.status}).`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer.text += decoder.decode(value, { stream: true });
        setConversations((items) => items.map((item) => item.id === conversationId
          ? { ...item, messages: [...item.messages.filter((m) => m.id !== answer.id), { ...answer }] }
          : item));
        threadEnd.current?.scrollIntoView({ block: "end" });
      }
    } catch (error) {
      if (!controller.signal.aborted) setChatError(error instanceof Error ? error.message : "Could not get a reply.");
    } finally {
      setReplyingTo(null);
    }
  }

  function submitPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || replyingTo) return;
    const now = Date.now();
    const message: Message = { id: crypto.randomUUID(), role: "user", text, createdAt: now };
    let id: string;
    if (activeConversation) {
      id = activeConversation.id;
      setConversations((items) => items.map((item) => item.id === id
        ? { ...item, updatedAt: now, messages: [...item.messages, message] }
        : item));
    } else {
      const conversation: Conversation = {
        id: crypto.randomUUID(), title: text.slice(0, 42), updatedAt: now, messages: [message],
      };
      id = conversation.id;
      setConversations((items) => [conversation, ...items]);
      setActiveId(id);
    }
    setInput("");
    setChatError("");
    if (status.chat) void reply(id, [...(activeConversation?.messages ?? []), message]);
  }

  const groupedConversations = useMemo(() => {
    const groups = new Map<string, Conversation[]>();
    conversations.forEach((conversation) => {
      const group = shortDate(conversation.updatedAt);
      groups.set(group, [...(groups.get(group) ?? []), conversation]);
    });
    return [...groups.entries()];
  }, [conversations]);

  return (
    <main className={`app-shell${settings.compact ? " compact-mode" : ""}`} data-accent={settings.accent}>
      {paletteOpen && <CommandPalette commands={commands} onClose={() => setPaletteOpen(false)} />}
      {sidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar${sidebarOpen ? " sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={2.2} /></div>
          <span className="brand-name">nova<span>ai</span></span>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={17} /></button>
        </div>

        <button className="new-chat-button" onClick={createChat}>
          <Plus size={17} /><span>New conversation</span>
        </button>

        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item${section === id ? " nav-item-active" : ""}`} onClick={() => openSection(id)}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {id === "computer" && status.computer.enabled && <span className="soon-dot" title="Ready" />}
            </button>
          ))}
        </nav>

        <div className="history-heading"><span className="nav-caption">RECENT</span><button className="icon-button history-search" aria-label="Search conversations" onClick={() => setPaletteOpen(true)}><Search size={15} /></button></div>
        <div className="history-list">
          {groupedConversations.length === 0 ? (
            <p className="history-empty">Your conversations will appear here.</p>
          ) : groupedConversations.map(([group, items]) => (
            <div className="history-group" key={group}>
              <p className="history-date">{group}</p>
              {items.map((conversation) => (
                <div className="history-row" key={conversation.id}>
                  <button className={`history-item${activeId === conversation.id && section === "chat" ? " history-item-active" : ""}`} onClick={() => openConversation(conversation.id)}>
                    <MessageSquare size={14} /><span>{conversation.title || "New conversation"}</span>
                  </button>
                  <button className="history-delete" aria-label={`Delete ${conversation.title}`} onClick={() => deleteConversation(conversation.id)}><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <button className={`nav-item settings-link${section === "settings" ? " nav-item-active" : ""}`} onClick={() => openSection("settings")}><Settings2 size={17} /><span>Settings</span></button>
          <div className="profile-row"><div className="avatar">N</div><div className="profile-copy"><strong>Nova user</strong><span>Local workspace</span></div></div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button menu-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={19} /></button>
            <span className="breadcrumb">Workspace</span><span className="breadcrumb-slash">/</span>
            <span className="breadcrumb-current">{navigation.find((item) => item.id === section)?.label ?? "Settings"}</span>
          </div>
          <div className="topbar-right"><span className={`connection-pill${status.chat ? " connected" : ""}`}><span /> {status.chat ? "AI connected" : "Demo mode"}</span><button className="topbar-search" onClick={() => setPaletteOpen(true)} aria-label="Search and commands"><Search size={14} /><span>Search</span><kbd>Ctrl K</kbd></button></div>
        </header>

        {section === "chat" && (
          <div className="chat-workspace">
            <div className={`chat-scroll${activeConversation?.messages.length ? " has-messages" : ""}`}>
              {activeConversation?.messages.length ? (
                <div className="message-thread">
                  <div className="thread-label"><span className="thread-line" />Conversation <span className="thread-line" /></div>
                  {activeConversation.messages.map((message) => (
                    <article className={`message-row ${message.role}-message`} key={message.id}>
                      <div className="avatar message-avatar">{message.role === "user" ? "N" : <Sparkles size={13} />}</div><div className="message-content"><div className="message-meta"><strong>{message.role === "user" ? "You" : "NOVA"}</strong><span>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></div><MessageText text={message.text} /><button className="copy-message" onClick={() => copyMessage(message)}>{copiedId === message.id ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}</button></div>
                    </article>
                  ))}
                  {replyingTo === activeConversation.id && <div className="thinking" role="status">NOVA is replying… <button type="button" onClick={() => replyAbort.current?.abort()}>Stop</button></div>}
                  {chatError && <div className="integration-notice inline-notice" role="alert"><ShieldCheck size={17} /><p><strong>No reply.</strong> {chatError}</p></div>}
                  {!status.chat && <div className="integration-notice inline-notice"><ShieldCheck size={17} /><p><strong>This is a local demo.</strong> Your prompt is saved in this browser only. No AI provider is connected, so NOVA has not generated a response.</p></div>}
                  <div ref={threadEnd} />
                </div>
              ) : (
                <div className="welcome-content">
                  <div className="welcome-orb"><div className="orb-core"><Sparkles size={23} /></div><span className="orb-ring ring-one" /><span className="orb-ring ring-two" /><span className="orb-glow" /></div>
                  <div className="eyebrow"><span className="eyebrow-dot" /> {greeting.toUpperCase()}</div>
                  <h1>Good ideas start<br />with a <span>conversation.</span></h1>
                  <p className="welcome-subtitle">A focused space to think, create, and build.<br className="desktop-break" /> What would you like to explore today?</p>
                  <div className="suggestion-grid">
                    <button className="suggestion-card" onClick={() => startFromPrompt(prompts[0].text)}><span className="suggestion-icon blue"><WandSparkles size={17} /></span><span><strong>Think it through</strong><small>Shape an idea into a plan</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                    <button className="suggestion-card" onClick={() => startFromPrompt(prompts[3].text)}><span className="suggestion-icon violet"><MessageSquare size={17} /></span><span><strong>Find the right words</strong><small>Write with more clarity</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                    <button className="suggestion-card" onClick={() => startFromPrompt(prompts[6].text)}><span className="suggestion-icon cyan"><Cpu size={17} /></span><span><strong>Learn something new</strong><small>Make complexity feel simple</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                    <button className="suggestion-card" onClick={() => openSection("code")}><span className="suggestion-icon pink"><Code2 size={17} /></span><span><strong>Build something</strong><small>Explore the code workspace</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                  </div>
                  <button className="browse-link" onClick={() => openSection("library")}>Browse all {prompts.length} prompts →</button>
                </div>
              )}
            </div>
            <div className="composer-wrap">
              <div className="composer-shell">
                <form className="composer-form" onSubmit={submitPrompt}>
                  <textarea ref={composer} id="composer" aria-label="Message NOVA" placeholder="Message NOVA..." value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} rows={1} />
                  <div className="composer-toolbar"><div className="composer-tools"><button type="button" className="tool-chip" onClick={() => openSection("library")}><Library size={15} /><span>Prompts</span></button><span className="composer-hint">Shift + Enter for a new line</span></div><button className="send-button" type="submit" disabled={!input.trim() || Boolean(replyingTo)} aria-label={status.chat ? "Send message" : "Save prompt locally"}><ArrowUp size={17} /></button></div>
                </form>
              </div>
              <div className="composer-disclaimer"><ShieldCheck size={12} /> {status.chat ? "Messages are sent to the AI provider. Check important answers." : "Demo only — prompts stay in this browser."} <button onClick={() => openSection("settings")}>Privacy details</button></div>
            </div>
          </div>
        )}

        {section === "library" && <PromptLibrary onUse={startFromPrompt} />}
        {section === "images" && <ImageStudio onUse={startFromPrompt} />}
        {section === "code" && <CodeStudio onUse={startFromPrompt} />}
        <div className="keep-alive" hidden={section !== "computer"}><ComputerPage available={status.computer.enabled} reason={status.computer.reason} /></div>
        {section === "settings" && (
          <div className="settings-page">
            <div className="page-eyebrow"><Settings2 size={14} /> PREFERENCES</div><h1 className="settings-title">Make NOVA <span>yours.</span></h1><p className="settings-intro">Your preferences are stored in this browser. There is no account or cloud sync in this demo.</p>
            <div className="settings-card"><div className="settings-section-heading"><div><h2>Privacy &amp; data</h2><p>Control what this local demo stores.</p></div><ShieldCheck size={18} /></div>
              <SettingToggle title="Save history" description="Keep conversations in this browser. Turning this off removes the saved copy." checked={settings.saveHistory} onChange={() => setSettings((value) => ({ ...value, saveHistory: !value.saveHistory }))} />
              <div className="settings-divider" /><div className="settings-section-heading appearance-heading"><div><h2>Appearance</h2><p>Choose a color and density.</p></div><Sparkles size={18} /></div>
              <div className="accent-row" role="group" aria-label="Accent color">{accents.map((accent) => <button key={accent.id} data-accent={accent.id} aria-pressed={settings.accent === accent.id} onClick={() => setSettings((value) => ({ ...value, accent: accent.id }))}><i />{accent.label}</button>)}</div>
              <SettingToggle title="Compact layout" description="Reduce spacing across the workspace." checked={settings.compact} onChange={() => setSettings((value) => ({ ...value, compact: !value.compact }))} />
              <div className="settings-divider" /><div className="provider-row"><div><strong>AI provider</strong><p>{status.chat ? `Using ${status.model}. The API key stays on this computer.` : "No provider is connected. Add ANTHROPIC_API_KEY to .env.local and restart NOVA."}</p></div><span className={`not-connected${status.chat ? " connected" : ""}`}><span /> {status.chat ? "Connected" : "Not connected"}</span></div>
            </div>
            <button className="clear-data-button" onClick={() => { setConversations([]); setActiveId(null); setSavedNotice(true); window.setTimeout(() => setSavedNotice(false), 2600); }}>{savedNotice ? <><Check size={15} /> Local conversation history cleared</> : <><X size={15} /> Clear local conversation history</>}</button>
          </div>
        )}
      </section>
    </main>
  );
}

// Plain text with fenced code blocks shown as code.
function MessageText({ text }: { text: string }) {
  return <>{text.split("```").map((part, i) => i % 2
    ? <pre key={i}><code>{part.replace(/^[\w+#-]*\n/, "")}</code></pre>
    : part.trim() && <p key={i}>{part.trim()}</p>)}</>;
}

function SettingToggle({ title, description, checked, onChange, disabled = false }: { title: string; description: string; checked: boolean; onChange: () => void; disabled?: boolean }) {
  return <div className={`setting-row${disabled ? " setting-disabled" : ""}`}><div><strong>{title}</strong><p>{description}</p></div><button className={`toggle${checked ? " toggle-on" : ""}`} role="switch" aria-checked={checked} aria-label={title} disabled={disabled} onClick={onChange}><span /></button></div>;
}
