"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { researchTypes, researchTypeHint } from "@/lib/research-types";
import type { ResearchType } from "@/lib/db/schema";

export function ResearchTypeSelect({
  name = "researchType",
  defaultValue,
}: {
  name?: string;
  defaultValue?: ResearchType;
}) {
  const [value, setValue] = useState<ResearchType | undefined>(defaultValue);

  return (
    <div className="space-y-2">
      <Select
        name={name}
        value={value}
        onValueChange={(v) => setValue(v as ResearchType)}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Elegí un tipo de research" />
        </SelectTrigger>
        <SelectContent>
          {researchTypes.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {researchTypeHint(value)}
        </p>
      ) : null}
    </div>
  );
}
