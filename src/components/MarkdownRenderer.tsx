"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Info, Lightbulb, AlertTriangle, ShieldAlert, Flame } from "lucide-react";

const CALLOUT_STYLES: Record<
  string,
  { label: string; border: string; bg: string; text: string; Icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  NOTE: {
    label: "Note",
    border: "border-blue-500/40",
    bg: "bg-blue-500/10",
    text: "text-blue-300",
    Icon: Info,
  },
  TIP: {
    label: "Tip",
    border: "border-emerald-500/40",
    bg: "bg-emerald-500/10",
    text: "text-emerald-300",
    Icon: Lightbulb,
  },
  IMPORTANT: {
    label: "Important",
    border: "border-purple-500/40",
    bg: "bg-purple-500/10",
    text: "text-purple-300",
    Icon: ShieldAlert,
  },
  WARNING: {
    label: "Warning",
    border: "border-amber-500/40",
    bg: "bg-amber-500/10",
    text: "text-amber-300",
    Icon: AlertTriangle,
  },
  CAUTION: {
    label: "Caution",
    border: "border-red-500/40",
    bg: "bg-red-500/10",
    text: "text-red-300",
    Icon: Flame,
  },
};

function extractPlainText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join("");
  if (React.isValidElement(node) && (node.props as any)?.children) {
    return extractPlainText((node.props as any).children);
  }
  return "";
}

function stripCalloutPrefix(children: React.ReactNode, tag: string): React.ReactNode {
  const arr = React.Children.toArray(children);
  let stripped = false;
  const regex = new RegExp(`^\\[!${tag}\\]\\s*\\n?`);

  return arr.map((child) => {
    if (stripped) return child;
    if (typeof child === "string" && regex.test(child)) {
      stripped = true;
      return child.replace(regex, "");
    }
    if (React.isValidElement(child) && (child.props as any)?.children) {
      const innerText = extractPlainText(child);
      if (regex.test(innerText.trimStart())) {
        stripped = true;
        const innerChildren = stripCalloutPrefix((child.props as any).children, tag);
        return React.cloneElement(child as React.ReactElement<any>, {}, innerChildren);
      }
    }
    return child;
  });
}

export default function MarkdownRenderer({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        blockquote({ children, ...props }) {
          const text = extractPlainText(children).trimStart();
          const match = text.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/);
          if (match) {
            const type = match[1];
            const style = CALLOUT_STYLES[type];
            const Icon = style.Icon;
            const cleaned = stripCalloutPrefix(children, type);
            return (
              <div
                className={`my-4 rounded-xl border ${style.border} ${style.bg} p-4 not-prose`}
              >
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-1.5 ${style.text}`}>
                  <Icon size={15} />
                  <span>{style.label}</span>
                </div>
                <div className="text-sm text-zinc-200 leading-relaxed [&>p]:m-0 [&>p+p]:mt-2">
                  {cleaned}
                </div>
              </div>
            );
          }
          return <blockquote {...props}>{children}</blockquote>;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
