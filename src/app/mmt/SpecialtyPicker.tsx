"use client";

import { useState, useTransition } from "react";

type Option = { id: string; name: string; layout: number[] };

/** Выбор целевой специальности: сохраняется сразу при выборе, максимумы субтестов обновляются мгновенно. */
export function SpecialtyPicker({
  options, savedId, defaultLayout, slotNames, action, labels,
}: {
  options: Option[];
  savedId: string;
  defaultLayout: number[];
  slotNames: string[];
  action: (fd: FormData) => Promise<void>;
  labels: { none: string; maxBySubtest: string };
}) {
  const [selected, setSelected] = useState(savedId);
  const [pending, startTransition] = useTransition();
  const layout = options.find((o) => o.id === selected)?.layout ?? defaultLayout;

  const choose = (id: string) => {
    setSelected(id);
    const fd = new FormData();
    fd.set("specialtyId", id);
    startTransition(() => action(fd));
  };

  return (
    <>
      <select value={selected} onChange={(e) => choose(e.target.value)} aria-busy={pending} className={`input ${pending ? "opacity-70" : ""}`}>
        <option value="">{labels.none}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      <p className="text-sm">
        <span className="text-muted">{labels.maxBySubtest}:</span> {layout.map((v, i) => `${slotNames[i]} ${v}`).join(" · ")}
      </p>
    </>
  );
}
