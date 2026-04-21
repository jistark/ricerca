import type { ResearchType } from "@/lib/db/schema";

/**
 * Chunk específico según research_type que se inyecta en el system prompt.
 * Enfocado en: unidad de análisis, reglas de atribución, qué priorizar,
 * errores típicos a evitar.
 */
export const perTypePrompts: Record<ResearchType, string> = {
  interviews: `## Entrevistas en profundidad

**Unidad de análisis**: citas textuales (literal) de UN participante por observation.
**Atribución**: cada observation DEBE estar atribuida a un participante identificable (alias, ID como "P1", nombre de pila). Si el documento no identifica al participante, usá "anónimo" y agregalo a \`notes\`.

**Qué priorizar**:
- Momentos de fricción, confusión o emoción marcada.
- Citas que aportan evidencia a los objetivos.
- Contradicciones dentro del mismo participante (dice X pero hace Y, si el doc lo reporta).
- Insights no buscados (serendipity).

**Qué NO hacer**:
- NO combinar observaciones de múltiples participantes en una sola \`observation\`.
- NO atribuir al participante afirmaciones del entrevistador.
- NO inferir emociones que no fueron nombradas por el entrevistador o el participante.
- Preferir \`kind: "quote"\` con texto literal antes que \`paraphrase\`.`,

  workshop: `## Workshop

**Unidad de análisis**: artefactos colectivos (post-it, agrupación, voto, anotación en pizarra, template completado).
**Atribución**: los artefactos rara vez se atribuyen a un individuo. Usá el nombre de la actividad, el grupo/mesa si corresponde, o "colectivo".

**Qué priorizar**:
- Patrones que emergieron de múltiples post-its (frecuencia).
- Disensos visibles (votaciones divididas, temas con objeciones).
- Ideas que escalaron a propuesta concreta.
- Tensiones entre lo que el grupo dijo y lo que el facilitador anotó.

**Qué NO hacer**:
- NO asignar una cita individual a todo el grupo sin evidencia.
- NO tratar cada post-it como un hallazgo separado: agrupá si se repiten.
- Usá \`kind: "observation"\` para artefactos físicos; \`kind: "quote"\` solo si hay texto literal escrito.`,

  usability_test: `## Usability test

**Unidad de análisis**: observación por tarea y por participante.
**Atribución**: cada observation debe vincularse a una tarea (ej: "T3: agregar método de pago") y a un participante.

**Qué priorizar**:
- Errores, bloqueos, y tiempo excesivo en tareas.
- Verbalizaciones espontáneas ("pensé que esto era un link").
- Malentendidos de iconografía, copy o jerarquía visual.
- Workarounds que los usuarios inventan.

**Qué NO hacer**:
- NO contar errores sin la tarea de referencia.
- NO interpretar silencios como éxito — marcá como \`unclear\` si no es explícito.
- Preferir \`kind: "observation"\` para hechos observados, \`kind: "quote"\` para think-aloud.`,

  field_research: `## Field research / observacional

**Unidad de análisis**: observación en contexto (escena, interacción, artefacto observado).
**Atribución**: lugar + situación (ej: "sucursal centro, hora pico"). Si hay personas identificables, usalas; si no, "persona observada #1" etc.

**Qué priorizar**:
- Comportamientos inesperados o divergentes del as-is.
- Artefactos del ambiente que modelan el comportamiento (cartelería, layout, ruido).
- Rutinas versus excepciones.
- Interacciones no-verbales significativas.

**Qué NO hacer**:
- NO inferir motivaciones sin triangulación.
- NO tratar una sola observación como tendencia.
- Usá mayormente \`kind: "observation"\`.`,

  focus_group: `## Focus group

**Unidad de análisis**: citas textuales atribuidas al participante que las dijo.
**Atribución**: identificador del participante ("P1", "P2"). Si es eco del grupo (varios asintieron), marcalo en \`notes\`.

**Qué priorizar**:
- Momentos de consenso visible.
- Momentos de disenso (alguien contradice).
- Citas donde alguien cambia de opinión tras escuchar a otro.
- Dinámicas de grupo que modelan el contenido (ej: un dominante que silencia al resto).

**Qué NO hacer**:
- NO tratar una afirmación con varios "sí" como "todos piensan X": anotá cuántos explícitamente asintieron.
- NO obviar la dinámica grupal: mencionala en \`notes\` si cambia la fuerza de la evidencia.`,

  diary_study: `## Diary study

**Unidad de análisis**: entrada del diario (fecha + participante).
**Atribución**: participante + fecha (si el doc la provee). Usá \`page_ref\` para la fecha.

**Qué priorizar**:
- Evolución en el tiempo (mismo participante en distintos momentos).
- Momentos críticos o emocionalmente marcados.
- Patrones de uso fuera del momento de "interrogación" típico de entrevistas.
- Contradicciones entre lo que se reporta en el diario y lo que se esperaba (as-is).

**Qué NO hacer**:
- NO perder el contexto temporal: sin fecha, la evidencia es más débil.`,

  survey_open: `## Survey con preguntas abiertas

**Unidad de análisis**: respuesta a una pregunta específica.
**Atribución**: si la survey es anónima, "anónimo + ID de respuesta si lo hay"; si es atribuida, alias del respondente. Incluí la pregunta en \`notes\`.

**Qué priorizar**:
- Volumen de respuestas similares (señal de tema fuerte).
- Outliers con justificación detallada.
- Palabras que se repiten en distintas respuestas.
- Contradicciones entre respuestas a preguntas relacionadas.

**Qué NO hacer**:
- NO contar variaciones mínimas de la misma idea como observaciones separadas: agrupá.
- Si una respuesta es de una palabra, probablemente no es una observation útil.`,

  feedback_analysis: `## Análisis de feedback (tickets / reviews)

**Unidad de análisis**: item de feedback (ticket, review, mensaje).
**Atribución**: ID del ticket/review + fecha + canal (ej: "Ticket #2435, 2026-03-12, Zendesk").

**Qué priorizar**:
- Feedback accionable (describe un problema reproducible o una demanda concreta).
- Feedback con contexto (qué estaba haciendo el usuario cuando ocurrió).
- Repeticiones: misma queja/pedido en varios items.
- Feedback positivo que revela un comportamiento o flujo subutilizado.

**Qué NO hacer**:
- NO tomar una review de 5 estrellas sin contenido como evidencia.
- Si el feedback es puramente emocional ("pésimo", "horrible") sin contexto, tratalo como \`evidence_strength: weak\`.`,

  other: `## Investigación genérica

**Unidad de análisis**: según lo que el documento provea. Si hay participantes identificables, citá textualmente. Si son observaciones colectivas, descríbelas. Si son artefactos, trátalos como \`observation\`.
**Atribución**: la mejor posible dada la fuente; "desconocido" si no es inferible.

**Qué priorizar**:
- Evidencia directa sobre los objetivos declarados.
- Contradicciones con el as-is.
- Citas textuales siempre que existan.`,
};

export function getPerTypePrompt(researchType: ResearchType): string {
  return perTypePrompts[researchType] ?? perTypePrompts.other;
}
