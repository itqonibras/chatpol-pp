import { after } from "next/server";
import { db, isDatabaseTimeout } from "@/lib/db";
import { lineFailureCode, profileInfo, pushMessages, replyMessages, replyText, scopeName, type LineSource } from "@/lib/line";
import { badgeByIndex, getUserBadge, getUserSafeStreak } from "@/lib/badges";
import { getCompliance } from "@/lib/compliance";
import { classifyMessage, type ChatpolCommand, type LineMentionee } from "@/lib/commands";
import { lineRetryUuid, messageEventKey } from "@/lib/idempotency";
import { getGroupSettings } from "@/lib/group-settings";
import {
  activePunishmentsFlexMessage,
  chatpolFlexMessage,
  helpFlexMessage,
  personalFlexMessage,
  punishmentProcessingMessage,
  punishmentVerdictFlexMessage,
  rankFlexMessage,
  repeatViolatorsFlexMessage,
  selectPunishmentToClaimFlexMessage,
  settingsFlexMessage,
  unknownCommandMessage,
  verifyPunishmentFlexMessage,
  weeklyReportFlexMessage,
} from "@/lib/messages";
import { hmacHex, validLineSignature } from "@/lib/privacy";
import { enrichMemberNames, markMembersLeft, refreshGroupRegistry, registerMembers, sourceId } from "@/lib/registry";
import {
  backfillHistoricalViolations,
  executeWeeklyPunishmentSpin,
  getPendingPunishments,
  getRepeatViolators,
  getUserPendingPunishment,
  getUserPendingPunishments,
  isWeekAlreadySpun,
  syncViolationsForPeriod,
  verifyPunishmentDone,
} from "@/lib/violations";
import { nextFullPeriodStart, previousWeeklyPeriod, weeklyPeriodAt } from "@/lib/weekly";

type LineEvent = {
  webhookEventId: string;
  type: string;
  timestamp: number;
  replyToken?: string;
  deliveryContext?: { isRedelivery?: boolean };
  source: LineSource;
  message?: {
    id: string;
    type: string;
    text?: string;
    mention?: { mentionees?: LineMentionee[] };
  };
  postback?: { data?: string };
  unsend?: { messageId: string };
  joined?: { members?: Array<{type:string;userId?:string}> };
  left?: { members?: Array<{type:string;userId?:string}> };
};

export const runtime = "nodejs";

const postbackCooldowns = new Map<string, number>();

function allowWithCooldown(key: string, ttlMs = 20_000): boolean {
  const now = Date.now();
  const prev = postbackCooldowns.get(key);
  if (prev && now - prev < ttlMs) return false;
  postbackCooldowns.set(key, now);
  if (postbackCooldowns.size > 200) {
    for (const [k, ts] of postbackCooldowns) {
      if (now - ts >= ttlMs) postbackCooldowns.delete(k);
    }
  }
  return true;
}

async function resolveActorName(scopeHash: string, source: LineSource, userHash: string | null) {
  if (!source.userId || !userHash) return "Seseorang";
  const sql = db();
  const found = await sql`SELECT display_name FROM participants WHERE scope_hash=${scopeHash} AND user_hash=${userHash} LIMIT 1`;
  if (found[0]?.display_name) return String(found[0].display_name);
  const profile = await profileInfo(source);
  return profile?.displayName || "Seseorang";
}

function rawScopeId(source: LineSource) {
  return sourceId(source);
}

function safeFailureCode(error: unknown) {
  const lineCode = lineFailureCode(error);
  if (lineCode) return lineCode;
  if (isDatabaseTimeout(error)) return "database_timeout";
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) return "external_timeout";
  return "processing_error";
}

async function timed<T>(stage: string, operation: () => Promise<T>): Promise<T> {
  const startedAt = performance.now();
  console.info(`webhook: ${stage} start`);
  try {
    const result = await operation();
    console.info(`webhook: ${stage} done ${Math.round(performance.now() - startedAt)}ms`);
    return result;
  } catch (error) {
    console.warn(`webhook: ${stage} failed ${Math.round(performance.now() - startedAt)}ms code=${safeFailureCode(error)}`);
    throw error;
  }
}

