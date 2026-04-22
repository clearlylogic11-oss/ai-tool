// signal engine — final hardened version

let mode = "auto";

let historyCommands = [];
let historyIndex = -1;

const COMMANDS = [
  "/help","/clear","/now","/date","/time","/calc",
  "/rewrite","/judge","/plan","/next","/risk","/assume","/clarify"
];

const input = document.getElementById("input");
const output = document.getElementById("output");
const ghost = document.getElementById("ghost");

const HELP_TEXT = `
Core
  /now        date + time
  /date       current date
  /time       current time
  /calc       quick math

Thinking
  /rewrite    make tighter
  /judge      good or bad
  /plan       steps
  /next       do this next
  /risk       what breaks
  /assume     what you're assuming
  /clarify    make clear

System
  /help
  /clear
`.trim();

// 🔹 BOOT
if (!output.children.length) {
  appendAI("signal engine ready");
  appendAI("type /help");
}

window.addEventListener("click", () => input.focus());
window.addEventListener("load", () => input.focus());
input.addEventListener("input", updateGhost);
input.addEventListener("keydown", onKeyDown);

// 🔹 RENDER
function appendUser(text, isCommand) {
  const el = document.createElement("div");
  el.className = `user${isCommand ? " command" : ""}`;
  el.textContent = `› ${text}`;
  output.appendChild(el);
}

function appendAI(text = "", type = "default") {
  const el = document.createElement("div");
  el.className = `ai ${type}`;

  if (type === "judge") text = `→ ${text}`;
  if (type === "next") text = `⚡ ${text}`;

  el.textContent = text;
  output.appendChild(el);
  return el;
}

function appendPre(text, type = "plan") {
  const wrap = document.createElement("div");
  wrap.className = `ai ${type}`;

  const pre = document.createElement("pre");
  pre.textContent = text;

  wrap.appendChild(pre);
  output.appendChild(wrap);
}

// 🔹 TIME
function getNow() {
  const d = new Date();
  return {
    date: d.toLocaleDateString(),
    time: d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
  };
}

// 🔹 GHOST
function updateGhost() {
  const val = input.value.toLowerCase();
  if (!val.startsWith("/")) return (ghost.textContent = "");
  const match = COMMANDS.find(c => c.startsWith(val));
  ghost.textContent = match || "";
}

// 🔹 INPUT
async function onKeyDown(e) {
  if (e.key === "Tab") {
    e.preventDefault();
    const match = COMMANDS.find(c => c.startsWith(input.value.toLowerCase()));
    if (match) input.value = match;
    updateGhost();
    return;
  }

  if (e.key === "ArrowUp") {
    if (!historyCommands.length) return;
    historyIndex = Math.max(0, historyIndex - 1);
    input.value = historyCommands[historyIndex];
    return;
  }

  if (e.key === "ArrowDown") {
    if (!historyCommands.length) return;
    historyIndex = Math.min(historyCommands.length, historyIndex + 1);
    input.value = historyCommands[historyIndex] || "";
    return;
  }

  if (e.key !== "Enter") return;

  const text = input.value.trim();
  if (!text) return;

  const isCommand = text.startsWith("/");

  historyCommands.push(text);
  historyIndex = historyCommands.length;

  input.value = "";
  ghost.textContent = "";

  appendUser(text, isCommand);

  try {
    await handle(text);
  } catch {
    appendAI("error");
  }

  output.scrollTop = output.scrollHeight;
}

// 🔹 CORE AI
async function ai(prompt, text) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer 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"
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: text }
      ]
    })
  });

  const data = await res.json();
  return data.choices?.[0]?.message?.content.trim() || "error";
}

function baseThinking(extra = "") {
  return `
You are a ruthless operator.

Rules:
- no fluff
- real-world actions
- direct and specific

${extra}
`;
}

// 🔹 COMMANDS
const rewrite = (t) => ai(baseThinking("tighten wording. one line."), t);

const judge = async (t) => {
  const out = await ai(baseThinking(`
Judge this.
one line.
format: flaw; only works if condition
`), t);

  if (!out.includes("only works if") && !out.includes("unless")) {
    return "weak differentiation; only works if it solves real pain";
  }
  return out;
};

async function plan(t) {
  const out = await ai(baseThinking(`
Create a 3-step execution plan.

Rules:
- exactly 3 steps
- max 8 words per step
- one action per step
- no commas
- no "and"

Format:
1. ...
2. ...
3. ...
`), t);

  const lines = out?.split("\n").map(l => l.trim()).filter(Boolean);

  if (
    lines?.length === 3 &&
    lines.every((l, i) => l.startsWith(`${i + 1}.`))
  ) {
    return lines.join("\n");
  }

  return `1. Message 10 users asking current workflow
2. Show mockup and observe confusion
3. Ask one user to pay`;
}

const nextStep = async (t) => {
  const out = await ai(baseThinking(`
one immediate action.
under 10 minutes.
`), t);

  if (!out || out.length < 5) {
    return "message one real user and ask a direct question";
  }
  return out;
};

const risk = (t) => ai(baseThinking("biggest failure point. one line."), t);
const assume = (t) => ai(baseThinking("main assumption. one line."), t);
const clarify = (t) => ai(baseThinking("make clearer. one line."), t);

// 🔹 MAIN
async function handle(text) {
  const lower = text.toLowerCase();
  const { date, time } = getNow();

  if (lower === "/clear") return (output.innerHTML = "");
  if (lower === "/help") return appendPre(HELP_TEXT);

  if (lower === "/now") return appendAI(`${date} — ${time}`);
  if (lower === "/date") return appendAI(date);
  if (lower === "/time") return appendAI(time);

  if (lower.startsWith("/calc")) {
    try {
      return appendAI(eval(text.replace("/calc","")));
    } catch {
      return appendAI("invalid");
    }
  }

  if (lower.startsWith("/rewrite")) return appendAI(await rewrite(text.replace("/rewrite","")));
  if (lower.startsWith("/judge")) return appendAI(await judge(text.replace("/judge","")), "judge");
  if (lower.startsWith("/plan")) return appendPre(await plan(text.replace("/plan","")), "plan");
  if (lower.startsWith("/next")) return appendAI(await nextStep(text.replace("/next","")), "next");
  if (lower.startsWith("/risk")) return appendAI(await risk(text.replace("/risk","")));
  if (lower.startsWith("/assume")) return appendAI(await assume(text.replace("/assume","")));
  if (lower.startsWith("/clarify")) return appendAI(await clarify(text.replace("/clarify","")));

  const aiLine = appendAI("");
  aiLine.textContent = await ai("one line answer. no fluff.", text);
}