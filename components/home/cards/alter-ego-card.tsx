"use client";

import { DestinationLabel } from "@/components/nav/DestinationLabel";
import { destinationCopy } from "@/lib/menu/destination-copy";
import { CardInfoPopover } from "@/components/home/card-info-popover";
import { HomeCard } from "@/components/home/home-card";
import {
  HomeCardRowLink,
  HomeCardRowSpinner,
  HomeCardRows,
} from "@/components/home/home-card-row";

export function AlterEgoCard() {
  const info = (
    <CardInfoPopover ariaLabel="About the alter egos">
      <p className="m-0">
        Each alter ego represents a different wing of the shaolin dojo.
      </p>
      <p className="m-0 mt-2">Consider this the onramp for the entire site.</p>
    </CardInfoPopover>
  );

  return (
    <HomeCard title="Alter Ego Origin Stories" info={info}>
      <HomeCardRows>
        {(
          [
            ["/mark2", "🧠", "mark2 | blueprint"],
            ["/cardattack", "🃏", "cardattack | vault"],
            ["/theabbott", "🪶", "theabbott | cipher"],
            ["/unclejimmy", "🎙️", "unclejimmy | circus"],
            ["/tullyelly", "🛠️", "tullyelly | forge"],
          ] as const
        ).map(([href, icon, label]) => {
          const hint = destinationCopy(href)?.hint;
          return (
            <HomeCardRowLink
              key={href}
              href={href}
              aria-description={hint}
              className="flex items-center gap-2"
            >
              <span aria-hidden className="no-underline">
                {icon}
              </span>
              <DestinationLabel hint={hint}>
                <span className="underline decoration-current underline-offset-2">
                  {label}
                </span>
              </DestinationLabel>
              <span className="ml-auto flex h-4 w-4 items-center justify-center">
                <HomeCardRowSpinner />
              </span>
            </HomeCardRowLink>
          );
        })}
      </HomeCardRows>
    </HomeCard>
  );
}