function deferred(stage: string, operation: () => Promise<unknown>) {
  after(async () => {
    try {
      await timed(stage, operation);
    } catch {
      // Optional enrichment is retried by a later webhook or registry refresh.
    }
  });
}

async function recordDelivery(event: LineEvent, scopeHash: string) {
  const sql = db();
  const eventTime = new Date(event.timestamp).toISOString();
  const redelivery = Boolean(event.deliveryContext?.isRedelivery);

  await sql.transaction((tx) => [
    tx`
      INSERT INTO webhook_events(
        event_id,event_type,scope_hash,event_timestamp,last_received_at,
        delivery_attempts,was_redelivered,processed_at
      ) VALUES (
        ${event.webhookEventId},${event.type},${scopeHash},${eventTime},now(),
        1,${redelivery},now()
      )
      ON CONFLICT(event_id) DO UPDATE SET
        last_received_at=now(),
        delivery_attempts=webhook_events.delivery_attempts+1,
        was_redelivered=webhook_events.was_redelivered OR excluded.was_redelivered,
        processed_at=COALESCE(webhook_events.processed_at,now())`,
  ]);
}

async function recordMessage(event: LineEvent, scopeHash: string, userHash: string, countBubble: boolean) {
  const sql = db();
  const eventTime = new Date(event.timestamp).toISOString();
  const redelivery = Boolean(event.deliveryContext?.isRedelivery);
  const fallbackUser = `Peserta ${userHash.slice(0, 4)}`;
  const fallbackScope = event.source.type === "user" ? "Tes pribadi" : event.source.type === "group" ? "Grup LINE" : "Chat LINE";
  const eligibility = nextFullPeriodStart(new Date(event.timestamp)).toISOString();

  const results = await sql.transaction((tx) => [
    tx`
      INSERT INTO scopes(scope_hash,kind,display_name,last_seen_at,raw_scope_id,observation_started_at,first_enforcement_period_start)
      VALUES (${scopeHash},${event.source.type},${fallbackScope},${eventTime},${rawScopeId(event.source)},${eventTime},${eligibility})
      ON CONFLICT(scope_hash) DO UPDATE SET last_seen_at=GREATEST(scopes.last_seen_at,excluded.last_seen_at),raw_scope_id=COALESCE(scopes.raw_scope_id,excluded.raw_scope_id),is_active=true,left_at=NULL`,
    tx`
      INSERT INTO participants(scope_hash,user_hash,display_name,last_seen_at,raw_user_id,first_known_at,active,left_at,eligible_from)
      VALUES (${scopeHash},${userHash},${fallbackUser},${eventTime},${event.source.userId},${eventTime},true,NULL,${eligibility})
      ON CONFLICT(scope_hash,user_hash) DO UPDATE SET last_seen_at=GREATEST(participants.last_seen_at,excluded.last_seen_at),raw_user_id=COALESCE(participants.raw_user_id,excluded.raw_user_id),active=true,left_at=NULL`,
    tx`
      INSERT INTO member_memberships(scope_hash,user_hash,active_from,eligible_from,source)
      SELECT ${scopeHash},${userHash},${eventTime},${eligibility},'message-webhook'
      WHERE NOT EXISTS(SELECT 1 FROM member_memberships WHERE scope_hash=${scopeHash} AND user_hash=${userHash} AND active_until IS NULL)
      ON CONFLICT DO NOTHING`,
    countBubble
      ? tx`
        INSERT INTO message_events(message_id,scope_hash,user_hash,message_type,occurred_at)
        VALUES (${messageEventKey(event.message!.id)},${scopeHash},${userHash},${event.message!.type},${eventTime})
        ON CONFLICT(message_id) DO NOTHING
        RETURNING message_id`
      : tx`SELECT NULL AS message_id WHERE false`,
    tx`
      WITH inserted AS (
        INSERT INTO webhook_events(
          event_id,event_type,scope_hash,event_timestamp,last_received_at,
          delivery_attempts,was_redelivered,processed_at
        ) VALUES (
          ${event.webhookEventId},${event.type},${scopeHash},${eventTime},now(),
          1,${redelivery},now()
        )
        ON CONFLICT(event_id) DO NOTHING
        RETURNING event_id
      ), updated AS (
        UPDATE webhook_events SET
          last_received_at=now(),
          delivery_attempts=webhook_events.delivery_attempts+1,
          was_redelivered=webhook_events.was_redelivered OR ${redelivery},
          processed_at=COALESCE(webhook_events.processed_at,now())
        WHERE event_id=${event.webhookEventId}
          AND NOT EXISTS(SELECT 1 FROM inserted)
        RETURNING event_id
      )
      SELECT EXISTS(SELECT 1 FROM inserted) AS first_delivery`,
  ]);

  return countBubble
    ? results[3].length > 0
    : results[4][0]?.first_delivery === true;
}

