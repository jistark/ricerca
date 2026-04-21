"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { startOcrAction, type OcrActionState } from "./actions";

const initial: OcrActionState = {};

function Button({ pendingCount }: { pendingCount: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || pendingCount === 0}
      className="inline-flex h-9 items-center rounded-md border border-zinc-200 px-3 text-xs font-medium transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
    >
      {pending
        ? "Encolando..."
        : pendingCount === 0
          ? "Sin pendientes"
          : `Procesar OCR (${pendingCount})`}
    </button>
  );
}

export function OcrButton({
  investigationId,
  pendingCount,
}: {
  investigationId: string;
  pendingCount: number;
}) {
  const boundAction = startOcrAction.bind(null, investigationId);
  const [state, formAction] = useActionState(boundAction, initial);

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.enqueued) {
      toast.success(
        `OCR encolado para ${state.enqueued} doc(s). La página se actualiza sola.`,
      );
    }
  }, [state]);

  return (
    <form action={formAction}>
      <Button pendingCount={pendingCount} />
    </form>
  );
}
