import * as fs from "fs";
import * as path from "path";

/**
 * WhatsApp addresses the same direct chat either by phone number (`@s.whatsapp.net`)
 * or by an internal ID (`@lid`). Baileys stores the mapping in the auth directory:
 *   lid-mapping-<phone>.json         -> "<lid>"
 *   lid-mapping-<lid>_reverse.json   -> "<phone>"
 *
 * Returns the given JID first, followed by its counterpart if one is known.
 */
export function jidAliases(authDir: string, jid: string): string[] {
  const match = /^(\d+)(?::\d+)?@(s\.whatsapp\.net|lid)$/.exec(jid);
  if (!match) return [jid];

  const [, user, server] = match;
  const isLid = server === "lid";
  const file = path.join(authDir, `lid-mapping-${user}${isLid ? "_reverse" : ""}.json`);
  try {
    const mapped = String(JSON.parse(fs.readFileSync(file, "utf-8")));
    if (/^\d+$/.test(mapped)) {
      return [jid, `${mapped}@${isLid ? "s.whatsapp.net" : "lid"}`];
    }
  } catch {
    // No (readable) mapping for this contact: use the JID as given.
  }
  return [jid];
}
