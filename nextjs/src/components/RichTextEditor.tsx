"use client";

import {
  CodeIcon,
  Eraser01Icon,
  Heading01Icon,
  Heading02Icon,
  Heading03Icon,
  Image01Icon,
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  Link01Icon,
  QuoteDownIcon,
  SourceCodeIcon,
  TextBoldIcon,
  TextItalicIcon,
  TextUnderlineIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Fragment,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ModalActions,
  ModalButton,
  ModalHeader,
  ModalShell,
} from "@/components/ui/ModalShell";
import {
  estimateReadingMinutes,
  getWordCount,
  stripHtmlToText,
} from "@/lib/format";
import { uploadImage } from "@/lib/api";
import { ROUNDED_INPUT } from "@/lib/ui";

export interface RichTextEditorHandle {
  focus: () => void;
}

interface RichTextEditorProps {
  id?: string;
  postId?: string;
  ref?: React.Ref<RichTextEditorHandle>;
  value: string;
  onChange: (nextValue: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  error?: string;
  describedBy?: string;
  placeholder?: string;
}

const PROSE_SURFACE_CLASSES =
  "[&_h1]:font-sans [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:leading-tight [&_h1]:text-base-content [&_h1]:mt-8 [&_h1]:mb-4 [&_h2]:font-sans [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:leading-snug [&_h2]:text-base-content [&_h2]:mt-7 [&_h2]:mb-3 [&_h3]:font-sans [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:leading-snug [&_h3]:text-base-content [&_h3]:mt-5 [&_h3]:mb-2.5 [&_h4]:font-sans [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:tracking-tight [&_h4]:text-base-content [&_h4]:mt-4 [&_h4]:mb-2 [&_p]:mb-4 [&_p]:leading-relaxed [&_strong]:font-bold [&_strong]:text-base-content [&_b]:font-bold [&_b]:text-base-content [&_em]:italic [&_i]:italic [&_u]:underline [&_u]:underline-offset-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_li]:mb-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:font-medium [&_blockquote]:text-base-content/80 [&_blockquote]:my-4 [&_pre]:rounded-xl [&_pre]:bg-base-300 [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:overflow-x-auto [&_pre]:my-4 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:font-medium [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_img]:my-5 [&_img]:w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-base-content/10";

const BLOCKED_CONTAINER_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
  "template",
]);

