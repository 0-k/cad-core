import { describe, expect, it } from "vitest";
import { TOOL_CATALOG } from "../tools/catalog";
import { LOCALES } from "./locale";
import { HELP_UI, HELP_UI_KEYS } from "./helpMessages";
import { getMessages } from "./messages";

describe("help locale tables", () => {
  it("defines the same Help UI keys in every supported locale", () => {
    expect(HELP_UI_KEYS.length).toBeGreaterThan(20);
    for (const locale of LOCALES) {
      const keys = Object.keys(HELP_UI[locale.code]).sort();
      expect(keys, locale.code).toEqual([...HELP_UI_KEYS].sort());
      for (const key of HELP_UI_KEYS) {
        const value = HELP_UI[locale.code][key];
        expect(value.trim().length, `${locale.code}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("merges Help strings into getMessages for every locale", () => {
    for (const locale of LOCALES) {
      const msg = getMessages(locale.code);
      expect(msg.ui.help).toBe(HELP_UI[locale.code].help);
      expect(msg.ui.helpTitle).toBe(HELP_UI[locale.code].helpTitle);
      expect(msg.ui.commandLine.length).toBeGreaterThan(0);
    }
  });

  it("translates every catalog tool in every locale", () => {
    for (const locale of LOCALES) {
      const msg = getMessages(locale.code);
      for (const tool of TOOL_CATALOG) {
        const row = msg.tools[tool.id];
        expect(row, `${locale.code} tools.${tool.id}`).toBeTruthy();
        expect(row.label.trim().length).toBeGreaterThan(0);
        expect(row.tooltip.trim().length).toBeGreaterThan(0);
        for (const sub of tool.subtools ?? []) {
          const subRow = msg.subtools[sub.id];
          expect(subRow, `${locale.code} subtools.${sub.id}`).toBeTruthy();
          expect(subRow.label.trim().length).toBeGreaterThan(0);
          expect(subRow.tooltip.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps ui / tools / subtools key sets aligned across locales", () => {
    const en = getMessages("en");
    const enUi = Object.keys(en.ui).sort();
    const enTools = Object.keys(en.tools).sort();
    const enSub = Object.keys(en.subtools).sort();
    for (const locale of LOCALES) {
      if (locale.code === "en") continue;
      const msg = getMessages(locale.code);
      expect(Object.keys(msg.ui).sort(), `${locale.code} ui`).toEqual(enUi);
      expect(Object.keys(msg.tools).sort(), `${locale.code} tools`).toEqual(
        enTools,
      );
      expect(Object.keys(msg.subtools).sort(), `${locale.code} subtools`).toEqual(
        enSub,
      );
    }
  });
});
