"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResearchTypeSelect } from "@/components/investigations/research-type-select";
import {
  createInvestigationAction,
  type ActionState,
} from "./actions";

const initial: ActionState = { ok: false };

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors || errors.length === 0) return null;
  return (
    <p className="text-xs text-red-600 dark:text-red-400">{errors.join(" · ")}</p>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
    >
      {pending ? "Creando..." : "Crear investigación"}
    </button>
  );
}

export function CreateInvestigationForm() {
  const [state, formAction] = useActionState(
    createInvestigationAction,
    initial,
  );

  useEffect(() => {
    if (!state.ok && state.message && !state.errors) {
      toast.error(state.message);
    }
  }, [state]);

  const v = state.values ?? {};

  return (
    <form action={formAction} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Identificación</CardTitle>
          <CardDescription>Cómo referenciás esta investigación.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input
              id="name"
              name="name"
              required
              maxLength={200}
              placeholder="Ej: Descubrimiento — onboarding de clientes nuevos"
              defaultValue={v.name}
            />
            <FieldError errors={state.errors?.name} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Descripción (opcional)</Label>
            <Textarea
              id="description"
              name="description"
              maxLength={2000}
              rows={2}
              placeholder="Contexto corto para que vos te acuerdes de qué se trata."
              defaultValue={v.description}
            />
            <FieldError errors={state.errors?.description} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tipo de research</CardTitle>
          <CardDescription>
            Determina la unidad de análisis y cómo se atribuyen los hallazgos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResearchTypeSelect
            defaultValue={
              (v.researchType as never) || undefined
            }
          />
          <FieldError errors={state.errors?.researchType} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Instancia (opcional)</CardTitle>
          <CardDescription>
            Si aplica, datá la sesión. Útil para workshops, tandas de entrevistas
            o rondas de testing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="instance-name">Nombre de la instancia</Label>
              <Input
                id="instance-name"
                name="instanceDetails.name"
                placeholder="Ej: Workshop equipo Norte"
                defaultValue={v["instanceDetails.name"]}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="instance-date">Fecha</Label>
              <Input
                id="instance-date"
                type="date"
                name="instanceDetails.date"
                defaultValue={v["instanceDetails.date"]}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="instance-notes">Notas</Label>
            <Textarea
              id="instance-notes"
              name="instanceDetails.notes"
              rows={2}
              placeholder="Facilitador, cantidad de participantes, formato, lo que sea útil."
              defaultValue={v["instanceDetails.notes"]}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Objetivos</CardTitle>
          <CardDescription>
            ¿Qué querés aprender? La síntesis final va a responder contra esto y
            señalar qué quedó sin evidencia.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            id="objectives"
            name="objectivesMd"
            required
            rows={6}
            maxLength={5000}
            placeholder={"- Entender las fricciones durante el onboarding\n- Identificar qué motivadores los hacen volver\n- ..."}
            defaultValue={v.objectivesMd}
          />
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Markdown soportado.
          </p>
          <FieldError errors={state.errors?.objectivesMd} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>As-is (opcional)</CardTitle>
          <CardDescription>
            La situación actual o hipótesis de partida. Sirve para que el modelo
            detecte gaps entre lo que creías y lo que observaste.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            id="as-is"
            name="asIsMd"
            rows={5}
            maxLength={5000}
            placeholder="Hoy suponemos que los usuarios abandonan el onboarding porque..."
            defaultValue={v.asIsMd}
          />
          <FieldError errors={state.errors?.asIsMd} />
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Los documentos los vas a subir en el siguiente paso.
        </p>
        <SubmitButton />
      </div>
    </form>
  );
}
