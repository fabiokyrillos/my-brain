"use client";

import { Icon } from "@/components/icons";
import { useTalk } from "@/components/shell";
import { Surface } from "@/components/surface";

/** The way back into the conversation used last, at the end of Hoje. */
export function TalkRow({ example }: { example: string }) {
  const { open, last } = useTalk();
  return (
    <Surface pressable room="px-4 py-2">
      <button type="button" aria-haspopup="dialog" onClick={(e) => open({ to: last ? "read" : "write", conversation: last?.id, from: e.currentTarget })} className="flex min-h-row w-full items-center gap-3 text-left stretch">
        <Icon name="talk" size={24} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{last ? "Retomar a conversa" : "Começar uma conversa"}</span>
          <span className="text-meta text-muted">{last ? last.title : `Por exemplo: “${example}”.`}</span>
        </span>
        <Icon name="right" size={18} className="text-muted" />
      </button>
    </Surface>
  );
}
