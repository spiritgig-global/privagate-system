import { describe, expect, it } from "vitest";
import { createProtectionService } from "@privagate/api-client";

describe("createProtectionService", () => {
  it("returns an explicitly synthetic mock service", () => {
    const service = createProtectionService("mock");

    expect(service.getStatus()).toEqual({
      name: "Synthetic protection demo",
      ready: true,
      simulated: true,
    });
  });

  it("returns a non-ready API service without claiming backend availability", () => {
    const service = createProtectionService("api");

    expect(service.getStatus()).toMatchObject({
      name: "PRIVAGATE API",
      ready: false,
      simulated: false,
    });
  });
});