async function recordUnsend(event: LineEvent, scopeHash: string, userHash: string) {
  const sql = db();
  const eventTime = new Date(event.timestamp).toISOString();
  const redelivery = Boolean(event.deliveryContext?.isRedelivery);
  const fallbackUser = `Peserta ${userHash.slice(0, 4)}`;
  const fallbackScope = event.source.type === "user" ? "Tes pribadi" : event.source.type === "group" ? "Grup LINE" : "Chat LINE";
  const eligibility = nextFullPeriodStart(new Date(event.timestamp)).toISOString();

  await sql.transaction((tx) => [
    tx`
      INSERT INTO scopes(scope_hash,kind,display_name,last_seen_at,raw_scope_id,observation_started_at,first_enforcement_period_start)
      VALUES (${scopeHash},${event.source.type},${fallbackScope},${eventTime},${rawScopeId(event.source)},${eventTime},${eligibility})
      ON CONFLICT(scope_hash) DO UPDATE SET last_seen_at=GREATEST(scopes.last_seen_at,excluded.last_seen_at),raw_scope_id=COALESCE(scopes.raw_scope_id,excluded.raw_scope_id)`,
    tx`
      INSERT INTO participants(scope_hash,user_hash,display_name,last_seen_at,raw_user_id,first_known_at,eligible_from)
      VALUES (${scopeHash},${userHash},${fallbackUser},${eventTime},${event.source.userId},${eventTime},${eligibility})
      ON CONFLICT(scope_hash,user_hash) DO UPDATE SET last_seen_at=GREATEST(participants.last_seen_at,excluded.last_seen_at)`,
    tx`
      INSERT INTO message_events(message_id,scope_hash,user_hash,message_type,occurred_at,is_unsent)
      VALUES (${event.unsend!.messageId},${scopeHash},${userHash},'unknown',${eventTime},true)
      ON CONFLICT(message_id) DO UPDATE SET is_unsent=true`,
    tx`
      INSERT INTO webhook_events(
        event_id,event_type,scope_hash,event_timestamp,last_received_at,
        delivery_attempts,was_redelivered,processed_at
      ) VALUES (
        ${event.webhookEventId},${event.type},${scopeHash},${eventTime},now(),
        1,${redelivery},now()
      )
      ON CONFLICT(event_id) DO UPDATE SET
        last_received_at=now(),
        delivery_attempts=webhook_events.delivery_attempts+1,
        was_redelivered=webhook_events.was_redelivered OR excluded.was_redelivered,
        processed_at=COALESCE(webhook_events.processed_at,now())`,
  ]);
}

