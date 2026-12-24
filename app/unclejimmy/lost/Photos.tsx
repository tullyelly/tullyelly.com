import Image from "next/image";
import { Maximize2 } from "lucide-react";
import ImageLightboxTrigger from "@/components/media/ImageLightboxTrigger";
import { fmtDate } from "@/lib/datetime";
import { lostActs } from "./acts";
import { concertDate } from "./paintings";
import { photos } from "./photos";
import styles from "./photos.module.css";

const slides = Object.values(photos);
const canvases = lostActs.slice(2);
const later = [
  <>
    Fiserv Forum · <time dateTime={concertDate}>{fmtDate(concertDate)}</time>
  </>,
  "birthday boi · Chromakopia",
  "the palette · N + J",
];

export default function Photos() {
  return (
    <ol className={styles.gallery}>
      {slides.map((photo, index) => {
        const act = canvases[index];
        const wide = photo === photos.milwaukee;
        return (
          <li key={photo.src} className={wide ? styles.milwaukee : undefined}>
            <ImageLightboxTrigger slides={slides} initialIndex={index}>
              <button type="button" className={styles.print}>
                <Image
                  {...photo}
                  sizes={
                    wide
                      ? "(max-width: 992px) 100vw, 992px"
                      : "(max-width: 600px) 100vw, (max-width: 992px) 55vw, 540px"
                  }
                />
                <span className={styles.caption}>
                  {act && (
                    <span
                      className={styles.act}
                      style={{ borderColor: act.colour }}
                    >
                      {act.numeral}
                    </span>
                  )}
                  <span>
                    {act ? act.title : later[index - canvases.length]}
                  </span>
                  <Maximize2 aria-hidden="true" size={16} />
                </span>
              </button>
            </ImageLightboxTrigger>
          </li>
        );
      })}
    </ol>
  );
}
