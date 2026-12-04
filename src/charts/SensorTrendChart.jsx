import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortTime } from "../utils/formatters";

function SensorTrendChart({
  data,
  dataKey,
  title,
  unit,
  color = "#2563eb",
}) {
  const chartData = [...data]
    .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))
    .map((item) => ({
      ...item,
      timeLabel: formatShortTime(item.recorded_at),
      stationLabel: item.station_name || `Station ${item.station_id}`,
    }));

  const gradientId = `grad-${dataKey}`;

  return (
    <div className="panel chart-panel">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          <span className="panel-subtitle">
            Measured in {unit} ({chartData.length} readings)
          </span>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="state-box chart-empty">
          No readings match the selected filters.
        </div>
      ) : (
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart
              data={chartData}
              margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="timeLabel"
                tick={{ fontSize: 11, fill: "#64748b" }}
                minTickGap={20}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                width={45}
                unit={` ${unit}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "none",
                  borderRadius: "8px",
                  color: "#f8fafc",
                  fontSize: "12px",
                }}
                formatter={(value) => [`${Number(value).toFixed(2)} ${unit}`, title]}
                labelFormatter={(label, payload) => {
                  const st = payload?.[0]?.payload?.stationLabel;
                  return st ? `${st} • ${label}` : label;
                }}
              />
              <Area
                type="monotone"
                dataKey={dataKey}
                stroke={color}
                strokeWidth={2.2}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default SensorTrendChart;
