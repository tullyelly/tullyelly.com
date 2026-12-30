import type { ReactNode } from "react";
import Link from "next/link";
import DirectoryReturnLink from "@/components/directory/DirectoryReturnLink";
import type { PublicDetail } from "@/lib/experiences/reader";
import { fmtDate } from "@/lib/datetime";
function Stories({ stories }: { stories: PublicDetail["stories"] }) {
  return (
    <ul>
      {stories.map((s) => (
        <li key={s.id}>
          <Link className="link-blue" href={s.href}>
            {s.title} · {fmtDate(s.on)}
            {s.ordinal ? ` · section ${s.ordinal}` : " · whole post"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function ReviewPanel({ item }: { item: PublicDetail }) {
  return (
    <section aria-label="Reviews" className="space-y-3">
      <h3>Reviews ({item.counts.review})</h3>
      {!item.reviews.length && <p>No dated reviews yet.</p>}
      {item.reviews.map((review) => (
        <article className="rounded-xl border p-4" key={review.id}>
          <h4>
            {review.name} · {review.guest ? "Guest" : "Personal"}
          </h4>
          <p>
            {fmtDate(review.on)} ·{" "}
            {review.score ? `${review.score}/10` : "No overall score"}
            {review.verdict && ` · ${review.verdict}`}
          </p>
          {review.criteria.length > 0 && (
            <details>
              <summary>
                Latest answers (
                {review.criteria.filter((a) => a.value !== null).length} of{" "}
                {review.criteria.length})
              </summary>
              <dl>
                {review.criteria.map((a) => (
                  <div
                    className="flex flex-wrap justify-between gap-2"
                    key={a.criterion}
                  >
                    <dt>{a.criterion}</dt>
                    <dd>
                      {a.value ?? "Unobserved"}
                      {a.on && ` · ${fmtDate(a.on)}`}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </article>
      ))}
      {item.historical.map((s) => (
        <p key={s.id}>Undated historical score · {s.score}/10</p>
      ))}
    </section>
  );
}
export function ExperienceDetail({
  item,
  directory,
  backLabel,
  labels,
  detail,
  gallery,
  chart,
}: {
  item: PublicDetail;
  directory: string;
  backLabel: string;
  labels: Partial<Record<"visit" | "measure" | "action", string>>;
  detail?: (entry: PublicDetail["entries"][number]) => ReactNode;
  gallery?: ReactNode;
  chart?: ReactNode;
}) {
  return (
    <article className="min-w-0 space-y-5 break-words">
      <DirectoryReturnLink directory={directory} className="btn">
        {backLabel}
      </DirectoryReturnLink>
      <h2>
        {item.name}
        {item.location && ` · ${item.location}`}
      </h2>
      <dl className="flex flex-wrap gap-4">
        {(["visit", "action", "measure", "story"] as const).map((k) => {
          const label = k === "story" ? "Stories" : labels[k];
          return label ? (
            <div key={k}>
              <dt>{label}</dt>
              <dd>{item.counts[k]}</dd>
            </div>
          ) : null;
        })}
      </dl>
      {chart}
      <section aria-label="Timeline">
        <h3>History</h3>
        {!item.entries.length && <p>No recorded activity yet.</p>}
        <ol className="space-y-3">
          {item.entries.map((entry) => (
            <li key={entry.id}>
              <details className="rounded-xl border p-3">
                <summary>
                  <time dateTime={entry.on}>{fmtDate(entry.on)}</time> ·{" "}
                  {entry.title}
                </summary>
                {detail?.(entry)}
                {entry.stories.length ? (
                  <Stories stories={entry.stories} />
                ) : (
                  <p>No published story linked.</p>
                )}
              </details>
            </li>
          ))}
        </ol>
      </section>
      <ReviewPanel item={item} />
      {gallery}
      {item.stories.length > 0 && (
        <section aria-label="Chronicles">
          <h3>Chronicles</h3>
          <Stories stories={item.stories} />
        </section>
      )}
    </article>
  );
}
