import {
  planPublicationChecks,
  publicationLimits,
  exceedsPublicationLimits,
} from "./release/code-publication-plan";
import {
  assertBaseline,
  productionBaseline,
  publicationGit,
} from "./release/publication-impact";

async function main() {
  if (process.argv.length !== 2)
    throw new Error("Run npm run images:preflight at the target commit");
  const target = publicationGit("rev-parse", "HEAD").trim();
  const baseline = await productionBaseline();
  assertBaseline(baseline, target);
  if (publicationGit("status", "--porcelain"))
    console.warn("Committed HEAD only. Uncommitted work is excluded.");
  console.log("Production", baseline, "target", target);
  planPublicationChecks(
    baseline,
    target,
    ({ paths, consumers, affected }, plan) => {
      const otherChanges = [...paths].filter(
        (path) =>
          !path.startsWith("public/images/optimus/") &&
          !path.startsWith("lib/images/optimus-"),
      );
      console.log(
        JSON.stringify(
          {
            chronicles: plan.chronicles.map((post) => post.path),
            assets: plan.assets.map((asset) => asset.path),
            affectedMappings: [...affected],
            unchangedConsumers: [...consumers].filter(
              (path) => !paths.has(path),
            ),
            otherChanges,
          },
          null,
          2,
        ),
      );
      console.log(
        plan.chronicles.length +
          "/" +
          publicationLimits.chronicles +
          " Chronicles",
        plan.assets.length + "/" + publicationLimits.assets + " assets",
      );
      if (exceedsPublicationLimits(plan))
        console.error(
          "Choose a smaller release target. Splitting commits inside this release does not reduce its scope.",
        );
    },
  );
}
main().catch((error) => {
  console.error("Publication preflight failed.", error.message);
  process.exitCode = 1;
});
