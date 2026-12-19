"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function PhotoUpload({ assetId }: { assetId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/assets/${assetId}/photo`, { method: "POST", body: new FormData(form) });
      if (response.ok) {
        form.reset();
        router.refresh();
      } else {
        const { error } = await response.json();
        setError(error.code === "PHOTO_TOO_LARGE" ? "photo_too_large" : "bad_photo");
      }
    } catch {
      setError("network");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={upload} className="flex flex-col gap-2">
      <Field label={t("assets.photo")}>
        <Input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="py-2" />
      </Field>
      <Button type="submit" variant="outline" size="sm" disabled={busy} className="self-start">
        {t("assets.uploadPhoto")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${error}`)}
        </p>
      )}
    </form>
  );
}
