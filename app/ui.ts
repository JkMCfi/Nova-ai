export type Section = "chat" | "library" | "images" | "code" | "computer" | "settings";

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const prompts = [
  { category: "Plan", title: "Turn an idea into a plan", text: "Help me turn this idea into a clear plan with first steps, risks and a timeline: " },
  { category: "Plan", title: "Plan my week", text: "Help me plan my week. My top three priorities are: " },
  { category: "Plan", title: "Weigh a decision", text: "Compare these options with pros, cons and what would change your answer: " },
  { category: "Write", title: "Draft a thoughtful message", text: "Help me draft a thoughtful message. Here is who it is for and what I want to say: " },
  { category: "Write", title: "Make it shorter", text: "Rewrite this to be half as long while keeping the meaning: " },
  { category: "Write", title: "Fix the tone", text: "Make this sound friendly and confident: " },
  { category: "Learn", title: "Explain it simply", text: "Explain this in simple terms with one everyday example: " },
  { category: "Learn", title: "Quiz me", text: "Quiz me with five questions, one at a time, about: " },
  { category: "Learn", title: "Study plan", text: "Make me a two-week study plan for: " },
  { category: "Code", title: "Explain this code", text: "Explain what this code does, step by step:\n" },
  { category: "Code", title: "Find the bug", text: "Find the bug in this code and explain the fix:\n" },
  { category: "Code", title: "Write tests", text: "Write tests covering the edge cases of this function:\n" },
];
