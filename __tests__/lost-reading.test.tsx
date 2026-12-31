import { photos } from "@/app/unclejimmy/lost/photos";
import { posts } from "@/app/unclejimmy/lost/RedditPost";
import { render, screen } from "@testing-library/react";
import LostReading from "@/app/unclejimmy/lost/Reading";
import { lostActs } from "@/app/unclejimmy/lost/acts";
import { metadata } from "@/app/unclejimmy/lost/page";

describe("lost's original running order", () => {
  it("keeps the seven original anchors and colours in order", () => {
    expect(lostActs.map(({ id, colour }) => [id, colour])).toEqual([
      ["act-i-nikkigirl", "#FF0000"],
      ["act-ii-unclejimmy", "#FF7F00"],
      ["act-iii-x-man", "#FFFF00"],
      ["act-iv-noahkopia", "#00FF00"],
      ["act-v-rent-free", "#0000FF"],
      ["act-vi-lululemon", "#4B0082"],
      ["act-vii-transformer", "#8F00FF"],
    ]);
    render(<LostReading />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .filter((h) => h.id.startsWith("act-"));
    expect(headings.map((h) => h.id)).toEqual(
      lostActs
        .filter((act) => document.getElementById(act.id))
        .map((act) => act.id),
    );
    for (const act of lostActs.slice(3, 5)) {
      expect(screen.getByRole("region", { name: act.title })).toHaveAttribute(
        "aria-labelledby",
        act.id,
      );
    }
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("navigation")).toEqual([
      screen.getByRole("navigation", { name: "Read lost" }),
    ]);
  });

  it("presents exactly the eight original photographs in order, with full dimensions", () => {
    const { container } = render(<LostReading thread="photos" />);
    const images = [...container.querySelectorAll("button img")];
    expect(new Set(images.map((el) => el.getAttribute("src"))).size).toBe(8);
    expect(
      images.map((el) => [
        el.getAttribute("alt"),
        Number(el.getAttribute("width")),
        Number(el.getAttribute("height")),
      ]),
    ).toEqual(Object.values(photos).map((p) => [p.alt, p.width, p.height]));
    expect(
      container.querySelector("article,table,iframe,[data-script]"),
    ).toBeNull();
  });

  it("uses the same 91 original passages in the script with just five canvases", () => {
    const { container, rerender } = render(<LostReading />);
    const acts = () =>
      lostActs.map(({ id }) => {
        const act = container.querySelector(`[aria-labelledby="${id}"]`)!;
        expect(
          act.querySelectorAll('header span[aria-hidden="true"]'),
        ).toHaveLength(1);
        return [...act.querySelectorAll("[data-script] p")]
          .map((p) => p.textContent)
          .filter((s) => !s?.startsWith("The play ·"));
      });
    const whole = acts();
    rerender(<LostReading thread="play" />);
    expect(acts()).toEqual(whole);
    expect(whole.flat()).toHaveLength(91);
    expect(
      screen
        .getAllByRole("img")
        .map((i) => i.closest("section")?.getAttribute("aria-labelledby")),
    ).toEqual(lostActs.slice(2).map((a) => a.id));
    expect(
      new Set(screen.getAllByRole("img").map((i) => i.getAttribute("src")))
        .size,
    ).toBe(5);
    expect(
      container.querySelector(
        "#unwrapping, #playbill, table, iframe, [id^=reddit-]",
      ),
    ).toBeNull();
    expect(container).not.toHaveTextContent(
      /The play · Emma|The play · Uncle Jimmy|this time you get to keep it\.|Chronicle ·/,
    );
    expect(container).toHaveTextContent(
      /Intermission · Uncle Jimmy.*Speaking of good teammates.*Closing · Uncle Jimmy/,
    );
  });
  it("keeps the live exchange before the cover and echoes only the last line", () => {
    render(<LostReading />);
    const live = screen.getByRole("region", { name: "At the unwrapping" });
    expect(live.nextElementSibling).toBe(
      screen.getByRole("navigation", { name: "Read lost" }),
    );
    expect(
      live.nextElementSibling?.nextElementSibling?.querySelector("h1"),
    ).toHaveTextContent("lost. for nikkigirl");
    expect(live.querySelector("img, a, [data-script]")).toBeNull();
    const [nikki, opening, closing] = [...live.children];
    expect(live.children).toHaveLength(3);
    expect(nikki.firstElementChild).toHaveTextContent("nikkigirl");
    expect(nikki).toHaveTextContent("hi, i’m nikkigirl.");
    for (const part of [opening, closing]) {
      expect(part.firstElementChild).toHaveTextContent(/^unclejimmy$/);
      expect(part.querySelector("i")).toHaveTextContent(/\S/);
    }
    expect(
      [...opening.querySelectorAll("p")].map((p) => p.textContent),
    ).toEqual([
      "unclejimmy",
      expect.any(String),
      "two christmases later.",
      "four paintings have made their way home.",
      "one stayed behind.",
      "remember when i made you stand up in front of everyone and read a piece of paper telling you to stay right there so you could hold something?",
      "well, here we go again.",
      "i painted this one first.",
      "i'm giving it away last.",
      "without you, none of this is possible.",
      "with you, everything is possible.",
      "merry xmas, nikkigirl.",
      "this time you get to keep it.",
    ]);
    expect(live.querySelectorAll("strong")).toHaveLength(2);
    expect(screen.getAllByText("this time you get to keep it.")).toHaveLength(
      2,
    );
  });

  it.each([
    { thread: undefined },
    { thread: "unknown" },
    { thread: ["reddit", "photos"] },
  ])("defaults to a single whole reading for $thread", ({ thread }) => {
    render(<LostReading thread={thread} />);
    const nav = screen.getByRole("navigation", { name: "Read lost" });
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent(
      "the whole thing",
    );
    expect(screen.getByRole("link", { name: "change thread" })).toHaveAttribute(
      "href",
      "#read-lost",
    );
    expect(
      screen
        .getByRole("article", { name: "lost. for nikkigirl" })
        .querySelector("nav"),
    ).toBeNull();
  });

  it("uses the permanent canonical and gift title", () => {
    expect(metadata.title).toBe("lost. for nikkigirl");
    expect(metadata.alternates?.canonical).toBe(
      "https://www.tullyelly.com/unclejimmy/lost",
    );
  });

  it("puts the surviving cue and promise before the single complete concert frame", () => {
    const { container } = render(<LostReading />);
    const cue = screen.getByText("Uncle Jimmy, you are up……");
    const promise = screen.getByText(
      /yes, I am taking him to the tour when it comes through Milwaukee\./,
    );
    const concert = screen.getByAltText(
      /Noah, Dad and Bonnibel in matching green/,
    );
    expect(
      cue.compareDocumentPosition(promise) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      promise.compareDocumentPosition(concert) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      container.querySelectorAll('img[alt^="Noah, Dad and Bonnibel"]'),
    ).toHaveLength(1);
    expect(concert).toHaveAttribute("width", "1920");
    expect(concert).toHaveAttribute("height", "1446");
    expect(screen.getByText("February 6, 2025")).toHaveAttribute(
      "datetime",
      "2025-02-06",
    );
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector('a[href*="docs.google"]')).toBeNull();
  });

  it("returns from the birthday memory to one wallet joke and the borrowed shirt", () => {
    const { container } = render(<LostReading />);
    const text = container.textContent!;
    expect(text.indexOf("February 16, 2026")).toBeLessThan(
      text.indexOf("February 17, 2026"),
    );
    expect(text.indexOf("February 17, 2026")).toBeLessThan(
      text.indexOf("Speaking of good teammates"),
    );
    expect(text.match(/We’re working on wallets right now/g)).toHaveLength(1);
    expect(text).toContain("He’d already left for his mom’s");
    expect(screen.getByRole("region", { name: "Rent Free" })).toHaveTextContent(
      "shirt she borrowed",
    );
    expect(
      screen.getByAltText(/Noah smiling in the back seat/),
    ).toHaveAttribute("height", "2560");
    expect(
      screen.getByAltText(/Rent Free, Dad’s red and blue canvas/),
    ).toHaveAttribute("width", "1280");
    for (const image of screen.getAllByRole("img")) {
      expect(Number(image.getAttribute("width"))).toBeGreaterThan(0);
      expect(Number(image.getAttribute("height"))).toBeGreaterThan(0);
    }
  });
  it("labels original speakers, cues and dated Chronicle memories", () => {
    render(<LostReading />);
    const scene = screen.getByRole("region", { name: "Noahkopia" });
    expect(scene).toHaveTextContent("The play · Act IV");
    expect(scene).toHaveTextContent("Emma · Christmas 2024");
    expect(scene.querySelector("i")).toHaveTextContent(
      "look at your pretty boyfriend",
    );
    expect(
      screen
        .getByRole("region", { name: "intermission." })
        .querySelector('a[href="/shaolin/jeff-meff"]'),
    ).toHaveAttribute("href", "/shaolin/jeff-meff");
  });
  it("keeps Emma’s auction, Corbin and teammate lines in order before Dad’s adaptation", () => {
    render(<LostReading />);
    const words = screen.getByRole("region", {
      name: "Noahkopia",
    }).textContent!;
    expect(words).toMatch(
      /up for bid.*Sticky.*Corbin.*deep breath.*shipping container.*What a chill bro.*best teammate.*Uncle Jimmy, you are up/,
    );
    const intermission = screen.getByRole("region", { name: "intermission." });
    expect(intermission).toHaveTextContent("unclejimmy · a later telling");
    expect(
      intermission.querySelector("figure")?.previousElementSibling,
    ).toHaveTextContent("tour when it comes through Milwaukee");
    expect(intermission.querySelectorAll("img")).toHaveLength(2);
  });
  it("opens on a detail of X-MAN and saves the leftover paint for the playbill", () => {
    render(<LostReading />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "lost. for nikkigirl",
    );
    const detail = screen.getByAltText(/Little painted rainbows/);
    expect(detail.closest("figure")).toHaveTextContent("X-MAN · detail");
    expect(decodeURIComponent(detail.getAttribute("src")!)).toContain(
      "/images/optimus/unclejimmy/lost/x-man.webp",
    );
    expect(
      screen.getByAltText(/Paint left over/).closest("footer"),
    ).toHaveAttribute("aria-labelledby", "playbill");
    expect(screen.getByText("Homogenic")).toBeVisible();
  });
  it("keeps the paper instructions in the script and gives the dedication its own paragraph", () => {
    render(<LostReading />);
    const opening = screen.getByRole("region", { name: "nikkigirl" });
    expect(
      [...opening.querySelectorAll("i")].map((i) => i.textContent),
    ).toEqual([
      "wave now",
      "wave now",
      "Breathe and relax",
      "Breathe and relax",
    ]);
    expect(opening).toHaveTextContent(
      /Director here.*exact combination.*hold something/,
    );
    expect(
      screen.getByRole("region", { name: "unclejimmy" }),
    ).toHaveTextContent(
      /hand it to Nikki Girl.*find her first.*I Am Groot because you.*Without you.*sit down.*Go Get X-MAN/,
    );
    const emma = screen.getByRole("region", { name: "X-MAN" });
    expect(emma).toHaveTextContent(
      /Spain.*lock screen.*dramatic pause.*promotional use only.*Come home.*Lost/,
    );
    expect(emma.querySelector("img")).toBeNull();
  });
  it("finishes Rent Free once, from the shirt through Dad's blue and the handoff", () => {
    render(<LostReading />);
    const scene = screen.getByRole("region", { name: "Rent Free" });
    expect(scene).toHaveTextContent(
      /shirt she borrowed.*Subscribe and Save.*family has a bit of Mod Podge.*creative spark.*birthday gift.*hype man.*I can tolerate this blue.*grab next painting.*Your turn/,
    );
    expect(screen.getAllByText("swap paintings")).toHaveLength(1);
    expect(
      scene.querySelector('a[href="/shaolin/sturtevant"]'),
    ).toHaveAttribute("href", "/shaolin/sturtevant");
  });
  it("lets Emma tell the two-shirt story, then gives Lulu the last word on hugs", () => {
    render(<LostReading />);
    const scene = screen.getByRole("region", { name: "Lululemon" });
    expect(scene).toHaveTextContent(
      /polar opposite.*two Justin Bieber shirts.*6am.*The play · Emma.*grinch.*done hugging.*Lie, Cheat, Steal.*let dad swap paintings/,
    );
    expect(scene.querySelector("img")).toHaveAttribute("height", "2550");
  });
  it("runs all seven scripts in order and keeps the last exchange together", () => {
    const { container } = render(<LostReading />);
    expect(
      [...container.querySelectorAll('h2[id^="act-"]')].map((h) => h.id),
    ).toEqual(lostActs.map((a) => a.id));
    const scene = screen.getByRole("region", { name: "Transformer" });
    expect(scene).toHaveTextContent(
      /And last, but first.*KISS.*21 minute.*Dr. Uncle Ryan.*first one to actually get to take her painting home.*The play · Emma.*start the idea with love.*deep breath and focus.*pajama pants.*bow, you did great.*officially close/,
    );
    expect(screen.getAllByText("bow, you did great")).toHaveLength(1);
    expect(scene.querySelector("img")).toHaveAttribute("width", "1252");
  });
  it("reads the question, the reply exchange and the finished gallery locally", () => {
    render(<LostReading />);
    const painter = screen.getByRole("article", {
      name: "I'm a terrible painter",
    });
    expect(painter).toHaveTextContent(
      /Reddit · r\/painting.*03:34:37 PM CST.*Colored pencils.*out of a mess.*a reader.*unclejimmy · author.*hang it up kids!!!.*score \+4.*32 comments/,
    );
    const gallery = screen.getByRole("article", { name: "Xmas 2024" });
    expect(gallery.closest("section")).toHaveAttribute(
      "aria-labelledby",
      "act-iii-x-man",
    );
    expect(
      gallery.querySelector('a[href="#reddit-painter"]'),
    ).toHaveTextContent("terrible painter");
    expect(gallery).toHaveTextContent(
      /03:17:17 AM CST.*accompanied dramedy.*a bit of help/,
    );
  });
  it("keeps the full Tyler post beside the concert and labels the Wu self-reply", () => {
    render(<LostReading />);
    const tyler = screen.getByRole("article", { name: "Chromakopia" });
    expect(tyler).toHaveTextContent(
      /03:38:24 AM CST.*shipping container.*through Milwaukee.*part of the overall show/,
    );
    expect(tyler.nextElementSibling?.tagName).toBe("FIGURE");
    expect(
      screen.getByRole("article", { name: "Wu-Tang Forever" }),
    ).toHaveTextContent(
      /04:10:10 AM CST.*holiday cheer.*unclejimmy · author.*Boy these Bots/,
    );
  });
  it("prints all six posts with the dated counts, exact original copy and permalinks", () => {
    const { container } = render(<LostReading />);
    const sources = Object.values(posts);
    const rendered = [...container.querySelectorAll("article[id^=reddit-]")];
    expect(rendered).toHaveLength(6);
    expect(sources.map((p) => p.title)).toEqual([
      "I'm a terrible painter",
      "Xmas 2024",
      "Chromakopia",
      "Wu-Tang Forever",
      "Belieber",
      "Live From the Garden",
    ]);
    sources.forEach((post, index) => {
      const article = rendered[index];
      expect(article).toHaveTextContent("Reddit · " + post.sub);
      expect(article.querySelector("a")).toHaveAttribute("href", post.href);
      expect(article.querySelector("time")).toHaveAttribute(
        "datetime",
        post.datetime,
      );
      expect(
        [...article.querySelectorAll(":scope > div > p")].map(
          (p) => p.textContent,
        ),
      ).toEqual(post.body);
      expect(article.querySelector("footer")).toHaveTextContent(
        `score +${post.score} ${post.comments} ${post.comments === 1 ? "comment" : "comments"}`,
      );
    });
    expect(rendered[4].querySelector("blockquote")).toBeNull();
    expect(rendered[4]).not.toHaveTextContent("1 comments");
    expect(rendered[5]).toHaveTextContent(/a reader.*Run on and roll out!/);
  });
  it("scopes displayed scores and all comment entries by date and links to the local posts", () => {
    const { container } = render(<LostReading />);
    const table = screen.getByRole("table", {
      name: /Reddit · 5 communities.*December 24, 2026/,
    });
    expect(
      screen.getAllByRole("columnheader").map((h) => h.textContent),
    ).toEqual(["Post · Chicago", "Score", "Comments"]);
    expect(
      [...table.querySelectorAll("tfoot tr")].map((tr) =>
        [...tr.children].map((td) => td.textContent),
      ),
    ).toEqual([
      ["Christmas Eve · 5 posts", "+122", "10"],
      ["All · 6 posts", "+126", "42"],
    ]);
    expect(
      [...table.querySelectorAll("tbody time")]
        .slice(1)
        .map((t) => t.textContent?.slice(-8)),
    ).toEqual(["03:17:17", "03:38:24", "04:10:10", "04:18:59", "04:27:14"]);
    expect(container).toHaveTextContent("69 minutes and 57 seconds");
    for (const link of table.querySelectorAll("a"))
      expect(document.getElementById(link.hash.slice(1))).toHaveTextContent(
        link.textContent!,
      );
  });
  it("connects four publication dates to their Fam, painting and Chronicle in homeward order", () => {
    const { container } = render(<LostReading />);
    const rows = [...container.querySelectorAll("li")];
    expect(
      rows.map((row) => [
        row.querySelector("time")?.dateTime,
        ...[...row.querySelectorAll("a")].map((a) => a.getAttribute("href")),
      ]),
    ).toEqual([
      [
        "2025-12-27",
        "#act-vii-transformer",
        "/unclejimmy/fam/bonnibel",
        "/shaolin/water",
      ],
      [
        "2026-02-17",
        "#act-iv-noahkopia",
        "/unclejimmy/fam/jeff-meff",
        "/shaolin/blank-canvas",
      ],
      [
        "2026-06-18",
        "#act-vi-lululemon",
        "/unclejimmy/fam/lulu",
        "/shaolin/lululemon",
      ],
      [
        "2026-12-12",
        "#act-v-rent-free",
        "/unclejimmy/fam/eeeeeeeemma",
        "/shaolin/sturtevant",
      ],
    ]);
    expect(container).toHaveTextContent("44 days later");
    expect(screen.getByText("random structure")).toHaveAttribute(
      "href",
      "/shaolin/this-is-gay",
    );
  });
  it("returns to the full X-MAN photograph between Emma’s handoff and the last line", () => {
    render(<LostReading />);
    const closing = screen.getByRole("region", { name: "Closing" });
    expect(closing.previousElementSibling).toHaveAttribute(
      "aria-labelledby",
      "act-vii-transformer",
    );
    expect(closing.lastElementChild?.textContent).toBe(
      "this time you get to keep it.",
    );
    expect(closing.querySelector("a, table")).toBeNull();
    const canvas = screen.getByAltText(/^X-MAN, seven little rainbows/);
    expect(canvas.closest("figure")).toBe(
      closing.lastElementChild?.previousElementSibling,
    );
    expect(canvas).toHaveAttribute("width", "1920");
    expect(canvas).toHaveAttribute("height", "2550");
    expect(canvas.getAttribute("src")).toBe(
      screen.getByAltText(/Little painted rainbows/).getAttribute("src"),
    );
  });
  it("puts a single quiet playbill after the closing and credits the parts actually written", () => {
    const { container } = render(<LostReading />);
    const bill = screen.getByRole("region", {
      name: "Closing",
    }).nextElementSibling!;
    expect(bill.tagName).toBe("FOOTER");
    expect(
      [...bill.querySelectorAll("dt")].map((el) => el.textContent),
    ).toEqual(["nikkigirl", "unclejimmy", "Emma", "Noah", "bonnibel", "lulu"]);
    expect(bill).toHaveTextContent(
      /teammate.*brief cameo.*No speaking role.*intermission and closing/,
    );
    expect(
      container.querySelectorAll("[data-testid=flowers-ack]"),
    ).toHaveLength(1);
    expect(screen.getAllByText(/These are all time gifts!/)).toHaveLength(1);
    expect(bill.querySelectorAll("table")).toHaveLength(1);
    expect(bill.querySelectorAll('a[href^="/unclejimmy/fam/"]')).toHaveLength(
      5,
    );
  });
  it("retains all 91 script lines, with embedded directions on their spoken lines", () => {
    const { container } = render(<LostReading />);
    const counts = lostActs.map(({ id }) => {
      const section = container.querySelector(`[aria-labelledby="${id}"]`)!;
      const lines = [...section.querySelectorAll("[data-script] p")].filter(
        (p) => !p.textContent?.startsWith("The play ·"),
      );
      return lines.length;
    });
    expect(counts).toEqual([10, 17, 12, 14, 16, 11, 11]);
  });
});
