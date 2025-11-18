import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { processCSV, importProduct } from "@/lib/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [processCSV, importProduct],
});
