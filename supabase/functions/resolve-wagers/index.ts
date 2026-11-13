import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

import {
  deliverWagerNotification,
  type NotificationJob,
} from "./notifications.ts";

Deno.serve(async () => {
  console.log("resolve-wagers invoked");

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const TBA_KEY = Deno.env.get("TBA_API_KEY");
    if (!TBA_KEY) {
      console.error("Missing TBA_API_KEY");
      return new Response("Missing TBA_API_KEY", { status: 500 });
    }

    const { data: pendingWagers, error: wagersError } = await supabase
      .from("point_wagers")
      .select("match_key")
      .eq("status", "pending");

    if (wagersError) {
      console.error("Error fetching pending wagers:", wagersError);
      return new Response("Failed to fetch wagers", { status: 500 });
    }

    if (!pendingWagers || pendingWagers.length === 0) {
      console.log("No pending wagers; checking notification retries");
    }

    const uniqueMatchKeys = [
      ...new Set((pendingWagers ?? []).map((w) => w.match_key)),
    ];

    for (const matchKey of uniqueMatchKeys) {
      try {
        console.log(`Checking ${matchKey}`);

        const tbaRes = await fetch(
          `https://www.thebluealliance.com/api/v3/match/${matchKey}`,
          {
            headers: {
              "X-TBA-Auth-Key": TBA_KEY,
            },
            signal: AbortSignal.timeout(15000),
          },
        );

        if (!tbaRes.ok) {
          console.error(`TBA fetch failed for ${matchKey}: ${tbaRes.status}`);
          continue;
        }

        const match = await tbaRes.json();
        const winner = match.winning_alliance as string | null;

        if (
          (winner !== "red" && winner !== "blue") ||
          !(match.alliances?.red?.score >= 0 &&
            match.alliances?.blue?.score >= 0)
        ) {
          console.log(`No result yet for ${matchKey}`);
          continue;
        }

        const { error: resolveError } = await supabase.rpc(
          "resolve_match_wagers",
          {
            p_match_key: matchKey,
            p_winning_alliance: winner,
          },
        );

        if (resolveError) {
          console.error(`Failed to resolve ${matchKey}:`, resolveError);
        } else {
          console.log(`Resolved wagers for ${matchKey} — winner: ${winner}`);
        }
      } catch (error) {
        // One unavailable match must not block alerts already queued for others.
        console.error(`Unable to process ${matchKey}`, error);
      }
    }

    const { data: jobs, error: claimError } = await supabase.rpc(
      "claim_wager_notifications",
    );
    if (claimError) throw claimError;
    await Promise.all((jobs ?? []).map(async (job: NotificationJob) => {
      try {
        await deliverWagerNotification(
          job,
          {
            async token(userId) {
              const { data, error } = await supabase.from("push_tokens").select(
                "token",
              ).eq("user_id", userId).maybeSingle();
              if (error) throw error;
              return data?.token ?? null;
            },
            async update(current, patch) {
              const { error } = await supabase.from("wager_notifications")
                .update(patch)
                .eq("wager_id", current.wager_id).eq(
                  "claim_id",
                  current.claim_id,
                );
              if (error) throw error;
            },
            async removeToken(userId, token) {
              const { error } = await supabase.from("push_tokens").delete().eq(
                "user_id",
                userId,
              ).eq("token", token);
              if (error) throw error;
            },
          },
          fetch,
          Deno.env.get("EXPO_ACCESS_TOKEN"),
        );
      } catch (error) {
        console.error(`Notification job failed: ${job.wager_id}`, error);
      }
    }));

    return new Response("Done", { status: 200 });
  } catch (err) {
    console.error("resolve-wagers error:", err);
    return new Response("Error", { status: 500 });
  }
});
