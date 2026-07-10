import type { Participant } from "../lib/types";

interface Props {
  participants: Participant[];
  mySessionId: string | null;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ParticipantsList({ participants, mySessionId }: Props) {
  return (
    <div className="flex items-center -space-x-2">
      {participants.map((p) => {
        const isMe = p.sessionId === mySessionId;
        return (
          <div
            key={p.sessionId}
            title={isMe ? `${p.name} (you)` : p.name}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold border-2 border-[#000000] text-black relative"
            style={{ backgroundColor: p.color }}
          >
            {initials(p.name)}
            {isMe && (
              <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#000000]" />
            )}
          </div>
        );
      })}
      <span className="pl-4 text-xs text-white/40 whitespace-nowrap">
        {participants.length} online
      </span>
    </div>
  );
}
