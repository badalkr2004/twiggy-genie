"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Eye, EyeOff, Plug } from "lucide-react";
import { API_ORIGIN } from "@/lib/api";

type ClientId = "cursor" | "claude" | "vscode" | "codex" | "curl";
type OsKind = "windows" | "mac" | "linux";

function detectOs(): OsKind {
  if (typeof navigator === "undefined") return "linux";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "mac";
  return "linux";
}

function toBase64(str: string): string {
  if (typeof window === "undefined") return "";
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return window.btoa(binary);
}

interface ClientTab {
  id: ClientId;
  label: string;
  pathHint: Record<OsKind, string>;
  build: (url: string, token: string, os: OsKind) => string;
  deepLink?: (url: string, token: string) => { label: string; href: string };
}

const CLIENT_TABS: ClientTab[] = [
  {
    id: "cursor",
    label: "Cursor",
    pathHint: {
      windows: "%USERPROFILE%\\.cursor\\mcp.json",
      mac: "~/.cursor/mcp.json",
      linux: "~/.cursor/mcp.json",
    },
    build: (url, token) =>
      JSON.stringify(
        {
          mcpServers: {
            twiggy: {
              url,
              headers: {
                Authorization: `Bearer ${token}`,
              },
            },
          },
        },
        null,
        2,
      ),
    deepLink: (url, token) => {
      const cfg = JSON.stringify({
        url,
        headers: { Authorization: `Bearer ${token}` },
      });
      return {
        label: "Open in Cursor",
        href: `cursor://anysphere.cursor-deeplink/mcp/install?name=twiggy&config=${encodeURIComponent(toBase64(cfg))}`,
      };
    },
  },
  {
    id: "claude",
    label: "Claude",
    pathHint: {
      windows: "%APPDATA%\\Claude\\claude_desktop_config.json",
      mac: "~/Library/Application Support/Claude/claude_desktop_config.json",
      linux: "~/.config/Claude/claude_desktop_config.json",
    },
    build: (url, token) =>
      JSON.stringify(
        {
          mcpServers: {
            twiggy: {
              command: "npx",
              args: [
                "-y",
                "mcp-remote",
                url,
                "--header",
                `Authorization: Bearer ${token}`,
              ],
            },
          },
        },
        null,
        2,
      ),
  },
  {
    id: "vscode",
    label: "VS Code",
    pathHint: {
      windows: ".vscode\\mcp.json",
      mac: ".vscode/mcp.json",
      linux: ".vscode/mcp.json",
    },
    build: (url, token) =>
      JSON.stringify(
        {
          servers: {
            twiggy: {
              type: "http",
              url,
              headers: {
                Authorization: `Bearer ${token}`,
              },
            },
          },
        },
        null,
        2,
      ),
    deepLink: (url, token) => {
      const cfg = JSON.stringify({
        name: "twiggy",
        type: "http",
        url,
        headers: { Authorization: `Bearer ${token}` },
      });
      return {
        label: "Open in VS Code",
        href: `vscode:mcp/install?${encodeURIComponent(cfg)}`,
      };
    },
  },
  {
    id: "codex",
    label: "Codex",
    pathHint: {
      windows: "%USERPROFILE%\\.codex\\config.toml",
      mac: "~/.codex/config.toml",
      linux: "~/.codex/config.toml",
    },
    build: (url, token) =>
      `[mcp_servers.twiggy]\nurl = "${url}"\n\n[mcp_servers.twiggy.http_headers]\nAuthorization = "Bearer ${token}"`,
  },
  {
    id: "curl",
    label: "cURL",
    pathHint: {
      windows: "Run in PowerShell or CMD (single-line, no \\ escapes)",
      mac: "Run in Terminal (lists all 11 tools)",
      linux: "Run in terminal (lists all 11 tools)",
    },
    build: (url, token, os) =>
      os === "windows"
        ? `curl.exe -X POST "${url}" -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "Authorization: Bearer ${token}" -d "{\\"jsonrpc\\":\\"2.0\\",\\"id\\":1,\\"method\\":\\"tools/list\\",\\"params\\":{}}"`
        : `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -H "Accept: application/json, text/event-stream" \\\n  -H "Authorization: Bearer ${token}" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`,
  },
];

interface McpConnectCardProps {
  token: string;
  onNotify?: (msg: string, kind: "success" | "error") => void;
}

export function McpConnectCard({ token, onNotify }: McpConnectCardProps) {
  const [active, setActive] = useState<ClientId>("cursor");
  const [reveal, setReveal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"config" | "url" | null>(null);
  const [os, setOs] = useState<OsKind>("linux");

  useEffect(() => {
    setOs(detectOs());
  }, []);

  const mcpUrl = `${API_ORIGIN}/mcp`;
  const currentTab = CLIENT_TABS.find((t) => t.id === active) ?? CLIENT_TABS[0];

  const maskedToken = useMemo(() => {
    if (!token) return "YOUR_TOKEN";
    return `${token.slice(0, 6)}••••••••••••`;
  }, [token]);

  const displayedConfig = useMemo(
    () => currentTab.build(mcpUrl, reveal ? token : maskedToken, os),
    [currentTab, mcpUrl, reveal, token, maskedToken, os],
  );

  const realConfig = useMemo(
    () => currentTab.build(mcpUrl, token, os),
    [currentTab, mcpUrl, token, os],
  );

  const deepLink = useMemo(
    () => (currentTab.deepLink && token ? currentTab.deepLink(mcpUrl, token) : null),
    [currentTab, mcpUrl, token],
  );

  async function copy(text: string, key: "config" | "url", label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify?.(label, "success");
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onNotify?.("Could not copy", "error");
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4 space-y-3 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Plug className="h-3.5 w-3.5" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold leading-tight">
              One-click MCP setup
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Connect Cursor, Claude, VS Code, Codex, or cURL
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => copy(mcpUrl, "url", "MCP endpoint copied")}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-mono hover:bg-secondary transition-colors cursor-pointer"
          title="Copy MCP endpoint URL"
        >
          <span className="max-w-[170px] truncate">{mcpUrl}</span>
          {copiedKey === "url" ? (
            <Check className="h-3 w-3 text-[var(--safe)] shrink-0" />
          ) : (
            <Copy className="h-3 w-3 opacity-70 shrink-0" />
          )}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CLIENT_TABS.map((tab) => {
          const isSelected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActive(tab.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "border border-border bg-card hover:bg-secondary"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Code preview */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-border/60 bg-background/50">
          <span className="text-[11px] text-muted-foreground font-mono truncate">
            {currentTab.pathHint[os]}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {deepLink && (
              <a
                href={deepLink.href}
                className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-foreground hover:opacity-90 transition cursor-pointer"
              >
                <ExternalLink className="h-3 w-3" />
                <span>{deepLink.label}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setReveal((v) => !v)}
              aria-label={reveal ? "Hide token" : "Show token"}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold hover:bg-secondary transition-colors cursor-pointer"
            >
              {reveal ? (
                <EyeOff className="h-3 w-3" />
              ) : (
                <Eye className="h-3 w-3" />
              )}
              <span>{reveal ? "Hide" : "Show"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                copy(realConfig, "config", `${currentTab.label} config copied`)
              }
              className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-primary-foreground hover:opacity-90 transition cursor-pointer"
            >
              {copiedKey === "config" ? (
                <Check className="h-3 w-3" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedKey === "config" ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
        <pre className="p-3 text-[11px] leading-relaxed font-mono overflow-x-auto max-h-[210px] text-foreground">
          <code>{displayedConfig}</code>
        </pre>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Copy always includes your real bearer token even while hidden.
      </p>
    </div>
  );
}