async function enrichNames(source: LineSource, scopeHash: string, userHash: string) {
  try {
    const [profile, chatName] = await Promise.all([profileInfo(source), scopeName(source)]);
    const sql = db();
    await sql.transaction((tx) => [
      profile?.displayName || profile?.pictureUrl
        ? tx`UPDATE participants SET display_name=COALESCE(${profile.displayName},display_name),picture_url=COALESCE(${profile.pictureUrl},picture_url) WHERE scope_hash=${scopeHash} AND user_hash=${userHash}`
        : tx`SELECT 1`,
      chatName
        ? tx`UPDATE scopes SET display_name=${chatName} WHERE scope_hash=${scopeHash}`
        : tx`SELECT 1`,
    ]);
  } catch {
    // Counting already committed. A later message will retry profile enrichment.
  }
}

async function processCommand(
  event: LineEvent,
  scopeHash: string,
  userHash: string,
  command: ChatpolCommand | null,
  devBadgeIndex?: number,
) {
  if (!event.replyToken || !command) return;
  try {
    if (["!chatpol","!saya","!dev-saya","!rank","!bubble"].includes(command ?? "")) {
      if (command === "!chatpol" && event.source.type === "group" && event.source.groupId) {
        deferred("registry refresh", () => refreshGroupRegistry(scopeHash,event.source.groupId!,new Date()));
      }
      const snapshot = await timed("db compliance", () => getCompliance(scopeHash, weeklyPeriodAt(new Date())));
      if (!snapshot) return;
      if (command === "!chatpol") await timed("line reply", () => replyMessages(event.replyToken!, [chatpolFlexMessage(snapshot)]));
      if (command === "!saya") {
        const member = snapshot.members.find((item) => item.userHash === userHash);
        const isSafe = snapshot.complianceEnabled === false || (member ? member.count >= snapshot.weeklyMinimum : false);
        const [badge, pendingPunishment, safeStreak] = await Promise.all([
          member
            ? timed("db user badge", () => getUserBadge(scopeHash, userHash, isSafe)).catch(() => undefined)
            : Promise.resolve(undefined),
          getUserPendingPunishment(scopeHash, userHash).catch(() => null),
          member && snapshot.complianceEnabled !== false
            ? getUserSafeStreak(scopeHash, userHash, snapshot.weeklyMinimum, isSafe).catch(() => null)
            : Promise.resolve(null),
        ]);
        await timed("line reply", () =>
          replyMessages(event.replyToken!, [
            personalFlexMessage(
              snapshot,
              userHash,
              badge,
              String(Date.now()),
              pendingPunishment?.punishmentText ?? null,
              safeStreak,
            ),
          ]),
        );
      }
      if (command === "!dev-saya") {
        const badge = badgeByIndex(devBadgeIndex ?? 1);
        await timed("line reply", () =>
          replyMessages(event.replyToken!, [
            personalFlexMessage(snapshot, userHash, badge, String(Date.now()), null, 3),
          ]),
        );
      }
      if (command === "!rank" || command === "!bubble") await timed("line reply", () => replyMessages(event.replyToken!, [rankFlexMessage(snapshot)]));
    }
    if (command === "!help") {
      await timed("line reply", () => replyMessages(event.replyToken!, [helpFlexMessage()]));
    }
    if (command === "!unknown") {
      await timed("line reply", () => replyText(event.replyToken!, unknownCommandMessage()));
    }
    if (command === "!hukuman") {
      const pending = await timed("db pending punishments", () => getPendingPunishments(scopeHash));
      await timed("line reply", () => replyMessages(event.replyToken!, [activePunishmentsFlexMessage(scopeHash, pending)]));
    }
    if (command === "!lunas") {
      const pendingList = await getUserPendingPunishments(scopeHash, userHash);
      if (!pendingList.length) {
        await timed("line reply", () => replyText(event.replyToken!, "Kamu tidak punya tunggakan hukuman saat ini."));
        return;
      }
      if (pendingList.length > 1) {
        if (!allowWithCooldown(`claim_pick:${scopeHash}:${userHash}`, 15_000)) return;
        await timed("line reply", () =>
          replyMessages(event.replyToken!, [
            selectPunishmentToClaimFlexMessage(pendingList[0].name, pendingList),
          ]),
        );
        return;
      }
      const single = pendingList[0];
      if (!single.punishmentText) return;
      if (!allowWithCooldown(`claim:${scopeHash}:${userHash}:${single.periodStart}`, 20_000)) return;
      await timed("line reply", () =>
        replyMessages(event.replyToken!, [
          verifyPunishmentFlexMessage(single.name, single.punishmentText!, single.periodStart, userHash, single.periodLabel),
        ]),
      );
    }
    if (command === "!residivis") {
      await backfillHistoricalViolations(scopeHash).catch(() => {});
      const violators = await timed("db repeat violators", () => getRepeatViolators(scopeHash));
      await timed("line reply", () => replyMessages(event.replyToken!, [repeatViolatorsFlexMessage(scopeHash, violators)]));
    }
    if (command === "!setting") {
      const settings = await timed("db settings", () => getGroupSettings(scopeHash));
      await timed("line reply", () => replyMessages(event.replyToken!, [settingsFlexMessage(scopeHash, settings)]));
    }
    if (command === "!dev-cron") {
      const snapshot = await timed("db compliance", () => getCompliance(scopeHash, previousWeeklyPeriod(new Date())));
      if (!snapshot) return;
      await syncViolationsForPeriod(snapshot).catch(() => {});
      const alreadySpun = await isWeekAlreadySpun(scopeHash, snapshot.period.start.toISOString()).catch(() => false);
      await timed("line reply", () =>
        replyMessages(event.replyToken!, [
          weeklyReportFlexMessage(snapshot, { cacheBust: String(Date.now()), alreadySpun }),
        ]),
      );
    }
  } catch (error) {
    console.warn(`webhook: optional command failed code=${safeFailureCode(error)}`);
    // A failed optional reply must never roll back or duplicate the count.
  }
}

