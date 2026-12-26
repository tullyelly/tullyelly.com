// Deliberately disabled. The former same-user admin enrollment is superseded.
console.log(
  JSON.stringify({
    error: "ADMIN_ENROLLMENT_REMOVED",
    guide: "docs/bricks-logging-operation.md",
    enabled: false,
  }),
);
process.exitCode = 1;