const ALLOWED_RENDER_TAGS = new Set([
  "p",
  "br",
  "h1",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "a",
  "hr",
  "img",
  "div",
  "span",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

const TEXT_ENTITY_DECODE: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#039;": "'",
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": "\u00A0",
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(
      /&(amp|lt|gt|quot|#039|#39|apos|nbsp);/gi,
      (m) => TEXT_ENTITY_DECODE[m.toLowerCase()] ?? m,
    )
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff
        ? String.fromCodePoint(n)
        : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff
        ? String.fromCodePoint(n)
        : "";
    });
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isSafeHref(rawHref: string): boolean {
  const normalized = decodeHtmlEntities(rawHref).trim().replace(/[\u0000-\u001F\u007F\s]+/g, "");
  if (!normalized) return false;
  if (normalized.startsWith("#")) return true;
  if (normalized.startsWith("/") && !normalized.startsWith("//")) return true;
  return /^(https?:|mailto:)/i.test(normalized);
}

function extractSafeHref(rawAttrChunk: string): string | null {
  const match = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(
    rawAttrChunk,
  );
  const rawVal = match ? (match[1] ?? match[2] ?? match[3] ?? "") : "";
  const decoded = decodeHtmlEntities(rawVal).trim();
  return isSafeHref(decoded) ? decoded : null;
}

function isSafeImageSrc(rawSrc: string): boolean {
  const normalized = decodeHtmlEntities(rawSrc)
    .trim()
    .replace(/[\u0000-\u001F\u007F\s]+/g, "");
  if (!normalized) return false;
  if (normalized.startsWith("/") && !normalized.startsWith("//")) return true;
  return /^https?:\/\//i.test(normalized);
}

function extractAttribute(rawAttrChunk: string, name: string): string | null {
  const match = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`,
    "i",
  ).exec(rawAttrChunk);
  const rawVal = match ? (match[1] ?? match[2] ?? match[3] ?? "") : "";
  const decoded = decodeHtmlEntities(rawVal).trim();
  return decoded || null;
}

interface AstTextNode {
  type: "text";
  text: string;
}

interface AstElementNode {
  type: "element";
  tag: string;
  href?: string;
  src?: string;
  alt?: string;
  children: AstNode[];
}

type AstNode = AstTextNode | AstElementNode;

function stripBlockedElementsAndComments(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    .replace(
      /<(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*\/?>/gi,
      "",
    );
}

function parseSafeHtmlAst(rawHtml: string): AstNode[] {
  const cleaned = stripBlockedElementsAndComments(rawHtml);
  const root: AstElementNode = { type: "element", tag: "root", children: [] };
  const stack: AstElementNode[] = [root];

  const tagRegex = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^<>]*)?)\s*(\/?)>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = decodeHtmlEntities(cleaned.slice(lastIndex, match.index));
      if (textChunk) {
        stack[stack.length - 1].children.push({ type: "text", text: textChunk });
      }
    }

    lastIndex = tagRegex.lastIndex;

    const isClosing = match[1] === "/";
    const tag = match[2].toLowerCase();
    const attrChunk = match[3] ?? "";
    const isSelfClosing = match[4] === "/" || VOID_TAGS.has(tag);

    if (BLOCKED_CONTAINER_TAGS.has(tag) || !ALLOWED_RENDER_TAGS.has(tag)) {
      continue;
    }

    if (isClosing) {
      for (let i = stack.length - 1; i >= 1; i -= 1) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const node: AstElementNode = {
      type: "element",
      tag,
      children: [],
    };

    if (tag === "a") {
      const safeHref = extractSafeHref(attrChunk);
      if (safeHref) {
        node.href = safeHref;
      }
    }

    if (tag === "img") {
      const src = extractAttribute(attrChunk, "src");
      if (!src || !isSafeImageSrc(src)) {
        continue;
      }
      node.src = src;
      node.alt = extractAttribute(attrChunk, "alt")?.slice(0, 255) ?? "";
    }

    stack[stack.length - 1].children.push(node);

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  if (lastIndex < cleaned.length) {
    const tailText = decodeHtmlEntities(cleaned.slice(lastIndex));
    if (tailText) {
      stack[stack.length - 1].children.push({ type: "text", text: tailText });
    }
  }

  return root.children;
}

function serializeAstToHtml(nodes: AstNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") {
        return escapeHtmlText(node.text);
      }
      if (VOID_TAGS.has(node.tag)) {
        if (node.tag === "img") {
          if (!node.src) return "";
          return `<img src="${escapeHtmlText(node.src)}" alt="${escapeHtmlText(node.alt ?? "")}">`;
        }
        return `<${node.tag}>`;
      }
      const inner = serializeAstToHtml(node.children);
      if (node.tag === "a") {
        if (!node.href) return inner;
        const externalAttrs = /^https?:/i.test(node.href)
          ? ' target="_blank" rel="noopener noreferrer"'
          : "";
        return `<a href="${escapeHtmlText(node.href)}"${externalAttrs}>${inner}</a>`;
      }
      return `<${node.tag}>${inner}</${node.tag}>`;
    })
    .join("");
}

function normalizeContentToEditorHtml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    return serializeAstToHtml(parseSafeHtmlAst(trimmed));
  }

  return trimmed
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtmlText(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function renderAstNodesToReact(nodes: AstNode[], prefix: string): React.ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${prefix}-${index}`;
    if (node.type === "text") {
      return <Fragment key={key}>{node.text}</Fragment>;
    }

    const children = renderAstNodesToReact(node.children, key);

    switch (node.tag) {
      case "br":
        return <br key={key} />;
      case "hr":
        return <hr key={key} className="my-6 border-base-content/15" />;
      case "img":
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={key}
            src={node.src}
            alt={node.alt ?? ""}
            loading="lazy"
            className="my-5 w-full rounded-xl border border-base-content/10"
          />
        );
      case "p":
        return <p key={key}>{children}</p>;
      case "h1":
        return (
          <h1
            key={key}
            className="mt-8 mb-4 font-sans text-3xl leading-tight font-bold tracking-tight text-base-content"
          >
            {children}
          </h1>
        );
      case "h2":
        return (
          <h2
            key={key}
            className="mt-7 mb-3 font-sans text-2xl leading-snug font-bold tracking-tight text-base-content"
          >
            {children}
          </h2>
        );
      case "h3":
        return (
          <h3
            key={key}
            className="mt-5 mb-2.5 font-sans text-xl leading-snug font-semibold tracking-tight text-base-content"
          >
            {children}
          </h3>
        );
      case "h4":
        return (
          <h4
            key={key}
            className="mt-4 mb-2 font-sans text-lg leading-snug font-semibold tracking-tight text-base-content"
          >
            {children}
          </h4>
        );
      case "strong":
      case "b":
        return (
          <strong key={key} className="font-bold text-base-content">
            {children}
          </strong>
        );
      case "em":
      case "i":
        return (
          <em key={key} className="italic">
            {children}
          </em>
        );
      case "u":
        return (
          <u key={key} className="underline underline-offset-4">
            {children}
          </u>
        );
      case "s":
      case "del":
        return <del key={key}>{children}</del>;
      case "ul":
        return <ul key={key}>{children}</ul>;
      case "ol":
        return <ol key={key}>{children}</ol>;
      case "li":
        return <li key={key}>{children}</li>;
      case "blockquote":
        return <blockquote key={key}>{children}</blockquote>;
      case "pre":
        return <pre key={key}>{children}</pre>;
      case "code":
        return <code key={key}>{children}</code>;
      case "a": {
        if (!node.href) {
          return <span key={key}>{children}</span>;
        }
        const isExternal = /^https?:/i.test(node.href);
        return (
          <a
            key={key}
            href={node.href}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
          >
            {children}
          </a>
        );
      }
      case "div":
        return <div key={key}>{children}</div>;
      default:
        return <span key={key}>{children}</span>;
    }
  });
}

