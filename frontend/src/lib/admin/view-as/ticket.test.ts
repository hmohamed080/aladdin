import { describe, expect, it } from "vitest";
import { openTicket, sealTicket, TICKET_TTL_MS } from "./ticket";

const key = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
const other = Uint8Array.from({ length: 32 }, (_, i) => 99 - i);
const input = { accessToken: "a.b.c", refreshToken: "r", subject: "0b0c7d3e-8a47-4a76-9f3f-0d1e2f3a4b5c" };

describe("view-as ticket", () => {
  it("round-trips within its lifetime", async () => {
    const t = await sealTicket(input, key, 1_000);
    expect(await openTicket(t, key, 1_000 + TICKET_TTL_MS - 1)).toMatchObject({ at: "a.b.c", rt: "r", subject: input.subject });
  });
  it("carries the landing page of the kind", async () => {
    const t = await sealTicket({ ...input, landing: "/showroom/settings" }, key, 1_000);
    expect(await openTicket(t, key, 1_000)).toMatchObject({ landing: "/showroom/settings" });
  });
  it("expires, and refuses another key, tampering and garbage", async () => {
    const t = await sealTicket(input, key, 1_000);
    expect(await openTicket(t, key, 1_000 + TICKET_TTL_MS + 1)).toBeNull();
    expect(await openTicket(t, other, 1_000)).toBeNull();
    expect(await openTicket(t.slice(0, -2) + (t.endsWith("AA") ? "BB" : "AA"), key, 1_000)).toBeNull();
    expect(await openTicket("", key)).toBeNull();
    expect(await openTicket("not-a-ticket", key)).toBeNull();
  });
  it("does not expose the tokens in the sealed text", async () => {
    const t = await sealTicket(input, key);
    expect(t).not.toContain("a.b.c");
  });
});
