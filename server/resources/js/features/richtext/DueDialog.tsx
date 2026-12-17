import { useState } from "react";
import { useLocale, useT } from "@/i18n";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { DateField } from "@/ui/kit";

type Props = { onApply: (date: string) => void; onClose: () => void };

export function DueDialog({ onApply, onClose }: Props) {
  const t = useT();
  const locale = useLocale();
  const [date, setDate] = useState<string | null>(null);
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t("rt.due.title")}
      width={420}
      closeLabel={t("rt.cancel")}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t("rt.cancel")}
          </Button>
          <Button
            variant="filled"
            disabled={date === null}
            onClick={() => (date ? onApply(date) : undefined)}
          >
            {t("rt.insert")}
          </Button>
        </>
      }
    >
      <div className="pt-1">
        <DateField
          label={t("rt.due.label")}
          openLabel={t("rt.due.open")}
          locale={locale === "de" ? "de" : "en"}
          value={date}
          onChange={setDate}
        />
      </div>
    </Dialog>
  );
}
