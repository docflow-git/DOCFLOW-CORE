import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AzureEmailSender, type AzureEmailClientLike } from "./senders";

const settings = { connectionString: "endpoint=https://x.communication.azure.com/;accesskey=k", senderAddress: "donotreply@docflow.ae", pollTimeoutMs: 1000 };
const msg = {
  to: "dev@docflow.ae", subject: "Payment received - Invoice INV-1", html: "<p>hi</p>", text: "hi",
  attachments: [{ filename: "Invoice-INV-1.pdf", content: Buffer.from("%PDF-1.4"), contentType: "application/pdf" }],
};

/** A fake Azure EmailClient: `pollUntilDone` answers with `result`, or rejects with `rejects`. */
function fakeClient(result: object, rejects?: Error) {
  const sent: unknown[] = [];
  const client = {
    beginSend: async (m: unknown) => {
      sent.push(m);
      return { pollUntilDone: async () => { if (rejects) throw rejects; return result; } };
    },
  } as unknown as AzureEmailClientLike;
  return { client, sent };
}

describe("AzureEmailSender", () => {
  it("maps the message to Azure's format, with the PDF as base64, and returns the operation id", async () => {
    const { client, sent } = fakeClient({ id: "op-1", status: "Succeeded" });
    const id = await new AzureEmailSender(settings, client).send(msg);
    assert.equal(id, "op-1");
    assert.deepEqual(sent[0], {
      senderAddress: "donotreply@docflow.ae",
      recipients: { to: [{ address: "dev@docflow.ae" }] },
      content: { subject: msg.subject, plainText: "hi", html: "<p>hi</p>" },
      attachments: [{ name: "Invoice-INV-1.pdf", contentType: "application/pdf", contentInBase64: Buffer.from("%PDF-1.4").toString("base64") }],
    });
  });

  it("leaves the attachments out when there are none", async () => {
    const { client, sent } = fakeClient({ id: "op-1", status: "Succeeded" });
    await new AzureEmailSender(settings, client).send({ ...msg, attachments: undefined });
    assert.ok(!("attachments" in (sent[0] as object)));
  });

  it("throws when Azure reports the send failed, so the email is retried", async () => {
    const { client } = fakeClient({ id: "op-2", status: "Failed", error: { message: "Sender domain not verified" } });
    await assert.rejects(new AzureEmailSender(settings, client).send(msg), /Azure email Failed: Sender domain not verified/);
  });

  it("does not fail when Azure gives no final answer in time (it already accepted the email)", async () => {
    const abort = Object.assign(new Error("The operation was aborted"), { name: "AbortError" });
    const { client } = fakeClient({}, abort);
    assert.equal(await new AzureEmailSender(settings, client).send(msg), "azure-pending");
  });

  it("passes other errors on", async () => {
    const { client } = fakeClient({}, new Error("network down"));
    await assert.rejects(new AzureEmailSender(settings, client).send(msg), /network down/);
  });

  it("refuses to start without a connection string or sender address", () => {
    assert.throws(() => new AzureEmailSender({ ...settings, connectionString: "" }), /AZURE_EMAIL_CONNECTION_STRING/);
    assert.throws(() => new AzureEmailSender({ ...settings, senderAddress: "" }), /AZURE_EMAIL_SENDER_ADDRESS/);
  });
});
