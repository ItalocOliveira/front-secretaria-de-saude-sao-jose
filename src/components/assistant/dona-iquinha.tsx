import type { SVGProps } from "react"

/**
 * Dona Iquinha, mascote do ICOS (cogumelo de chapéu vermelho com a cruz, olhos azuis e rosas no pé).
 *
 * É ilustração de marca, não UI: as cores são fixas de propósito (não seguem o tema) e o
 * desenho foi aprovado em `mockups/mascote-cogumelo-temp.html` (Sugestão 3).
 */
export function DonaIquinha(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false" {...props}>
      <ellipse cx="60" cy="110" rx="44" ry="5" fill="#4ade80" />
      <path
        d="M40 64L38 98q0 10 10 10h24q10 0 10-10L80 64z"
        fill="#fcd34d"
        stroke="#172554"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M14 62C14 30 36 12 60 12s46 18 46 50c0 5-6 7-10 7H24c-4 0-10-2-10-7z"
        fill="#dc2626"
        stroke="#172554"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="33" cy="44" r="7" fill="#fff" />
      <circle cx="88" cy="44" r="6" fill="#fff" />
      <circle cx="48" cy="26" r="5" fill="#fff" />
      <circle cx="78" cy="24" r="3.5" fill="#fff" />
      <rect x="59" y="38" width="6" height="18" rx="1.5" fill="#fff" />
      <rect x="53" y="44" width="18" height="6" rx="1.5" fill="#fff" />
      <ellipse cx="50" cy="83" rx="6.5" ry="7.5" fill="#fff" stroke="#172554" strokeWidth="2.5" />
      <ellipse cx="70" cy="83" rx="6.5" ry="7.5" fill="#fff" stroke="#172554" strokeWidth="2.5" />
      <circle cx="50.5" cy="84" r="4" fill="#38bdf8" />
      <circle cx="69.5" cy="84" r="4" fill="#38bdf8" />
      <circle cx="50.5" cy="84" r="2" fill="#172554" />
      <circle cx="69.5" cy="84" r="2" fill="#172554" />
      <path
        d="M43 77l-4-4M46 75l-2-5M77 77l4-4M74 75l2-5"
        stroke="#172554"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M53 95q7 6 14 0" fill="none" stroke="#172554" strokeWidth="3" strokeLinecap="round" />
      {[30, 90].map((x) => (
        <g key={x} transform={`translate(${x} 102)`}>
          <path d="M-2 4q-9 0-10 7 8 0 10-7zM2 4q9 0 10 7-8 0-10-7z" fill="#16a34a" />
          <circle r="9" fill="#b91c1c" stroke="#172554" strokeWidth="2.5" />
          <path
            d="M-4 1a4.5 4.5 0 1 1 4.5 4.5a2.5 2.5 0 1 1-2.5-2.5"
            fill="none"
            stroke="#7f1d1d"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}
    </svg>
  )
}
