import type { ReactNode } from "react";
import styles from "./unwrapping.module.css";

function Nikkigirl() {
  return (
    <div className={styles.part}>
      <p className={styles.speaker}>nikkigirl</p>
      <div className={styles.intro}>
        <p>hi, i’m nikkigirl.</p>
        <p>
          <i>wave now</i>
        </p>
        <p>apparently, i’m still the opening act.</p>
        <p>
          i've been told once again to read and perform everything on the page.
          to test this, i'm going to start dancing right now and say some stuff.
        </p>
        <p>
          <i>start dancing and don't stop until told</i>
        </p>
        <p>i like penis. </p>
        <p>
          <i>stop dancing</i>
        </p>
        <p>
          also, here's another thing about me: i don't read unclejimmy's stupid
          blog or whatever he calls it. haha, the joke is on me because look at
          me dancing like a stupid monkey while I read his dumb blog to you
          right now.
        </p>
        <p>
          but really, unclejimmy wants me up here in front of you now so that we
          can all appreciate the hard work that i put into these holiday seasons
          to make them special for you. it's never designed to be special for
          me. always you.
        </p>
        <p>
          unclejimmy says fuck that noise biatch. we're all going rush in on me
          for a hug ball in a moment, but first......
        </p>
        <p>
          <i>dramatic pause......start dancing again......look at the crowd</i>
        </p>
        <p>i mean, i love penis. really love it.</p>
        <p>
          <i>stop dancing</i>
        </p>
        <p>
          i want you to know how angry james makes me even when he's not making
          a fool out of me in front of you. does it sound gross when i say james
          out loud? james, eww.
        </p>
        <p>
          like i was saying, he makes me so irrationably angry. and then he's so
          sweet to me, and so sad inside, and so frickin' funny. a few weeks
          back he made me laugh so hard, mid-drink, that i aspirated and he
          found the literal perfect way to kill me. he could laugh me to death
          if he really wanted too. it was kinda scary.
        </p>
        <p>
          i get pretty sick of everyone always liking him too. dogs. cats. kids.
          adults. boys. girls. grandmas. grandpas. friends. coworkers.
          unclejimmy this. unclejimmy that. can you guys give it a rest already?
        </p>
        <p>
          he's so charming though. i hype him up all of the time. i see him.
          i've always seen him. he's so frickin' smart. he has such a massive
          ego and he begs me to tell him how frickin' smart he is. and i do. lol
        </p>
        <p>
          the truth of it is though, is that he's only ever performing for me.
          he knows that i feel big feelings. he knows that when he makes others
          smile, i smile. he knows that when he shows others love, my heart
          bursts with love.
        </p>
        <p>
          he's been chasing my smile and my love since we were 12 years old.
          this is just one more example.
        </p>
        <p>
          turns out this time, i'm the only act......now get over here and let's
          HUG BALL!!!!!
        </p>
        <p>
          <i>you are done now nikkigirl, just to be clear</i>
        </p>
      </div>
    </div>
  );
}

function UncleJimmy({
  aside,
  children,
}: {
  aside: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles.part}>
      <p className={styles.speaker}>unclejimmy</p>
      <div>
        <p className={styles.aside}>
          <i>{aside}</i>
        </p>
        {children}
      </div>
    </div>
  );
}

function GiftReading() {
  return (
    <div className={styles.speech}>
      <p>
        <strong>two christmases later.</strong>
      </p>
      <p>four paintings have made their way home.</p>
      <p>one stayed behind.</p>
      <p>
        remember when i made you stand up in front of everyone and read a piece
        of paper telling you to stay right there so you could hold something?
      </p>
      <p>well, here we go again.</p>
      <p>i painted this one first.</p>
      <p>i'm giving it away last.</p>
      <p>without you, none of this is possible.</p>
      <p>with you, everything is possible.</p>
      <p>merry xmas, nikkigirl.</p>
      <p>
        <strong>this time you get to keep it.</strong>
      </p>
    </div>
  );
}

export default function Unwrapping() {
  return (
    <section
      className={styles.performance}
      id="unwrapping"
      aria-label="At the unwrapping"
    >
      <Nikkigirl />
      <UncleJimmy aside="the next little bit is what the robot wrote as a placeholder for what i filled in above.">
        <GiftReading />
      </UncleJimmy>
      <UncleJimmy aside="i was really lost two years ago. what follows was never really intended to be this way. it is a quasi-chronological adventure. it's disjointed. it's messy. click the various links immediately below this to experience through a few different lenses. get lost with me. happy 2026." />
    </section>
  );
}
