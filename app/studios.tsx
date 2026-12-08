"use client";

import { ReactNode, useState } from "react";
import { Check, Code2, Copy, Image as ImageIcon, Library, Monitor, Send, ShieldCheck } from "lucide-react";
import { copyText, prompts } from "./ui";

type UsePrompt = (text: string) => void;

function PageHead({ icon, eyebrow, title, description }: { icon: ReactNode; eyebrow: string; title: ReactNode; description: string }) {
  return <header className="studio-head"><div className="feature-mark">{icon}</div><div className="page-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></header>;
}

function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <fieldset className="chip-field">
      <legend>{label}</legend>
      <div>{options.map((option) => <button type="button" key={option} aria-pressed={value === option} onClick={() => onChange(option)}>{option}</button>)}</div>
    </fieldset>
  );
}

function PromptOutput({ text, ready, onUse }: { text: string; ready: boolean; onUse: UsePrompt }) {
  const [status, setStatus] = useState("");
  async function copy() {
    setStatus((await copyText(text)) ? "Copied" : "Select the text to copy");
    window.setTimeout(() => setStatus(""), 2000);
  }
  return (
    <div className="prompt-output">
      <span>Your prompt</span>
      <p>{text}</p>
      <div>
        <button type="button" onClick={copy} disabled={!ready}>{status === "Copied" ? <Check size={14} /> : <Copy size={14} />} {status || "Copy"}</button>
        <button type="button" className="primary" onClick={() => onUse(text)} disabled={!ready}><Send size={14} /> Use in chat</button>
      </div>
    </div>
  );
}

export function PromptLibrary({ onUse }: { onUse: UsePrompt }) {
  const [category, setCategory] = useState("All");
  const shown = prompts.filter((prompt) => category === "All" || prompt.category === category);
  return (
    <div className="studio-page">
      <PageHead icon={<Library size={21} />} eyebrow="PROMPT LIBRARY" title={<>Start with a <span>spark.</span></>} description="Pick a starting point, then make it your own." />
      <Chips label="Category" options={["All", "Plan", "Write", "Learn", "Code"]} value={category} onChange={setCategory} />
      <div className="library-grid">
        {shown.map((prompt) => (
          <button key={prompt.title} className={`library-card tone-${prompt.category.toLowerCase()}`} onClick={() => onUse(prompt.text)}>
            <small>{prompt.category}</small><strong>{prompt.title}</strong><span>{prompt.text.trim()}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const looks: Record<string, string> = { Cinematic: "cinematic lighting, film still", Watercolor: "soft watercolor, paper texture", "3D render": "polished 3D render, soft shadows", "Pixel art": "crisp pixel art, limited palette", Photo: "natural photograph, shallow depth of field" };

export function ImageStudio({ onUse }: { onUse: UsePrompt }) {
  const [idea, setIdea] = useState("");
  const [style, setStyle] = useState("Cinematic");
  const [ratio, setRatio] = useState("16:9");
  const text = `${idea.trim() || "Your idea"}, ${looks[style]}, aspect ratio ${ratio}`;
  return (
    <div className="studio-page">
      <PageHead icon={<ImageIcon size={21} />} eyebrow="IMAGE STUDIO" title={<>Make room for <span>imagination.</span></>} description="Shape an image prompt here. No image provider is connected, so nothing is generated yet." />
      <div className="studio-card studio-split">
        <div>
          <label htmlFor="image-idea">What do you want to see?</label>
          <textarea id="image-idea" rows={3} value={idea} onChange={(event) => setIdea(event.target.value)} placeholder="A lighthouse on a floating island at dusk" />
          <Chips label="Style" options={Object.keys(looks)} value={style} onChange={setStyle} />
          <Chips label="Shape" options={["1:1", "16:9", "9:16", "4:3"]} value={ratio} onChange={setRatio} />
        </div>
        <div className="canvas-area"><div className="canvas-frame" style={{ aspectRatio: ratio.replace(":", " / ") }}><ImageIcon size={26} /><span>{ratio} frame preview</span></div></div>
      </div>
      <PromptOutput text={text} ready={Boolean(idea.trim())} onUse={onUse} />
    </div>
  );
}

export function CodeStudio({ onUse }: { onUse: UsePrompt }) {
  const [task, setTask] = useState("Explain");
  const [language, setLanguage] = useState("TypeScript");
  const [code, setCode] = useState("");
  const text = `${task} this ${language} code:\n\n${code.trim() || "(paste your code above)"}`;
  const lines = code.split("\n").length;
  return (
    <div className="studio-page">
      <PageHead icon={<Code2 size={21} />} eyebrow="CODE ASSISTANT" title={<>From first thought to <span>first commit.</span></>} description="Prepare a clear coding question. Nothing is run or uploaded." />
      <div className="studio-card">
        <Chips label="Task" options={["Explain", "Debug", "Refactor", "Write tests for"]} value={task} onChange={setTask} />
        <Chips label="Language" options={["TypeScript", "Python", "C#", "Java", "HTML/CSS"]} value={language} onChange={setLanguage} />
        <div className="editor">
          <div><i /><i /><i /><span>{lines} {lines === 1 ? "line" : "lines"}</span></div>
          <textarea id="code-input" aria-label="Your code" rows={9} spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} placeholder="// Paste your code here" />
        </div>
      </div>
      <PromptOutput text={text} ready={Boolean(code.trim())} onUse={onUse} />
    </div>
  );
}

export function ComputerPage() {
  const bullets = ["Not available in this version", "No screen capture or remote control", "Designed with explicit permission and safety controls"];
  return (
    <div className="studio-page">
      <PageHead icon={<Monitor size={21} />} eyebrow="ON THE HORIZON" title={<>Your workspace, <span>within reach.</span></>} description="Computer access is a future capability. NOVA does not currently see, control, or interact with your device." />
      <div className="studio-card">
        {bullets.map((bullet) => <div className="feature-bullet" key={bullet}><span><Check size={12} /></span>{bullet}</div>)}
      </div>
      <p className="feature-footnote"><ShieldCheck size={13} /> NOVA will clearly identify when external services become available.</p>
    </div>
  );
}
