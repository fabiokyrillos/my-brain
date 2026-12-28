"use client";

import { Icon } from "@/components/icons";
import { useTalk } from "@/components/shell";

/** The way back into the conversation used last, whenever it was, at the end of Hoje: the button of the conversation opens a new one after a while. */
export function TalkRow({ example }: { example: string }) {
  const { open, last } = useTalk();
  return (
    <div className="answers relative rounded-field">
      <button type="button" aria-haspopup="dialog" onClick={(e) => open({ to: last ? "read" : "write", conversation: last?.id, from: e.currentTarget })} className="flex min-h-12 w-full items-center gap-3 text-left stretch desk:min-h-row">
        <Icon name="talk" size={22} className="shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{last ? "Retomar a conversa" : "Começar uma conversa"}</span>
          <span className="text-meta text-muted min-[22.5rem]:truncate">{last ? last.title : `Por exemplo: “${example}”.`}</span>
        </span>
        <Icon name="right" size={18} className="shrink-0 text-muted" />
      </button>
    </div>
  );
}
