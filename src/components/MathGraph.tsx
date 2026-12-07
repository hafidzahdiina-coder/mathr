import React from 'react';
import { GraphSpec } from '../data/questions';

const MiniNumberLine: React.FC<{
  label?: string;
  min: number;
  max: number;
  leftVal: number;
  rightVal: number;
  leftClosed: boolean;
  rightClosed: boolean;
  twoTails?: boolean;
}> = ({ label, min, max, leftVal, rightVal, leftClosed, rightClosed, twoTails }) => {
  const width = 340;
  const height = 56;
  const padX = 26;
  const y = 26;
  const step = (width - padX * 2) / (max - min);
  const toX = (v: number) => padX + (v - min) * step;
  const ticks: number[] = [];
  for (let v = min; v <= max; v++) ticks.push(v);

  return (
    <div className="flex items-center gap-3">
      {label && (
        <span className="font-bold text-slate-700 w-5 shrink-0 text-sm">{label}.</span>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[360px] h-auto overflow-visible"
        role="img"
        aria-label={`Garis bilangan ${label ?? ''}`}
      >
        <line x1={12} y1={y} x2={width - 12} y2={y} stroke="#334155" strokeWidth="2" />
        <polygon points={`6,${y} 14,${y - 4} 14,${y + 4}`} fill="#334155" />
        <polygon points={`${width - 6},${y} ${width - 14},${y - 4} ${width - 14},${y + 4}`} fill="#334155" />

        {twoTails ? (
          <>
            <line x1={14} y1={y} x2={toX(leftVal)} y2={y} stroke="#2563EB" strokeWidth="4.5" />
            <line x1={toX(rightVal)} y1={y} x2={width - 14} y2={y} stroke="#2563EB" strokeWidth="4.5" />
          </>
        ) : (
          <line
            x1={toX(leftVal)}
            y1={y}
            x2={toX(rightVal)}
            y2={y}
            stroke="#2563EB"
            strokeWidth="4.5"
          />
        )}

        {ticks.map((t) => (
          <g key={t}>
            <line x1={toX(t)} y1={y - 4} x2={toX(t)} y2={y + 4} stroke="#334155" strokeWidth="1.5" />
            <text
              x={toX(t)}
              y={y + 18}
              textAnchor="middle"
              fontSize="11"
              fill="#334155"
              fontFamily="JetBrains Mono, monospace"
            >
              {t}
            </text>
          </g>
        ))}

        <circle
          cx={toX(leftVal)}
          cy={y}
          r={5.5}
          fill={leftClosed ? '#2563EB' : '#FFFFFF'}
          stroke="#2563EB"
          strokeWidth="2.5"
        />
        <circle
          cx={toX(rightVal)}
          cy={y}
          r={5.5}
          fill={rightClosed ? '#2563EB' : '#FFFFFF'}
          stroke="#2563EB"
          strokeWidth="2.5"
        />
      </svg>
    </div>
  );
};

export const MathGraph: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  if (spec.kind === 'line_ak7') {
    // Line through (0, -4) and (6, 0)
    const W = 280;
    const H = 220;
    const ox = 72;
    const oy = 70;
    const sx = 24;
    const sy = 24;
    const px = (x: number) => ox + x * sx;
    const py = (y: number) => oy - y * sy;

    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-64 h-auto" role="img" aria-label="Gambar 1 Grafik Garis">
          {[-1, 0, 1, 2, 3, 4, 5, 6, 7].map((gx) => (
            <line key={`gx-${gx}`} x1={px(gx)} y1={10} x2={px(gx)} y2={H - 10} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          {[-5, -4, -3, -2, -1, 0, 1, 2].map((gy) => (
            <line key={`gy-${gy}`} x1={12} y1={py(gy)} x2={W - 12} y2={py(gy)} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          <line x1={12} y1={oy} x2={W - 12} y2={oy} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={ox} y1={10} x2={ox} y2={H - 10} stroke="#1E293B" strokeWidth="1.8" />
          <text x={W - 16} y={oy - 6} fontSize="11" fontStyle="italic" fill="#1E293B">x</text>
          <text x={ox + 6} y={20} fontSize="11" fontStyle="italic" fill="#1E293B">y</text>

          <line x1={px(-1.5)} y1={py(-5)} x2={px(7.5)} y2={py(1)} stroke="#2563EB" strokeWidth="2.5" />
          <circle cx={px(0)} cy={py(-4)} r="4" fill="#0F172A" />
          <text x={px(0) + 6} y={py(-4) + 12} fontSize="10.5" fontWeight="600" fill="#0F172A">(0, -4)</text>
          <circle cx={px(6)} cy={py(0)} r="4" fill="#0F172A" />
          <text x={px(6) - 6} y={py(0) - 8} fontSize="10.5" fontWeight="600" fill="#0F172A">(6, 0)</text>
        </svg>
        <div className="text-xs font-semibold text-slate-500 text-center mt-1">Gambar 1</div>
      </div>
    );
  }

  if (spec.kind === 'ineq_ak8') {
    // Dashed line through (0, 2) and (6, 0), shaded ABOVE
    const W = 280;
    const H = 200;
    const ox = 56;
    const oy = 140;
    const sx = 28;
    const sy = 28;
    const px = (x: number) => ox + x * sx;
    const py = (y: number) => oy - y * sy;

    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-64 h-auto" role="img" aria-label="Gambar 2 Grafik Pertidaksamaan">
          <polygon
            points={`${px(-1.5)},${py(2.5)} ${px(7.5)},${py(-0.5)} ${px(7.5)},${py(4.3)} ${px(-1.5)},${py(4.3)}`}
            fill="#BAE6FD"
            opacity="0.7"
          />
          {[-1, 0, 1, 2, 3, 4, 5, 6, 7].map((gx) => (
            <line key={`gx-${gx}`} x1={px(gx)} y1={12} x2={px(gx)} y2={H - 12} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          {[-1, 0, 1, 2, 3, 4].map((gy) => (
            <line key={`gy-${gy}`} x1={12} y1={py(gy)} x2={W - 12} y2={py(gy)} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          <line x1={12} y1={oy} x2={W - 12} y2={oy} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={ox} y1={12} x2={ox} y2={H - 12} stroke="#1E293B" strokeWidth="1.8" />
          <text x={W - 16} y={oy - 6} fontSize="11" fontStyle="italic" fill="#1E293B">x</text>
          <text x={ox + 6} y={22} fontSize="11" fontStyle="italic" fill="#1E293B">y</text>

          <line
            x1={px(-1.5)}
            y1={py(2.5)}
            x2={px(7.5)}
            y2={py(-0.5)}
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <circle cx={px(0)} cy={py(2)} r="4" fill="#0F172A" />
          <text x={px(0) + 6} y={py(2) - 6} fontSize="10.5" fontWeight="600" fill="#0F172A">(0, 2)</text>
          <circle cx={px(6)} cy={py(0)} r="4" fill="#0F172A" />
          <text x={px(6) - 4} y={py(0) + 14} fontSize="10.5" fontWeight="600" fill="#0F172A">(6, 0)</text>
        </svg>
        <div className="text-xs font-semibold text-slate-500 text-center mt-1">Gambar 2 (Garis putus-putus)</div>
      </div>
    );
  }

  if (spec.kind === 'system_ak9') {
    // 3x + y <= 9 (0,9)-(3,0) and x + 2y <= 8 (0,4)-(8,0), intersection (2, 3)
    const W = 280;
    const H = 240;
    const ox = 40;
    const oy = 210;
    const sx = 24;
    const sy = 20;
    const px = (x: number) => ox + x * sx;
    const py = (y: number) => oy - y * sy;

    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-64 h-auto" role="img" aria-label="Gambar 3 Sistem Pertidaksamaan">
          <polygon
            points={`${px(0)},${py(0)} ${px(3)},${py(0)} ${px(2)},${py(3)} ${px(0)},${py(4)}`}
            fill="#93C5FD"
            opacity="0.65"
          />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((gx) => (
            <line key={`gx-${gx}`} x1={px(gx)} y1={14} x2={px(gx)} y2={oy + 12} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          {[0, 2, 4, 6, 8, 9].map((gy) => (
            <line key={`gy-${gy}`} x1={ox - 12} y1={py(gy)} x2={W - 14} y2={py(gy)} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          <line x1={ox - 12} y1={oy} x2={W - 14} y2={oy} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={ox} y1={14} x2={ox} y2={oy + 12} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={px(-0.2)} y1={py(9.6)} x2={px(3.3)} y2={py(-0.9)} stroke="#2563EB" strokeWidth="2.2" />
          <line x1={px(-0.4)} y1={py(4.2)} x2={px(8.8)} y2={py(-0.4)} stroke="#DC2626" strokeWidth="2.2" />

          <circle cx={px(0)} cy={py(9)} r="3.5" fill="#0F172A" />
          <text x={px(0) + 5} y={py(9) + 3} fontSize="10" fontWeight="600" fill="#0F172A">(0, 9)</text>
          <circle cx={px(3)} cy={py(0)} r="3.5" fill="#0F172A" />
          <text x={px(3) + 4} y={py(0) - 5} fontSize="10" fontWeight="600" fill="#0F172A">(3, 0)</text>
          <circle cx={px(0)} cy={py(4)} r="3.5" fill="#0F172A" />
          <text x={px(0) + 5} y={py(4) - 6} fontSize="10" fontWeight="600" fill="#0F172A">(0, 4)</text>
          <circle cx={px(8)} cy={py(0)} r="3.5" fill="#0F172A" />
          <text x={px(8) - 10} y={py(0) - 7} fontSize="10" fontWeight="600" fill="#0F172A">(8, 0)</text>
        </svg>
        <div className="text-xs font-semibold text-slate-500 text-center mt-1">Gambar 3</div>
      </div>
    );
  }

  if (spec.kind === 'system_ak16') {
    // x + y <= 8 and 2x + y <= 12, intersection (4, 4)
    const W = 280;
    const H = 240;
    const ox = 38;
    const oy = 212;
    const sx = 24;
    const sy = 15;
    const px = (x: number) => ox + x * sx;
    const py = (y: number) => oy - y * sy;

    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-64 h-auto" role="img" aria-label="Gambar 4 Daerah Penyelesaian">
          <polygon
            points={`${px(0)},${py(0)} ${px(6)},${py(0)} ${px(4)},${py(4)} ${px(0)},${py(8)}`}
            fill="#93C5FD"
            opacity="0.65"
          />
          <line x1={ox - 12} y1={oy} x2={W - 12} y2={oy} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={ox} y1={12} x2={ox} y2={oy + 12} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={px(-0.2)} y1={py(12.4)} x2={px(6.4)} y2={py(-0.8)} stroke="#DC2626" strokeWidth="2.2" />
          <line x1={px(-0.4)} y1={py(8.4)} x2={px(8.5)} y2={py(-0.5)} stroke="#2563EB" strokeWidth="2.2" />

          <text x={px(1.1)} y={py(11.3)} fontSize="10" fontWeight="700" fill="#DC2626">2x + y = 12</text>
          <text x={px(5.2)} y={py(3.3)} fontSize="10" fontWeight="700" fill="#2563EB">x + y = 8</text>
          <circle cx={px(0)} cy={py(8)} r="3.5" fill="#0F172A" />
          <text x={px(0) + 5} y={py(8) - 4} fontSize="10" fontWeight="600">(0, 8)</text>
          <circle cx={px(4)} cy={py(4)} r="3.5" fill="#0F172A" />
          <text x={px(4) + 6} y={py(4) - 4} fontSize="10" fontWeight="600">(4, 4)</text>
          <circle cx={px(6)} cy={py(0)} r="3.5" fill="#0F172A" />
          <text x={px(6) - 6} y={py(0) + 13} fontSize="10" fontWeight="600">(6, 0)</text>
        </svg>
        <div className="text-xs font-semibold text-slate-500 text-center mt-1">Gambar 4</div>
      </div>
    );
  }

  if (spec.kind === 'system_ak24') {
    // 2x + y <= 18 and x + 2y <= 12, intersection (8, 2)
    const W = 280;
    const H = 230;
    const ox = 38;
    const oy = 200;
    const sx = 15;
    const sy = 9.5;
    const px = (x: number) => ox + x * sx;
    const py = (y: number) => oy - y * sy;

    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-64 h-auto" role="img" aria-label="Gambar 6 Toko Roti">
          <polygon
            points={`${px(0)},${py(0)} ${px(9)},${py(0)} ${px(8)},${py(2)} ${px(0)},${py(6)}`}
            fill="#93C5FD"
            opacity="0.65"
          />
          <line x1={ox - 12} y1={oy} x2={W - 12} y2={oy} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={ox} y1={12} x2={ox} y2={oy + 12} stroke="#1E293B" strokeWidth="1.8" />
          <line x1={px(-0.2)} y1={py(18.4)} x2={px(9.6)} y2={py(-1.2)} stroke="#2563EB" strokeWidth="2.2" />
          <line x1={px(-0.6)} y1={py(6.3)} x2={px(13)} y2={py(-0.5)} stroke="#DC2626" strokeWidth="2.2" />

          <text x={px(4.5)} y={py(11)} fontSize="10" fontWeight="700" fill="#2563EB">2x + y = 18</text>
          <text x={px(9.2)} y={py(3.5)} fontSize="10" fontWeight="700" fill="#DC2626">x + 2y = 12</text>
          <circle cx={px(0)} cy={py(6)} r="3.5" fill="#0F172A" />
          <text x={px(0) + 5} y={py(6) - 5} fontSize="10" fontWeight="600">(0, 6)</text>
          <circle cx={px(8)} cy={py(2)} r="3.5" fill="#0F172A" />
          <text x={px(8) + 5} y={py(2) - 5} fontSize="10" fontWeight="600">(8, 2)</text>
          <circle cx={px(9)} cy={py(0)} r="3.5" fill="#0F172A" />
          <text x={px(9) - 4} y={py(0) + 13} fontSize="10" fontWeight="600">(9, 0)</text>
        </svg>
        <div className="text-xs font-semibold text-slate-500 text-center mt-1">Gambar 6</div>
      </div>
    );
  }

  if (spec.kind === 'numline_ak17') {
    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <MiniNumberLine min={-3} max={7} leftVal={-1} rightVal={5} leftClosed={false} rightClosed={true} />
      </div>
    );
  }

  if (spec.kind === 'numline_cam17') {
    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <MiniNumberLine min={-3} max={5} leftVal={-1} rightVal={3} leftClosed={false} rightClosed={true} />
        <div className="text-xs font-semibold text-slate-500 text-center">Figure 2</div>
      </div>
    );
  }

  if (spec.kind === 'numline_cam25') {
    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <MiniNumberLine min={-4} max={7} leftVal={-2} rightVal={5} leftClosed={true} rightClosed={false} />
        <div className="text-xs font-semibold text-slate-500 text-center">Figure 1</div>
      </div>
    );
  }

  if (spec.kind === 'numline_me24') {
    const ticks = [5, 10, 15, 20, 25, 30, 35];
    const width = 340;
    const padX = 28;
    const y = 26;
    const toX = (v: number) => padX + ((v - 5) / 30) * (width - padX * 2);
    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-3 inline-block">
        <svg viewBox={`0 0 ${width} 56`} className="w-full max-w-[360px] h-auto" role="img" aria-label="Gambar 4 Garis Bilangan">
          <line x1={12} y1={y} x2={width - 12} y2={y} stroke="#334155" strokeWidth="2" />
          <line x1={toX(15)} y1={y} x2={toX(25)} y2={y} stroke="#2563EB" strokeWidth="4.5" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={toX(t)} y1={y - 4} x2={toX(t)} y2={y + 4} stroke="#334155" strokeWidth="1.5" />
              <text x={toX(t)} y={y + 18} textAnchor="middle" fontSize="11" fill="#334155" fontFamily="JetBrains Mono, monospace">
                {t}
              </text>
            </g>
          ))}
          <circle cx={toX(15)} cy={y} r={5.5} fill="#2563EB" stroke="#2563EB" strokeWidth="2.5" />
          <circle cx={toX(25)} cy={y} r={5.5} fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
        </svg>
      </div>
    );
  }

  if (spec.kind === 'numline_cam9_options') {
    return (
      <div className="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-2 max-w-md">
        <div className="text-xs font-bold text-slate-500 mb-1">Figure 1</div>
        <MiniNumberLine label="A" min={-5} max={4} leftVal={-3} rightVal={2} leftClosed={true} rightClosed={false} />
        <MiniNumberLine label="B" min={-5} max={4} leftVal={-3} rightVal={2} leftClosed={false} rightClosed={true} />
        <MiniNumberLine label="C" min={-5} max={4} leftVal={-3} rightVal={2} leftClosed={true} rightClosed={true} />
        <MiniNumberLine label="D" min={-5} max={4} leftVal={-3} rightVal={2} leftClosed={false} rightClosed={false} />
      </div>
    );
  }

  // numline_me9_options
  return (
    <div className="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-2 max-w-md">
      <MiniNumberLine label="A" min={-5} max={5} leftVal={-3} rightVal={2} leftClosed={false} rightClosed={false} />
      <MiniNumberLine label="B" min={-5} max={5} leftVal={-3} rightVal={2} leftClosed={false} rightClosed={true} />
      <MiniNumberLine label="C" min={-5} max={5} leftVal={-3} rightVal={2} leftClosed={true} rightClosed={false} />
      <MiniNumberLine label="D" min={-5} max={5} leftVal={-3} rightVal={2} leftClosed={true} rightClosed={true} />
      <MiniNumberLine label="E" min={-5} max={5} leftVal={-3} rightVal={2} leftClosed={true} rightClosed={true} twoTails />
    </div>
  );
};
