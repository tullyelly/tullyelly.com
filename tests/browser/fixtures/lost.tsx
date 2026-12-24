import { renderToStaticMarkup } from "react-dom/server";
import LostReading from "@/app/unclejimmy/lost/Reading";
import "@/app/globals.css";

export const markup = renderToStaticMarkup(<LostReading />);
