import { useState } from "react";
import { call, httpApi } from "@/http/client";
import { useT } from "@/i18n";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Fields";
import { FileTypeIcon } from "@/ui/FileTypeIcon";
import { RowButton } from "@/ui/kit";
import { useAsyncResult } from "@/ui/hooks/useAsyncResult";
import type { FileEntry, IssueHitView, IssueSearchHits } from "@/types/api";
import { fileHref, issueHref } from "./embeds";

export type Embed = {
  name: "fileEmbed" | "issueEmbed";
  attrs: Record<string, string | boolean>;
};

type Props = {
  kind: "file" | "issue";
  onPick: (embed: Embed) => void;
  onClose: () => void;
};

const NO_FILES: FileEntry[] = [];
const NO_ISSUES: IssueHitView[] = [];

export function EmbedDialog({ kind, onPick, onClose }: Props) {
  const t = useT();
  const [query, setQuery] = useState("");
  const text = query.trim() ? query.trim() : null;
  const files = useAsyncResult(
    kind === "file" ? text : null,
    async (q) =>
      (await httpApi.suggest(q)).entries.filter((entry) => !entry.isDir),
    NO_FILES,
  );
  const issues = useAsyncResult(
    kind === "issue" ? text : null,
    async (q) =>
      (
        await call<IssueSearchHits>(
          "get",
          `/projects/quick?q=${encodeURIComponent(q)}&limit=8`,
        )
      ).issues,
    NO_ISSUES,
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={kind === "file" ? t("rt.file.title") : t("rt.issue.title")}
      width={520}
      closeLabel={t("rt.cancel")}
      actions={
        <Button variant="text" onClick={onClose}>
          {t("rt.cancel")}
        </Button>
      }
    >
      <div className="grid gap-2 pt-1">
        <TextField
          label={kind === "file" ? t("rt.file.search") : t("rt.issue.search")}
          value={query}
          autoFocus
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
        <ul
          aria-label={t("rt.embed.results")}
          className="scroll-thin m-0 max-h-60 list-none overflow-y-auto p-0"
        >
          {text !== null &&
          (kind === "file" ? files.length === 0 : issues.length === 0) ? (
            <li className="px-2 py-2 text-sm text-muted-foreground">
              {t("rt.embed.none")}
            </li>
          ) : null}
          {files.map((entry) => (
            <li key={entry.id}>
              <RowButton
                className="min-h-row gap-3 px-2"
                onClick={() =>
                  onPick({
                    name: "fileEmbed",
                    attrs: {
                      name: entry.name,
                      mime: entry.mime,
                      href: fileHref(entry),
                    },
                  })
                }
              >
                <FileTypeIcon
                  mime={entry.mime}
                  name={entry.name}
                  isDir={false}
                  size={18}
                />
                <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                <span className="text-xs text-muted-foreground">
                  {entry.place?.name ?? ""}
                </span>
              </RowButton>
            </li>
          ))}
          {issues.map((hit) => (
            <li key={hit.id}>
              <RowButton
                className="min-h-row gap-3 px-2"
                onClick={() =>
                  onPick({
                    name: "issueEmbed",
                    attrs: {
                      key: hit.key,
                      title: hit.summary,
                      resolved: hit.resolved,
                      href: issueHref(hit.key),
                    },
                  })
                }
              >
                <span className="text-xs font-medium text-muted-foreground">
                  {hit.key}
                </span>
                <span className="min-w-0 flex-1 truncate">{hit.summary}</span>
                <span className="text-xs text-muted-foreground">
                  {hit.projectName}
                </span>
              </RowButton>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
