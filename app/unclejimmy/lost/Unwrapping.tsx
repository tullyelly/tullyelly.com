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
          <i>hand the phone to uncle jimmy</i>
        </p>
      </div>
    </div>
  );
}

function LiveAside() {
  return (
    <p className={styles.aside}>
      <i>
        James, take a minute here. Tell them what they’re about to scroll
        through.
      </i>
    </p>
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
      <div className={styles.part}>
        <p className={styles.speaker}>James</p>
        <div>
          <LiveAside />
          <GiftReading />
        </div>
      </div>
    </section>
  );
}
