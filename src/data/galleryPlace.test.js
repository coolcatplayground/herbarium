import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isReturning, lastPlace, rememberPlace, rememberRow, rowOnPhone } from "./galleryPlace";

const box = () => {
  const held = new Map();
  return { getItem: (k) => held.get(k) ?? null, setItem: (k, v) => held.set(k, v) };
};

describe("the place a visitor left in the Gallery", () => {
  beforeEach(() => vi.stubGlobal("window", { sessionStorage: box(), localStorage: box() }));
  afterEach(() => vi.unstubAllGlobals());

  it("comes back as it was left", () => {
    expect(lastPlace()).toBeNull();
    const place = { query: "poison", room: "all", y: 4000, name: "cacturne", top: 200 };
    rememberPlace(place);
    expect(lastPlace()).toEqual(place);
  });

  it("is nothing, rather than an error, when what is stored is damaged", () => {
    window.sessionStorage.setItem("cc-herbarium-gallery-place", "{half");
    expect(lastPlace()).toBeNull();
  });

  it("does without a browser that stores nothing", () => {
    vi.stubGlobal("window", {
      get sessionStorage() {
        throw new Error("blocked");
      },
      get localStorage() {
        throw new Error("blocked");
      },
    });
    expect(() => rememberPlace({ y: 1 })).not.toThrow();
    expect(lastPlace()).toBeNull();
    expect(rowOnPhone()).toBe(2);
  });

  it("hangs two in a row until somebody asks for three", () => {
    expect(rowOnPhone()).toBe(2);
    rememberRow(3);
    expect(rowOnPhone()).toBe(3);
  });

  it("tells coming back from walking in", () => {
    const at = (more) => ({ pathname: "/", key: "k1", state: null, ...more });
    expect(isReturning(at(), "POP")).toBe(true);
    expect(isReturning(at({ state: { back: true } }), "PUSH")).toBe(true);
    // the menu, the map and the logo
    expect(isReturning(at(), "PUSH")).toBe(false);
    // an address typed in
    expect(isReturning(at({ key: "default" }), "POP")).toBe(false);
    expect(isReturning(at({ pathname: "/key" }), "POP")).toBe(false);
  });
});
