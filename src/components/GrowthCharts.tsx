import React, {useMemo, useState} from 'react';
import type {DailyJournalEntry, PlantProfile} from '../types/garden';

interface GrowthChartsProps {
  journals: DailyJournalEntry[];
  plants: PlantProfile[];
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

  const chartData = useMemo(() => {
    return filteredJournals.map((j) => {
      const avg = Number(((j.sample1Cm + j.sample2Cm + j.sample3Cm) / 3).toFixed(1));
      return {
        id: j.id,
        label: `M${j.weekNumber} (${j.date.slice(5)})`,
        date: j.date,
        avg,
        s1: j.sample1Cm,
        s2: j.sample2Cm,
        s3: j.sample3Cm,
        leaves: j.leafCount,
        condition: j.condition,
      };
    });
  }, [filteredJournals]);

  const width = 680;
  const height = 250;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxHeightCm = useMemo(() => {
    const maxVal = chartData.reduce((m, d) => Math.max(m, d.s1, d.s2, d.s3, d.leaves), 10);
    return Math.ceil(maxVal / 5) * 5 + 5;
  }, [chartData]);

  const xPos = (idx: number) => {
    if (chartData.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (chartData.length - 1)) * plotW;
  };

  const yPos = (val: number) => {
    return padTop + plotH - (val / maxHeightCm) * plotH;
  };

  const makePath = (getter: (d: (typeof chartData)[number]) => number) => {
    if (chartData.length === 0) return '';
    return chartData
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(getter(d)).toFixed(1)}`)
      .join(' ');
  };

  const avgPath = makePath((d) => d.avg);
  const s1Path = makePath((d) => d.s1);
  const s2Path = makePath((d) => d.s2);
  const leavesPath = makePath((d) => d.leaves);

  const areaPath =
    chartData.length > 0
      ? `${avgPath} L ${xPos(chartData.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const activePoint = hoveredIdx !== null ? chartData[hoveredIdx] : chartData[chartData.length - 1];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Grafik Pertumbuhan Tanaman Real-Time
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tinggi rata-rata sampel 1–3 (cm) dan jumlah daun dari rekap jurnal harian
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar max-w-full">
          <button
            type="button"
            onClick={() => setSelectedPlantId('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              selectedPlantId === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Tanaman
          </button>
          {plants.map((plant) => (
            <button
              key={plant.id}
              type="button"
              onClick={() => setSelectedPlantId(plant.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                selectedPlantId === plant.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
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
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik pertumbuhan tinggi tanaman dan jumlah daun"
            >
              <defs>
                <linearGradient id="irmaAvgFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16A34A" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#16A34A" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal grid lines */}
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

              {areaPath && <path d={areaPath} fill="url(#irmaAvgFill)" />}
              {s1Path && (
                <path
                  d={s1Path}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              )}
              {s2Path && (
                <path
                  d={s2Path}
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                  strokeDasharray="2 3"
                />
              )}
              {leavesPath && (
                <path
                  d={leavesPath}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
              {avgPath && (
                <path
                  d={avgPath}
                  fill="none"
                  stroke="#15803D"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {chartData.map((d, i) => {
                const cx = xPos(i);
                const cyAvg = yPos(d.avg);
                const cyLeaves = yPos(d.leaves);
                const isActive = (hoveredIdx ?? chartData.length - 1) === i;
                return (
                  <g
                    key={d.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(i)}
                  >
                    {isActive && (
                      <line
                        x1={cx}
                        y1={padTop}
                        x2={cx}
                        y2={padTop + plotH}
                        stroke="#15803D"
                        strokeOpacity="0.25"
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
                      r={isActive ? 5.5 : 4}
                      fill="#15803D"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={cx}
                      y={height - 12}
                      textAnchor="middle"
                      className={`text-[10px] font-mono ${
                        isActive ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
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
                <span className="w-3 h-0.5 bg-emerald-700 inline-block" /> Rata-rata Tinggi (cm)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" /> Jumlah Daun (helai)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block" /> Sampel 1 (cm)
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6 space-y-3">
            {activePoint && (
              <>
                <div className="text-xs text-slate-500">
                  Titik Pengamatan · <span className="font-mono">{activePoint.date}</span>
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
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1 font-mono tabular-nums">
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
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-700">
                  Kondisi: <span className="font-medium">{activePoint.condition}</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
