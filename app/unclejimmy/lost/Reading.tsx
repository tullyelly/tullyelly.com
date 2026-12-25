import { Threads, ReturnToThreads, resolveThread } from "./Threads";
import Chronicles from "./Chronicles";
import type { ChronicleExcerpt } from "./chronicle-excerpts";
import Photos from "./Photos";
import RedditThread from "./RedditThread";
import Unwrapping from "./Unwrapping";
import { Playbill } from "./Playbill";
import { photos } from "./photos";
import { Photograph } from "./Photograph";
import { homeward, concertDate } from "./paintings";
import type { ReactNode } from "react";
import Image from "next/image";
import { fmtDate } from "@/lib/datetime";
import { RedditPost } from "./RedditPost";
import { lostActs } from "./acts";
import styles from "./reading.module.css";

export function Act({
  number,
  children,
}: {
  number: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  children?: ReactNode;
}) {
  const act = lostActs[number - 1];
  return (
    <section aria-labelledby={act.id} className={styles.act}>
      <header className={styles.actHead}>
        <p className={styles.actLabel}>
          <span
            aria-hidden="true"
            className={styles.stroke}
            style={{ backgroundColor: act.colour }}
          />
          The play · Act {act.numeral}
        </p>
        <h2 id={act.id} tabIndex={-1} className={styles.actTitle}>
          {act.title}
        </h2>
        <p className={styles.speaker}>{act.speaker} · Christmas 2024</p>
      </header>
      {children}
    </section>
  );
}

export function Words({
  speaker,
  children,
}: {
  speaker?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.words} data-script="">
      {speaker && <p className={styles.speaker}>{speaker}</p>}
      {children}
    </div>
  );
}

export function Direction({ children }: { children: ReactNode }) {
  return (
    <p className={styles.direction}>
      <i>{children}</i>
    </p>
  );
}

export function Memory({
  slug,
  date,
  children,
}: {
  slug: string;
  date: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.chronicle}>
      <p className={styles.dateline}>
        <strong aria-hidden="true">#</strong> Chronicle ·{" "}
        <a href={`/shaolin/${slug}`}>{slug.replaceAll("-", " ")}</a>
        <time dateTime={date}>{fmtDate(date, "America/Chicago", "long")}</time>
      </p>
      {children}
    </div>
  );
}

function Opening() {
  return (
    <header className={styles.titleBlock}>
      <div className={styles.cover}>
        <div className={styles.inscription}>
          <p className={styles.byline}>a dramedy by unclejimmy</p>
          <h1 id="lost-title">
            lost. <span>for nikkigirl</span>
          </h1>
        </div>
        <figure className={styles.detail}>
          <Image
            {...photos.xMan}
            alt="Little painted rainbows crossing the diagonal stripes of X-MAN."
            sizes="(max-width: 992px) 100vw, 992px"
            preload
          />
          <figcaption>X-MAN · detail</figcaption>
        </figure>
      </div>
    </header>
  );
}

export default function LostReading({
  thread,
  entries = [],
}: {
  entries?: ChronicleExcerpt[];
  thread?: string | string[];
}) {
  const active = resolveThread(thread);
  const views = {
    whole: <Story playOnly={false} />,
    play: <Story playOnly />,
    reddit: <RedditThread />,
    photos: <Photos />,
    chronicles: <Chronicles entries={entries} />,
  };
  return (
    <div className={styles.reading}>
      {active === "whole" && <Unwrapping />}
      <Threads active={active} />
      {active !== "whole" && (
        <h1 id="lost-title" className="sr-only">
          lost. for nikkigirl
        </h1>
      )}
      {views[active]}
      <ReturnToThreads />
    </div>
  );
}

