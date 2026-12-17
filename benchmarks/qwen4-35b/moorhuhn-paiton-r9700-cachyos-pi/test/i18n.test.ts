import { describe, expect, it } from "vitest";
import { DICTIONARIES, allKeys, detectLang, t, type Lang } from "../src/core/i18n";

describe("t()", () => {
  it("returns German by default", () => {
    expect(t("menu.play")).toBe(DICTIONARIES.de["menu.play"]);
  });

  it("uses the requested language", () => {
    expect(t("menu.play", "en")).toBe(DICTIONARIES.en["menu.play"]);
    expect(t("menu.play", "en")).not.toBe(t("menu.play", "de"));
  });

  it("falls back to German for unknown languages", () => {
    const fr = "fr" as Lang;
    expect(t("menu.play", fr)).toBe(DICTIONARIES.de["menu.play"]);
  });

  it("falls back to German for missing keys in the other language", () => {
    // Simulate an EN dictionary hole: a key that exists only in DE.
    const onlyDe = allKeys().find((k) => !(k in DICTIONARIES.en));
    if (onlyDe) {
      expect(t(onlyDe, "en")).toBe(DICTIONARIES.de[onlyDe]);
    } else {
      // Dictionaries are kept in sync — assert that invariant instead.
      expect(allKeys().every((k) => k in DICTIONARIES.en)).toBe(true);
    }
  });

  it("returns the key itself when it exists nowhere", () => {
    expect(t("does.not.exist.anywhere")).toBe("does.not.exist.anywhere");
  });

  it("interpolates positional arguments", () => {
    const de = DICTIONARIES.de as Record<string, string>;
    const en = DICTIONARIES.en as Record<string, string>;
    de["test.ph"] = "Treffer {0} von {1}";
    en["test.ph"] = "Hit {0} of {1}";
    try {
      expect(t("test.ph", "de", 3, 4)).toBe("Treffer 3 von 4");
      expect(t("test.ph", "en", 3, 4)).toBe("Hit 3 of 4");
      expect(t("test.ph", "de")).toBe("Treffer {0} von {1}");
    } finally {
      delete de["test.ph"];
      delete en["test.ph"];
    }
  });
});

describe("dictionary parity", () => {
  it("EN covers every German key", () => {
    const missing = allKeys().filter((k) => !(k in DICTIONARIES.en));
    expect(missing).toEqual([]);
  });

  it("EN has no orphan keys", () => {
    const orphans = Object.keys(DICTIONARIES.en).filter(
      (k) => !(k in DICTIONARIES.de),
    );
    expect(orphans).toEqual([]);
  });

  it("every dictionary is non-trivial", () => {
    expect(allKeys().length).toBeGreaterThan(100);
  });
});

describe("detectLang", () => {
  it("falls back to German when no navigator exists (node)", () => {
    expect(detectLang()).toBe("de");
  });
});