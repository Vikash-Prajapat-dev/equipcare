"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export interface ActionState {
  /** A key under "errors" in the message files. */
  error?: string;
  ok?: boolean;
}

export type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * A form that shows the server's answer. It keeps what the user typed when the
 * server refuses it.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
}: {
  action: FormAction;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const t = useTranslations();
  const [state, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={form}
      // Works before the page's scripts load; onSubmit takes over after that.
      action={dispatch}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className={cn("flex flex-col gap-3", className)}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-sm text-primary">
          {t("common.saved")}
        </p>
      )}
    </form>
  );
}
