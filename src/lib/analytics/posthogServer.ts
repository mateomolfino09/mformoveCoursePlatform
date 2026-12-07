import { PostHog } from 'posthog-node';

let client: PostHog | null = null;

function getServerClient(): PostHog | null {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  if (!key) return null;
  if (client) return client;
  const host =
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || 'https://eu.i.posthog.com';
  try {
    client = new PostHog(key, {
      host,
      flushAt: 1,
      flushInterval: 0,
    });
    return client;
  } catch {
    return null;
  }
}

/** Captura server-side opcional. Nunca lanza. Sin PII. */
export async function captureServerEvent(
  distinctId: string,
  event: string,
  properties?: Record<string, string | number | boolean | null>
) {
  const ph = getServerClient();
  if (!ph || !distinctId) return;
  try {
    ph.capture({
      distinctId,
      event,
      properties: properties || {},
    });
    await ph.flush();
  } catch {
    // no-op
  }
}
