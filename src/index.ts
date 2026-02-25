#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const RATE_LIMIT_MS = 200;
let last = 0;

function getConfig() {
  const key = process.env.MAILGUN_API_KEY;
  const domain = process.env.MAILGUN_DOMAIN;
  if (!key || !domain) throw new Error("MAILGUN_API_KEY and MAILGUN_DOMAIN required");
  const region = process.env.MAILGUN_REGION === "eu" ? "api.eu.mailgun.net" : "api.mailgun.net";
  return { key, domain, base: `https://${region}/v3` };
}

async function mgFetch(path: string, method = "GET", form?: URLSearchParams): Promise<any> {
  const now = Date.now(); if (now - last < RATE_LIMIT_MS) await new Promise((r) => setTimeout(r, RATE_LIMIT_MS - (now - last)));
  last = Date.now();
  const { key, base } = getConfig();
  const opts: RequestInit = { method, headers: { Authorization: `Basic ${btoa(`api:${key}`)}` } };
  if (form) opts.body = form;
  const res = await fetch(`${base}${path}`, opts);
  if (!res.ok) throw new Error(`Mailgun ${res.status}: ${(await res.text()).slice(0, 500)}`);
  return res.json();
}

const server = new McpServer({ name: "mcp-mailgun", version: "1.0.0" });

server.tool("send_email", "Send an email via Mailgun.", {
  to: z.string(), subject: z.string(), text: z.string().optional(), html: z.string().optional(),
  from: z.string().optional().describe("From address (default: mailgun@DOMAIN)"),
  cc: z.string().optional(), bcc: z.string().optional(), replyTo: z.string().optional(),
}, async ({ to, subject, text, html, from, cc, bcc, replyTo }) => {
  const { domain } = getConfig();
  const f = new URLSearchParams({ to, subject, from: from || `mailgun@${domain}` });
  if (text) f.set("text", text);
  if (html) f.set("html", html);
  if (!text && !html) throw new Error("Provide text or html");
  if (cc) f.set("cc", cc);
  if (bcc) f.set("bcc", bcc);
  if (replyTo) f.set("h:Reply-To", replyTo);
  const d = await mgFetch(`/${domain}/messages`, "POST", f);
  return { content: [{ type: "text" as const, text: JSON.stringify(d, null, 2) }] };
});

server.tool("get_events", "Get recent email events (delivered, bounced, etc.).", {
  event: z.enum(["delivered", "failed", "opened", "clicked", "bounced", "complained", "stored"]).optional(),
  limit: z.number().min(1).max(300).default(20),
}, async ({ event, limit }) => {
  const { domain } = getConfig();
  const p = new URLSearchParams({ limit: String(limit) });
  if (event) p.set("event", event);
  const d = await mgFetch(`/${domain}/events?${p}`);
  const events = d.items?.map((e: any) => ({
    event: e.event, timestamp: e.timestamp, recipient: e.recipient,
    subject: e.message?.headers?.subject, deliveryStatus: e["delivery-status"]?.message?.slice(0, 200),
  }));
  return { content: [{ type: "text" as const, text: JSON.stringify(events, null, 2) }] };
});

server.tool("get_stats", "Get email sending statistics.", {
  event: z.string().default("delivered,failed,opened,clicked"),
  duration: z.string().default("7d").describe("Duration (e.g. '7d', '1m')"),
}, async ({ event, duration }) => {
  const { domain } = getConfig();
  const d = await mgFetch(`/${domain}/stats/total?event=${event}&duration=${duration}`);
  return { content: [{ type: "text" as const, text: JSON.stringify(d.stats, null, 2) }] };
});

server.tool("validate_email", "Validate an email address (requires Mailgun validation).", {
  email: z.string(),
}, async ({ email }) => {
  const { key } = getConfig();
  const res = await fetch(`https://api.mailgun.net/v4/address/validate?address=${encodeURIComponent(email)}`, {
    headers: { Authorization: `Basic ${btoa(`api:${key}`)}` },
  });
  const d = await res.json();
  return { content: [{ type: "text" as const, text: JSON.stringify(d, null, 2) }] };
});

server.tool("list_domains", "List configured Mailgun domains.", {}, async () => {
  const d = await mgFetch("/domains");
  return { content: [{ type: "text" as const, text: JSON.stringify(d.items?.map((dom: any) => ({
    name: dom.name, state: dom.state, type: dom.type, createdAt: dom.created_at,
  })), null, 2) }] };
});

async function main() { const t = new StdioServerTransport(); await server.connect(t); }
main().catch((e) => { console.error("Fatal:", e); process.exit(1); });
