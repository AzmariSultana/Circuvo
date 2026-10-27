import { z } from "zod";

// zod 4 reports a missing field as "Invalid input: expected string, received undefined";
// keep zod 3's "Required", which the web and mobile clients show as-is.
z.config({
  customError: (issue) => (issue.code === "invalid_type" && issue.input === undefined ? "Required" : undefined),
});
