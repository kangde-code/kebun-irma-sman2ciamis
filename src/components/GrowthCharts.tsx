import React, {useMemo, useState} from 'react';
import {TrendingUp} from 'lucide-react';
import type {DailyJournalEntry, PlantProfile} from '../types/garden';

interface GrowthChartsProps {
  journals: DailyJournalEntry[];
  plants: PlantProfile[];
}

function makeSmoothSvgPath(points: {x: number; y: number}[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const GrowthCharts: React.FC<GrowthChartsProps> = ({journals, plants}) => {
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const filteredJournals = useMemo(() => {
    const list =
      selectedPlantId === 'ALL'
        ? journals
        : journals.filter((j) => j.plantId === selectedPlantId);
    return [...list].sort((a, b) => a.date.localeCompare(b.date));
  }, [journals, selectedPlantId]);

  const plantMap = useMemo(
    () => new Map(plants.map((p) => [p.id, p])),
    [plants],
  );

  const chartData = useMemo(() => {
    return filteredJournals.map((j, idx) => {
      const avg = Number(((j.sample1Cm + j.sample2Cm + j.sample3Cm) / 3).toFixed(1));
      const prev = idx > 0
        ? Number(((filteredJournals[idx - 1].sample1Cm + filteredJournals[idx - 1].sample2Cm + filteredJournals[idx - 1].sample3Cm) / 3).toFixed(1))
        : null;
      const plant = plantMap.get(j.plantId);
      return {
        id: j.id,
        label: `M${j.weekNumber} (${j.date.slice(5)})`,
        date: j.date,
        plantName: plant?.name ?? j.plantId,
        stage: j.stage,
        avg,
        deltaFromPrev: prev !== null ? Number((avg - prev).toFixed(1)) : null,
        s1: j.sample1Cm,
        s2: j.sample2Cm,
        s3: j.sample3Cm,
        leaves: j.leafCount,
        condition: j.condition,
      };
    });
  }, [filteredJournals, plantMap]);

  const targetHarvestHeight = 20;

  const summaryStats = useMemo(() => {
    if (chartData.length === 0) {
      return {
        totalGainCm: 0,
        firstLeaves: 0,
        latestLeaves: 0,
        latestAvg: 0,
        harvestProgressPct: 0,
      };
    }
    const first = chartData[0];
    const latest = chartData[chartData.length - 1];
    return {
      totalGainCm: Number((latest.avg - first.avg).toFixed(1)),
      firstLeaves: first.leaves,
      latestLeaves: latest.leaves,
      latestAvg: latest.avg,
      harvestProgressPct: Math.min(100, Math.round((latest.avg / targetHarvestHeight) * 100)),
    };
  }, [chartData]);

  const width = 680;
  const height = 264;
  const padLeft = 44;
  const padRight = 26;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxHeightCm = useMemo(() => {
    const maxVal = chartData.reduce(
      (m, d) => Math.max(m, d.s1, d.s2, d.s3, d.leaves, targetHarvestHeight),
      15,
    );
    return Math.ceil(maxVal / 5) * 5 + 5;
  }, [chartData]);

  const xPos = (idx: number) => {
    if (chartData.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (chartData.length - 1)) * plotW;
  };

  const yPos = (val: number) => {
    return padTop + plotH - (val / maxHeightCm) * plotH;
  };

  const avgPoints = chartData.map((d, i) => ({x: xPos(i), y: yPos(d.avg)}));
  const leavesPoints = chartData.map((d, i) => ({x: xPos(i), y: yPos(d.leaves)}));

  const avgPath = makeSmoothSvgPath(avgPoints);
  const leavesPath = makeSmoothSvgPath(leavesPoints);

  const areaPath =
    avgPoints.length > 0
      ? `${avgPath} L ${avgPoints[avgPoints.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${avgPoints[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const activeIdx = hoveredIdx !== null ? hoveredIdx : chartData.length - 1;
  const activePoint = chartData[activeIdx];
  const harvestGuideY = yPos(targetHarvestHeight);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            Grafik Perkembangan Pertumbuhan Menuju Panen
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pantau kenaikan rata-rata tinggi tanaman, pertambahan jumlah daun, dan kedekatan menuju target siap panen
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar max-w-full">
          <button
            type="button"
            onClick={() => {
              setSelectedPlantId('ALL');
              setHoveredIdx(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedPlantId === 'ALL'
                ? 'bg-emerald-800 text-white shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            Semua Tanaman
          </button>
          {plants.map((plant) => (
            <button
              key={plant.id}
              type="button"
              onClick={() => {
                setSelectedPlantId(plant.id);
                setHoveredIdx(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedPlantId === plant.id
                  ? 'bg-emerald-800 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              {plant.name}
            </button>
          ))}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Belum ada data pengukuran pertumbuhan untuk tanaman ini. Catat jurnal harian pertama untuk menampilkan grafik.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-[#F7FAF7] px-4 py-3">
              <div className="text-[11px] text-slate-500">Pertambahan Tinggi Sampel</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-900">
                {summaryStats.totalGainCm >= 0 ? `+${summaryStats.totalGainCm}` : summaryStats.totalGainCm} cm
              </div>
              <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                Tinggi terkini {summaryStats.latestAvg} cm ({chartData.length} pengamatan)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <div className="text-[11px] text-slate-500">Pertumbuhan Jumlah Daun</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-700">
                {summaryStats.latestLeaves} helai
              </div>
              <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                Dari awal {summaryStats.firstLeaves} helai menjadi {summaryStats.latestLeaves} helai
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <div className="text-[11px] text-slate-500">Kesiapan Ukuran Panen (Acuan {targetHarvestHeight} cm)</div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {summaryStats.harvestProgressPct}%
                </span>
                <span className="text-[11px] font-semibold text-emerald-800">
                  {summaryStats.harvestProgressPct >= 100 ? 'Target ukuran tercapai' : 'Masih bertumbuh'}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-700 transition-all duration-300"
                  style={{width: `${summaryStats.harvestProgressPct}%`}}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-auto select-none"
                role="img"
                aria-label="Grafik pertumbuhan tinggi tanaman dan jumlah daun menuju panen"
              >
                <defs>
                  <linearGradient id="irmaAvgFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#15803D" stopOpacity="0.24" />
                    <stop offset="75%" stopColor="#16A34A" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#16A34A" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const val = Math.round(maxHeightCm * ratio);
                  const y = yPos(val);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={width - padRight}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                <line
                  x1={padLeft}
                  y1={harvestGuideY}
                  x2={width - padRight}
                  y2={harvestGuideY}
                  stroke="#059669"
                  strokeOpacity="0.45"
                  strokeWidth="1.25"
                  strokeDasharray="6 4"
                />
                <text
                  x={width - padRight}
                  y={harvestGuideY - 5}
                  textAnchor="end"
                  className="fill-emerald-700 text-[10px] font-semibold"
                >
                  Target Siap Panen ({targetHarvestHeight} cm)
                </text>

                {areaPath && <path d={areaPath} fill="url(#irmaAvgFill)" />}

                {leavesPath && (
                  <path
                    d={leavesPath}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray="5 3"
                  />
                )}
                {avgPath && (
                  <path
                    d={avgPath}
                    fill="none"
                    stroke="#15803D"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {chartData.map((d, i) => {
                  const cx = xPos(i);
                  const cyAvg = yPos(d.avg);
                  const cyLeaves = yPos(d.leaves);
                  const isActive = activeIdx === i;
                  return (
                    <g
                      key={d.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(i)}
                      onClick={() => setHoveredIdx(i)}
                    >
                      <rect
                        x={cx - 18}
                        y={padTop}
                        width={36}
                        height={plotH + 22}
                        fill="transparent"
                      />
                      {isActive && (
                        <line
                          x1={cx}
                          y1={padTop}
                          x2={cx}
                          y2={padTop + plotH}
                          stroke="#15803D"
                          strokeOpacity="0.3"
                          strokeWidth="1.5"
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cyLeaves}
                        r={isActive ? 4.5 : 3}
                        fill="#D97706"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx={cx}
                        cy={cyAvg}
                        r={isActive ? 6 : 4}
                        fill="#15803D"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={cx}
                        y={height - 14}
                        textAnchor="middle"
                        className={`text-[10px] font-mono ${
                          isActive ? 'fill-emerald-950 font-semibold' : 'fill-slate-500'
                        }`}
                      >
                        {d.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-1 rounded-full bg-emerald-700 inline-block" /> Rata-rata Tinggi (cm)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0.5 border-t-2 border-dashed border-amber-600 inline-block" /> Jumlah Daun (helai)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0.5 border-t border-dashed border-emerald-600 inline-block" /> Acuan Siap Panen
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
              {activePoint && (
                <>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                    <div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {activePoint.date} · {activePoint.plantName}
                      </div>
                      <div className="text-xs font-semibold text-emerald-900">
                        Tahap {activePoint.stage}
                      </div>
                    </div>
                    {activePoint.deltaFromPrev !== null && (
                      <span className="text-xs font-mono font-semibold text-emerald-800">
                        {activePoint.deltaFromPrev >= 0 ? `+${activePoint.deltaFromPrev}` : activePoint.deltaFromPrev} cm
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs text-slate-500">Rata-rata Tinggi</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800">
                        {activePoint.avg} cm
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Jumlah Daun</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-amber-700">
                        {activePoint.leaves} helai
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600 space-y-1 font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span>Sampel 1</span>
                      <span className="font-medium text-slate-900">{activePoint.s1} cm</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sampel 2</span>
                      <span className="font-medium text-slate-900">{activePoint.s2} cm</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sampel 3</span>
                      <span className="font-medium text-slate-900">{activePoint.s3} cm</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-700">
                    Kondisi: <span className="font-medium">{activePoint.condition}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
