import type { ReactNode } from 'react'

// The cast. Each suspect is one or two plain shapes with no outline, and depth comes from
// a darker shade of the same colour. A player's place in the room picks one of 10 bodies
// and one of 10 colour sets, so all 30 players in a full room look different.

export type Mood = 'caught' | 'won'
type Paint = { skin: string; shade: string; cloth: string; fold: string; hair: string }
type Mouth = 'flat' | 'smirk' | 'grin' | 'teeth' | 'whistle' | 'frown' | 'none'
type Body = {
  size: number
  arms: [x: number, y: number] // the left shoulder; the right one mirrors it
  back?: (c: Paint) => ReactNode
  body: (c: Paint) => ReactNode
  eyes: { y: number; x?: number; size?: number; look?: number; lid?: number; closed?: boolean }
  mouth: [kind: Mouth, x: number, y: number]
  front?: (c: Paint, mood?: Mood) => ReactNode
}

const INK = '#2a2140'
const PAINTS: Paint[] = [
  { skin: '#ff7a59', shade: '#e35836', cloth: '#35338f', fold: '#252370', hair: '#8a1c34' },
  { skin: '#2ec4b6', shade: '#179a8d', cloth: '#ff5d73', fold: '#d93d56', hair: '#0c4f4b' },
  { skin: '#a77bff', shade: '#8453e8', cloth: '#1f9d6b', fold: '#137650', hair: '#5a1048' },
  { skin: '#6cc5ff', shade: '#3aa0e4', cloth: '#ffffff', fold: '#d3def0', hair: '#1d3b8b' },
  { skin: '#ff9fcf', shade: '#ee72ae', cloth: '#6a3df0', fold: '#4f28c2', hair: '#b3246f' },
  { skin: '#4f74ff', shade: '#3153d8', cloth: '#ff8b3d', fold: '#dd6a1c', hair: '#17255f' },
  { skin: '#c06a3e', shade: '#9c4f28', cloth: '#21b8d6', fold: '#128fa9', hair: '#4a2412' },
  { skin: '#cdd6ee', shade: '#a3b1d6', cloth: '#ef4a4a', fold: '#c23030', hair: '#46527a' },
  { skin: '#8d3aa3', shade: '#6d2482', cloth: '#ffb3d9', fold: '#ef8abf', hair: '#f25c54' },
  { skin: '#a5ead4', shade: '#74cbb0', cloth: '#3a2f8f', fold: '#2a2170', hair: '#1a7a67' },
]

