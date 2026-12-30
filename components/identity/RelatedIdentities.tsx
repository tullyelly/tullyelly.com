import RelationshipList from "./RelationshipList";
import TagLink, { TagLinkCount } from "@/components/tags/TagLink";

import { Card } from "@ui";
import type { Identity } from "@/lib/identity-server";
import type { IdentityContext } from "@/lib/identity";

export default function RelatedIdentities({
  title,
  identities,
  context,
}: {
  title: string;
  identities: Identity[];
  context: IdentityContext;
}) {
  const unique = [...new Map(identities.map((i) => [i.slug, i])).values()];
  if (unique.length === 0) return null;
  return (
    <Card as="section">
      <h2 className="!m-0 text-xl font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">
        <TagLinkCount tags={unique.map((i) => i.slug)} />
      </p>
      <RelationshipList title={title}>
        {unique.map((identity) => {
          return (
            <li key={identity.slug}>
              <TagLink
                tag={identity.slug}
                contextHref={identity.metadata?.contexts?.[context]?.href}
                className="link-blue"
              >
                {identity.displayName}
              </TagLink>
              {identity.metadata?.kind === "group" && title === "Members" && (
                <span className="text-sm"> · Group</span>
              )}
            </li>
          );
        })}
      </RelationshipList>
    </Card>
  );
}
