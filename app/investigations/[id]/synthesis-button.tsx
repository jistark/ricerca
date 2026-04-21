"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import {
  startSynthesisAction,
  type SynthesisActionState,
} from "./actions";

const initial: SynthesisActionState = {};

function Button({
  extractedCount,
  isRunning,
  isUpdate,
}: {
  extractedCount: number;
  isRunning: boolean;
  isUpdate: boolean;
}) {
  const { pending } = useFormStatus();
  const disabled = pending || isRunning || extractedCount === 0;
  let label: string;
  if (pending) label = "Encolando...";
  else if (isRunning) label = "Sintetizando...";
  else if (extractedCount === 0) label = "Sin docs extraídos";
  else if (isUpdate) label = `Actualizar síntesis (${extractedCount})`;
  else label = `Sintetizar hallazgos (${extractedCount})`;

  return (
    <button
      type="submit"
      disabled={disabled}
      className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 dark:bg-emerald-500 dark:hover:bg-emerald-400"
    >
      {label}
    </button>
  );
}

export function SynthesisButton({
  investigationId,
  extractedCount,
  hasSynthesis,
  isRunning,
}: {
  investigationId: string;
  extractedCount: number;
  hasSynthesis: boolean;
  isRunning: boolean;
}) {
  const boundAction = startSynthesisAction.bind(null, investigationId);
  const [state, formAction] = useActionState(boundAction, initial);

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.enqueued)
      toast.success("Síntesis encolada. La página se actualiza sola.");
  }, [state]);

  return (
    <form action={formAction}>
      <Button
        extractedCount={extractedCount}
        isRunning={isRunning}
        isUpdate={hasSynthesis}
      />
    </form>
  );
}
