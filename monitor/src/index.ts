interface Target {
  id: string;
  label: string;
  url: string;
  expectJsonOk?: boolean;
}

interface ProbeResult {
  id: string;
  label: string;
  url: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  error?: string;
}

interface TargetState {
  status: "up" | "down";
  since: string;
  lastChecked: string;
  lastStatus: number;
  lastLatencyMs: number;
  lastError?: string;
}

interface MonitorSnapshot {
  checkedAt: string;
  overall: "healthy" | "degraded";
  upCount: number;
  totalCount: number;
  targets: Record<string, TargetState>;
}

interface WorkerEnv extends Env {
  ALERT_TO?: string;
}

const TARGETS: Target[] = [
  // Live OVH demo cluster (all 4 distributed tiers behind Cloudflare Tunnel)
  {
    id: "demo-edge",
    label: "demo.bloodstack.org (edge/petard)",
    url: "https://demo.bloodstack.org/health",
    expectJsonOk: true,
  },
  {
    id: "demo-r2",
    label: "demo.bloodstack.org (b4 4+2 RS)",
    url: "https://demo.bloodstack.org/r2/_b4/health",
    expectJsonOk: true,
  },
  {
    id: "demo-sql",
    label: "demo.bloodstack.org (bloodrow SQL/D1)",
    url: "https://demo.bloodstack.org/sql/health",
    expectJsonOk: true,
  },
  {
    id: "demo-consensus",
    label: "demo.bloodstack.org (bloodpact VSR)",
    url: "https://demo.bloodstack.org/consensus/health",
    expectJsonOk: true,
  },
  // Static blood-web marketing sites
  { id: "site-hub", label: "bloodstack.org", url: "https://bloodstack.org/" },
  { id: "site-bloodmist", label: "bloodmist.bloodstack.org", url: "https://bloodmist.bloodstack.org/" },
  { id: "site-bloodbal", label: "bloodbal.bloodstack.org", url: "https://bloodbal.bloodstack.org/" },
  { id: "site-petard", label: "petard.bloodstack.org", url: "https://petard.bloodstack.org/" },
  { id: "site-bloodkey", label: "bloodkey.bloodstack.org", url: "https://bloodkey.bloodstack.org/" },
  { id: "site-b4", label: "b4.bloodstack.org", url: "https://b4.bloodstack.org/" },
  { id: "site-bloodrow", label: "bloodrow.bloodstack.org", url: "https://bloodrow.bloodstack.org/" },
  { id: "site-bloodpact", label: "bloodpact.bloodstack.org", url: "https://bloodpact.bloodstack.org/" },
  { id: "site-bloodwrk", label: "bloodwrk.bloodstack.org", url: "https://bloodwrk.bloodstack.org/" },
  { id: "site-bloodhound", label: "bloodhound.bloodstack.org", url: "https://bloodhound.bloodstack.org/" },
];

const STATE_KEY = "monitor:snapshot:v1";
const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 2_500;

