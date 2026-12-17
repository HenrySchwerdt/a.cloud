import type { FileEntry } from "@/types/api";

const ISSUE_KEY = /^[A-Z][A-Z0-9]{1,9}-\d+$/;

export function isIssueKey(value: string): boolean {
  return ISSUE_KEY.test(value.trim());
}

export function issueHref(key: string): string {
  const project = key.slice(0, key.lastIndexOf("-"));
  return `/projects/${project}/issues/${key}`;
}

export function fileHref(
  entry: Pick<FileEntry, "id" | "name" | "place">,
): string {
  const place = entry.place;
  if (place?.kind === "folder" && place.id !== null)
    return `/files/folders/${place.id}?select=${entry.id}`;
  return `/files/search?q=${encodeURIComponent(entry.name)}`;
}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1
    ? name.slice(dot + 1, dot + 5).toUpperCase()
    : "FILE";
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dueText(date: string, lang: string): string {
  const found = DATE.exec(date);
  if (!found) return date;
  const at = Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]));
  return new Intl.DateTimeFormat(lang, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(at);
}

export function isOverdue(date: string, now: Date): boolean {
  if (!DATE.test(date)) return false;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return date < today;
}
