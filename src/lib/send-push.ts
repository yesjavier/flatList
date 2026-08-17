import webpush from "web-push";

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  renotify?: boolean;
  actions?: Array<{ action: string; title: string }>;
};

let configured = false;

function configure(): boolean {
  if (configured) return true;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:hello@example.com",
    publicKey,
    privateKey,
  );
  configured = true;
  return true;
}

export type PushResult = {
  sent: number;
  /** Endpoints the push service says no longer exist, so they can be pruned. */
  dead: string[];
};

/**
 * Fires a payload at every target. One dead device must not stop the rest, so
 * failures are collected rather than thrown — a stale endpoint is normal
 * (someone reinstalled, cleared data, or changed browser) and is cleaned up by
 * the caller rather than treated as an error.
 */
export async function sendPush(
  targets: PushTarget[],
  payload: PushPayload,
): Promise<PushResult> {
  if (!configure() || targets.length === 0) {
    return { sent: 0, dead: [] };
  }

  const body = JSON.stringify(payload);
  const dead: string[] = [];
  let sent = 0;

  await Promise.all(
    targets.map(async (target) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: target.endpoint,
            keys: { p256dh: target.p256dh, auth: target.auth },
          },
          body,
          { TTL: 15 * 60 },
        );
        sent++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(target.endpoint);
      }
    }),
  );

  return { sent, dead };
}
