export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  return Number.isNaN(parsed.getTime()) ? isoString : parsed.toLocaleString();
}

export function formatShortTime(isoString) {
  if (!isoString) return "";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getRiskColor(riskLevel) {
  if (!riskLevel) return "#64748b";
  const normalized = riskLevel.toLowerCase();
  if (normalized.includes("high")) return "#dc2626";
  if (normalized.includes("medium") || normalized.includes("moderate")) {
    return "#eab308";
  }
  if (normalized.includes("low")) return "#16a34a";
  return "#64748b";
}

export function getRiskBadgeClass(riskLevel) {
  if (!riskLevel) return "badge-neutral";
  const normalized = riskLevel.toLowerCase();
  if (normalized.includes("high")) return "badge-high";
  if (normalized.includes("medium") || normalized.includes("moderate")) {
    return "badge-medium";
  }
  if (normalized.includes("low")) return "badge-low";
  return "badge-neutral";
}

export function formatProbability(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return "N/A";
  }
  return `${(Number(score) * 100).toFixed(1)}%`;
}
