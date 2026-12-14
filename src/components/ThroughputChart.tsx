import React from 'react';
import type { SpeedUnit, ThroughputSample } from '../core/types';
import { formatSpeed } from '../core/bondingEngine';

interface ThroughputChartProps {
  samples: ThroughputSample[];
  capacityMbps: number;
  speedUnit: SpeedUnit;
}

export const ThroughputChart: React.FC<ThroughputChartProps> = ({
  samples,
  capacityMbps,
  speedUnit,
}) => {
  const width = 1080;
  const height = 240;
  const padLeft = 66;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const peakSample = samples.reduce(
    (max, s) => Math.max(max, s.combinedDownMbps, s.combinedUpMbps),
    200
  );
  const yMax = Math.max(capacityMbps, Math.ceil(peakSample / 250) * 250, 1000);

  const count = Math.max(samples.length, 2);
  const xFor = (i: number) => padLeft + (i / (count - 1)) * plotW;
  const yFor = (val: number) => padTop + plotH - (Math.min(val, yMax) / yMax) * plotH;

  const downPoints = samples.map((s, i) => `${xFor(i).toFixed(1)},${yFor(s.combinedDownMbps).toFixed(1)}`);
  const upPoints = samples.map((s, i) => `${xFor(i).toFixed(1)},${yFor(s.combinedUpMbps).toFixed(1)}`);

  const downLinePath = downPoints.length > 0 ? `M ${downPoints.join(' L ')}` : '';
  const downAreaPath =
    downPoints.length > 0
      ? `M ${xFor(0).toFixed(1)},${(padTop + plotH).toFixed(1)} L ${downPoints.join(' L ')} L ${xFor(samples.length - 1).toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
      : '';

  const upLinePath = upPoints.length > 0 ? `M ${upPoints.join(' L ')}` : '';
  const upAreaPath =
    upPoints.length > 0
      ? `M ${xFor(0).toFixed(1)},${(padTop + plotH).toFixed(1)} L ${upPoints.join(' L ')} L ${xFor(samples.length - 1).toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = yMax * ratio;
    const fmt = formatSpeed(val, speedUnit);
    return {
      y: yFor(val),
      label: ratio === 0 ? '0' : `${fmt.value} ${fmt.unitLabel}`,
    };
  });

  // Single-NIC 1 Gbps ceiling reference line (940 Mbps) so users clearly see when bonding exceeds 1 Ethernet port
  const singleNicY = yFor(940);
  const showSingleNicLine = yMax >= 1200;

  return (
    <div className="w-full" data-testid="throughput-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-60 select-none overflow-visible"
        role="img"
        aria-label="Real-time combined Ethernet download and upload throughput chart"
      >
        <defs>
          <linearGradient id="ebDownGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="ebUpGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16A34A" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#16A34A" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y-Axis Labels */}
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
            >
              {tick.label}
            </text>
          </g>
        ))}

        {/* 1GbE Single-Adapter Ceiling Reference */}
        {showSingleNicLine && (
          <g>
            <line
              x1={padLeft}
              y1={singleNicY}
              x2={width - padRight}
              y2={singleNicY}
              stroke="#D97706"
              strokeOpacity="0.55"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={width - padRight - 4}
              y={singleNicY - 5}
              textAnchor="end"
              className="fill-amber-600 dark:fill-amber-400 font-mono text-[10px]"
            >
              1GbE Single-NIC Ceiling (940 Mbps)
            </text>
          </g>
        )}

        {/* Download Area & Line */}
        {downAreaPath && <path d={downAreaPath} fill="url(#ebDownGrad)" />}
        {downLinePath && (
          <path
            d={downLinePath}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Upload Area & Line */}
        {upAreaPath && <path d={upAreaPath} fill="url(#ebUpGrad)" />}
        {upLinePath && (
          <path
            d={upLinePath}
            fill="none"
            stroke="#22C55E"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* X-Axis Time Markers */}
        {samples.map((s, idx) => {
          if (idx !== 0 && idx !== samples.length - 1 && idx % 9 !== 0) return null;
          return (
            <text
              key={s.timestamp}
              x={xFor(idx)}
              y={height - 6}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
            >
              {s.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
};