async function processEvent(event: LineEvent) {
  const source = event.source;
  const scopeHash = await hmacHex(`scope:${rawScopeId(source)}`);
  const eventAt = new Date(event.timestamp);

  if (event.type === "join") {
    const eligibility = nextFullPeriodStart(eventAt).toISOString();
    const fallbackScope = source.type === "group" ? "Grup LINE" : "Chat LINE";
    const sql = db();
    await timed("db join scope", () => sql`INSERT INTO scopes(scope_hash,kind,display_name,last_seen_at,raw_scope_id,observation_started_at,first_enforcement_period_start)
      VALUES(${scopeHash},${source.type},${fallbackScope},${eventAt.toISOString()},${rawScopeId(source)},${eventAt.toISOString()},${eligibility})
      ON CONFLICT(scope_hash) DO UPDATE SET is_active=true,left_at=NULL,last_seen_at=GREATEST(scopes.last_seen_at,excluded.last_seen_at),raw_scope_id=COALESCE(scopes.raw_scope_id,excluded.raw_scope_id)`);
    await timed("db delivery", () => recordDelivery(event,scopeHash));
    if (source.type === "group" && source.groupId) deferred("registry refresh", () => refreshGroupRegistry(scopeHash,source.groupId!,eventAt));
    return;
  }

  if (event.type === "memberJoined") {
    const eligibility = nextFullPeriodStart(eventAt).toISOString();
    const sql = db();
    await timed("db member join scope", () => sql`INSERT INTO scopes(scope_hash,kind,display_name,last_seen_at,raw_scope_id,observation_started_at,first_enforcement_period_start)
      VALUES(${scopeHash},${source.type},'Grup LINE',${eventAt.toISOString()},${rawScopeId(source)},${eventAt.toISOString()},${eligibility})
      ON CONFLICT(scope_hash) DO UPDATE SET last_seen_at=GREATEST(scopes.last_seen_at,excluded.last_seen_at)`);
    await timed("db delivery", () => recordDelivery(event,scopeHash));
    const memberIds = (event.joined?.members ?? []).flatMap((m) => m.userId ? [m.userId] : []);
    await timed("db member registry", () => registerMembers(scopeHash,source,memberIds,eventAt,"memberJoined-webhook",false));
    deferred("member name enrichment", () => enrichMemberNames(scopeHash,source,memberIds));
    return;
  }

  if (event.type === "memberLeft") {
    await timed("db delivery", () => recordDelivery(event,scopeHash));
    await timed("db member leave", () => markMembersLeft(scopeHash,(event.left?.members ?? []).flatMap((m) => m.userId ? [m.userId] : []),eventAt));
    return;
  }

  if (event.type === "leave") {
    const sql = db();
    await timed("db scope leave", () => sql`UPDATE scopes SET is_active=false,left_at=${eventAt.toISOString()} WHERE scope_hash=${scopeHash}`);
    await timed("db delivery", () => recordDelivery(event,scopeHash));
    return;
  }

  if (event.type === "postback" && event.postback?.data) {
    deferred("db delivery", () => recordDelivery(event, scopeHash));
    if (!event.replyToken) return;
    const params = new URLSearchParams(event.postback.data);
    const action = params.get("action");
    const actorUserHash = source.userId ? await hmacHex(`user:${source.userId}`) : null;

    if (action === "spin") {
      const periodIso = params.get("period");
      if (!periodIso) return;

      const [actorName, outcome] = await Promise.all([
        resolveActorName(scopeHash, source, actorUserHash),
        executeWeeklyPunishmentSpin(scopeHash, periodIso),
      ]);

      if (!outcome.ok) {
        if (outcome.reason === "already_spun") {
          if (outcome.justSpun) return;
          if (!allowWithCooldown(`already_spun:${scopeHash}:${periodIso}`, 20_000)) return;
        }
        const msg =
          outcome.reason === "already_spun"
            ? "Hukuman untuk periode ini sudah dijatuhkan."
            : outcome.reason === "disabled"
              ? "Sistem hukuman sedang dinonaktifkan untuk grup ini."
              : "Tidak ada pelanggar yang perlu divonis pada periode ini.";
        await timed("line reply", () => replyText(event.replyToken!, msg));
        return;
      }

      await timed("line reply", () =>
        replyText(event.replyToken!, punishmentProcessingMessage(actorName)),
      );

      const targetId = rawScopeId(source);
      const retryKey = await lineRetryUuid(`spin-verdict:${scopeHash}:${outcome.periodStart}:${outcome.spinToken}`);
      after(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2_500));
        try {
          await pushMessages(
            targetId,
            [punishmentVerdictFlexMessage(scopeHash, outcome.periodLabel, outcome.results, outcome.periodStart)],
            retryKey,
          );
        } catch {
          // Best-effort follow-up push; verdict is already saved in DB.
        }
      });
      return;
    }

    if (action === "claim_done" && actorUserHash) {
      const periodIso = params.get("period");
      if (!periodIso) {
        const pendingList = await getUserPendingPunishments(scopeHash, actorUserHash);
        if (!pendingList.length) {
          if (!allowWithCooldown(`no_claim:${scopeHash}:${actorUserHash}`, 15_000)) return;
          await timed("line reply", () => replyText(event.replyToken!, "Kamu tidak punya tunggakan hukuman yang perlu diverifikasi."));
          return;
        }
        if (pendingList.length > 1) {
          if (!allowWithCooldown(`claim_pick:${scopeHash}:${actorUserHash}`, 15_000)) return;
          await timed("line reply", () =>
            replyMessages(event.replyToken!, [
              selectPunishmentToClaimFlexMessage(pendingList[0].name, pendingList),
            ]),
          );
          return;
        }
        const single = pendingList[0];
        if (!single.punishmentText) return;
        const singleText = single.punishmentText;
        if (!allowWithCooldown(`claim:${scopeHash}:${actorUserHash}:${single.periodStart}`, 20_000)) return;
        await timed("line reply", () =>
          replyMessages(event.replyToken!, [
            verifyPunishmentFlexMessage(single.name, singleText, single.periodStart, actorUserHash, single.periodLabel),
          ]),
        );
        return;
      }

      const pending = await getUserPendingPunishment(scopeHash, actorUserHash, periodIso);
      if (!pending || !pending.punishmentText) {
        if (!allowWithCooldown(`no_claim:${scopeHash}:${actorUserHash}`, 15_000)) return;
        await timed("line reply", () => replyText(event.replyToken!, "Kamu tidak punya tunggakan hukuman yang perlu diverifikasi."));
        return;
      }
      const punishmentText = pending.punishmentText;
      if (!allowWithCooldown(`claim:${scopeHash}:${actorUserHash}:${pending.periodStart}`, 20_000)) return;
      await timed("line reply", () =>
        replyMessages(event.replyToken!, [
          verifyPunishmentFlexMessage(pending.name, punishmentText, pending.periodStart, actorUserHash, pending.periodLabel),
        ]),
      );
      return;
    }

    if (action === "approve_done" && actorUserHash) {
      const periodIso = params.get("period");
      const targetUserHash = params.get("target");
      if (!periodIso || !targetUserHash) return;

      const [actorName, outcome] = await Promise.all([
        resolveActorName(scopeHash, source, actorUserHash),
        verifyPunishmentDone(scopeHash, periodIso, targetUserHash, actorUserHash),
      ]);

      if (!outcome.ok) {
        if (outcome.reason === "self_verify") {
          if (!allowWithCooldown(`self_verify:${scopeHash}:${actorUserHash}`, 15_000)) return;
          await timed("line reply", () => replyText(event.replyToken!, "Hukuman harus disahkan oleh warga lain."));
          return;
        }
        if (outcome.reason === "already_done") {
          if (outcome.justDone) return;
          if (!allowWithCooldown(`already_done:${scopeHash}:${periodIso}:${targetUserHash}`, 20_000)) return;
          await timed("line reply", () => replyText(event.replyToken!, "Hukuman ini sudah disahkan sebelumnya."));
          return;
        }
        return;
      }

      await timed("line reply", () =>
        replyText(event.replyToken!, `Hukuman ${outcome.violatorName} disahkan lunas oleh ${actorName}.`),
      );
      return;
    }

    return;
  }

  if (event.type === "unsend" && event.unsend?.messageId) {
    const userHash = await hmacHex(`user:${source.userId ?? "unknown"}`);
    await timed("db unsend", () => recordUnsend(event, scopeHash, userHash));
    return;
  }

  if (event.type !== "message" || !event.message || !source.userId) {
    await timed("db delivery", () => recordDelivery(event, scopeHash));
    return;
  }

  const userHash = await hmacHex(`user:${source.userId}`);
  const classification = classifyMessage(event.message);
  const inserted = await timed("db message transaction", () => recordMessage(event, scopeHash, userHash, classification.countBubble));
  if (!inserted) {
    console.info("webhook: duplicate message skipped");
    return;
  }
  deferred("name enrichment", () => enrichNames(source, scopeHash, userHash));
  await timed("command handling", () =>
    processCommand(event, scopeHash, userHash, classification.command, classification.devBadgeIndex),
  );
}

export async function POST(request: Request) {
  const requestStartedAt = performance.now();
  const body = await request.text();
  console.info(`webhook: body read ${Math.round(performance.now() - requestStartedAt)}ms`);
  if (!(await validLineSignature(body, request.headers.get("x-line-signature")))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  console.info(`webhook: signature verified ${Math.round(performance.now() - requestStartedAt)}ms`);

  let payload: { events?: LineEvent[] };
  try {
    payload = JSON.parse(body) as { events?: LineEvent[] };
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const events = payload.events ?? [];
  console.info(`webhook: event parsed count=${events.length} ${Math.round(performance.now() - requestStartedAt)}ms`);

  try {
    await Promise.all(events.map(processEvent));
    console.info(`webhook: processing done ${Math.round(performance.now() - requestStartedAt)}ms`);
    return Response.json({ ok: true });
  } catch (error) {
    console.error(`webhook: processing failed ${Math.round(performance.now() - requestStartedAt)}ms code=${safeFailureCode(error)}`);
    return Response.json({ ok: false, retryable: true }, { status: 503 });
  }
}
