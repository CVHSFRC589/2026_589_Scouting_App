export interface NotificationJob {
  wager_id: string;
  user_id: string;
  match_key: string;
  match_number: number;
  regional_code: string;
  outcome: "won" | "lost";
  wager_amount: number;
  payout: number;
  claim_id: string;
  ticket_id: string | null;
  push_token: string | null;
  accepted_at: string | null;
}

type Patch = Record<string, unknown>;
export interface NotificationStore {
  token(userId: string): Promise<string | null>;
  update(job: NotificationJob, patch: Patch): Promise<void>;
  removeToken(userId: string, token: string): Promise<void>;
}

export function wagerMessage(job: NotificationJob) {
  const match = job.match_key.split("_").slice(1).join("_").toUpperCase() ||
    `Match ${job.match_number}`;
  return {
    title: job.outcome === "won"
      ? "You won your wager!"
      : "You lost your wager",
    body: job.outcome === "won"
      ? `${match}: ${job.payout} points credited from your ${job.wager_amount}-point wager.`
      : `${match}: You lost your ${job.wager_amount}-point wager. Better luck next match!`,
    data: {
      type: "wager_result",
      wagerId: job.wager_id,
      matchKey: job.match_key,
      regionalCode: job.regional_code,
      outcome: job.outcome,
    },
  };
}

// Tickets confirm acceptance only. A later invocation checks provider delivery receipts.
export async function deliverWagerNotification(
  job: NotificationJob,
  store: NotificationStore,
  request: typeof fetch = fetch,
  accessToken?: string,
) {
  const completed = () => ({ completed_at: new Date().toISOString() });
  const api = async (path: string, body: unknown) => {
    const response = await request(`https://exp.host/--/api/v2/push/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Expo HTTP ${response.status}`);
    return response.json();
  };
  try {
    if (job.ticket_id) {
      const result = await api("getReceipts", { ids: [job.ticket_id] });
      const receipt = result.data?.[job.ticket_id];
      if (!receipt) {
        if (
          Date.now() - Date.parse(job.accepted_at ?? "") > 24 * 60 * 60 * 1000
        ) {
          await store.update(job, {
            ...completed(),
            last_error: "Push receipt expired or unavailable",
          });
        }
        return;
      }
      if (receipt.status === "ok") {
        await store.update(job, { ...completed(), last_error: null });
      } else if (receipt.details?.error === "DeviceNotRegistered") {
        if (job.push_token) {
          await store.removeToken(job.user_id, job.push_token);
        }
        await store.update(job, {
          ...completed(),
          last_error: "DeviceNotRegistered",
        });
      } else {
        // Configuration/provider errors remain visible for operators; retry sending later.
        await store.update(job, {
          ticket_id: null,
          accepted_at: null,
          last_error: receipt.details?.error ?? "Push delivery failed",
        });
      }
      return;
    }

    const token = await store.token(job.user_id);
    if (!token) {
      await store.update(job, {
        ...completed(),
        last_error: "No registered push token",
      });
      return;
    }
    const result = await api("send", {
      to: token,
      ...wagerMessage(job),
      sound: "default",
      priority: "high",
      channelId: "default",
    });
    const ticket = Array.isArray(result.data) ? result.data[0] : result.data;
    if (ticket?.status === "ok" && ticket.id) {
      const now = Date.now();
      await store.update(job, {
        ticket_id: ticket.id,
        push_token: token,
        accepted_at: new Date(now).toISOString(),
        next_attempt_at: new Date(now + 15 * 60 * 1000).toISOString(),
        last_error: null,
      });
    } else if (ticket?.details?.error === "DeviceNotRegistered") {
      await store.removeToken(job.user_id, token);
      await store.update(job, {
        ...completed(),
        last_error: "DeviceNotRegistered",
      });
    } else {
      throw new Error(ticket?.details?.error ?? "Expo rejected notification");
    }
  } catch (error) {
    // The lease expires after five minutes, including if a worker crashes.
    await store.update(job, {
      last_error: error instanceof Error
        ? error.message
        : "Push request failed",
    });
  }
}
