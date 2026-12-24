// Minimal structured log line. Player names are never logged, only slot ids.
export function log(event: string, data: Record<string, unknown> = {}): void {
  console.log(`${new Date().toISOString()} ${event} ${JSON.stringify(data)}`);
}
