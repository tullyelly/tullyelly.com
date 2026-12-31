import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ExperienceDirectory } from "@/components/experiences/ExperienceDirectory";
import { ExperienceDetail } from "@/components/experiences/ExperienceDetail";
import { readExperiences, type ReaderSource } from "@/lib/experiences/reader";
jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));
const story = {
  slug: "agents",
  title: "Agents",
  published: true,
  verified: true,
  ordinal: 2,
  on: "2026-12-30",
};
const review = {
  id: "first",
  revision: 1,
  public: true,
  withdrawn: false,
  reviewerId: "owner",
  reviewer: "James",
  guest: false,
  consent: true,
  on: "2026-12-29",
  enteredAt: "2026-12-29T11:00:00Z",
  score: "8.20",
  answers: [{ criterion: "Parking", value: "negative" as const }],
};
const row: ReaderSource = {
  id: "s1",
  name: "Three Stars",
  location: "North",
  collection: "lcs",
  href: "/cardattack/lcs/three-stars",
  public: true,
  entries: [
    {
      id: "visit",
      on: "2026-12-29",
      kind: "visit",
      public: true,
      title: "After work",
      stories: [story, { ...story, ordinal: 3 }],
    },
  ],
  opinions: [
    review,
    {
      ...review,
      id: "second",
      on: "2026-12-30",
      answers: [],
      score: undefined,
      verdict: "neutral",
    },
    {
      ...review,
      id: "secret",
      guest: true,
      consent: false,
      reviewer: "Private guest",
    },
    { ...review, id: "historic", on: null, score: "7.40" },
    { ...review, id: "guest", reviewerId: "sam", reviewer: "Sam", guest: true },
  ],
  criteria: ["Parking", "Service"],
  stories: [
    { ...story, slug: "hidden", published: false },
    { ...story, slug: "older", verified: false },
  ],
};
const load = async () =>
  readExperiences(
    async () => true,
    async () => [row],
  );
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
});
test("authorization before a single batch, no private projection or revived revisions", async () => {
  const batch = jest.fn(async () => [
    {
      ...row,
      privateNote: "never",
      opinions: [review, { ...review, revision: 2, withdrawn: true }],
    },
    { ...row, public: false },
  ]);
  await expect(readExperiences(async () => false, batch)).rejects.toThrow();
  expect(batch).not.toHaveBeenCalled();
  const result = await readExperiences(async () => true, batch);
  expect(batch).toHaveBeenCalledTimes(1);
  expect(result.items).toHaveLength(1);
  expect(result.items[0].reviews).toHaveLength(0);
  expect(JSON.stringify(result)).not.toContain("never");
});
test("separate stories, ratings, attribution, current verdict and dated answers", async () => {
  const {
    items: [item],
  } = await load();
  expect(item.counts).toEqual({
    visit: 1,
    action: 0,
    measure: 0,
    review: 3,
    story: 2,
  });
  expect(item.reviews.find((r) => !r.guest)).toMatchObject({
    score: undefined,
    verdict: "neutral",
    criteria: [{ value: "negative", on: "2026-12-29" }, { value: null }],
  });
  render(
    <ExperienceDetail
      item={item}
      directory="/cardattack/lcs"
      backLabel="Back to shops"
      labels={{ visit: "Visits" }}
      detail={(e) => <span>{e.id} detail</span>}
    />,
  );
  expect(screen.getByText(/Sam · Guest/)).toBeTruthy();
  expect(screen.queryByText(/Private guest/)).toBeNull();
  expect(screen.getByText(/Undated historical score/)).toBeTruthy();
  expect(screen.getByText(/whole post/).getAttribute("href")).toBe(
    "/shaolin/older",
  );
  expect(screen.getAllByText(/section 2/)[0].getAttribute("href")).toBe(
    "/shaolin/agents#release-section-2",
  );
  expect(screen.getByText(/After work/).closest("details")).toBeTruthy();
});
test("paging, repeated names, state restoration, empty results and clear", async () => {
  const {
    directory: [first],
  } = await load();
  const rows = Array.from({ length: 60 }, (_, i) => ({
    ...first,
    id: String(i),
    location: "Branch " + i,
    href: first.href + "-" + i,
  }));
  window.history.replaceState(null, "", "/cardattack/lcs?sort=name&page=2");
  const view = render(
    <ExperienceDirectory
      directory="/cardattack/lcs"
      label="Shops"
      metric="visit"
      metricLabel="Visits"
      rows={rows}
    />,
  );
  expect(screen.getAllByRole("link")).toHaveLength(25);
  expect(screen.getAllByRole("link")[0].getAttribute("href")).toContain(
    "returnTo=",
  );
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(screen.getAllByRole("link")).toHaveLength(10);
  const token = screen.getAllByRole("link")[0].getAttribute("href")!;
  sessionStorage.setItem("experience-return:/cardattack/lcs", token);
  view.unmount();
  render(
    <ExperienceDirectory
      directory="/cardattack/lcs"
      label="Shops"
      metric="visit"
      metricLabel="Visits"
      rows={rows}
    />,
  );
  expect(document.activeElement?.getAttribute("href")).toBe(token);
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "no such place" },
  });
  expect(screen.getByText("No matching activity")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(window.location.search).toBe("");
});
test("build and delayed reads do not expose content", async () => {
  const phase = process.env.NEXT_PHASE;
  try {
    process.env.NEXT_PHASE = "phase-production-build";
    const load = jest.fn(async () => [row]);
    await expect(readExperiences(async () => true, load)).rejects.toThrow();
    expect(load).not.toHaveBeenCalled();
  } finally {
    if (phase === undefined) delete process.env.NEXT_PHASE;
    else process.env.NEXT_PHASE = phase;
  }
  render(
    <ExperienceDirectory
      pending
      rows={[]}
      directory="/cardattack/lcs"
      label="Shops"
      metric="visit"
      metricLabel="Visits"
    />,
  );
  expect(screen.getByText("Loading activity…")).toBeTruthy();
});
