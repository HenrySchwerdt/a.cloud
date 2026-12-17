import type { DOMOutputSpec } from "prosemirror-model";
import type { RichContext } from "../context";
import styles from "../blocks.module.css";
import { LANGUAGES, languageOf } from "./languages";

const PLAIN: Record<string, string> = { de: "Nur Text", en: "Plain text" };

export function plainLabel(lang: string): string {
  return PLAIN[lang] ?? PLAIN.en ?? "";
}

export function languagePicker(
  raw: string,
  context: Pick<RichContext, "lang" | "readOnly">,
): DOMOutputSpec {
  const current = languageOf(raw) ?? "";
  if (context.readOnly)
    return [
      "span",
      { class: styles.codeLanguage, contenteditable: "false" },
      current,
    ];
  const option = (value: string, label: string): DOMOutputSpec => [
    "option",
    value === current ? { value, selected: "selected" } : { value },
    label,
  ];
  return [
    "select",
    {
      class: styles.codeLanguage,
      contenteditable: "false",
      "data-code-language": "",
      "aria-label": plainLabel(context.lang),
    },
    option("", plainLabel(context.lang)),
    ...LANGUAGES.map((value) => option(value, value)),
  ];
}
