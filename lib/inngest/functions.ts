import { inngest } from "./client";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { Ok, Err, Result } from "ts-results";

// Zod schema for CSV row validation
const ProductSchema = z.object({
  name: z.string().min(1, "Product name is required"),
  price: z
    .string()
    .transform((val) => parseFloat(val))
    .pipe(z.number().positive("Price must be positive")),
  sku: z.string().min(1, "SKU is required"),
});

type ProductInput = z.infer<typeof ProductSchema>;

// Function 1: Process CSV and fan-out
export const processCSV = inngest.createFunction(
  { id: "process-csv" },
  { event: "csv.uploaded" },
  async ({ event, step }) => {
    const { csvContent } = event.data;

    // Parse CSV (simple implementation - assumes CSV has headers)
    const rows = await step.run("parse-csv", (): Record<string, string>[] => {
      const lines = csvContent.trim().split("\n");
      const headers = lines[0].split(",").map((h: string) => h.trim());

      return lines.slice(1).map((line: string) => {
        const values = line.split(",").map((v: string) => v.trim());
        return headers.reduce((obj: Record<string, string>, header: string, index: number) => {
          obj[header.toLowerCase()] = values[index];
          return obj;
        }, {});
      });
    });

    // Fan-out: Send a product.import event for each row
    await step.run("fan-out-imports", async () => {
      for (let i = 0; i < rows.length; i++) {
        await inngest.send({
          name: "product.import",
          data: {
            row: rows[i],
            rowNumber: i + 1,
          },
        });
      }
    });

    return { message: `Fanned out ${rows.length} product import events` };
  }
);

// Function 2: Import individual product with validation
export const importProduct = inngest.createFunction(
  { id: "import-product" },
  { event: "product.import" },
  async ({ event, step }) => {
    const { row, rowNumber } = event.data;

    // Validate with Zod and use ts-results
    const parsed = ProductSchema.safeParse(row);

    if (!parsed.success) {
      // Validation failed - use ts-results Err
      const validationError = Err(parsed.error);
      const errors = parsed.error.issues
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", ");

      console.error(`Row ${rowNumber} validation failed: ${errors}`);

      return {
        status: "error",
        rowNumber,
        errors,
      };
    }

    // Validation succeeded - use ts-results Ok
    const validationSuccess = Ok(parsed.data);
    const product = validationSuccess.val;

    try {
      const savedProduct = await step.run("save-to-db", async () => {
        return await prisma.product.create({
          data: {
            name: product.name,
            price: product.price,
            sku: product.sku,
          },
        });
      });

      return {
        status: "success",
        rowNumber,
        productId: savedProduct.id,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error(`Row ${rowNumber} save failed: ${errorMessage}`);

      return {
        status: "error",
        rowNumber,
        errors: errorMessage,
      };
    }
  }
);
