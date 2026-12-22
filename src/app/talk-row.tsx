"use client";

import { Block } from "@/components/block";
import { Icon } from "@/components/icons";
import { useTalk } from "@/components/shell";

/** The way back into the conversation used last, at the end of Hoje. */
export function TalkRow({ example }: { example: string }) {
  const { open, last } = useTalk();
  return (
    <Block>
      <button type="button" aria-haspopup="dialog" onClick={(e) => open({ to: last ? "read" : "write", conversation: last?.id, from: e.currentTarget })} className="flex min-h-13 w-full cursor-pointer items-center gap-3 text-left">
        <Icon name="talk" size={24} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{last ? "Retomar a conversa" : "Começar uma conversa"}</span>
          <span className={`text-meta text-muted ${last ? "truncate" : ""}`}>{last ? last.title : `Por exemplo: “${example}”.`}</span>
        </span>
        <Icon name="right" size={18} className="text-muted" />
      </button>
    </Block>
  );
}
