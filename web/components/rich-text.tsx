"use client";

import React from "react";

/**
 * Parses inline markdown (**bold**, *italic*, `code`, and ₹ prices) safely
 * into React nodes without dangerouslySetInnerHTML.
 */
function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|₹[\d,]+(?:\.\d{1,2})?)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-bold text-foreground">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key++} className="italic text-foreground/90">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <span
          key={key++}
          className="rounded-md bg-secondary px-1.5 py-0.5 text-[12px] font-semibold text-foreground"
        >
          {token.slice(1, -1)}
        </span>,
      );
    } else if (token.startsWith("₹")) {
      nodes.push(
        <span
          key={key++}
          className="font-extrabold tabular-nums text-foreground"
        >
          {token}
        </span>,
      );
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith("|") && t.endsWith("|") && t.split("|").length >= 3;
}

function isSeparatorRow(line: string): boolean {
  const t = line.trim();
  return /^\|(?:\s*:?-+:?\s*\|)+$/.test(t);
}

function parseCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split("|")
    .map((c) => c.trim());
}

/**
 * Clean, human-friendly block markdown renderer for Genie responses.
 */
export function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const raw = lines[i].trim();
    if (!raw) {
      i++;
      continue;
    }

    // Markdown table (tolerates optional blank lines between rows)
    if (isTableRow(raw)) {
      const tableRows: string[] = [];
      while (i < lines.length) {
        const curr = lines[i].trim();
        if (!curr) {
          // peek ahead for another table row
          let j = i + 1;
          while (j < lines.length && !lines[j].trim()) j++;
          if (j < lines.length && isTableRow(lines[j])) {
            i = j;
            continue;
          }
          break;
        }
        if (isTableRow(curr)) {
          tableRows.push(curr);
          i++;
          continue;
        }
        break;
      }

      if (tableRows.length >= 2) {
        const hasSep = isSeparatorRow(tableRows[1]);
        const headers = parseCells(tableRows[0]);
        const bodyRows = tableRows
          .slice(hasSep ? 2 : 1)
          .filter((r) => !isSeparatorRow(r))
          .map(parseCells);

        blocks.push(
          <div
            key={key++}
            className="overflow-x-auto rounded-xl border border-border/80 bg-card my-1"
          >
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-background/70 border-b border-border/70">
                  {headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className={`px-3 py-2 font-bold text-muted-foreground ${
                        hIdx === headers.length - 1 ? "text-right" : "text-left"
                      }`}
                    >
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {bodyRows.map((row, rIdx) => {
                  const isTotal = /total/i.test(row[0] ?? "");
                  return (
                    <tr
                      key={rIdx}
                      className={
                        isTotal ? "bg-accent/50 font-extrabold" : "hover:bg-background/40"
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 ${
                            cIdx === row.length - 1
                              ? "text-right tabular-nums"
                              : "text-left"
                          } ${isTotal ? "text-foreground" : "text-foreground/90"}`}
                        >
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>,
        );
        continue;
      }
    }

    // Callout / heads-up warning line
    if (raw.startsWith("⚠️")) {
      blocks.push(
        <div
          key={key++}
          className="rounded-xl bg-[var(--pastel-butter)]/70 border border-amber-500/25 px-3 py-2 text-xs sm:text-sm leading-relaxed text-[#5c3d00] dark:text-amber-100"
        >
          {renderInline(raw)}
        </div>,
      );
      i++;
      continue;
    }

    // Headings
    const heading = /^(#{1,3})\s+(.+)$/.exec(raw);
    if (heading) {
      blocks.push(
        <h4
          key={key++}
          className="text-sm font-extrabold tracking-tight text-foreground pt-1"
        >
          {renderInline(heading[2])}
        </h4>,
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(raw)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="text-foreground/90">{renderInline(item)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(raw)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={key++} className="space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground tabular-nums">
                {idx + 1}
              </span>
              <span className="text-foreground/90">{renderInline(item)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={key++} className="text-sm leading-relaxed text-foreground/90">
        {renderInline(raw)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-2">{blocks}</div>;
}
