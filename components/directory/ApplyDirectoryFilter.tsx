"use client";
import { useDirectoryField } from "./useDirectoryField";
export default function ApplyDirectoryFilter({
  field,
  value,
  label,
}: {
  field: "state" | "alterEgo";
  value: string;
  label: string;
}) {
  const [, set] = useDirectoryField<string>(field, "");
  return (
    <button
      type="button"
      className="link-blue py-2 font-semibold"
      onClick={() => set(value)}
    >
      {label}
    </button>
  );
}
