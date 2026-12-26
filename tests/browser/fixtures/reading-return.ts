import { listenForReadingReturn } from "../../../components/nav/ReadingReturn";
import { readVisit, saveVisit } from "../../../components/nav/visit";

const root = document.querySelector("main")!;
function render() {
  root.innerHTML =
    '<a href="/other">duplicate</a><div style="height:1500px"></div><a href="/other" id="source">source</a> <a href="/next">next</a><output></output><div style="height:1800px"></div>';
  root
    .querySelectorAll("a[href='/other']")
    .forEach((a) =>
      a.setAttribute(
        "href",
        location.pathname === "/story" ? "/other" : "/story",
      ),
    );
  root.querySelector("output")!.textContent = readVisit("selection") ?? "fresh";
}
render();
listenForReadingReturn();
window.addEventListener("popstate", render);
root.addEventListener("click", (event) => {
  event.preventDefault();
  const value = Number(
    root.querySelector("output")!.textContent === "fresh"
      ? 0
      : root.querySelector("output")!.textContent,
  );
  saveVisit("selection", String(value));
  history.pushState(null, "", value % 2 ? "/story" : "/other");
  render();
  root.querySelector("output")!.textContent = String(value + 1);
  saveVisit("selection", String(value + 1));
});
