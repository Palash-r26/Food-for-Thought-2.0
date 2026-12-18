export type AuditEvent =
  | "auth.register"
  | "auth.login.success"
  | "auth.login.failed"
  | "auth.logout"
  | "auth.delete_account"
  | "authz.forbidden";

export function auditLog(
  event: AuditEvent,
  meta: Record<string, string | number | boolean | undefined> = {},
) {
  const entry = {
    ts: new Date().toISOString(),
    event,
    ...meta,
  };
  console.info(JSON.stringify(entry));
}
