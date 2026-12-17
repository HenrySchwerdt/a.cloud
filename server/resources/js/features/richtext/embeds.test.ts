import { describe, expect, test } from "vitest";
import {
  dueText,
  extensionOf,
  fileHref,
  isIssueKey,
  isOverdue,
  issueHref,
} from "./embeds";

describe("embeds", () => {
  test("recognises issue keys and builds their link", () => {
    expect(isIssueKey("WEB-12")).toBe(true);
    expect(isIssueKey("web-12")).toBe(false);
    expect(isIssueKey("WEB12")).toBe(false);
    expect(issueHref("WEB-12")).toBe("/projects/WEB/issues/WEB-12");
  });

  test("links files to their folder when known", () => {
    expect(
      fileHref({
        id: 9,
        name: "a b.pdf",
        place: { kind: "folder", id: 3, name: "Docs" },
      }),
    ).toBe("/files/folders/3?select=9");
    expect(fileHref({ id: 9, name: "a b.pdf", place: null })).toBe(
      "/files/search?q=a%20b.pdf",
    );
  });

  test("reads extensions", () => {
    expect(extensionOf("plan.final.pdf")).toBe("PDF");
    expect(extensionOf("README")).toBe("FILE");
  });

  test("formats due dates and flags overdue ones", () => {
    expect(dueText("2026-12-24", "en")).toContain("2026");
    expect(dueText("bad", "en")).toBe("bad");
    expect(isOverdue("2026-12-01", new Date(2026, 11, 16))).toBe(true);
    expect(isOverdue("2026-12-16", new Date(2026, 11, 16))).toBe(false);
  });
});