function Story({ playOnly }: { playOnly: boolean }) {
  return (
    <article
      aria-labelledby="lost-title"
      className={playOnly ? styles.script : undefined}
    >
      {!playOnly && (
        <>
          <Opening />
          <RedditPost name="painter" />
          <Memory slug="hunter" date="2026-06-26">
            <p>
              I was four months into unemployment. I was going through the kids’
              old clothes, washing everything so I could give it away.
            </p>
            <p>I couldn’t give away two Justin Bieber shirts.</p>
            <p>
              Anywho, I finished the first painting and had a bit of an
              emotional breakdown.
            </p>
            <p>Okay, a massive emotional breakdown.</p>
            <p>
              And then along came Björk. I don’t think it’s exaggeration to say
              I listened to <i>Hunter</i> three dozen times. I only painted
              listening to <i>Homogenic</i> from that point forward.
            </p>
          </Memory>
        </>
      )}
      <Act number={1}>
        <Words>
          <p>
            nikki girl (hi, i’m nikki girl, the opening act <i>wave now</i>
            )..........nikki girl and uncle jimmy thank you for sharing our home
            today. It is going to make me incredibly uncomfortable saying what
            comes next, but I have sworn to read this as written.
          </p>
          <p>
            Without me, none of this is possible. If invited into our home, you
            are family. If you spend anything more than 5 minutes here, you feel
            like family. A good many have walked through these doors, slept on
            these floors, and ultimately found safety in these halls. Without
            me, none of this is possible. Uncle jimmy would never.
          </p>
          <p>
            But Nikki girl (hi, I’m nikki girl) <i>wave now</i> holds the keys
            to uncle jimmy’s heart. He loves me with all of it and he would do
            anything to make me smile one more time. Including this.
          </p>
          <Direction>Breathe and relax</Direction>
          <p>
            Director here (&lt;-- read this too silly goose →): stop crying
            nikki girl, we can do jokes for a little bit. If I didn’t cry just
            now, this might get awkward.
          </p>
          <Direction>Breathe and relax</Direction>
          <p>
            What comes next will largely be performed by eeeeeemma and uncle
            jimmy, with a small role for Noah (yeah, dude, deal with it), and a
            brief cameo from Bonnibel. Lulu is not expected to have a speaking
            role, but let’s be honest, all of this is about her anyways.
          </p>
          <p className={styles.pause}>
            For those of you here today, please, no photos or videos during the
            dramedy that follows. We are here for each other. This exact
            combination of human beings will never be in this room together
            again. Embrace the universal timestamp we are all a part of today.
          </p>
          <p>Without further ado, uncle jimmy…….</p>
          <p className={styles.beat}>
            I’m being told by this piece of paper to stay right here so I can
            hold something.
          </p>
        </Words>
      </Act>
      <Act number={2}>
        <Words>
          <Direction>Get Groot and hand it to Nikki Girl</Direction>
          <p>
            Uncle jimmy here and I Am Groot. I didn’t have time to memorize my
            lines, so please bear with me while I read off this piece of paper
            like the rest of these amateurs.
          </p>
          <p>
            Before we go any further, Lulu and I would like to make fun of Nikki
            girl for roughly 32-36 minutes. Just kidding, she’s perfect.
          </p>
          <p>
            Anywho, If you ever need to find me, find her first. I all but
            guarantee that I am with her. She literally won’t leave me alone and
            is 100% obsessed with me.
          </p>
          <p>Actually obsessed.</p>
          <p>Always has been.</p>
          <p>
            In return, I’m mostly a grumpy and sad clown (shout out to The
            Grinch). Always have been. Here’s the thing though, I’m obsessed
            too. I chase her laugh, her smile, her kiss, and her love. I even
            ruined her life, just so I could sweep her off her feet a second
            time.
          </p>
          <p>
            She’s taught me how to love, she’s taught me how to believe in
            myself, and she often says when I’m making a complete fool of myself
            for her…….if only people got to see you like I get to see you. Well
            sweetie, I wrote this number for you…….and you took care of the rest
            so I have an audience to embarrass myself with.
          </p>
          <div className={styles.refrain}>
            <p>I Am Groot with you,</p>
            <p>I Am Groot for you,</p>
            <p>I Am Groot because you,</p>
            <p>I Am Groot</p>
          </div>
          <p className={styles.beat}>
            Without you, none of this is possible. With you, everything is
            possible.
          </p>
          <p>Eeeeemma, please come save me.</p>
          <p>You can sit down nikki girl.</p>
          <Direction>Go Get X-MAN</Direction>
          <p>
            PS….I made this Groot puzzle and others as part of this project. I
            have a puzzle portfolio somewhere around here if you are a curious
            sort. What a loser.
          </p>
        </Words>
      </Act>
      <Act number={3}>
        <Words>
          <p>Hey folks, it’s me eeeeemma.</p>
          <p>
            Before I start the art show, there’s one big thing I’d like to clear
            up. I’m up here because I am the art student in the family. It has
            nothing to do with being dad’s favorite, I swear. Sure, he’s never
            sent any of you to Spain and you aren’t even on his phone’s lock
            screen, but that doesn’t mean…….
          </p>
          <Direction>dramatic pause</Direction>
          <p>
            You should totally be jealous of me!!! I win lots of awards. Pretty
            constantly. He can’t help himself.
          </p>
          <p>
            Today’s show is centered on 4 paintings - one for each of uncle
            jimmy’s beautiful kids. The painting you see that idiot holding now,
            was released for promotional use only. I, the artist’s favorite, was
            the only one to see this prior to the show.
          </p>
          <p>
            Side note guys, I wanted to talk to him about this painting so bad
            and he was a jerk. He told me to shut up and play my role.
          </p>
          <p className={styles.pause}>
            This painting is also a symbolic placeholder for Kaitlyn and Owen.
            No words…..there were no words he could find. You are loved. Come
            home to us when you are ready.
          </p>
          <Direction>deep breath, refocus</Direction>
          <p>
            The artist formerly known as Jamie, having never painted to this
            degree before, started and completed this piece, titled X-MAN, prior
            to beginning what follows. All of the colors used here were his
            palette from which he was to create.
          </p>
          {playOnly && (
            <Photograph {...photos.xMan} kind="portrait" caption="X-MAN" />
          )}
          <p>He mostly hates what was created.</p>
          <p>
            Everything you will see here today, and in the days that follow,
            originated from the project folder simply titled - Lost.
          </p>
          <Direction>Tell dad it’s time for the next one</Direction>
        </Words>
        {!playOnly && <RedditPost name="xmas" />}
      </Act>
      <Act number={4}>
        <Words>
          <p>
            First item up for bid is Noahkopia. JK, there is no bidding. Yet.
          </p>
        </Words>
        <Photograph {...photos.noahkopia} caption="Noahkopia · jeff meff" />
        <Words speaker={playOnly ? undefined : "The play · Emma"}>
          <p>
            On October 28th of this year (2024), Tyler the Creator released his
            eighth studio album, Chromakopia. Long story short, it fucking slaps
            and we’ve all been blasting it ever since. We might have put it at
            #1 on the charts from our spins alone.
          </p>
          <p>
            Anywho, the vast majority of this idea was hatched whilst uncle
            jimmy was getting Sticky. Ya boi got thumperz. Shout out to The
            Creator - amirite Corbin?
          </p>
          <Direction>look at your pretty boyfriend - point him out</Direction>
          <p>This is Corbin, aka Conrad, aka Colten (?spelling?, lol).</p>
          <p>We are soulmates. Dad thinks it’s gross. Back to the show……</p>
          <Direction>deep breath, refocus</Direction>
          <p>
            The painting itself is directly inspired by the shipping container
            that Tyler is using for promotional materials, merchandising, and to
            perform on top of during the accompanied tour.
          </p>
          <p>
            As you will continue to see, music has always played a key role in
            our family dynamics and Chromakopia will always hold a special place
            in Noahkopia. Spoiler alert.
          </p>
          <p>
            Noahkopia is this creation. Noahkopia is also this fictional place
            that Uncle Jimmy imagines Noah spends most of his days. In this
            world, Noah is carefree, joyous, completely oblivious to his
            surroundings, and all the while, living his best life.
          </p>
          <p className={styles.beat}>What a chill bro.</p>
          <p>
            Noah also rarely has a say in anything. Like, anything. Instead,
            he’s developed an ability to be the best teammate you will ever
            have.
          </p>
          <p>As a reward for that teamwork, let’s pause the show.</p>
          <p>Uncle Jimmy, you are up……</p>
        </Words>
      </Act>
      {playOnly ? (
        <p className={styles.breakCue}>
          <i>Intermission · Uncle Jimmy</i>
        </p>
      ) : (
        <section aria-labelledby="intermission" className={styles.intermission}>
          <header className={styles.words}>
            <h2 id="intermission">intermission.</h2>
            <p className={styles.speaker}>unclejimmy · a later telling</p>
          </header>
          <RedditPost name="tyler" />
          <Photograph
            {...photos.milwaukee}
            kind="concert"
            caption={
              <>
                <strong>Milwaukee</strong>
                <time dateTime={concertDate}>February 6, 2025</time>
              </>
            }
          />
          <div className={styles.memory}>
            <Memory slug="jeff-meff" date="2026-02-16">
              <p>
                We started our travel day with birthday boi in tow, and hit up a
                local breakfast spot, Rosie’s Place.
              </p>
              <p>
                A few hours later, it was time for a potty break, and we stopped
                at a Barnes &amp; Noble. Why? Because nikkigirl didn’t like the
                cut of the local gas station jib, I guess. Turns out, she was
                way right.
              </p>
              <Photograph {...photos.record} kind="portrait" />
              <p>
                He doesn’t have this one yet and this is a fitting album to
                randomly find, today of all days.
              </p>
            </Memory>
            <Memory {...homeward.noahkopia}>
              <p>
                Anywho, I added Noah’s QR (Lulu’s favorite thing). He’d already
                left for his mom’s. Luckily, there’s less than a zero percent
                chance he shows up here to be spoiled before he returns next
                week.
              </p>
            </Memory>
          </div>
        </section>
      )}
      <Act number={5}>
        <Words>
          <p>
            Speaking of good teammates, Noah come help me show eeeeemma her
            painting. But hold onto this Noahkopia painting real quick first.
          </p>
          <p>
            If you look closely, I think this is the face that dad makes
            whenever Noah loses a phone. We’re working on wallets right now.
            Quick show of hands from everyone older than 5, how many of you
            brought your wallets with you today? Noah? No?
          </p>
          <p className={styles.beat}>LMAO</p>
          <Direction>swap paintings</Direction>
          <p>
            Our next painting is titled, Rent Free. Earlier this year eeeeeemma
            got jiggy wit it in a school performance of the musical Rent and
            needed a shirt to fit the musical’s vibes. What you see here is the
            remains of the shirt she borrowed from me to rock the bells with.
          </p>
        </Words>
        <Photograph {...photos.rentFree} caption="Rent Free · eeeeeeeemma" />
        <Words speaker={playOnly ? undefined : "The play · Uncle Jimmy"}>
          <p>
            In the aforementioned puzzle portion of the proceeds I learned a
            very important new thing about myself. I love Mod Podge. I love Mod
            Podge so much I have Mod Podge on Amazon Subscribe and Save. I’d
            glue everything to everything if I could, starting with this shirt
            and this painting.
          </p>
          <p>
            Our family has a bit of Mod Podge to it. Spread us around, doesn’t
            even have to be that much, and watch us magically just hold
            everything in place. Offers just the right amount of protection for
            your cutest little creations to boot.
          </p>
          <p>
            Ever since I was Noah’s age, or maybe just a bit younger, loving the
            Wu-Tang Clan has been a core piece of my being. And pardon my humble
            brag here, but I’ve always been pretty good at a broad array of
            things (not painting!) and eeeeemma’s natural talents across the
            spectrum remind me of myself just a bit. I doubt I create these
            without her creative spark being there first.
          </p>
          <p>
            Combine this word salad together in my brain and it’s, Wu-Tang
            Forever.
          </p>
        </Words>
        {!playOnly && (
          <>
            <RedditPost name="wu" />
            <Memory {...homeward.rentfree}>
              <p>
                Let’s end the night with eeeeeeeemma’s birthday gift, which is
                really just a rehash of an old xmas gift.
              </p>
              <p>
                There’s a whole story here, but geez, it is super duper late.
              </p>
            </Memory>
          </>
        )}
        <Words speaker={playOnly ? undefined : "The play · Uncle Jimmy"}>
          <p>
            Having said that, you may now be inclined to agree with eeeeemmma
            that she is my favorite. Let’s be honest though, we all know that
            it’s Noah. We also know it’s definitely and absolutely not Lulu.
            Bonnie was first though, so I hate to break it to you…..hard to
            beat. It’s all very complicated.
          </p>
          <p>Two quick things before we turn it back over to eeeeemmma:</p>
          <p>If you need a good hype man, holla at ya girl eeeeeemmma</p>
          <p>See: this performance</p>
          <p className={styles.beat}>
            This lighter blue is probably the single best instance of idea
            matching results across all of the paintings. I can tolerate this
            blue
          </p>
          <Direction>grab next painting</Direction>
          <p>Your turn eeeeeeeemma.</p>
        </Words>
      </Act>
      <Act number={6}>
        <Words>
          <p>
            Wowzers, what a guy. Amirite!?!? Before we get to Lulu, I wanted to
            let you know that as a teenage girl I’m kind of a bully to Noah and
            pretty disrespectful to my mom.
          </p>
          <p>HAHAHAHAHAHA!</p>
          <p>
            I needed to be dropped down a peg for the real star of the
            show………Lulu and her painting titled Lululemon.
          </p>
          <p>
            This painting is laugh out loud funny to uncle jimmy. If that blue
            was on the nose, this painting is its polar opposite. It couldn’t be
            any further away from the original idea if it tried. It’s also a
            critical piece of the inspiration puzzle as well.
          </p>
          <p>
            During our artist’s unemployment adventure, he’s been bringing new
            life to old ideas, including finally going through a bunch of old
            kids clothes to wash them in preparation for donation and found two
            Justin Bieber shirts he just couldn’t let go.
          </p>
          <p>What if we just kept gluing shit together he thought!!</p>
        </Words>
        <Photograph
          {...photos.lululemon}
          kind="portrait"
          caption="Lululemon · lulu"
        />
        {!playOnly && (
          <>
            <RedditPost name="bieber" />
            <Memory {...homeward.lululemon}>
              <p>
                Well, if lulu reads this at her normal 6am hour, she’ll know
                there’s a present waiting for her.
              </p>
            </Memory>
          </>
        )}
        <Words speaker={playOnly ? undefined : "The play · Emma"}>
          <p>
            Much like the Beebs, Lulu is a true superstar………….in her own mind.
            While just about everyone in Uncle Jimmy’s life tiptoes around what
            they REALLY want to say to him, this superstar never has and never
            will. She’s pulled her dad right out of the grinch more times than
            he can count.
          </p>
          <p className={styles.beat}>
            Also, please let her tell you when she’s done hugging you. You can’t
            stop until she says so. Please and thank you.
          </p>
          <p>
            Our princess’s kindness is unmatched. She’s one in a F-1 Trillion.
          </p>
          <p>
            Oh, and if you’d like to know how to score $100 from your dad’s
            wallet: please purchase her self help seminar titled: Lie, Cheat,
            Steal. We’ll drop a link in the show notes.
          </p>
          <Direction>let dad swap paintings</Direction>
        </Words>
      </Act>
      <Act number={7}>
        <Words>
          <p>And last, but first, Bonnibel and her painting, Transformer.</p>
          <p>
            By the time Uncle Jimmy started with the base coat of this painting,
            he had wised up and decided to follow the tried and true KISS
            method. Keep. It. Simple. Stupid.
          </p>
          <p>
            He only half hates this one. It could be considered his favorite as
            long as you have time for a 21 minute explanation of the caveats
            around how one considers a favorite.
          </p>
          <p>
            Before we get on with closing the show, here’s a minor shout out to
            Dr. Uncle Ryan. This RTJ shirt and the band that brought it to us
            will forever be linked with our artist, his brother, and oldest
            child. Frenz! How many of us have them?
          </p>
        </Words>
        <Photograph
          {...photos.transformer}
          kind="portrait"
          caption="Transformer · bonnibel"
        />
        {!playOnly && (
          <>
            <RedditPost name="rtj" />
            <Memory {...homeward.transformer}>
              <p>
                bonnibel stopped over for a brief visit yesterday before heading
                out to a birthday dinner. She’s the first one to actually get to
                take her painting home.
              </p>
              <p>
                I was considering writing poetry for each of the kids, and
                adding it to the back of the painting......alas, the moment
                never spoke to me along the way.
              </p>
              <p>I added a QR code.</p>
            </Memory>
          </>
        )}
        <Words speaker={playOnly ? undefined : "The play · Emma"}>
          <p>
            Our family, and this home, has always been a collector of wayward
            souls trying to find the right path forward - hell, starting with
            Nikki Girl and Uncle Jimmy themselves and including a few people in
            this room right now.
          </p>
          <p>
            Well, here comes Bonnibel to test the extreme limits of that
            foundation by exploring the oldest of biblical ideas. Adam and Eve?
            What if I’m neither? What if I’m both? From Tully Bear to Aubrey to
            Bonnibel, the same beautiful soul all the same.
          </p>
          <p className={styles.pause}>
            I think my pal Jesus and his homie Uncle Jimmy would agree - if you
            start the idea with love, the rest will take care of itself.
          </p>
          <Direction>deep breath and focus</Direction>
          <p>
            Okay this transformer name is kinda corny, but those pajama pants
            with pieces included here were cute. Plus imagine if they actually
            did invent the Transformers so that we could change our boys into
            girls. It totally worked!!! Genius.
          </p>
          <Direction>bow, you did great</Direction>
          <p>And to officially close our show, once again, Uncle Jimmy.</p>
        </Words>
      </Act>
      {playOnly ? (
        <p className={styles.breakCue}>
          <i>Closing · Uncle Jimmy</i>
        </p>
      ) : (
        <>
          <section className={styles.closing} aria-label="Closing">
            <p className={styles.byline}>unclejimmy · two christmases later</p>
            <Photograph {...photos.xMan} kind="portrait" />
            <p className={styles.gift}>this time you get to keep it.</p>
          </section>
          <Playbill />
        </>
      )}
    </article>
  );
}
