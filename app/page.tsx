import { UploadForm } from "@/components/csv-importer/upload-form";
import { ProductsTable } from "@/components/csv-importer/products-table";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Async CSV Importer
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Learning event-driven architecture with Inngest, Prisma, and Zod
          </p>
        </div>
      </header>
      <main>
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
          <UploadForm />
          <ProductsTable />
        </div>
      </main>
    </div>
  );
}
