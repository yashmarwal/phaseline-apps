import test from "node:test";
import assert from "node:assert/strict";
import { PRESETS, themeCss, contrast } from "../src/lib/theme.ts";

const val = (css: string, name: string, from = 0) => { const i = css.indexOf(`--${name}:`, from); return css.slice(i + name.length + 3, css.indexOf(";", i)); };

test("the accent stands out from the card (3:1) for every preset and awkward custom colours", () => {
  for (const accent of [null, "#ffe14d", "#14143c", "#000000", "#ffffff", "#808080"]) {
    for (const p of PRESETS) {
      const css = themeCss(p.id, accent);
      for (const marker of [":root{"]) {
        const at = css.indexOf(marker);
        const a = val(css, "c-accent", at), card = val(css, "c-card", at);
        assert.ok(contrast(a, card) >= 2.95, `${p.id} ${accent} ${marker}: ${a} on ${card} = ${contrast(a, card).toFixed(2)}`);
      }
    }
  }
});
