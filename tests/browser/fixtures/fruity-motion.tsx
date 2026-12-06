import React from "react";
import { createRoot } from "react-dom/client";
import FruityLoopPlayer from "../../../components/media/FruityLoopPlayer";
createRoot(document.getElementById("root")!).render(
  <>
    <FruityLoopPlayer
      src="/first.webp"
      alt="First loop"
      width={100}
      height={100}
    />
    <FruityLoopPlayer
      src="/second.webp"
      alt="Second loop"
      width={100}
      height={100}
    />
  </>,
);
