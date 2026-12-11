import { useEffect, useRef, useState } from 'react';

const width = 780;
const height = 440;
const ridges = [
  { base: 216, amp: 41, phase: 0.7, fill: '#ae6357', stroke: '#724952' },
  { base: 278, amp: 47, phase: 3.1, fill: '#855258', stroke: '#493c4c' },
  { base: 337, amp: 53, phase: 1.6, fill: '#573e49', stroke: '#2b303a' },
  { base: 394, amp: 60, phase: 4.6, fill: '#32333c', stroke: '#ebaf83' },
];
function contour({ base, amp, phase }, depth) {
  const points = [];
  for (let x = -30; x <= width + 30; x += 6) {
    const t = x / width;
    const wave = Math.sin(t * 7 + phase + depth * .005) + .36 * Math.sin(t * 19 + phase)
      + .12 * Math.sin(t * 43 + phase + depth * .016);
    points.push(x + ',' + (base + depth + amp * wave).toFixed(1));
  }
  return 'M' + points.join(' L');
}
const layers = ridges.map(ridge => ({
  ...ridge,
  edge: contour(ridge, 0) + ' V560 H-30 Z',
  lines: Array.from({ length: 24 }, (_, i) => contour(ridge, 4 + i * 5)).join(' '),
}));

export default function SolarPrint() {
  const frame = useRef(null);
  const manual = useRef(false);
  const [value, setValue] = useState(26);
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const track = () => {
      if (manual.current || reduce.matches) return;
      const rect = frame.current.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -rect.top / rect.height));
      setValue(Math.round(26 + progress * 74));
    };
    track();
    window.addEventListener('scroll', track, { passive: true });
    return () => window.removeEventListener('scroll', track);
  }, []);
  const t = value / 100;
  return <figure className="solar-print" ref={frame}>
    <svg viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="solar-air" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#d98b73"/><stop offset="1" stopColor="#ffdd96"/>
        </linearGradient>
        <linearGradient id="solar-night" x2="0" y2="1"><stop stopColor="#202844"/><stop offset="1" stopColor="#aa6b79"/></linearGradient>
      </defs>
      <rect width={width} height={height} fill="url(#solar-air)"/>
      <rect width={width} height={height} fill="url(#solar-night)" opacity={t}/>
      <g fill="none" stroke="#fff1cd" opacity=".4" strokeWidth=".85">
        <path d="M50 300 Q350 -105 732 260" strokeDasharray="3 6"/>
      </g>
      <g transform={'translate(' + (345+t*190) + ' ' + (102+t*t*207) + ')'}>
        <circle r="99" fill="none" stroke="#fff2ca" opacity=".3"/>
        <circle r="86" fill="#ffdf92"/><circle r="77" fill="#ffedb5"/>
      </g>
      {layers.map((r,i)=><g key={r.phase} transform={'translate(0 '+(-t*(3-i)*4)+')'}>
        <path d={r.edge} fill={r.fill}/><path d={r.lines} fill="none" stroke={r.stroke} strokeWidth={i===3?.8:1} opacity={i===3?.5:.72}/>
        <path d={r.edge} fill="#171d32" opacity={t*.43}/>
      </g>)}
    </svg>
    <figcaption><label htmlFor="solar-dial">Move the sun</label>
      <input id="solar-dial" type="range" min="0" max="100" value={value}
        aria-valuetext={value<40?'Daylight':value<75?'Golden hour':'Dusk'}
        onChange={e=>{manual.current=true;setValue(Number(e.target.value));}}/>
      <span>{value<40?'Daylight':value<75?'Golden hour':'Dusk'}</span>
    </figcaption>
  </figure>;
}
