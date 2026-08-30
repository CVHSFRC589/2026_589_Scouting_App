import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

Deno.serve(async () => {
  console.log("resolve-wagers invoked");

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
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
      console.log("No pending wagers");
      return new Response("No pending wagers", { status: 200 });
    }

    const uniqueMatchKeys = [...new Set(pendingWagers.map((w) => w.match_key))];

    for (const matchKey of uniqueMatchKeys) {
      console.log(`Checking ${matchKey}`);

      const tbaRes = await fetch(
        `https://www.thebluealliance.com/api/v3/match/${matchKey}`,
        {
          headers: {
            "X-TBA-Auth-Key": TBA_KEY,
          },
        }
      );

      if (!tbaRes.ok) {
        console.error(`TBA fetch failed for ${matchKey}: ${tbaRes.status}`);
        continue;
      }

      const match = await tbaRes.json();
      const winner = match.winning_alliance as string | null;

      if (!winner || winner === "") {
        console.log(`No result yet for ${matchKey}`);
        continue;
      }

      const { error: resolveError } = await supabase.rpc("resolve_match_wagers", {
        p_match_key: matchKey,
        p_winning_alliance: winner,
      });

      if (resolveError) {
        console.error(`Failed to resolve ${matchKey}:`, resolveError);
      } else {
        console.log(`Resolved wagers for ${matchKey} — winner: ${winner}`);
      }
    }

    return new Response("Done", { status: 200 });
  } catch (err) {
    console.error("resolve-wagers error:", err);
    return new Response("Error", { status: 500 });
  }
});