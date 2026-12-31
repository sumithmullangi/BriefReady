const lines = [[59, 39], [42, 55], [54, 28]];
const stars = [[244, 21, .78, 1920], [265, 51, .62, 2190], [28, 194, .56, 2120]];
const delay = (ms: number) => ({ animationDelay: ms + "ms" });

export default function StudioSketch() {
  return (
    <svg className="studio-sketch" viewBox="0 0 282 228" aria-hidden="true"
      fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M53 212q88-3 182 0m-162 7h44m98-1h7" strokeWidth="2.3"/>
      <g className="brief-rise">
        <g transform="rotate(5 192 123)">
          <rect x="126" y="48" width="128" height="153" rx="12" fill="var(--action)"/>
          <rect x="118" y="41" width="128" height="153" rx="12" fill="white"/>
          <rect x="150" y="33" width="63" height="20" rx="7" fill="#ffcd56"/>
          <path d="M170 33a12 12 0 0 1 24 0" fill="#ffcd56"/>
          <circle cx="182" cy="29" r="2.8" stroke="none" fill="var(--ink)"/>
          <text x="137" y="82" fontSize="24" fontWeight="730" letterSpacing="-.55" fill="var(--ink)" stroke="none">Brief</text>
          <path d="M198 76h27" stroke="var(--action)"/>
          {lines.map(([first, second], i) => (
            <g key={i} transform={`translate(137 ${98 + i * 30})`}>
              <rect width="17" height="17" rx="4" fill="var(--tint)" strokeWidth="2.3"/>
              <rect className="brief-wipe" style={delay(1040 + i * 390)} width="17" height="17" rx="4" fill="#94e5bd" strokeWidth="2.3"/>
              <path className="brief-draw" style={delay(1260 + i * 390)} pathLength="1" d="M1 8l4.4 5.3L16 2" strokeWidth="3.5"/>
              <path className="brief-wipe" style={delay(960 + i * 390)} d={`M29 4h${first}M29 13h${second}`} strokeWidth="3.8" stroke="var(--action)"/>
            </g>
          ))}
        </g>
      </g>
      <g transform="rotate(-9 68 65)">
        <g className="brief-bubble" style={delay(120)}>
          <path d="M29 26h67q13 0 13 14v25q0 12-13 12H58L40 91l1-14H29q-13 0-13-13V39q0-13 13-13Z" fill="#ffcd56"/>
          <path d="M33 44h56M33 58h38" strokeWidth="4"/>
        </g>
      </g>
      <g transform="rotate(5 78 116)">
        <g className="brief-bubble" style={delay(450)}>
          <path d="M45 93h68q13 0 13 13v25q0 12-13 12h-6l1 14-20-14H45q-13 0-13-13v-24q0-13 13-13Z" fill="white"/>
          {[57, 77, 97].map((x, i) =>
            <circle key={x} className="brief-spark" style={delay(670 + i * 115)} cx={x} cy="118" r="5" stroke="none" fill="var(--action)"/>
          )}
        </g>
      </g>
      <path className="brief-draw brief-arrow" pathLength="1" d="M23 126C1 174 62 181 95 173m-17-12 18 12-14 15" strokeWidth="3.6"/>
      {stars.map(([x, y, scale, start]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <path className="brief-spark" style={delay(start)} d="M0-13Q1-2 10 0Q1 2 0 13Q-1 2-10 0Q-2-2 0-13" fill="#ffcd56" strokeWidth="2.3"/>
        </g>
      ))}
    </svg>
  );
}