async function probeOnce(target: Target): Promise<ProbeResult> {
  const started = Date.now();
  try {
    const resp = await fetch(target.url, {
      method: "GET",
      headers: { "user-agent": "bloodstack-monitor/1.0" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "follow",
    });
    const latencyMs = Date.now() - started;
    if (resp.status !== 200) {
      await resp.body?.cancel();
      return {
        id: target.id,
        label: target.label,
        url: target.url,
        ok: false,
        status: resp.status,
        latencyMs,
        error: `HTTP ${resp.status}`,
      };
    }
    if (target.expectJsonOk) {
      const bodyText = await resp.text();
      let parsed: { ok?: unknown };
      try {
        parsed = JSON.parse(bodyText) as { ok?: unknown };
      } catch {
        return {
          id: target.id,
          label: target.label,
          url: target.url,
          ok: false,
          status: resp.status,
          latencyMs,
          error: "Invalid JSON health payload",
        };
      }
      if (parsed.ok !== true) {
        return {
          id: target.id,
          label: target.label,
          url: target.url,
          ok: false,
          status: resp.status,
          latencyMs,
          error: `JSON ok=${String(parsed.ok)}`,
        };
      }
    } else {
      await resp.body?.cancel();
    }
    return {
      id: target.id,
      label: target.label,
      url: target.url,
      ok: true,
      status: resp.status,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const msg = err instanceof Error ? err.message : String(err);
    return {
      id: target.id,
      label: target.label,
      url: target.url,
      ok: false,
      status: 0,
      latencyMs,
      error: msg,
    };
  }
}

async function probeWithRetry(target: Target): Promise<ProbeResult> {
  const first = await probeOnce(target);
  if (first.ok) return first;
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return probeOnce(target);
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildEmail(
  newlyDown: ProbeResult[],
  recovered: ProbeResult[],
  snapshot: MonitorSnapshot
): { subject: string; text: string; html: string } {
  const isAlert = newlyDown.length > 0;
  const subject = isAlert
    ? `[ALERT] Bloodstack Monitor: ${newlyDown.length} endpoint(s) DOWN (${snapshot.upCount}/${snapshot.totalCount} up)`
    : `[RECOVERED] Bloodstack Monitor: ${recovered.length} endpoint(s) back UP (${snapshot.upCount}/${snapshot.totalCount} up)`;

  const lines: string[] = [
    `Bloodstack Uptime Monitor — ${snapshot.checkedAt}`,
    `Overall: ${snapshot.overall.toUpperCase()} (${snapshot.upCount}/${snapshot.totalCount} healthy)`,
    "",
  ];

  if (newlyDown.length > 0) {
    lines.push("DOWN:");
    for (const r of newlyDown) {
      lines.push(`  - ${r.label} (${r.url}): ${r.error ?? `HTTP ${r.status}`} [${r.latencyMs} ms]`);
    }
    lines.push("");
  }
  if (recovered.length > 0) {
    lines.push("RECOVERED:");
    for (const r of recovered) {
      lines.push(`  - ${r.label} (${r.url}): HTTP ${r.status} [${r.latencyMs} ms]`);
    }
    lines.push("");
  }

  const downItems = newlyDown
    .map(
      (r) =>
        `<li><strong>${escapeHtml(r.label)}</strong> (<a href="${escapeHtml(r.url)}">${escapeHtml(r.url)}</a>): <code>${escapeHtml(r.error ?? `HTTP ${r.status}`)}</code> (${r.latencyMs} ms)</li>`
    )
    .join("");
  const recItems = recovered
    .map(
      (r) =>
        `<li><strong>${escapeHtml(r.label)}</strong> (<a href="${escapeHtml(r.url)}">${escapeHtml(r.url)}</a>): <code>HTTP ${r.status}</code> (${r.latencyMs} ms)</li>`
    )
    .join("");

  const html = [
    `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#181116">`,
    `<h2 style="margin:0 0 8px;color:${isAlert ? "#be123c" : "#15803d"}">${escapeHtml(subject)}</h2>`,
    `<p style="margin:0 0 14px;color:#555">Checked at <code>${escapeHtml(snapshot.checkedAt)}</code> — ${snapshot.upCount}/${snapshot.totalCount} endpoints healthy.</p>`,
    newlyDown.length > 0 ? `<h3>Down</h3><ul>${downItems}</ul>` : "",
    recovered.length > 0 ? `<h3>Recovered</h3><ul>${recItems}</ul>` : "",
    `</div>`,
  ].join("");

  return { subject, text: lines.join("\n"), html };
}

async function runChecks(env: WorkerEnv, sendAlerts: boolean): Promise<MonitorSnapshot> {
  const now = new Date().toISOString();
  const prevRaw = await env.MONITOR_STATE.get(STATE_KEY);
  const prev: MonitorSnapshot | null = prevRaw ? (JSON.parse(prevRaw) as MonitorSnapshot) : null;

  const results = await Promise.all(TARGETS.map((t) => probeWithRetry(t)));

  const newlyDown: ProbeResult[] = [];
  const recovered: ProbeResult[] = [];
  const nextTargets: Record<string, TargetState> = {};
  let upCount = 0;

  for (const r of results) {
    const prevState = prev?.targets[r.id];
    const nextStatus: "up" | "down" = r.ok ? "up" : "down";
    if (r.ok) upCount += 1;

    if (prevState?.status !== "down" && nextStatus === "down") {
      newlyDown.push(r);
    } else if (prevState?.status === "down" && nextStatus === "up") {
      recovered.push(r);
    }

    nextTargets[r.id] = {
      status: nextStatus,
      since: prevState && prevState.status === nextStatus ? prevState.since : now,
      lastChecked: now,
      lastStatus: r.status,
      lastLatencyMs: r.latencyMs,
      ...(r.error ? { lastError: r.error } : {}),
    };
  }

  const snapshot: MonitorSnapshot = {
    checkedAt: now,
    overall: upCount === results.length ? "healthy" : "degraded",
    upCount,
    totalCount: results.length,
    targets: nextTargets,
  };

  await env.MONITOR_STATE.put(STATE_KEY, JSON.stringify(snapshot));

  console.log(
    JSON.stringify({
      event: "bloodstack_monitor_check",
      overall: snapshot.overall,
      upCount,
      totalCount: results.length,
      newlyDown: newlyDown.map((r) => r.id),
      recovered: recovered.map((r) => r.id),
    })
  );

  if (sendAlerts && (newlyDown.length > 0 || recovered.length > 0)) {
    const recipient = env.ALERT_TO?.trim();
    if (!recipient) {
      console.error(JSON.stringify({ event: "alert_skipped", reason: "ALERT_TO secret not set" }));
    } else {
      const msg = buildEmail(newlyDown, recovered, snapshot);
      try {
        const res = await env.EMAIL.send({
          to: recipient,
          from: { email: env.ALERT_FROM, name: "Bloodstack Monitor" },
          subject: msg.subject,
          text: msg.text,
          html: msg.html,
        });
        console.log(JSON.stringify({ event: "alert_email_sent", messageId: res.messageId, subject: msg.subject }));
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "alert_email_failed",
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }
    }
  }

  return snapshot;
}

export default {
  async scheduled(_controller: ScheduledController, env: WorkerEnv, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runChecks(env, true));
  },

  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "GET" || (url.pathname !== "/" && url.pathname !== "/health")) {
      return new Response("Not Found", { status: 404 });
    }
    const cached = await env.MONITOR_STATE.get(STATE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as MonitorSnapshot;
      return Response.json(parsed, {
        status: parsed.overall === "healthy" ? 200 : 503,
        headers: { "cache-control": "no-store" },
      });
    }
    const fresh = await runChecks(env, false);
    return Response.json(fresh, {
      status: fresh.overall === "healthy" ? 200 : 503,
      headers: { "cache-control": "no-store" },
    });
  },
} satisfies ExportedHandler<WorkerEnv>;
