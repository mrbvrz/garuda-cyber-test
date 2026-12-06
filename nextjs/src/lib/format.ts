import type { PostStatus } from "@/lib/types";

const INDONESIAN_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const HTML_ENTITY_MAP: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#039;": "'",
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

export function formatIndonesianDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return `${parsed.getDate()} ${INDONESIAN_SHORT_MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function formatIndonesianDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const day = parsed.getDate();
  const month = INDONESIAN_SHORT_MONTHS[parsed.getMonth()];
  const year = parsed.getFullYear();
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

export function formatIndonesianDateParts(
  isoDate: string | null | undefined,
): { date: string; time: string } | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = INDONESIAN_SHORT_MONTHS[parsed.getMonth()];
  const year = parsed.getFullYear();
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  const seconds = String(parsed.getSeconds()).padStart(2, "0");
  return {
    date: `${day} ${month} ${year}`,
    time: `${hours}:${minutes}:${seconds}`,
  };
}

export function toDateTimeLocalValue(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function fromDateTimeLocalValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (match) {
    const [, yearStr, monthStr, dayStr, hourStr, minuteStr] = match;
    const parsed = new Date(
      Number(yearStr),
      Number(monthStr) - 1,
      Number(dayStr),
      Number(hourStr),
      Number(minuteStr),
      0,
      0,
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }

  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
}

export function stripHtmlToText(content: string): string {
  if (!content) return "";

  const withSpacing = content
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  const decoded = withSpacing.replace(
    /&(amp|lt|gt|quot|#039|#39|apos|nbsp);/gi,
    (entity) => HTML_ENTITY_MAP[entity.toLowerCase()] ?? entity,
  );

  return decoded.replace(/\s+/g, " ").trim();
}

export function getPostExcerpt(content: string, maxLength = 220): string {
  const plain = stripHtmlToText(content);
  if (!plain) return "";
  if (plain.length <= maxLength) {
    return plain;
  }

  const sliced = plain.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  const bounded =
    lastSpace > Math.floor(maxLength * 0.7) ? sliced.slice(0, lastSpace) : sliced;

  return `${bounded.trimEnd()}…`;
}

export function getWordCount(content: string): number {
  const plain = stripHtmlToText(content);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingMinutes(content: string): number {
  const words = getWordCount(content);
  if (words === 0) return 0;
  return Math.max(1, Math.ceil(words / 180));
}

export interface PostStatusBadgeMeta {
  label: "Terbit" | "Draf" | "Terjadwal";
  badgeClass: string;
  dotClass: string;
}

export function getPostStatusBadgeMeta(
  status: PostStatus | string | undefined,
  publishedAt?: string | null,
): PostStatusBadgeMeta {
  let effectiveStatus = status ?? "published";

  if (effectiveStatus === "scheduled" && publishedAt) {
    const parsedTime = Date.parse(publishedAt);
    if (!Number.isNaN(parsedTime) && parsedTime <= Date.now()) {
      effectiveStatus = "published";
    }
  }

  switch (effectiveStatus) {
    case "draft":
      return {
        label: "Draf",
        badgeClass: "badge-warning badge-soft",
        dotClass: "bg-warning",
      };
    case "scheduled":
      return {
        label: "Terjadwal",
        badgeClass: "badge-info badge-soft",
        dotClass: "bg-info",
      };
    default:
      return {
        label: "Terbit",
        badgeClass: "badge-success badge-soft",
        dotClass: "bg-success",
      };
  }
}
