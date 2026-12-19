"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import jsQR from "jsqr";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { tagFromScan } from "@/lib/scan";

/** Large enough to read a small label, small enough to decode quickly. */
const MAX_SIDE = 1280;

function decode(source: CanvasImageSource, width: number, height: number, canvas: HTMLCanvasElement) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !canvas.width || !canvas.height) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(image.data, image.width, image.height)?.data ?? null;
}

const never = () => () => {};
/** Browsers give a live camera only to HTTPS pages and localhost. */
const hasLiveCamera = () => window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;

export function Scanner() {
  const t = useTranslations("scan");
  const router = useRouter();
  const live = useSyncExternalStore(never, hasLiveCamera, () => false);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<"notLabel" | "noCode" | "noCamera" | "">("");
  const video = useRef<HTMLVideoElement>(null);

  const open = useCallback(
    (text: string) => {
      const tag = tagFromScan(text);
      if (!tag) return false;
      router.push(`/a/${tag}`);
      return true;
    },
    [router],
  );

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const canvas = document.createElement("canvas");

    const look = () => {
      const view = video.current;
      if (stopped || !view) return;
      const text = view.videoWidth ? decode(view, view.videoWidth, view.videoHeight, canvas) : null;
      if (text && open(text)) return setOn(false);
      if (text) setProblem("notLabel");
      timer = setTimeout(look, 200);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (opened) => {
        if (stopped || !video.current) return opened.getTracks().forEach((track) => track.stop());
        stream = opened;
        video.current.srcObject = opened;
        await video.current.play();
        look();
      })
      .catch(() => {
        setProblem("noCamera");
        setOn(false);
      });

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [on, open]);

  async function readPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setProblem("");
    try {
      const picture = await createImageBitmap(file);
      const text = decode(picture, picture.width, picture.height, document.createElement("canvas"));
      picture.close();
      if (!text) setProblem("noCode");
      else if (!open(text)) setProblem("notLabel");
    } catch {
      setProblem("noCode");
    }
    // So the same photo can be chosen again.
    input.value = "";
  }

  return (
    <div className="flex flex-col gap-5">
      {on && <video ref={video} playsInline muted className="aspect-square w-full rounded-lg bg-black object-cover" />}
      {live && (
        <Button
          type="button"
          className="h-14 text-lg"
          onClick={() => {
            setProblem("");
            setOn(!on);
          }}
        >
          {on ? t("stop") : t("start")}
        </Button>
      )}
      <Field label={t("photo")}>
        <Input type="file" accept="image/*" capture="environment" onChange={readPhoto} className="py-2" />
      </Field>
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {t(problem)}
        </p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!open(String(new FormData(event.currentTarget).get("tag")))) setProblem("notLabel");
        }}
      >
        <div className="grow">
          <Field label={t("tag")}>
            <Input name="tag" required maxLength={32} autoCapitalize="characters" autoComplete="off" />
          </Field>
        </div>
        <Button type="submit" variant="outline">
          {t("open")}
        </Button>
      </form>
    </div>
  );
}
