// Decorative blue-hour scenery. Nothing here is a control or a measurement.
import { memo } from 'react'
import { seeded } from './iso'

const random = seeded(41)
const skyline = Array.from({ length: 36 }, (_, i) => {
  const height = 34 + random() * 92
  const width = 20 + random() * 20
  const x = i * 31 - 10 + random() * 10
  const windows = Array.from({ length: 10 }, () => ({
    x: x + 3 + random() * (width - 8),
    y: 226 - height + 5 + random() * (height - 14),
  }))
  return { x, width, height, windows }
})

const palms = [
  [70, 430, 1],
  [128, 596, 1.2],
  [356, 640, 1],
  [372, 300, 0.75],
  [820, 268, 0.7],
  [1018, 612, 0.9],
  [182, 290, 0.8],
  [948, 668, 1.1],
] as const

const rickshaws = [
  [1052, 560, -58],
  [1018, 470, -74],
  [1003, 372, -84],
  [820, 668, -20],
] as const

function Palm({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0q-6-30 4-62" fill="none" stroke="#2c3a3c" strokeWidth="6" />
      <path
        d="M4-62q-34-14-44 12q22-20 44-10q-22-32-42-26q28-2 42 22q6-32 30-34q-22 10-26 34q20-22 44-8q-26-6-42 8q28-6 36 20q-18-20-40-16z"
        fill="#1f6b5c"
      />
    </g>
  )
}

function Floodlight({ x, y, lit }: { x: number; y: number; lit: boolean }) {
  return (
    <g>
      <path d={`M${x} ${y}V${y + 112}`} stroke="#566a8c" strokeWidth="4" />
      <circle cx={x} cy={y} r={lit ? 46 : 30} fill="url(#flood)" />
      <rect x={x - 14} y={y - 8} width="28" height="14" rx="3" fill="#fff3d0" />
    </g>
  )
}

export const Backdrop = memo(function Backdrop({ lit }: { lit: boolean }) {
  return (
    <g>
      <rect width="1200" height="700" fill="url(#sky)" />
      {skyline.map((b) => (
        <g key={b.x}>
          <rect x={b.x} y={226 - b.height} width={b.width} height={b.height + 20} fill="#182746" />
          {b.windows.map((w) => (
            <rect key={w.x} x={w.x} y={w.y} width="3" height="3" fill="#ffcf7d" opacity=".7" />
          ))}
        </g>
      ))}

      {/* sea and sea link */}
      <path d="M930 214H1200V700H1096C1096 520 1040 310 930 214Z" fill="url(#sea)" />
      <path d="M960 222H1200" stroke="#ffcf7d" strokeWidth="2" opacity=".55" />
      <g stroke="#cfe0ff" strokeWidth="1.4" opacity=".55" fill="none">
        <path d="M1108 130V222M1108 132L1040 221M1108 150L1062 221M1108 132L1176 221M1108 150L1154 221" />
      </g>
      <g stroke="#ffcf7d" strokeWidth="2" opacity=".28">
        <path d="M1066 250h38M1120 292h46M1090 372h30M1140 440h40M1118 530h28M1160 610h30" />
      </g>

      {/* ground and coast road */}
      <path d="M0 214H930C1040 310 1096 520 1096 700H0Z" fill="url(#ground)" />
      <path d="M944 232C1038 326 1078 520 1078 700" fill="none" stroke="#111b30" strokeWidth="44" />
      <path
        d="M944 232C1038 326 1078 520 1078 700"
        fill="none"
        stroke="#ffcf7d"
        strokeWidth="2"
        strokeDasharray="3 22"
        opacity=".5"
      />
      <path d="M966 228C1062 326 1102 520 1102 700" fill="none" stroke="#3b4a66" strokeWidth="9" />
      {rickshaws.map(([x, y, angle]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${angle})`} opacity=".8">
          <rect x="-13" y="-8" width="26" height="16" rx="7" fill="#2f7d56" />
          <rect x="-5" y="-8" width="18" height="16" rx="6" fill="#e6b944" />
        </g>
      ))}

      {/* stadium */}
      <g>
        <ellipse cx="580" cy="178" rx="252" ry="88" fill="#0e182d" opacity=".7" />
        <path d="M350 136v34c0 44 103 76 230 76s230-32 230-76v-34z" fill="#31456b" />
        <g stroke="#8fa6cf" strokeWidth="3" opacity=".5">
          <path d="M372 168v30M420 190v32M482 204v34M552 212v34M626 211v34M694 202v34M754 186v32M794 166v30" />
        </g>
        <ellipse cx="580" cy="136" rx="230" ry="78" fill="#dfe8f6" />
        <ellipse cx="580" cy="139" rx="207" ry="65" fill={lit ? '#3f7fe0' : '#2a4b86'} />
        <ellipse
          cx="580"
          cy="142"
          rx="182"
          ry="52"
          fill="none"
          stroke={lit ? '#bfe0ff' : '#5a7bb5'}
          strokeWidth="9"
          strokeDasharray="2 9"
        />
        <ellipse cx="580" cy="146" rx="140" ry="36" fill={lit ? '#4fd16a' : '#2f8a58'} />
        <rect x="560" y="138" width="40" height="15" fill="#d9c58a" />
      </g>
      <Floodlight x={362} y={64} lit={lit} />
      <Floodlight x={482} y={34} lit={lit} />
      <Floodlight x={688} y={34} lit={lit} />
      <Floodlight x={806} y={64} lit={lit} />

      {/* commuter rail */}
      <path d="M-10 334L338 214" stroke="#46587c" strokeWidth="12" />
      <path d="M30 322v40M110 294v40M190 267v40M270 240v40" stroke="#33445f" strokeWidth="7" />
      <g transform="translate(44 298) rotate(-19)">
        {[0, 56, 112, 168].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <rect width="52" height="21" rx="5" fill="#6d55a8" />
            <path d="M5 8h42" stroke="#ffd98a" strokeWidth="6" strokeDasharray="7 4" />
            <path d="M0 17h52" stroke="#e6b944" strokeWidth="3" />
          </g>
        ))}
      </g>

      {/* playable concourse */}
      <path d="M96 512L600 262L1022 476L556 690Z" fill="#1b2d4d" />
      <path d="M96 512L556 690L1022 476" fill="none" stroke="#3d5a86" strokeWidth="5" />
      <path
        d="M170 512L600 298M250 548L676 336M340 582L760 378M430 620L848 424M200 462L646 648M320 402L760 596M462 332L884 540"
        stroke="#27406a"
        strokeWidth="1.5"
      />
      <path d="M0 640C180 600 330 700 520 700H0Z" fill="#101b31" />

      {palms.map(([x, y, scale]) => (
        <Palm key={`${x}-${y}`} x={x} y={y} scale={scale} />
      ))}
    </g>
  )
})
