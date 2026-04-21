import type { ResearchType } from "@/lib/db/schema";

export const researchTypes: { value: ResearchType; label: string; hint: string }[] = [
  {
    value: "interviews",
    label: "Entrevistas en profundidad",
    hint: "Unidad de análisis: cita textual atribuida a un participante.",
  },
  {
    value: "workshop",
    label: "Workshop",
    hint: "Unidad de análisis: artefacto colectivo (post-its, votaciones, templates).",
  },
  {
    value: "usability_test",
    label: "Usability test",
    hint: "Unidad de análisis: observación por tarea y participante.",
  },
  {
    value: "field_research",
    label: "Field research / observacional",
    hint: "Unidad de análisis: observación en contexto.",
  },
  {
    value: "focus_group",
    label: "Focus group",
    hint: "Unidad de análisis: cita textual + dinámica del grupo.",
  },
  {
    value: "diary_study",
    label: "Diary study",
    hint: "Unidad de análisis: entrada del diario, atribuida a participante y fecha.",
  },
  {
    value: "survey_open",
    label: "Survey con preguntas abiertas",
    hint: "Unidad de análisis: respuesta a pregunta, anónima o atribuida.",
  },
  {
    value: "feedback_analysis",
    label: "Análisis de feedback (tickets / reviews)",
    hint: "Unidad de análisis: item de feedback con fuente y fecha.",
  },
  {
    value: "other",
    label: "Otro",
    hint: "Tratamiento genérico de análisis cualitativo temático.",
  },
];

export function researchTypeLabel(value: ResearchType): string {
  return researchTypes.find((t) => t.value === value)?.label ?? value;
}

export function researchTypeHint(value: ResearchType): string {
  return researchTypes.find((t) => t.value === value)?.hint ?? "";
}
