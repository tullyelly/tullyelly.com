import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  // Generation/builds need no database; connection commands still require a URL.
  datasource: { url: process.env.DATABASE_URL },
});
