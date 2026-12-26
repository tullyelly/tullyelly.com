import { prerender } from "react-dom/static";
import FamPage, { generateMetadata } from "@/app/unclejimmy/fam/[slug]/page";
import { homeward } from "@/app/unclejimmy/lost/paintings";
import AppShell from "@/components/app-shell/AppShell";

async function renderProfile(slug: string) {
  const params = Promise.resolve({ slug });
  const { alternates } = await generateMetadata({ params });
  if (typeof alternates?.canonical !== "string")
    throw new Error(`Missing Fam canonical for ${slug}`);

  // Wait for nested async components and Suspense boundaries before navigation.
  const { prelude } = await prerender(
    <AppShell
      pathname={`/unclejimmy/fam/${slug}`}
      siteTitle="tullyelly"
      currentPersona={null}
      menuItems={[]}
      menu={{ persona: "unclejimmy", sections: [] }}
      menuChildren={{
        tullyelly: [],
        shaolin: [],
        cardattack: [],
        unclejimmy: [],
        mark2: [],
        theabbott: [],
      }}
    >
      <link rel="canonical" href={alternates.canonical} />
      <FamPage params={params} />
    </AppShell>,
  );
  return [slug, await new Response(prelude).text()] as const;
}

export const profiles = Promise.all(
  [...Object.values(homeward).map((item) => item.fam), "nikkigirl"].map(
    renderProfile,
  ),
).then(Object.fromEntries);