// Where clothes share an edge with the body, a thin stroke of their own colour hides the seam.
const CAST: Body[] = [
  { // tall, bun, roll-neck, not impressed
    size: 1.12, arms: [40, 92],
    back: (c) => <circle cx="60" cy="13" r="12" fill={c.hair} />,
    body: (c) => (
      <>
        <rect x="35" y="20" width="50" height="130" rx="25" fill={c.skin} />
        <path d="M35 84 H85 V130 a20 20 0 0 1 -20 20 H55 a20 20 0 0 1 -20 -20 Z" fill={c.cloth} stroke={c.cloth} strokeWidth="1.5" />
        <rect x="32" y="77" width="56" height="14" rx="7" fill={c.fold} />
        <path d="M35 46 A25 25 0 0 1 85 46 C76 31 48 29 35 46 Z" fill={c.hair} stroke={c.hair} strokeWidth="1.5" />
      </>
    ),
    eyes: { y: 49, look: 2, lid: 1 }, mouth: ['flat', 63, 69],
  },
  { // wide, three curls, delighted
    size: 0.9, arms: [18, 98],
    body: (c) => (
      <>
        <path d="M12 92 C12 56 32 40 60 40 S108 56 108 92 V120 C108 142 92 150 72 150 H48 C28 150 12 142 12 120 Z" fill={c.skin} />
        <path d="M12 110 H108 V120 C108 142 92 150 72 150 H48 C28 150 12 142 12 120 Z" fill={c.cloth} stroke={c.cloth} strokeWidth="1.5" />
        <circle cx="27" cy="88" r="8" fill={c.shade} /><circle cx="93" cy="88" r="8" fill={c.shade} />
        <circle cx="42" cy="41" r="12" fill={c.hair} /><circle cx="79" cy="42" r="11" fill={c.hair} /><circle cx="61" cy="33" r="16" fill={c.hair} />
      </>
    ),
    eyes: { y: 68, size: 1.15 }, mouth: ['grin', 60, 88],
  },
  { // bob haircut, bell-shaped coat, looking away
    size: 1.02, arms: [40, 100],
    back: (c) => <path d="M20 88 V56 C20 28 38 12 60 12 S100 28 100 56 V88 Q100 98 90 98 H30 Q20 98 20 88 Z" fill={c.hair} />,
    body: (c) => (
      <>
        <path d="M46 84 H74 L98 136 Q102 150 88 150 H32 Q18 150 22 136 Z" fill={c.cloth} />
        <rect x="35" y="32" width="50" height="62" rx="24" fill={c.skin} />
        <path d="M33 58 C32 32 46 24 60 24 C80 24 88 38 88 54 C74 54 62 47 56 37 C53 48 44 56 33 58 Z" fill={c.hair} />
      </>
    ),
    eyes: { y: 63, size: 0.95, look: -4 }, mouth: ['smirk', 62, 83],
  },
  { // broad shoulders, cap on sideways, one long eyebrow
    size: 0.98, arms: [22, 88],
    body: (c) => (
      <>
        <path d="M14 72 C14 46 34 32 60 32 S106 46 106 72 L88 138 Q85 150 74 150 H46 Q35 150 32 138 Z" fill={c.skin} />
        <path d="M22 101 H98 L88 138 Q85 150 74 150 H46 Q35 150 32 138 Z" fill={c.cloth} stroke={c.cloth} strokeWidth="1.5" />
        <path d="M18 57 C20 28 40 18 60 18 S100 28 102 57 Z" fill={c.hair} />
        <rect x="-4" y="49" width="58" height="11" rx="5.5" fill={c.fold} />
      </>
    ),
    eyes: { y: 76, look: -2 }, mouth: ['frown', 60, 97],
    front: (c, mood) => <path d="M41 65 H79" stroke={c.hair} strokeWidth="7" strokeLinecap="round" transform={mood && 'translate(0 -5)'} />,
  },
  { // hood up, half asleep
    size: 0.94, arms: [28, 96],
    body: (c) => (
      <>
        <path d="M22 72 C18 34 42 16 66 18 C96 20 106 48 102 78 L100 130 Q99 150 80 150 H40 Q22 150 22 130 Z" fill={c.cloth} />
        <ellipse cx="64" cy="64" rx="33" ry="35" fill={c.fold} />
        <ellipse cx="65" cy="66" rx="27" ry="29" fill={c.skin} />
        <path d="M43 54 C50 32 78 32 88 52 C76 46 62 46 54 56 Q48 60 43 54 Z" fill={c.hair} />
        <path d="M52 100 V112 M76 100 V108" stroke={c.fold} strokeWidth="5" strokeLinecap="round" />
      </>
    ),
    eyes: { y: 67, x: 65, size: 0.9, lid: 2 }, mouth: ['whistle', 69, 86],
  },
  { // round, tall bobble hat, sweating
    size: 0.84, arms: [22, 100],
    body: (c) => (
      <>
        <circle cx="60" cy="104" r="46" fill={c.skin} />
        <path d="M14.4 110 H105.6 A46 46 0 0 1 14.4 110 Z" fill={c.cloth} stroke={c.cloth} strokeWidth="1.5" />
        <circle cx="60" cy="14" r="12" fill={c.fold} />
        <path d="M27 66 C27 32 42 18 60 18 S93 32 93 66 Z" fill={c.hair} />
        <rect x="22" y="57" width="76" height="14" rx="7" fill={c.cloth} />
        <path d="M94 74 q9 12 0 15 q-9 -3 0 -15 Z" fill="#fff" />
      </>
    ),
    eyes: { y: 83, look: 3 }, mouth: ['teeth', 60, 102],
  },
  { // enormous hair, round glasses
    size: 1.06, arms: [40, 104],
    back: (c) => (
      <g fill={c.hair}>
        <circle cx="60" cy="42" r="37" /><circle cx="26" cy="54" r="21" /><circle cx="94" cy="54" r="21" />
        <circle cx="32" cy="28" r="18" /><circle cx="88" cy="28" r="18" />
      </g>
    ),
    body: (c) => (
      <>
        <path d="M46 88 H74 Q84 90 86 102 L90 134 Q91 150 76 150 H44 Q29 150 30 134 L34 102 Q36 90 46 88 Z" fill={c.cloth} />
        <rect x="36" y="36" width="48" height="60" rx="23" fill={c.skin} />
        <path d="M36 56 C38 36 50 32 60 32 S82 36 84 56 C76 42 44 42 36 56 Z" fill={c.hair} />
      </>
    ),
    eyes: { y: 63, size: 0.9 }, mouth: ['smirk', 60, 85],
    front: (c) => (
      <g fill="none" stroke={c.fold} strokeWidth="4.5">
        <circle cx="48.5" cy="63" r="13.5" /><circle cx="73" cy="63" r="13.5" />
      </g>
    ),
  },
  { // pear-shaped, bald on top, moustache and bow tie
    size: 1.04, arms: [24, 98],
    back: (c) => <><circle cx="35" cy="46" r="10" fill={c.hair} /><circle cx="85" cy="46" r="10" fill={c.hair} /></>,
    body: (c) => (
      <>
        <path d="M35 42 C35 20 46 12 60 12 S85 20 85 42 C85 70 106 90 106 118 C106 140 90 150 60 150 S14 140 14 118 C14 90 35 70 35 42 Z" fill={c.skin} />
        <path d="M19 96 C44 106 76 106 101 96 C104 103 106 110 106 118 C106 140 90 150 60 150 S14 140 14 118 C14 110 16 103 19 96 Z" fill={c.cloth} stroke={c.cloth} strokeWidth="1.5" />
        <path d="M42 26 q7 -7 14 -3 M66 22 q8 -3 13 5" fill="none" stroke={c.hair} strokeWidth="5" strokeLinecap="round" />
      </>
    ),
    eyes: { y: 46, look: 1 }, mouth: ['none', 60, 80],
    front: (c) => (
      <>
        <path d="M60 66 C51 57 37 62 31 77 C41 83 54 81 60 73 C66 81 79 83 89 77 C83 62 69 57 60 66 Z" fill={c.hair} />
        <path d="M60 96 L43 87 Q40 96 43 105 Z M60 96 L77 87 Q80 96 77 105 Z" fill={c.fold} stroke={c.fold} strokeWidth="4" strokeLinejoin="round" />
      </>
    ),
  },
  { // big square head, headphones, whistling
    size: 0.92, arms: [42, 104],
    back: (c) => <path d="M20 66 C14 2 106 2 100 66" fill="none" stroke={c.fold} strokeWidth="10" />,
    body: (c) => (
      <>
        <rect x="35" y="88" width="50" height="62" rx="18" fill={c.cloth} />
        <rect x="18" y="28" width="84" height="74" rx="30" fill={c.skin} />
        <path d="M24 48 C28 24 50 26 60 28 C84 22 98 36 98 52 C82 38 60 48 24 48 Z" fill={c.hair} />
        <circle cx="34" cy="82" r="7" fill={c.shade} /><circle cx="86" cy="82" r="7" fill={c.shade} />
      </>
    ),
    eyes: { y: 67, closed: true }, mouth: ['whistle', 64, 86],
    front: (c) => <><rect x="6" y="50" width="20" height="36" rx="10" fill={c.cloth} /><rect x="94" y="50" width="20" height="36" rx="10" fill={c.cloth} /></>,
  },
  { // hat, dark glasses, collar up: the obvious one
    size: 1.1, arms: [36, 98],
    body: (c) => (
      <>
        <path d="M36 80 H84 L102 136 Q106 150 92 150 H28 Q14 150 18 136 Z" fill={c.cloth} />
        <rect x="36" y="26" width="48" height="66" rx="22" fill={c.skin} />
        <path d="M30 76 Q32 70 38 75 L60 95 L38 108 Q32 110 31 104 Z M90 76 Q88 70 82 75 L60 95 L82 108 Q88 110 89 104 Z" fill={c.fold} />
        <path d="M37 36 C34 10 46 4 60 11 C74 4 86 10 83 36 Z" fill={c.hair} stroke={c.hair} strokeWidth="1.5" />
        <rect x="36" y="25" width="48" height="8" fill={c.fold} />
        <rect x="16" y="32" width="88" height="11" rx="5.5" fill={c.hair} />
      </>
    ),
    eyes: { y: 58, size: 0.9 }, mouth: ['smirk', 62, 80],
    front: (_, mood) => ( // they slip down when their owner is caught
      <g transform={mood === 'caught' ? 'translate(0 17) rotate(6 60 58)' : undefined}>
        <path d="M34 50 H86 V54 L82 55 C82 68 64 70 62 56 H58 C56 70 38 68 38 55 L34 54 Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M44 55 l5 5 M68 55 l5 5" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>
    ),
  },
]

