import { describe, expect, it } from "vitest";
import { moveInOrder } from "@/lib/reorder";

describe("moveInOrder", () => {
  const ids = ["a", "b", "c"];

  it("moves up and down", () => {
    expect(moveInOrder(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("does nothing at the ends or for an unknown id", () => {
    expect(moveInOrder(ids, "a", "up")).toEqual(ids);
    expect(moveInOrder(ids, "c", "down")).toEqual(ids);
    expect(moveInOrder(ids, "x", "up")).toEqual(ids);
  });

  it("doesn't change the original list", () => {
    moveInOrder(ids, "b", "up");
    expect(ids).toEqual(["a", "b", "c"]);
  });
});
