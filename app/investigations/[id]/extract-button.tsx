"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { startExtractionAction, type ExtractActionState } from "./actions";

const initial: ExtractActionState = {};

function Button({ readyCount }: { readyCount: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || readyCount === 0}
      className="inline-flex h-9 items-center rounded-md bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
    >
      {pending
        ? "Encolando..."
        : readyCount === 0
          ? "Nada para extraer"
          : `Extraer hallazgos (${readyCount})`}
    </button>
  );
}

export function ExtractButton({
  investigationId,
  readyCount,
}: {
  investigationId: string;
  readyCount: number;
}) {
  const boundAction = startExtractionAction.bind(null, investigationId);
  const [state, formAction] = useActionState(boundAction, initial);

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.enqueued) {
      toast.success(
        `Extracción encolada para ${state.enqueued} doc(s). La página se actualiza sola.`,
      );
    }
  }, [state]);

  return (
    <form action={formAction}>
      <Button readyCount={readyCount} />
    </form>
  );
}
