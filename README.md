<div align="center">

# ✦ NOVA AI

**Your intelligence, amplified.**

A responsive, dark futuristic assistant workspace.

![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Status](https://img.shields.io/badge/status-frontend_demo-e2af6c)

![NOVA AI welcome screen](docs/screenshot.png)

</div>

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current scope

- Chat workspace with local conversation history, search, copy and delete
- Command palette (`Ctrl` / `Cmd` + `K`)
- Prompt library with 12 starting points
- Image and code studios that help you write a prompt
- Four accent colors, compact layout, and settings that are remembered
- Status screen for future Windows computer access

## Make it real on your PC

1. Install [Node.js](https://nodejs.org).
2. Double-click `start-nova.cmd` (Windows). It creates `.env.local`; paste your `OLLAMA_API_KEY` (chat) and/or `ANTHROPIC_API_KEY` there. Computer access needs the Anthropic key.
3. NOVA opens at http://localhost:3000 and answers in chat.

### Computer access (Windows only)

Set `NOVA_COMPUTER_USE=1` in `.env.local` and restart. Then describe a task on the Computer access page. NOVA sends screenshots of your **main screen** to the AI provider and proposes one step at a time. **Every click and keystroke needs your approval**, and Stop ends the task.

Safeguards: the server only listens on `127.0.0.1` and rejects requests from other sites; your API key never reaches the browser; actions are limited to a fixed list. Still, close private windows first, never give it passwords or payment details, and treat on-screen text as a possible prompt injection. The Windows driver (`scripts/computer.ps1`) is untested on real hardware, so try a harmless task like Notepad first.

Without an API key, the app runs as a local demo: prompts are saved in your browser and nothing is sent anywhere.

Do not deploy this to a public host: the API routes are designed for local use only.
