"use strict";
require("dotenv").config();
const express = require("express");
const path = require("path");

const KEY = process.env.ANTHROPIC_API_KEY || "";
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const PORT = process.env.PORT || 3000;
const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_MIN || 20);

const SYSTEM =
  "You are StudySpark, a friendly and accurate AI study assistant for secondary school students. " +
  "Stay on educational topics, keep content age-appropriate, explain clearly with examples, " +
  "never invent facts (say when you are unsure), and follow the formatting instructions in the user's message exactly.";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "200kb" }));

// Security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
  );
  next();
});

// Simple in-memory rate limiter (per IP, per minute)
const hits = new Map();
function limiter(req, res, next) {
  const now = Date.now();
  const rec = hits.get(req.ip);
  if (!rec || now > rec.reset) {
    hits.set(req.ip, { count: 1, reset: now + 60000 });
    return next();
  }
  if (++rec.count > RATE_LIMIT) {
    return res.status(429).json({ code: "rate_limited", error: "Too many requests. Please wait a minute and try again." });
  }
  next();
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (n > v.reset) hits.delete(k); }, 60000).unref();

app.get("/api/health", (req, res) => res.json({ configured: Boolean(KEY) }));

app.post("/api/ai", limiter, async (req, res) => {
  if (!KEY) return res.status(503).json({ code: "not_configured", error: "The AI is awaiting setup: no API key is configured on the server." });

  const msgs = req.body && req.body.messages;
  const valid =
    Array.isArray(msgs) && msgs.length >= 1 && msgs.length <= 24 &&
    msgs.every((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.length > 0 && m.content.length <= 30000) &&
    msgs[0].role === "user" && msgs[msgs.length - 1].role === "user";
  if (!valid) return res.status(400).json({ code: "bad_request", error: "Invalid request." });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90000);
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-api-key": KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, system: SYSTEM, messages: msgs.map(({ role, content }) => ({ role, content })) }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("Anthropic API error", r.status, data && data.error);
      if (r.status === 429) return res.status(429).json({ code: "rate_limited", error: "The AI is busy. Please try again shortly." });
      if (r.status === 401 || r.status === 403) return res.status(502).json({ code: "server_error", error: "The server's AI key was rejected. Contact the site owner." });
      return res.status(502).json({ code: "server_error", error: "The AI service returned an error. Please try again." });
    }
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    res.json({ text });
  } catch (e) {
    console.error("AI request failed:", e.name);
    res.status(504).json({ code: "server_error", error: e.name === "AbortError" ? "The AI took too long to respond." : "Could not reach the AI service." });
  } finally {
    clearTimeout(timer);
  }
});

app.use(express.static(path.join(__dirname, "public")));
app.use((req, res) => res.status(404).send("Not found"));

app.listen(PORT, () => {
  console.log("StudySpark running on port " + PORT + (KEY ? "" : "  (WARNING: ANTHROPIC_API_KEY is not set)"));
});
