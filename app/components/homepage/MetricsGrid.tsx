import MetricCard, { MetricCardProps } from "./Cards/MetricCard";

export default function MetricsGrid({ metrics }: { metrics: MetricCardProps[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {metrics.map((metric) => (
        <MetricCard key={metric.title} {...metric} />
      ))}
    </div>
  );
}
