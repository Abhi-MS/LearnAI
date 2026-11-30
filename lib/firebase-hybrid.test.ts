import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  initializeApp: vi.fn(() => ({ name: "learnai-hybrid" })),
  getApps: vi.fn(() => []),
  initializeAppCheck: vi.fn(),
  getAI: vi.fn(),
  getGenerativeModel: vi.fn(),
  initializeDeviceModel: vi.fn(),
  generateContent: vi.fn(),
}));
vi.mock("firebase/app", () => ({ initializeApp: mocks.initializeApp, getApps: mocks.getApps }));
vi.mock("firebase/app-check", () => ({
  initializeAppCheck: mocks.initializeAppCheck, ReCaptchaEnterpriseProvider: class {},
}));
vi.mock("firebase/ai", () => ({
  getAI: mocks.getAI, getGenerativeModel: mocks.getGenerativeModel, GoogleAIBackend: class {},
  InferenceMode: { PREFER_ON_DEVICE: "PREFER_ON_DEVICE" },
  InferenceSource: { ON_DEVICE: "on_device", IN_CLOUD: "in_cloud" },
  Schema: { object: (value: object) => value, string: () => ({}), enumString: (value: object) => value, array: (value: object) => value },
}));

const note = { note: "Earlier ideas and examples", depth: "developing" as const, nextStep: "Try a new example" };
const plan = { categories: [
  { name: "One", topics: ["A", "B"], suggestedTopic: "C" },
  { name: "Two", topics: ["D", "E"], suggestedTopic: "F" },
  { name: "Three", topics: ["G", "H"], suggestedTopic: "I" },
] };
const tutor = { narrative: "An explanation", analogies: [], socratic_questions: [], visualization_nodes: [], visualization_edges: [] };

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.initializeAppCheck.mockReset();
  for (const name of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "APP_ID", "APPCHECK_SITE_KEY"]) {
    vi.stubEnv(`NEXT_PUBLIC_FIREBASE_${name}`, "configured");
  }
  mocks.initializeDeviceModel.mockResolvedValue(undefined);
  mocks.getGenerativeModel.mockReturnValue({ initializeDeviceModel: mocks.initializeDeviceModel, generateContent: mocks.generateContent });
});
afterEach(() => {
  vi.unstubAllEnvs();
  delete globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN;
});

describe("hybrid generation", () => {
  it.each([["on_device", "ON_DEVICE"], ["in_cloud", "IN_CLOUD"]] as const)("returns actual %s source for plans", async (sdkSource, source) => {
    mocks.generateContent.mockResolvedValue({ response: { inferenceSource: sdkSource, text: () => JSON.stringify(plan) } });
    const { generateHybridPlan } = await import("./firebase-hybrid");
    const pending = generateHybridPlan("Music");
    expect(mocks.initializeDeviceModel.mock.invocationCallOrder[0]).toBeLessThan(mocks.generateContent.mock.invocationCallOrder[0]);
    expect(await pending).toEqual({ plan, source });
    expect(mocks.getGenerativeModel.mock.calls[0][1]).toMatchObject({
      mode: "PREFER_ON_DEVICE", inCloudParams: { generationConfig: { responseMimeType: "application/json" } },
      onDeviceParams: { promptOptions: { responseConstraint: expect.any(Object) } },
    });
  });

  it("includes the previous note and conversation when creating a note", async () => {
    mocks.generateContent.mockResolvedValue({ response: { inferenceSource: "on_device", text: () => JSON.stringify(note) } });
    const { generateHybridNote } = await import("./firebase-hybrid");
    const history = [{ role: "user" as const, text: "Why?" }, { role: "tutor" as const, payload: tutor }];
    expect(await generateHybridNote("Topic", history, { ...note, revision: 3 })).toEqual({ note, source: "ON_DEVICE" });
    expect(mocks.generateContent.mock.calls[0][0]).toContain("Earlier ideas and examples");
    expect(mocks.generateContent.mock.calls[0][0]).toContain("Why?");
  });

  it("rejects oversized context instead of losing prior note content", async () => {
    const { generateHybridNote } = await import("./firebase-hybrid");
    await expect(generateHybridNote("Topic", Array.from({ length: 40 }, () => ({ role: "user" as const, text: "x".repeat(500) })), null)).rejects.toThrow("too large");
    expect(mocks.generateContent).not.toHaveBeenCalled();
  });

  it("rejects invalid structured output and unknown source", async () => {
    const { generateHybridPlan } = await import("./firebase-hybrid");
    mocks.generateContent.mockResolvedValueOnce({ response: { inferenceSource: "in_cloud", text: () => "{}" } })
      .mockResolvedValueOnce({ response: { text: () => JSON.stringify(plan) } });
    await expect(generateHybridPlan("Music")).rejects.toThrow();
    await expect(generateHybridPlan("Music")).rejects.toThrow("source could not be determined");
  });

  it("refuses initialization without configuration", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "");
    const { isHybridConfigured, generateHybridPlan } = await import("./firebase-hybrid");
    expect(isHybridConfigured()).toBe(false);
    await expect(generateHybridPlan("Music")).rejects.toThrow("not configured");
  });

  it("enables localhost debug mode before App Check in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.initializeAppCheck.mockImplementation(() => expect(globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN).toBe(true));
    mocks.generateContent.mockResolvedValue({ response: { inferenceSource: "in_cloud", text: () => JSON.stringify(plan) } });
    const { generateHybridPlan } = await import("./firebase-hybrid");
    await generateHybridPlan("Music");
  });
});
