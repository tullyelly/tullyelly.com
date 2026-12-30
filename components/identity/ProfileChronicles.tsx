"use client";
import {
  navigateDirectory,
  useDirectorySearch,
} from "@/components/directory/useDirectoryField";
import { EmbeddedChronicles } from "@/app/shaolin/_components/ChronicleListClient";
import type { getIdentityTaggedPosts } from "@/lib/identity-chronicles";
import type { ChronicleTagDisplayName } from "@/lib/chronicle-person-tags";

export default function ProfileChronicles({
  posts,
  identities,
  displayNames,
  tag,
}: {
  posts: Awaited<ReturnType<typeof getIdentityTaggedPosts>>;
  displayNames?: ChronicleTagDisplayName[];
  tag: string;
  identities?: { slug: string; displayName: string }[];
}) {
  const query = new URLSearchParams(useDirectorySearch());
  const selected = displayNames?.find(
    (d) => d.slugs?.length && d.displayName === query.get("chronicles.name"),
  );
  function select(name?: string) {
    const next = new URLSearchParams(window.location.search);
    next.delete("chronicles.page");
    next.delete("chronicles.scope");
    if (name) next.set("chronicles.name", name);
    else next.delete("chronicles.name");
    navigateDirectory(next.toString(), false);
  }
  const allowed = new Set(selected?.slugs);
  const total = displayNames?.reduce((n, d) => n + d.count, 0);
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">In the Chronicles</h2>
      {displayNames && (
        <details className="rounded-lg border p-3 [overflow-wrap:anywhere]">
          <summary className="cursor-pointer font-medium">
            Names I’ve used · #{tag} ·{" "}
            <span>
              {total} mention{total === 1 ? "" : "s"}
            </span>
          </summary>
          <ul className="mt-2 space-y-1 text-sm">
            {displayNames.map((d) => (
              <li key={d.displayName}>
                {d.slugs?.length ? (
                  <button
                    type="button"
                    className="link-blue py-1 text-left"
                    aria-pressed={d === selected}
                    onClick={() =>
                      select(d === selected ? undefined : d.displayName)
                    }
                  >
                    {d.displayName}
                  </button>
                ) : (
                  <strong>{d.displayName}</strong>
                )}{" "}
                ·{" "}
                <span>
                  {d.count} mention{d.count === 1 ? "" : "s"} across{" "}
                  {d.chronicleCount} chronicle
                  {d.chronicleCount === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
          {!displayNames.length && <p>No recorded names yet.</p>}
        </details>
      )}
      {selected && (
        <button
          type="button"
          className="btn whitespace-normal [overflow-wrap:anywhere]"
          onClick={() => select()}
        >
          Clear name · {selected.displayName}
        </button>
      )}
      <EmbeddedChronicles
        nameSelected={!!selected}
        rows={
          selected && posts ? posts.filter((p) => allowed.has(p.slug)) : posts
        }
        tagDisplayNames={
          identities &&
          Object.fromEntries(identities.map((i) => [i.slug, i.displayName]))
        }
      />
    </section>
  );
}
