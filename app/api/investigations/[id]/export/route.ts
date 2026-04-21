import type { NextRequest } from "next/server";
import { getInvestigationWithDocs } from "@/lib/data/investigations";
import { markdownToDocx } from "@/lib/exports/docx";
import { researchTypeLabel } from "@/lib/research-types";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "investigacion";
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const format = req.nextUrl.searchParams.get("format") ?? "md";
  const inv = await getInvestigationWithDocs(id);
  if (!inv) return new Response("Not found", { status: 404 });

  const slug = slugify(inv.name);

  if (format === "md") {
    if (!inv.synthesisMd) {
      return new Response("Sin síntesis", { status: 404 });
    }
    return new Response(inv.synthesisMd, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}.md"`,
      },
    });
  }

  if (format === "json") {
    const payload = {
      investigation: {
        id: inv.id,
        name: inv.name,
        description: inv.description,
        research_type: inv.researchType,
        research_type_label: researchTypeLabel(inv.researchType),
        instance_details: inv.instanceDetails,
        objectives_md: inv.objectivesMd,
        as_is_md: inv.asIsMd,
        created_at: inv.createdAt,
        synthesis_updated_at: inv.synthesisUpdatedAt,
      },
      synthesis: {
        model: inv.synthesisModel,
        prompt_version: inv.synthesisPromptVersion,
        cost_usd: inv.synthesisCostUsd,
        tokens: {
          input: inv.synthesisTokensIn,
          output: inv.synthesisTokensOut,
          thinking: inv.synthesisTokensThinking,
        },
        json: inv.synthesisJson,
        markdown: inv.synthesisMd,
      },
      documents: inv.documents.map((d) => ({
        id: d.id,
        original_filename: d.originalFilename,
        doc_type: d.docType,
        purpose: d.purpose,
        page_count: d.pageCount,
        status: d.status,
        ocr: {
          provider: d.ocrProvider,
          cost_usd: d.ocrCostUsd,
          markdown: d.ocrMarkdown,
        },
        extraction: {
          model: d.extractionModel,
          prompt_version: d.extractionPromptVersion,
          cost_usd: d.extractionCostUsd,
          tokens: {
            input: d.extractionTokensIn,
            output: d.extractionTokensOut,
            thinking: d.extractionTokensThinking,
          },
          json: d.extractionJson,
          markdown: d.extractionMd,
        },
      })),
    };
    return Response.json(payload, {
      headers: {
        "Content-Disposition": `attachment; filename="${slug}.json"`,
      },
    });
  }

  if (format === "docx") {
    if (!inv.synthesisMd) {
      return new Response("Sin síntesis", { status: 404 });
    }
    const buf = await markdownToDocx(inv.synthesisMd);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${slug}.docx"`,
      },
    });
  }

  return new Response("Formato no soportado. Usá ?format=md|docx|json", {
    status: 400,
  });
}
