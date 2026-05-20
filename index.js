import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";

const PORT = process.env.PORT || 3001;
const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-4-7";
const MAX_TURNS = 40;
const SYSTEM_PROMPT =
  "You are a friendly, concise assistant embedded on a website. " +
  "Answer questions directly. If you don't know, say so. Keep replies short unless asked for detail.";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Missing ANTHROPIC_API_KEY. Set it in server/.env");
  process.exit(1);
}

const client = new Anthropic();
const sessions = new Map();

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, model: MODEL });
});

app.post("/api/session", (_req, res) => {
  const sessionId = randomUUID();
  sessions.set(sessionId, []);
  res.json({ sessionId });
});

app.post("/api/chat", async (req, res) => {
  const { sessionId: incomingId, message } = req.body ?? {};

  if (typeof message !== "string" || message.trim() === "") {
    return res.status(400).json({ error: "message is required" });
  }

  const sessionId = incomingId && sessions.has(incomingId) ? incomingId : randomUUID();
  if (!sessions.has(sessionId)) sessions.set(sessionId, []);
  const history = sessions.get(sessionId);

  history.push({ role: "user", content: message });

  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      thinking: { type: "adaptive" },
      system: SYSTEM_PROMPT,
      messages: history,
    });

    const reply = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");

    history.push({ role: "assistant", content: response.content });

    if (history.length > MAX_TURNS * 2) {
      history.splice(0, history.length - MAX_TURNS * 2);
    }

    res.json({
      sessionId,
      reply,
      usage: response.usage,
      stop_reason: response.stop_reason,
    });
  } catch (err) {
    history.pop();

    if (err instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${err.status}:`, err.message);
      return res.status(err.status ?? 500).json({
        error: err.message,
        type: err.type ?? "api_error",
      });
    }
    console.error("Unexpected error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/api/reset", (req, res) => {
  const { sessionId } = req.body ?? {};
  if (sessionId) sessions.delete(sessionId);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Chatbot server listening on http://localhost:${PORT} (model: ${MODEL})`);
});
<script>
  (function(d, s, o, f, js, fjs) {
    const origin = 'https://agent-chat.plivo.com'
    js = d.createElement(s), fjs = d.getElementsByTagName(s)[0]
    js.id = o
    js.src = origin + f
    js.async = 1
    fjs.parentNode.insertBefore(js, fjs)
    js.onload = (e) => (_moduleAC.init(origin))
  }(document, 'script', '_ac', '/assets/js/widget.js'))
  window.__C_CHAT_CONFIG = {
    appInfo: {
      appId: 'ec44eb38-ff3b-4469-8125-82b9e8c8b93b',
      appKey: '7ae9932e7d2fda8a812509c6be3b38f67d98ded0497571c502fe4c69f970d784',
      region: 'ap-south-1',
      device: 'web'
    },
  }
</script>
