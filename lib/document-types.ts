import type { DocPurpose, ResearchType } from "@/lib/db/schema";

export type DocTypeOption = { value: string; label: string };

// Context docs: mismo set para todos los research types.
const CONTEXT_TYPES: DocTypeOption[] = [
  { value: "research_brief", label: "Brief / research plan" },
  { value: "prior_research", label: "Research previa" },
  { value: "business_goals", label: "Business goals / requirements" },
  { value: "stakeholder_notes", label: "Notas de stakeholders" },
  { value: "other_context", label: "Otro (contexto)" },
];

const ANALYSIS_TYPES: Record<ResearchType, DocTypeOption[]> = {
  interviews: [
    { value: "interview_transcript", label: "Transcripción de entrevista" },
    { value: "interview_notes", label: "Notas de entrevista" },
    { value: "interview_recording_transcribed", label: "Grabación transcrita" },
    { value: "other_analysis", label: "Otro" },
  ],
  workshop: [
    { value: "workshop_board_photo", label: "Foto de pizarra / post-its" },
    { value: "workshop_template", label: "Template del workshop completado" },
    { value: "workshop_facilitator_notes", label: "Notas del facilitador" },
    { value: "other_analysis", label: "Otro" },
  ],
  usability_test: [
    { value: "usability_observer_notes", label: "Notas del observador" },
    { value: "usability_screenshot_annotated", label: "Screenshot anotado" },
    { value: "usability_session_transcript", label: "Transcripción de sesión" },
    { value: "other_analysis", label: "Otro" },
  ],
  field_research: [
    { value: "field_notes", label: "Notas de campo" },
    { value: "field_photo_annotated", label: "Foto anotada" },
    { value: "field_interview_transcript", label: "Transcripción de encuentro" },
    { value: "other_analysis", label: "Otro" },
  ],
  focus_group: [
    { value: "focus_group_transcript", label: "Transcripción del focus group" },
    { value: "focus_group_notes", label: "Notas del moderador" },
    { value: "other_analysis", label: "Otro" },
  ],
  diary_study: [
    { value: "diary_entry", label: "Entrada del diario" },
    { value: "diary_summary", label: "Resumen / compilado" },
    { value: "other_analysis", label: "Otro" },
  ],
  survey_open: [
    { value: "survey_responses_export", label: "Export de respuestas" },
    { value: "survey_transcribed", label: "Respuestas transcritas" },
    { value: "other_analysis", label: "Otro" },
  ],
  feedback_analysis: [
    { value: "feedback_tickets_export", label: "Export de tickets / reviews" },
    { value: "feedback_compiled", label: "Feedback compilado" },
    { value: "other_analysis", label: "Otro" },
  ],
  other: [
    { value: "generic_document", label: "Documento" },
    { value: "other_analysis", label: "Otro" },
  ],
};

export function getDocTypes(
  purpose: DocPurpose,
  researchType: ResearchType,
): DocTypeOption[] {
  return purpose === "context" ? CONTEXT_TYPES : ANALYSIS_TYPES[researchType];
}

export function docTypeLabel(
  docType: string,
  purpose: DocPurpose,
  researchType: ResearchType,
): string {
  const opts = getDocTypes(purpose, researchType);
  return opts.find((o) => o.value === docType)?.label ?? docType;
}
