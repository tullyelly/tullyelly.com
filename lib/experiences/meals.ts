// Called after authorization, consent filtering and revision selection.
type Meal = {
  id: string;
  on: string;
  style?: string;
  priceRange?: string;
  occasion?: string;
  posts: string[];
  diners: {
    id: string;
    owner: boolean;
    score?: number;
    answers?: Record<string, string>;
  }[];
};
export function mealHistory(
  input: Meal[],
  filters: Partial<Pick<Meal, "style" | "priceRange" | "occasion">> = {},
) {
  const meals = [...new Map(input.map((m) => [m.id, m])).values()]
    .filter(
      (m) =>
        (!filters.style || filters.style === m.style) &&
        (!filters.priceRange || filters.priceRange === m.priceRange) &&
        (!filters.occasion || filters.occasion === m.occasion),
    )
    .sort((a, b) => b.on.localeCompare(a.on));
  const latest = new Map<string, { on: string; value: string }>();
  for (const meal of meals)
    for (const [category, value] of Object.entries(
      meal.diners.find((d) => d.owner)?.answers ?? {},
    )) {
      if (!latest.has(category)) latest.set(category, { on: meal.on, value });
    }
  return {
    visitCount: meals.length,
    lastVisit: meals[0]?.on,
    lastPost: meals
      .flatMap((m) => m.posts)
      .sort()
      .at(-1),
    latest,
    meals: meals.map((m) => {
      const scores = m.diners.flatMap((d) =>
        d.score === undefined ? [] : [d.score],
      );
      return {
        ...m,
        personal: m.diners.find((d) => d.owner)?.score,
        group:
          scores.length > 1
            ? scores.reduce((a, b) => a + b, 0) / scores.length
            : undefined,
      };
    }),
  };
}
