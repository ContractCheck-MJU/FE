import type { ReactNode } from "react";

/** 그림은 잉크 선, 종이(.paper), 형광펜(.marker) 세 가지만 쓴다. */
const drawings = {
  folder: (
    <>
      <path d="M16 48V20a4 4 0 0 1 4-4h24l8 8h48a4 4 0 0 1 4 4v20" />
      <path className="paper" d="M28 32h64v32H28z" />
      <path className="marker" d="M36 38h32v8H36z" />
      <path d="M36 42h44" />
      <path className="raised" d="M12 48h96l-6 32a4 4 0 0 1-4 3H22a4 4 0 0 1-4-3z" />
    </>
  ),
  clauses: (
    <>
      <path className="paper" d="M28 8h48l16 16v64H28z" />
      <path d="M76 8v16h16" />
      <path className="marker" d="M36 44h44v8H36z" />
      <path d="M40 28h22M40 48h36M40 60h28M40 72h36" />
    </>
  ),
  calendar: (
    <>
      <rect className="paper" x="20" y="20" width="80" height="68" rx="8" />
      <path d="M20 40h80M40 12v16M80 12v16" />
      <ellipse className="marker" cx="60" cy="70" rx="12" ry="9" />
      <path d="M36 54h8M56 54h8M76 54h8M36 70h8M56 70h8M76 70h8" />
    </>
  ),
  tickets: (
    <>
      <path className="raised" transform="rotate(-12 60 48)" d="M20 28h80v12a8 8 0 0 0 0 16v12H20V56a8 8 0 0 0 0-16z" />
      <path className="paper" d="M20 36h80v12a8 8 0 0 0 0 16v12H20V64a8 8 0 0 0 0-16z" />
      <path className="marker" d="M38 52h32v8H38z" />
      <path d="M42 56h24" />
      <path strokeDasharray="4 4" d="M80 40v32" />
    </>
  ),
  mail: (
    <>
      <path className="paper" d="M34 12h52v44H34z" />
      <path className="marker" d="M42 24h28v8H42z" />
      <path d="M44 28h32M44 40h20" />
      <path className="raised" d="M20 40l40 28 40-28v44H20z" />
      <path d="M20 84l30-24M100 84L70 60" />
    </>
  ),
  missing: (
    <>
      <path strokeDasharray="4 4" d="M24 8h48l16 16v64H24z" />
      <path className="marker" d="M34 28h28v8H34z" />
      <path d="M38 32h20" />
      <circle className="paper" cx="70" cy="58" r="18" />
      <path d="M83 71l17 17M64 52a6 6 0 1 1 8 8c-2 1-2 2-2 4M70 69v1" />
    </>
  ),
  torn: (
    <>
      <path className="paper" d="M30 8h44l16 16v22l-12-7-12 9-12-8-12 9-12-6z" />
      <path d="M74 8v16h16" />
      <path className="paper" d="M30 58l12 6 12-9 12 8 12-9 12 7v27H30z" />
      <path className="marker" d="M40 72h36v8H40z" />
      <path d="M42 26h22M44 76h28" />
    </>
  ),
  unplugged: (
    <>
      <path d="M8 72c14 0 12-24 28-24" />
      <path className="paper" d="M36 36h10a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H36z" />
      <path d="M54 42h10M54 54h10" />
      <path className="paper" d="M86 36h-4a8 8 0 0 0-8 8v8a8 8 0 0 0 8 8h4z" />
      <path d="M86 48c16 0 14-24 26-24" />
      <path className="marker" d="M56 70h24v8H56z" />
      <path d="M62 20l4 10M76 18l-2 11" />
    </>
  ),
  lock: (
    <>
      <path d="M44 44V30a16 16 0 0 1 32 0v14" />
      <rect className="paper" x="32" y="44" width="56" height="44" rx="8" />
      <path className="marker" d="M42 72h36v8H42z" />
      <circle cx="60" cy="60" r="5" />
      <path d="M60 65v11" />
    </>
  ),
  hourglass: (
    <>
      <path className="paper" d="M38 14h44c0 20-14 26-14 34s14 14 14 34H38c0-20 14-26 14-34s-14-14-14-34z" />
      <path className="marker" d="M44 70h32v10H44z" />
      <path d="M32 14h56M32 82h56M48 30h24M60 48v16" />
    </>
  ),
  server: (
    <>
      <rect className="paper" x="24" y="14" width="72" height="22" rx="4" />
      <rect className="paper" x="24" y="40" width="72" height="22" rx="4" />
      <rect className="raised" x="24" y="66" width="72" height="22" rx="4" />
      <path className="marker" d="M52 47h32v8H52z" />
      <path d="M34 25h8M34 51h8M34 77h8M56 25h28M56 51h24M68 71l12 12M80 71L68 83" />
    </>
  ),
  upload: (
    <>
      <path className="paper" d="M32 8h40l16 16v64H32z" />
      <path d="M72 8v16h16" />
      <path className="marker" d="M42 68h36v8H42z" />
      <path d="M60 60V36M50 46l10-10 10 10M44 72h32" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof drawings;

export function Art({ name, big = false }: { name: ArtName; big?: boolean }) {
  return (
    <svg className={big ? "art art-big" : "art"} viewBox="0 0 120 96" aria-hidden="true">
      {drawings[name]}
    </svg>
  );
}

/** 아직 도장을 찍지 않은 서명란 */
export function SignatureArt() {
  return (
    <svg className="art art-sign" viewBox="0 0 240 120" role="img" aria-label="아직 도장을 찍지 않은 서명란">
      <path className="paper" d="M8 8h224v104H8z" />
      <path className="marker" d="M28 28h112v8H28z" />
      <path d="M28 32h168M28 48h120" />
      <text x="28" y="88">
        임차인
      </text>
      <path d="M80 92h88" />
      <circle className="seal" cx="196" cy="80" r="20" />
      <text className="seal-text" x="196" y="85" textAnchor="middle">
        인
      </text>
    </svg>
  );
}
