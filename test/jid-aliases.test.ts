import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, test } from "node:test";
import { jidAliases } from "../src/services/jid-aliases.js";
import { WhatsAppClient } from "../src/services/whatsapp-client.js";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "wa-test-"));
const auth = path.join(root, "auth");
fs.mkdirSync(auth);
fs.writeFileSync(path.join(auth, "lid-mapping-49111.json"), '"999"');
fs.writeFileSync(path.join(auth, "lid-mapping-999_reverse.json"), '"49111"');
fs.writeFileSync(path.join(auth, "lid-mapping-49222.json"), "broken");
after(() => fs.rmSync(root, { recursive: true, force: true }));

const PN = "49111@s.whatsapp.net";
const LID = "999@lid";

test("maps phone number and LID in both directions", () => {
  assert.deepEqual(jidAliases(auth, PN), [PN, LID]);
  assert.deepEqual(jidAliases(auth, LID), [LID, PN]);
});

test("leaves unknown, broken, group and malformed IDs unchanged", () => {
  for (const jid of ["49333@s.whatsapp.net", "49222@s.whatsapp.net", "123@g.us", "../x@lid"]) {
    assert.deepEqual(jidAliases(auth, jid), [jid]);
  }
});

test("reads one merged history by number or LID and resolves the name", async () => {
  const client = new WhatsAppClient(auth) as any;
  const msg = (id: string, chatId: string, timestamp: number) => ({ id, chatId, timestamp, text: id });
  client.messageStore.set(PN, [msg("old", PN, 1)]);
  client.messageStore.set(LID, [msg("new", LID, 2)]);
  client.messageStore.set("555@lid", [msg("other", "555@lid", 3)]);
  client.chatStore.set(PN, { id: PN, name: "49111", isGroup: false });
  client.chatStore.set(LID, { id: LID, name: "Klaus", isGroup: false });
  client.rawMessageByKey.set(`${LID}:new`, { raw: true });
  client.socket = {};

  for (const id of ["+49 111", PN, LID]) {
    const list = await client.listMessages(id, 20);
    assert.deepEqual(list.map((m: any) => m.id), ["old", "new"]);
    assert.equal(await client.getContactName(id), "Klaus");
    assert.deepEqual(client.findRawMessage(id, "new"), { raw: true });
  }
  assert.equal((await client.listMessages(undefined, 20)).length, 3);
});
