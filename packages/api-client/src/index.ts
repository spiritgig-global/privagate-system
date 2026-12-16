export type ProtectionMode = "mock" | "api";

export interface ProtectionStatus {
  name: string;
  ready: boolean;
  simulated: boolean;
}

export interface ProtectionService {
  getStatus(): ProtectionStatus;
}

class MockProtectionService implements ProtectionService {
  getStatus(): ProtectionStatus {
    return {
      name: "Synthetic protection demo",
      ready: true,
      simulated: true,
    };
  }
}

class ApiProtectionService implements ProtectionService {
  getStatus(): ProtectionStatus {
    return {
      name: "PRIVAGATE API",
      ready: false,
      simulated: false,
    };
  }
}

export function createProtectionService(mode: ProtectionMode): ProtectionService {
  return mode === "mock" ? new MockProtectionService() : new ApiProtectionService();
}
