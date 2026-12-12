"use client";

import { useState } from "react";

/** Colour swatch picker plus hex box, kept in step. */
export function ColorInput({ name, defaultValue }: { name: string; defaultValue: string }) {
  const [hex, setHex] = useState(defaultValue.toUpperCase());
  const valid = /^#[0-9A-F]{6}$/i.test(hex);
  return (
    <div className="flex gap-2">
      <input type="color" value={valid ? hex : "#000000"} onChange={(e) => setHex(e.target.value.toUpperCase())}
        className="h-11 w-12 shrink-0 rounded-lg border border-line" aria-label={`${name} picker`} />
      <input id={name} name={name} value={hex} onChange={(e) => setHex(e.target.value.toUpperCase())}
        className="input font-mono" pattern="#[0-9a-fA-F]{6}" required />
    </div>
  );
}