export function RichContentRenderer({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const trimmed = content.trim();
  if (!trimmed) {
    return null;
  }

  const hasHtmlTags = /<[a-z][\s\S]*>/i.test(trimmed);

  if (!hasHtmlTags) {
    const paragraphs = trimmed
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .filter(Boolean);

    return (
      <div
        className={`text-base leading-relaxed text-base-content/90 ${PROSE_SURFACE_CLASSES} ${className}`.trim()}
      >
        {paragraphs.map((paragraph, pIdx) => {
          const lines = paragraph.split("\n");
          return (
            <p key={`plain-${pIdx}`}>
              {lines.map((line, lIdx) => (
                <Fragment key={`line-${pIdx}-${lIdx}`}>
                  {lIdx > 0 && <br />}
                  {line}
                </Fragment>
              ))}
            </p>
          );
        })}
      </div>
    );
  }

  const ast = parseSafeHtmlAst(trimmed);

  return (
    <div
      className={`text-base leading-relaxed text-base-content/90 ${PROSE_SURFACE_CLASSES} ${className}`.trim()}
    >
      {renderAstNodesToReact(ast, "rich")}
    </div>
  );
}

export default function RichTextEditor({
  id,
  postId,
  ref,
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
  describedBy,
  placeholder = "Tuliskan pembahasan lengkap, subjudul, poin, kutipan, atau potongan kode...",
}: RichTextEditorProps) {
  const [mode, setMode] = useState<"visual" | "html">("visual");
  const [isLinkBarOpen, setIsLinkBarOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isImageBarOpen, setIsImageBarOpen] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageAltInput, setImageAltInput] = useState("");
  const [imageError, setImageError] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const htmlTextareaRef = useRef<HTMLTextAreaElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const linkDialogRef = useRef<HTMLDialogElement>(null);
  const imageDialogRef = useRef<HTMLDialogElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastSyncedValueRef = useRef<string>("");
  const linkTitleId = useId();
  const imageTitleId = useId();

  useEffect(() => {
    const dialog = linkDialogRef.current;
    if (!dialog) return;
    if (isLinkBarOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isLinkBarOpen && dialog.open) {
      dialog.close();
    }
  }, [isLinkBarOpen]);

  useEffect(() => {
    const dialog = imageDialogRef.current;
    if (!dialog) return;
    if (isImageBarOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isImageBarOpen && dialog.open) {
      dialog.close();
    }
  }, [isImageBarOpen]);

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (mode === "html") {
        htmlTextareaRef.current?.focus();
      } else {
        editorRef.current?.focus();
      }
    },
  }));

  useEffect(() => {
    if (mode !== "visual") return;
    const editorEl = editorRef.current;
    if (!editorEl) return;

    if (value === lastSyncedValueRef.current) {
      return;
    }

    const normalizedHtml = normalizeContentToEditorHtml(value);
    if (editorEl.innerHTML !== normalizedHtml) {
      editorEl.innerHTML = normalizedHtml;
    }
    lastSyncedValueRef.current = value;
  }, [value, mode]);

  const syncFromEditorDom = () => {
    const editorEl = editorRef.current;
    if (!editorEl) return;

    const rawHtml = editorEl.innerHTML;
    const plainText = stripHtmlToText(rawHtml);
    const nextValue = plainText === "" ? "" : rawHtml;

    lastSyncedValueRef.current = nextValue;
    onChange(nextValue);
  };

  const execEditorCommand = (command: string, commandValue?: string) => {
    if (disabled || mode !== "visual") return;
    const editorEl = editorRef.current;
    if (!editorEl) return;

    editorEl.focus();
    document.execCommand(command, false, commandValue);
    syncFromEditorDom();
  };

  const handleInsertCodeBlock = () => {
    if (disabled || mode !== "visual") return;
    const editorEl = editorRef.current;
    if (!editorEl) return;

    editorEl.focus();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      execEditorCommand("formatBlock", "pre");
      return;
    }

    const range = selection.getRangeAt(0);
    if (!editorEl.contains(range.commonAncestorContainer)) {
      execEditorCommand("formatBlock", "pre");
      return;
    }

    const selectedText = selection.toString() || "// Tuliskan kode di sini";
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = selectedText;
    pre.appendChild(code);

    range.deleteContents();
    range.insertNode(pre);

    const trailingParagraph = document.createElement("p");
    trailingParagraph.appendChild(document.createElement("br"));
    pre.after(trailingParagraph);

    const nextRange = document.createRange();
    nextRange.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(nextRange);

    syncFromEditorDom();
  };

  const handleClearFormatting = () => {
    if (disabled || mode !== "visual") return;
    const editorEl = editorRef.current;
    if (!editorEl) return;

    editorEl.focus();
    document.execCommand("removeFormat");
    document.execCommand("formatBlock", false, "p");
    syncFromEditorDom();
  };

  const handleToggleLinkBar = () => {
    if (disabled || mode !== "visual") return;

    if (isLinkBarOpen) {
      setIsLinkBarOpen(false);
      setLinkError(null);
      return;
    }

    setIsImageBarOpen(false);

    const selection = window.getSelection();
    if (
      selection &&
      selection.rangeCount > 0 &&
      editorRef.current?.contains(selection.getRangeAt(0).commonAncestorContainer)
    ) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }

    setLinkUrlInput("https://");
    setLinkError(null);
    setIsLinkBarOpen(true);
  };

  const handleApplyLink = () => {
    const trimmedUrl = linkUrlInput.trim();
    if (!trimmedUrl) {
      setLinkError("Masukkan alamat URL tautan terlebih dahulu.");
      return;
    }

    const candidateUrl =
      /^(https?:|mailto:|\/|#)/i.test(trimmedUrl)
        ? trimmedUrl
        : `https://${trimmedUrl}`;

    if (!isSafeHref(candidateUrl)) {
      setLinkError("Gunakan skema URL yang aman (https://, http://, atau /).");
      return;
    }

    const editorEl = editorRef.current;
    if (!editorEl) return;

    editorEl.focus();
    const selection = window.getSelection();

    if (savedRangeRef.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
    }

    if (selection && !selection.isCollapsed) {
      document.execCommand("createLink", false, candidateUrl);
    } else if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const anchor = document.createElement("a");
      anchor.href = candidateUrl;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = candidateUrl;
      range.insertNode(anchor);

      const space = document.createTextNode(" ");
      anchor.after(space);

      const afterRange = document.createRange();
      afterRange.setStartAfter(space);
      afterRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(afterRange);
    }

    savedRangeRef.current = null;
    setIsLinkBarOpen(false);
    setLinkUrlInput("");
    setLinkError(null);
    syncFromEditorDom();
  };

  const insertImageAtSavedRange = (src: string, alt: string) => {
    const editorEl = editorRef.current;
    if (!editorEl) return;

    editorEl.focus();
    const selection = window.getSelection();

    if (savedRangeRef.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
    }

    const range =
      selection && selection.rangeCount > 0
        ? selection.getRangeAt(0)
        : null;

    const image = document.createElement("img");
    image.src = src;
    image.alt = alt;

    if (range && editorEl.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      range.insertNode(image);

      const trailing = document.createElement("p");
      trailing.appendChild(document.createElement("br"));
      image.after(trailing);

      const afterRange = document.createRange();
      afterRange.setStart(trailing, 0);
      afterRange.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(afterRange);
    } else {
      editorEl.appendChild(image);
    }

    savedRangeRef.current = null;
    syncFromEditorDom();
  };

  const closeImageBar = () => {
    setIsImageBarOpen(false);
    setImageUrlInput("");
    setImageAltInput("");
    setImageError(null);
  };

  const handleToggleImageBar = () => {
    if (disabled || mode !== "visual") return;

    if (isImageBarOpen) {
      closeImageBar();
      return;
    }

    setIsLinkBarOpen(false);

    const selection = window.getSelection();
    if (
      selection &&
      selection.rangeCount > 0 &&
      editorRef.current?.contains(selection.getRangeAt(0).commonAncestorContainer)
    ) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }

    setImageUrlInput("");
    setImageAltInput("");
    setImageError(null);
    setIsImageBarOpen(true);
  };

  const handleInsertImageFromUrl = () => {
    const trimmedUrl = imageUrlInput.trim();
    if (!trimmedUrl) {
      setImageError("Masukkan URL gambar terlebih dahulu.");
      return;
    }

    const candidateUrl = /^(https?:|\/)/i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    if (!isSafeImageSrc(candidateUrl)) {
      setImageError("Gunakan URL gambar http(s) atau path yang diawali /.");
      return;
    }

    insertImageAtSavedRange(candidateUrl, imageAltInput.trim());
    closeImageBar();
  };

  const handleImageFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setImageError("Format gambar harus PNG, JPG, atau WebP.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError("Ukuran gambar maksimal 5 MB.");
      return;
    }

    setImageError(null);
    setIsUploadingImage(true);
    try {
      const url = await uploadImage(file, { type: "artikel", postId });
      insertImageAtSavedRange(url, imageAltInput.trim());
      closeImageBar();
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "Gagal mengunggah gambar.",
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSwitchMode = (nextMode: "visual" | "html") => {
    if (nextMode === mode) return;
    setIsLinkBarOpen(false);
    setIsImageBarOpen(false);

    if (nextMode === "html") {
      if (editorRef.current) {
        const html =
          stripHtmlToText(editorRef.current.innerHTML) === ""
            ? ""
            : editorRef.current.innerHTML;
        lastSyncedValueRef.current = html;
        onChange(html);
      }
    } else {
      lastSyncedValueRef.current = "__force_resync__";
    }

    setMode(nextMode);
  };

  const wordCount = getWordCount(value);
  const readingMinutes = estimateReadingMinutes(value);
  const isEmpty = stripHtmlToText(value) === "";

  const toolbarBtnClass =
    "btn btn-ghost btn-xs h-7 min-h-7 rounded-lg px-2 text-xs font-medium text-base-content/80 hover:bg-base-300 hover:text-base-content disabled:opacity-40";

  return (
    <div
      className={`flex flex-1 flex-col overflow-hidden rounded-xl border bg-base-100 transition-colors duration-150 ${
        error
          ? "border-error focus-within:border-error"
          : "border-base-content/15 focus-within:border-primary"
      } ${disabled ? "opacity-65" : ""}`}
    >
      {/* Top Toolbar + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-content/10 bg-base-200/80 px-2.5 py-2">
        <div
          role="toolbar"
          aria-label="Alat pemformatan naskah"
          className="flex flex-wrap items-center gap-1"
        >
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Paragraf (P)"
            aria-label="Paragraf"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("formatBlock", "p")}
            className={`${toolbarBtnClass} font-mono`}
          >
            P
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Judul H1"
            aria-label="Judul H1"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("formatBlock", "h1")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={Heading01Icon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Heading 2 (H2)"
            aria-label="Heading 2 (H2)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("formatBlock", "h2")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={Heading02Icon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Subjudul H3"
            aria-label="Subjudul H3"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("formatBlock", "h3")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={Heading03Icon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>

          <span
            className="mx-1 h-4 w-px bg-base-content/12"
            aria-hidden="true"
          />

          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Tebal (B)"
            aria-label="Tebal"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("bold")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={TextBoldIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Miring (I)"
            aria-label="Miring"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("italic")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={TextItalicIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Garis Bawah (U)"
            aria-label="Garis bawah"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("underline")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={TextUnderlineIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>

          <span
            className="mx-1 h-4 w-px bg-base-content/12"
            aria-hidden="true"
          />

          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Daftar Poin"
            aria-label="Daftar poin"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("insertUnorderedList")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={LeftToRightListBulletIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Daftar Bernomor"
            aria-label="Daftar bernomor"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("insertOrderedList")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={LeftToRightListNumberIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Kutipan (Blockquote)"
            aria-label="Kutipan"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execEditorCommand("formatBlock", "blockquote")}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={QuoteDownIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Blok Kode"
            aria-label="Blok kode"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleInsertCodeBlock}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={CodeIcon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Sisipkan Tautan"
            aria-label="Sisipkan tautan"
            aria-expanded={isLinkBarOpen}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleLinkBar}
            className={`${toolbarBtnClass} ${
              isLinkBarOpen ? "bg-base-300 text-primary" : ""
            }`}
          >
            <HugeiconsIcon
              icon={Link01Icon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Sisipkan Gambar"
            aria-label="Sisipkan gambar"
            aria-expanded={isImageBarOpen}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleImageBar}
            className={`${toolbarBtnClass} ${
              isImageBarOpen ? "bg-base-300 text-primary" : ""
            }`}
          >
            <HugeiconsIcon
              icon={Image01Icon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled={disabled || mode !== "visual"}
            title="Bersihkan Format"
            aria-label="Bersihkan format"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearFormatting}
            className={toolbarBtnClass}
          >
            <HugeiconsIcon
              icon={Eraser01Icon}
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Visual / HTML Source Tabs */}
        <div
          role="tablist"
          aria-label="Mode editor konten"
          className="inline-flex h-7 items-center rounded-lg border border-base-content/12 bg-base-300 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "visual"}
            disabled={disabled}
            onClick={() => handleSwitchMode("visual")}
            className={`inline-flex h-full items-center gap-1 rounded-md px-2 text-[11px] transition-colors duration-150 ${
              mode === "visual"
                ? "bg-base-200 font-medium text-base-content shadow-xs"
                : "text-base-content/65 hover:text-base-content"
            }`}
          >
            <HugeiconsIcon
              icon={ViewIcon}
              size={13}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span>Visual</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "html"}
            disabled={disabled}
            onClick={() => handleSwitchMode("html")}
            className={`inline-flex h-full items-center gap-1 rounded-md px-2 text-[11px] transition-colors duration-150 ${
              mode === "html"
                ? "bg-base-200 font-medium text-base-content shadow-xs"
                : "text-base-content/65 hover:text-base-content"
            }`}
          >
            <HugeiconsIcon
              icon={SourceCodeIcon}
              size={13}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span>HTML</span>
          </button>
        </div>
      </div>

      {/* Link Insert Modal */}
      <ModalShell
        dialogRef={linkDialogRef}
        labelledBy={linkTitleId}
        widthClassName="max-w-md"
        tone="primary"
        onCancel={() => {
          setIsLinkBarOpen(false);
          setLinkError(null);
        }}
        onClose={() => {
          setIsLinkBarOpen(false);
          setLinkError(null);
        }}
      >
        <ModalHeader
          titleId={linkTitleId}
          tone="primary"
          icon={
            <HugeiconsIcon
              icon={Link01Icon}
              size={18}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          }
          title="Sisipkan tautan"
          description="Masukkan URL tujuan untuk teks yang dipilih atau posisi kursor."
          onClose={() => {
            setIsLinkBarOpen(false);
            setLinkError(null);
          }}
        />

        <div className="mt-5 space-y-2">
          <label
            htmlFor={`${id ?? "editor"}-link-url`}
            className="block text-xs font-medium text-base-content/80"
          >
            Alamat URL tautan
          </label>
          <input
            id={`${id ?? "editor"}-link-url`}
            type="url"
            value={linkUrlInput}
            onChange={(e) => {
              setLinkUrlInput(e.target.value);
              setLinkError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.nativeEvent.isComposing || e.keyCode === 229) {
                  return;
                }
                handleApplyLink();
              }
            }}
            placeholder="https://contoh.com/referensi"
            className={`${ROUNDED_INPUT} h-10 min-h-10 text-xs`}
          />
          {linkError && <p className="text-xs text-error">{linkError}</p>}
        </div>

        <ModalActions>
          <ModalButton
            variant="secondary"
            onClick={() => {
              setIsLinkBarOpen(false);
              setLinkError(null);
            }}
          >
            Batal
          </ModalButton>
          <ModalButton variant="primary" onClick={handleApplyLink}>
            Sisipkan tautan
          </ModalButton>
        </ModalActions>
      </ModalShell>

      {/* Image Insert Modal */}
      <ModalShell
        dialogRef={imageDialogRef}
        labelledBy={imageTitleId}
        widthClassName="max-w-lg"
        tone="primary"
        preventClose={isUploadingImage}
        onCancel={closeImageBar}
        onClose={() => {
          if (!isUploadingImage) closeImageBar();
        }}
      >
        <ModalHeader
          titleId={imageTitleId}
          tone="primary"
          icon={
            <HugeiconsIcon
              icon={Image01Icon}
              size={18}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          }
          title="Sisipkan gambar"
          description="Unggah foto dari perangkat Anda atau masukkan tautan URL gambar."
          onClose={isUploadingImage ? undefined : closeImageBar}
        />

        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-dashed border-base-content/18 bg-base-100/75 p-4 text-center">
            <input
              ref={imageFileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={isUploadingImage}
              onChange={handleImageFileChange}
              className="sr-only"
            />
            <p className="text-xs text-base-content/70">
              Format PNG, JPG, atau WebP maksimal 5 MB.
            </p>
            <div className="mt-3 flex justify-center">
              <ModalButton
                variant="secondary"
                loading={isUploadingImage}
                disabled={isUploadingImage}
                onClick={() => imageFileInputRef.current?.click()}
              >
                {isUploadingImage
                  ? "Mengunggah gambar..."
                  : "Unggah dari perangkat"}
              </ModalButton>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-medium text-base-content/45 uppercase">
            <span className="h-px flex-1 bg-base-content/12" />
            <span>atau via URL</span>
            <span className="h-px flex-1 bg-base-content/12" />
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="editor-image-url"
                className="mb-1.5 block text-xs font-medium text-base-content/80"
              >
                URL gambar
              </label>
              <input
                id="editor-image-url"
                type="url"
                value={imageUrlInput}
                disabled={isUploadingImage}
                onChange={(e) => {
                  setImageUrlInput(e.target.value);
                  setImageError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (e.nativeEvent.isComposing || e.keyCode === 229) {
                      return;
                    }
                    handleInsertImageFromUrl();
                  }
                }}
                placeholder="https://contoh.com/gambar.jpg"
                className={`${ROUNDED_INPUT} h-10 min-h-10 text-xs`}
              />
            </div>

            <div>
              <label
                htmlFor="editor-image-alt"
                className="mb-1.5 block text-xs font-medium text-base-content/80"
              >
                Teks alternatif (opsional)
              </label>
              <input
                id="editor-image-alt"
                type="text"
                value={imageAltInput}
                disabled={isUploadingImage}
                maxLength={120}
                onChange={(e) => setImageAltInput(e.target.value)}
                placeholder="Deskripsi singkat isi gambar"
                className={`${ROUNDED_INPUT} h-10 min-h-10 text-xs`}
              />
            </div>
          </div>

          {imageError && <p className="text-xs text-error">{imageError}</p>}
        </div>

        <ModalActions>
          <ModalButton
            variant="secondary"
            disabled={isUploadingImage}
            onClick={closeImageBar}
          >
            Batal
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={isUploadingImage}
            onClick={handleInsertImageFromUrl}
          >
            Sisipkan gambar
          </ModalButton>
        </ModalActions>
      </ModalShell>

      {/* Editor Body */}
      {mode === "visual" ? (
        <div className="relative flex flex-1 flex-col">
          {isEmpty && (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-4 right-4 text-sm text-base-content/45"
            >
              {placeholder}
            </p>
          )}
          <div
            ref={editorRef}
            id={id}
            role="textbox"
            aria-multiline="true"
            aria-invalid={error ? "true" : "false"}
            aria-describedby={describedBy}
            contentEditable={!disabled}
            suppressContentEditableWarning
            onInput={syncFromEditorDom}
            onBlur={() => {
              syncFromEditorDom();
              onBlur?.();
            }}
            onKeyDown={(e) => {
              if (e.key === "Tab") {
                const selection = window.getSelection();
                const anchorNode = selection?.anchorNode;
                const parentEl =
                  anchorNode instanceof Element
                    ? anchorNode
                    : anchorNode?.parentElement;
                if (parentEl?.closest("pre")) {
                  e.preventDefault();
                  document.execCommand("insertText", false, "  ");
                  syncFromEditorDom();
                }
              }
            }}
            className={`min-h-80 flex-1 overflow-y-auto px-4 py-4 text-sm text-base-content focus:outline-none ${PROSE_SURFACE_CLASSES}`}
          />
        </div>
      ) : (
        <textarea
          ref={htmlTextareaRef}
          id={id}
          rows={14}
          disabled={disabled}
          value={value}
          onChange={(e) => {
            lastSyncedValueRef.current = e.target.value;
            onChange(e.target.value);
          }}
          onBlur={onBlur}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy}
          placeholder="<p>Tuliskan markup HTML artikel di sini...</p>"
          className="min-h-80 w-full flex-1 resize-y bg-transparent px-4 py-3 font-mono text-xs leading-relaxed text-base-content placeholder:text-base-content/45 focus:outline-none"
        />
      )}

      {/* Editor Footer */}
      <div className="flex items-center justify-end border-t border-base-content/10 bg-base-200/70 px-3.5 py-2 text-[11px] text-base-content/60">
        <span className="font-mono tabular-nums">
          {wordCount} kata · ~{readingMinutes} mnt baca
        </span>
      </div>
    </div>
  );
}
