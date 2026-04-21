import { CreateInvestigationForm } from "./form";

export default function NewInvestigationPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          Nueva investigación
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Definí el tipo, los objetivos y el contexto. Después subís documentos
          de contexto y de análisis.
        </p>
      </div>
      <CreateInvestigationForm />
    </main>
  );
}
