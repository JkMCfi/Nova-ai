"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, Code2, Command, Cpu,
  Image as ImageIcon, Layers3, Menu, MessageSquare, Monitor, MoreHorizontal,
  Plus, Search, Settings2, ShieldCheck, Sparkles, WandSparkles, X,
} from "lucide-react";

type Section = "chat" | "images" | "code" | "computer" | "settings";
type Message = { id: string; role: "user"; text: string; createdAt: number };
type Conversation = { id: string; title: string; updatedAt: number; messages: Message[] };

const STORAGE_KEY = "nova-ai-conversations-v1";
const navigation: { id: Section; label: string; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "AI Chat", icon: MessageSquare },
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
  const [settings, setSettings] = useState({ privateMode: true, memory: false, compact: false });

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) setConversations(JSON.parse(stored) as Conversation[]);
    } catch {
      // Ignore unavailable or malformed browser storage; the app remains usable for this session.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Storage can be disabled or full. Nothing is sent to a remote service.
    }
  }, [conversations, ready]);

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

  function submitPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    const now = Date.now();
    const message: Message = { id: crypto.randomUUID(), role: "user", text, createdAt: now };
    if (activeConversation) {
      setConversations((items) => items.map((item) => item.id === activeConversation.id
        ? { ...item, title: item.messages.length === 0 ? text.slice(0, 42) : item.title, updatedAt: now, messages: [...item.messages, message] }
        : item));
    } else {
      const conversation: Conversation = {
        id: crypto.randomUUID(), title: text.slice(0, 42), updatedAt: now, messages: [message],
      };
      setConversations((items) => [conversation, ...items]);
      setActiveId(conversation.id);
    }
    setInput("");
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
    <main className={`app-shell${settings.compact ? " compact-mode" : ""}`}>
      {sidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar${sidebarOpen ? " sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={2.2} /></div>
          <span className="brand-name">nova<span>ai</span></span>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={17} /></button>
        </div>

        <button className="new-chat-button" onClick={createChat}>
          <Plus size={17} /><span>New conversation</span><kbd><Command size={11} /> K</kbd>
        </button>

        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item${section === id ? " nav-item-active" : ""}`} onClick={() => openSection(id)}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {id === "computer" && <span className="soon-dot" title="Coming soon" />}
            </button>
          ))}
        </nav>

        <div className="history-heading"><span className="nav-caption">RECENT</span><button className="icon-button history-search" aria-label="Search conversations"><Search size={15} /></button></div>
        <div className="history-list">
          {groupedConversations.length === 0 ? (
            <p className="history-empty">Your conversations will appear here.</p>
          ) : groupedConversations.map(([group, items]) => (
            <div className="history-group" key={group}>
              <p className="history-date">{group}</p>
              {items.map((conversation) => (
                <button key={conversation.id} className={`history-item${activeId === conversation.id && section === "chat" ? " history-item-active" : ""}`} onClick={() => { setActiveId(conversation.id); setSection("chat"); setSidebarOpen(false); }}>
                  <MessageSquare size={14} /><span>{conversation.title || "New conversation"}</span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-icon"><Layers3 size={15} /></div>
            <div><strong>Your workspace</strong><span>Personal · Local demo</span></div>
            <MoreHorizontal size={17} className="plan-more" />
          </div>
          <button className={`nav-item settings-link${section === "settings" ? " nav-item-active" : ""}`} onClick={() => openSection("settings")}><Settings2 size={17} /><span>Settings</span></button>
          <div className="profile-row"><div className="avatar">N</div><div className="profile-copy"><strong>Nova user</strong><span>Local workspace</span></div><ChevronDown size={15} className="profile-chevron" /></div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button menu-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={19} /></button>
            <span className="breadcrumb">Workspace</span><span className="breadcrumb-slash">/</span>
            <span className="breadcrumb-current">{navigation.find((item) => item.id === section)?.label ?? "Settings"}</span>
          </div>
          <div className="topbar-right"><span className="connection-pill"><span /> Demo mode</span><button className="topbar-avatar" aria-label="Account">N</button></div>
        </header>

        {section === "chat" && (
          <div className="chat-workspace">
            <div className={`chat-scroll${activeConversation?.messages.length ? " has-messages" : ""}`}>
              {activeConversation?.messages.length ? (
                <div className="message-thread">
                  <div className="thread-label"><span className="thread-line" />Conversation <span className="thread-line" /></div>
                  {activeConversation.messages.map((message) => (
                    <article className="message-row user-message" key={message.id}>
                      <div className="avatar message-avatar">N</div><div className="message-content"><div className="message-meta"><strong>You</strong><span>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></div><p>{message.text}</p></div>
                    </article>
                  ))}
                  <div className="integration-notice inline-notice"><ShieldCheck size={17} /><p><strong>This is a local demo.</strong> Your prompt is saved in this browser only. No AI provider is connected, so NOVA has not generated a response.</p></div>
                </div>
              ) : (
                <div className="welcome-content">
                  <div className="welcome-orb"><div className="orb-core"><Sparkles size={23} /></div><span className="orb-ring ring-one" /><span className="orb-ring ring-two" /><span className="orb-glow" /></div>
                  <div className="eyebrow"><span className="eyebrow-dot" /> YOUR INTELLIGENCE, AMPLIFIED</div>
                  <h1>Good ideas start<br />with a <span>conversation.</span></h1>
                  <p className="welcome-subtitle">A focused space to think, create, and build.<br className="desktop-break" /> What would you like to explore today?</p>
                  <div className="suggestion-grid">
                    <button className="suggestion-card" onClick={() => setInput("Help me turn an idea into a clear plan") }><span className="suggestion-icon blue"><WandSparkles size={17} /></span><span><strong>Think it through</strong><small>Shape an idea into a plan</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                    <button className="suggestion-card" onClick={() => setInput("Help me draft a thoughtful message") }><span className="suggestion-icon violet"><MessageSquare size={17} /></span><span><strong>Find the right words</strong><small>Write with more clarity</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                    <button className="suggestion-card" onClick={() => setInput("Explain a complex topic in simple terms") }><span className="suggestion-icon cyan"><Cpu size={17} /></span><span><strong>Learn something new</strong><small>Make complexity feel simple</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                    <button className="suggestion-card" onClick={() => openSection("code")}><span className="suggestion-icon pink"><Code2 size={17} /></span><span><strong>Build something</strong><small>Explore the code workspace</small></span><ArrowUp size={15} className="suggestion-arrow" /></button>
                  </div>
                </div>
              )}
            </div>
            <div className="composer-wrap">
              <div className="composer-shell">
                <form className="composer-form" onSubmit={submitPrompt}>
                  <textarea aria-label="Message NOVA" placeholder="Message NOVA..." value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} rows={1} />
                  <div className="composer-toolbar"><div className="composer-tools"><button type="button" className="tool-chip" onClick={() => openSection("images")}><Plus size={15} /><span>Add</span></button><span className="composer-hint">Shift + Enter for a new line</span></div><button className="send-button" type="submit" disabled={!input.trim()} aria-label="Save prompt locally"><ArrowUp size={17} /></button></div>
                </form>
              </div>
              <div className="composer-disclaimer"><ShieldCheck size={12} /> Demo only — prompts stay in this browser. <button onClick={() => openSection("settings")}>Privacy details</button></div>
            </div>
          </div>
        )}

        {section === "images" && <FeaturePage icon={<ImageIcon size={21} />} eyebrow="CREATIVE WORKSPACE" title={<>Make room for<br /><span>imagination.</span></>} description="Turn a visual idea into a prompt, then connect an image provider when you’re ready." kind="Image studio" bullets={["Prompt drafting interface", "Image provider integration not configured", "Generated images are not available in this demo"]} />}
        {section === "code" && <FeaturePage icon={<Code2 size={21} />} eyebrow="DEVELOPER WORKSPACE" title={<>From first thought<br />to <span>first commit.</span></>} description="A dedicated space for coding workflows, designed to connect to a real AI service through a secure server API." kind="Code assistant" bullets={["Code generation is not connected", "No code is executed or uploaded", "Server-side provider integration required"]} />}
        {section === "computer" && <FeaturePage icon={<Monitor size={21} />} eyebrow="ON THE HORIZON" title={<>Your workspace,<br /><span>within reach.</span></>} description="Computer access is a future capability. NOVA does not currently see, control, or interact with your device." kind="Windows computer access" bullets={["Not available in this version", "No screen capture or remote control", "Designed with explicit permission and safety controls"]} />}
        {section === "settings" && (
          <div className="settings-page">
            <div className="page-eyebrow"><Settings2 size={14} /> PREFERENCES</div><h1 className="settings-title">Make NOVA <span>yours.</span></h1><p className="settings-intro">Your preferences are stored in this browser. There is no account or cloud sync in this demo.</p>
            <div className="settings-card"><div className="settings-section-heading"><div><h2>Privacy &amp; data</h2><p>Control what this local demo stores.</p></div><ShieldCheck size={18} /></div>
              <SettingToggle title="Private workspace" description="Conversation history stays in this browser." checked={settings.privateMode} onChange={() => setSettings((value) => ({ ...value, privateMode: !value.privateMode }))} />
              <SettingToggle title="Conversation memory" description="Future feature — memory is not active in this demo." checked={settings.memory} onChange={() => setSettings((value) => ({ ...value, memory: !value.memory }))} disabled />
              <div className="settings-divider" /><div className="settings-section-heading appearance-heading"><div><h2>Appearance</h2><p>Adjust your workspace density.</p></div><Sparkles size={18} /></div>
              <SettingToggle title="Compact layout" description="Reduce spacing across the workspace." checked={settings.compact} onChange={() => setSettings((value) => ({ ...value, compact: !value.compact }))} />
              <div className="settings-divider" /><div className="provider-row"><div><strong>AI provider</strong><p>No provider is connected. API keys must only be configured server-side.</p></div><span className="not-connected"><span /> Not connected</span></div>
            </div>
            <button className="clear-data-button" onClick={() => { setConversations([]); setActiveId(null); setSavedNotice(true); window.setTimeout(() => setSavedNotice(false), 2600); }}>{savedNotice ? <><Check size={15} /> Local conversation history cleared</> : <><X size={15} /> Clear local conversation history</>}</button>
          </div>
        )}
      </section>
    </main>
  );
}

function FeaturePage({ icon, eyebrow, title, description, kind, bullets }: { icon: React.ReactNode; eyebrow: string; title: React.ReactNode; description: string; kind: string; bullets: string[] }) {
  return <div className="feature-page"><div className="feature-mark">{icon}</div><div className="page-eyebrow">{eyebrow}</div><h1>{title}</h1><p className="feature-description">{description}</p><div className="feature-status-card"><div className="status-card-top"><div><span className="status-dot" /> NOT CONNECTED</div><span className="status-label">{kind}</span></div><div className="feature-divider" />{bullets.map((bullet) => <div className="feature-bullet" key={bullet}><span><Check size={12} /></span>{bullet}</div>)}<button className="notify-button" disabled>Coming in a future release <ArrowDown size={14} /></button></div><p className="feature-footnote"><ShieldCheck size={13} /> NOVA will clearly identify when external services become available.</p></div>;
}

function SettingToggle({ title, description, checked, onChange, disabled = false }: { title: string; description: string; checked: boolean; onChange: () => void; disabled?: boolean }) {
  return <div className={`setting-row${disabled ? " setting-disabled" : ""}`}><div><strong>{title}</strong><p>{description}</p></div><button className={`toggle${checked ? " toggle-on" : ""}`} role="switch" aria-checked={checked} aria-label={title} disabled={disabled} onClick={onChange}><span /></button></div>;
}
