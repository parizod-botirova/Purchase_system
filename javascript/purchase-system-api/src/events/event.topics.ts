/**
 * Aggregate → Kafka topic. Topics are created by the app at boot (auto-create is off).
 * Modules add their aggregates here as they are built.
 */
export const DEFAULT_TOPIC = 'app.events';

export const AGGREGATE_TOPICS: Record<string, string> = {
  system: 'system.events',
};

export const ALL_TOPICS: string[] = [
  DEFAULT_TOPIC,
  ...new Set(Object.values(AGGREGATE_TOPICS)),
];

export function topicFor(aggregate: string): string {
  return AGGREGATE_TOPICS[aggregate] ?? DEFAULT_TOPIC;
}
