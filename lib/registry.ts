import { db } from "@/lib/db";
import { groupMemberCount, groupMemberIds, LineApiError, profileInfo, type LineSource } from "@/lib/line";
import { hmacHex } from "@/lib/privacy";
import { nextFullPeriodStart } from "@/lib/weekly";

export function sourceId(source: LineSource) {
  return source.groupId ?? source.roomId ?? source.userId ?? "unknown";
}

export async function registerMembers(scopeHash: string, source: LineSource, userIds: string[], knownAt: Date, origin: string, enrichProfiles = true) {
  if (!userIds.length) return;
  const sql = db();
  const eligibleFrom = nextFullPeriodStart(knownAt).toISOString();
  for (const rawUserId of userIds) {
    const userHash = await hmacHex(`user:${rawUserId}`);
    const fallback = `Peserta ${userHash.slice(0, 4)}`;
    await sql.transaction((tx) => [
      tx`INSERT INTO participants(scope_hash,user_hash,display_name,last_seen_at,raw_user_id,first_known_at,active,left_at,eligible_from)
         VALUES(${scopeHash},${userHash},${fallback},${knownAt.toISOString()},${rawUserId},${knownAt.toISOString()},true,NULL,${eligibleFrom})
         ON CONFLICT(scope_hash,user_hash) DO UPDATE SET
           raw_user_id=COALESCE(participants.raw_user_id,excluded.raw_user_id),active=true,left_at=NULL,
           last_seen_at=GREATEST(participants.last_seen_at,excluded.last_seen_at)`,
      tx`INSERT INTO member_memberships(scope_hash,user_hash,active_from,eligible_from,source)
         SELECT ${scopeHash},${userHash},${knownAt.toISOString()},${eligibleFrom},${origin}
         WHERE NOT EXISTS(SELECT 1 FROM member_memberships WHERE scope_hash=${scopeHash} AND user_hash=${userHash} AND active_until IS NULL)
         ON CONFLICT DO NOTHING`,
    ]);
    if (enrichProfiles) {
      const profile = await profileInfo({ ...source, userId:rawUserId });
      if (profile?.displayName || profile?.pictureUrl) {
        await sql`UPDATE participants SET display_name=COALESCE(${profile.displayName},display_name),picture_url=COALESCE(${profile.pictureUrl},picture_url) WHERE scope_hash=${scopeHash} AND user_hash=${userHash}`;
      }
    }
  }
}

export async function enrichMemberNames(scopeHash: string, source: LineSource, userIds: string[]) {
  const sql = db();
  for (const rawUserId of userIds) {
    const userHash = await hmacHex(`user:${rawUserId}`);
    const profile = await profileInfo({ ...source, userId:rawUserId });
    if (profile?.displayName || profile?.pictureUrl) {
      await sql`UPDATE participants SET display_name=COALESCE(${profile.displayName},display_name),picture_url=COALESCE(${profile.pictureUrl},picture_url) WHERE scope_hash=${scopeHash} AND user_hash=${userHash}`;
    }
  }
}

export async function markMembersLeft(scopeHash: string, userIds: string[], leftAt: Date) {
  const sql = db();
  for (const rawUserId of userIds) {
    const userHash = await hmacHex(`user:${rawUserId}`);
    await sql.transaction((tx) => [
      tx`UPDATE participants SET active=false,left_at=${leftAt.toISOString()} WHERE scope_hash=${scopeHash} AND user_hash=${userHash}`,
      tx`UPDATE member_memberships SET active_until=${leftAt.toISOString()}
         WHERE scope_hash=${scopeHash} AND user_hash=${userHash} AND active_until IS NULL`,
    ]);
  }
}

export async function refreshGroupRegistry(scopeHash: string, groupId: string, observedAt: Date) {
  const sql = db();
  let count: number | null = null;
  try { count = await groupMemberCount(groupId); } catch { /* informational only */ }
  try {
    const ids = await groupMemberIds(groupId);
    await registerMembers(scopeHash, { type:"group",groupId }, ids, observedAt, "line-member-list");
    await sql`UPDATE scopes SET registry_complete=true,registry_source='line-member-list',member_count_reported=${count ?? ids.length} WHERE scope_hash=${scopeHash}`;
  } catch (error) {
    if (!(error instanceof LineApiError) || error.status !== 403) throw error;
    const known = await sql`SELECT count(*)::int count FROM participants WHERE scope_hash=${scopeHash} AND active`;
    const complete = count !== null && Number(known[0]?.count ?? 0) === count;
    await sql`UPDATE scopes SET registry_complete=${complete},registry_source='webhook-fallback',member_count_reported=${count} WHERE scope_hash=${scopeHash}`;
  }
}
