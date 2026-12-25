import styles from "./threads.module.css";

export const threads = [
  { value: "whole", label: "the whole thing" },
  { value: "play", label: "play & paintings" },
  { value: "reddit", label: "reddit" },
  { value: "photos", label: "photos" },
  { value: "chronicles", label: "chronicles" },
] as const;

export type Thread = (typeof threads)[number]["value"];

export function resolveThread(value?: string | string[]): Thread {
  return threads.find((thread) => thread.value === value)?.value ?? "whole";
}

export function Threads({ active }: { active: Thread }) {
  return (
    <nav
      id="read-lost"
      aria-label="Read lost"
      tabIndex={-1}
      className={styles.threads}
    >
      {threads.map(({ value, label }) => (
        <a
          key={value}
          href={`/unclejimmy/lost${value === "whole" ? "" : "?thread=" + value}#read-lost`}
          aria-current={value === active ? "page" : undefined}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

export function ReturnToThreads() {
  return (
    <p className={styles.return}>
      <a href="#read-lost">
        change thread <span aria-hidden="true">↑</span>
      </a>
    </p>
  );
}
