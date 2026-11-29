import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetHealthCache, setmoreIsUp } from "@/lib/health";

const MINUTE = 60 * 1000;

describe("Setmore health check", () => {
  beforeEach(() => {
    resetHealthCache();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("reports up, and reuses the answer for 5 minutes", async () => {
    const check = vi.fn().mockResolvedValue([]);
    expect(await setmoreIsUp(check, 0)).toBe(true);
    expect(await setmoreIsUp(check, 4.9 * MINUTE)).toBe(true);
    expect(check).toHaveBeenCalledTimes(1);

    expect(await setmoreIsUp(check, 5 * MINUTE)).toBe(true);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("reports down when the check fails, and checks again after 5 minutes", async () => {
    const check = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue([]);
    expect(await setmoreIsUp(check, 0)).toBe(false);
    expect(await setmoreIsUp(check, 1 * MINUTE)).toBe(false);
    expect(await setmoreIsUp(check, 5 * MINUTE)).toBe(true);
    expect(check).toHaveBeenCalledTimes(2);
  });
});
