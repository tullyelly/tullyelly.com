import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import ts from "typescript";

const files = execFileSync("git", ["ls-files", "-z", "--", "*.ts", "*.tsx"], {
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);
let failed = false;
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") continue;
    throw error;
  }
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  let server = false;
  for (const statement of source.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    )
      break;
    if (statement.expression.text === "use server") server = true;
  }
  if (!server) continue;
  for (const statement of source.statements) {
    if (
      !statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      )
    )
      continue;
    if (
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement)
    )
      continue;
    const asyncFunction = (node) =>
      node?.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword,
      );
    const valid = ts.isFunctionDeclaration(statement)
      ? asyncFunction(statement)
      : ts.isVariableStatement(statement) &&
        statement.declarationList.declarations.every((declaration) => {
          const initializer = declaration.initializer;
          return (
            initializer &&
            (ts.isArrowFunction(initializer) ||
              ts.isFunctionExpression(initializer)) &&
            asyncFunction(initializer)
          );
        });
    if (!valid) {
      const { line } = source.getLineAndCharacterOfPosition(
        statement.getStart(),
      );
      console.error(
        `${file}:${line + 1}: Invalid 'use server' export; export async functions only.`,
      );
      failed = true;
    }
  }
}
process.exitCode = failed ? 1 : 0;
