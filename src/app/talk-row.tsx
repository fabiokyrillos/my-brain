"use client";

import { Block } from "@/components/block";
import { Icon } from "@/components/icons";
import { useTalk } from "@/components/shell";
import { firstLine } from "@/lib/talk";

/** The way back into the conversation, at the end of Hoje. */
export function TalkRow({ example }: { example: string }) {
  const { open, last } = useTalk();
  const begun = last !== null;
  return (
    <Block>
      <button type="button" aria-haspopup="dialog" onClick={(e) => open({ to: begun ? "read" : "write", from: e.currentTarget })} className="flex min-h-13 w-full cursor-pointer items-center gap-3 text-left">
        <Icon name="talk" size={24} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{begun ? "Retomar a conversa" : "Começar uma conversa"}</span>
          <span className={`text-meta text-muted ${begun ? "truncate" : ""}`}>{last ? firstLine(last.content) : `Por exemplo: “${example}”.`}</span>
        </span>
        <Icon name="right" size={18} className="text-muted" />
      </button>
    </Block>
  );
}