export const suspectSkin = (index: number) => paintOf(index).skin
const paintOf = (index: number) => PAINTS[(index + 3 * Math.floor(index / CAST.length)) % PAINTS.length]

function Eyes({ x = 60, y, size = 1, look = 0, lid, closed, paint, mood }: Body['eyes'] & { paint: Paint; mood?: Mood }) {
  const scale = size * (mood === 'caught' ? 1.15 : 1)
  if (mood === 'won' || (closed && !mood)) {
    return <path d={`M${x - 20} ${y + 3} q8 -12 16 0 M${x + 4} ${y + 3} q8 -12 16 0`} fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
  }
  return (
    <>
      <g className="eyes">
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(${x + side * 10.5 * scale} ${y}) scale(${scale})`}>
            <rect x="-10" y="-13" width="20" height="26" rx="10" fill="#fff" />
            <rect x={(mood ? 0 : look) - side - 5} y="-7" width="10" height="16" rx="5" fill={INK} />
            <circle cx={(mood ? 0 : look) - side - 4} cy="-4" r="3.4" fill="#fff" />
            {lid !== undefined && !mood && <path d={`M-10.6 ${lid} V-3 A10.6 10.6 0 0 1 10.6 -3 V${lid} Z`} fill={paint.shade} />}
          </g>
        ))}
      </g>
      <rect x={x - 4} y={y + 5} width="8" height="13" rx="4" fill={paint.shade} />
    </>
  )
}

function MouthShape({ kind, x, y, mood }: { kind: Mouth; x: number; y: number; mood?: Mood }) {
  if (kind === 'none') return null // it's under the moustache
  const line = { fill: 'none', stroke: INK, strokeWidth: 4.5, strokeLinecap: 'round' as const }
  const shown = mood === 'caught' ? 'gasp' : mood === 'won' ? 'grin' : kind
  return (
    <g transform={`translate(${x} ${y})`}>
      {shown === 'flat' && <path d="M-9 1 H6" {...line} />}
      {shown === 'smirk' && <path d="M-8 1 Q3 6 10 -3" {...line} />}
      {shown === 'frown' && <path d="M-9 3 Q0 -5 9 1" {...line} />}
      {shown === 'whistle' && <ellipse rx="4.5" ry="5.5" fill={INK} />}
      {shown === 'gasp' && <ellipse cy="2" rx="7" ry="9" fill={INK} />}
      {shown === 'grin' && (
        <>
          <path d="M-14 -3 Q0 1 15 -5 C15 8 8 14 0 14 S-13 8 -14 -3 Z" fill={INK} />
          <path d="M-8 9 Q0 2 9 8 Q5 14 0 14 T-8 9 Z" fill="#ff6b81" />
        </>
      )}
      {shown === 'teeth' && (
        <>
          <rect x="-14" y="-5" width="28" height="12" rx="5" fill="#fff" />
          <path d="M-5 -5 V7 M5 -5 V7" stroke="#c9cfe0" strokeWidth="2" />
        </>
      )}
    </g>
  )
}

export function Suspect({ index, mood }: { index: number; mood?: Mood }) {
  const { size, arms: [armX, armY], back, body, eyes, mouth, front } = CAST[index % CAST.length]
  const paint = paintOf(index)
  return (
    <svg className="suspect" viewBox="-8 0 136 174" style={{ height: `${10.5 * size}em`, animationDelay: `${-1.7 * index}s` }} aria-hidden="true">
      {back?.(paint)}
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? 'translate(120 0) scale(-1 1)' : undefined}>
          <path d={`M${armX} ${armY} q-15 6 -13 30`} fill="none" stroke={paint.fold} strokeWidth="12" strokeLinecap="round" />
          <circle className="hand" cx={armX - 13} cy={armY + 34} r="8" fill={paint.skin} />
          <rect x="32" y="160" width="24" height="12" rx="6" fill={paint.hair} />
        </g>
      ))}
      {body(paint)}
      <Eyes {...eyes} paint={paint} mood={mood} />
      <MouthShape kind={mouth[0]} x={mouth[1]} y={mouth[2]} mood={mood} />
      {front?.(paint, mood)}
    </svg>
  )
}
