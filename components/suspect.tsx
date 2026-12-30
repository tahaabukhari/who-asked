// The characters in the line-up. A player's place in the room picks the colour (8) and
// the accessory (5), so all 30 players in a full room look different.

const COLOURS = ['#f4553b', '#12a594', '#ffffff', '#3f74ff', '#ff9ccb', '#6cc24a', '#8e63f5', '#b7e3ff']
const HEIGHTS = [128, 104, 142, 116, 134, 98, 122]
const INK = '#1d1a3d'

export function Suspect({ index }: { index: number }) {
  const height = HEIGHTS[index % HEIGHTS.length]
  const look = [-4, 4, 0, 5, -5][(index * 3) % 5] // which way the eyes point
  const accessory = index % 5
  return (
    <svg className="suspect" viewBox={`-6 -18 112 ${height + 18}`} style={{ height: `${(height + 18) / 16}em` }} aria-hidden="true">
      <path
        d={`M4 ${height + 6} V50 A46 46 0 0 1 96 50 V${height + 6} Z`}
        fill={COLOURS[index % COLOURS.length]} stroke={INK} strokeWidth="5"
      />
      {accessory === 4 && ( // headphones
        <path d="M2 54 C2 -12 98 -12 98 54" fill="none" stroke={INK} strokeWidth="7" />
      )}
      <circle cx="34" cy="46" r="12" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="66" cy="46" r="12" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx={34 + look} cy="47" r="5" fill={INK} />
      <circle cx={66 + look} cy="47" r="5" fill={INK} />
      {accessory === 0 && <path d="M40 74 h20" stroke={INK} strokeWidth="5" strokeLinecap="round" />}
      {accessory === 1 && ( // glasses
        <>
          <path d="M18 34 h28 v22 h-28 z M54 34 h28 v22 h-28 z M46 42 h8" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M42 72 q8 7 16 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      {accessory === 2 && ( // cap
        <>
          <path d="M10 26 C16 -20 84 -20 90 26 Z" fill={INK} />
          <path d="M60 24 h42" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <circle cx="50" cy="75" r="5" fill={INK} />
        </>
      )}
      {accessory === 3 && ( // moustache
        <path d="M50 68 c-8 -9 -22 -3 -26 7 c10 4 21 3 26 -3 c5 6 16 7 26 3 c-4 -10 -18 -16 -26 -7 z" fill={INK} />
      )}
      {accessory === 4 && (
        <>
          <rect x="-4" y="40" width="13" height="26" rx="6" fill={INK} />
          <rect x="91" y="40" width="13" height="26" rx="6" fill={INK} />
          <path d="M42 76 q8 -7 16 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}
