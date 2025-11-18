# Plan: Toast Notifications + Better Error Display

## Goal
Improve user feedback by showing real-time notifications and error messages during CSV import.

## What We'll Add

### 1. Toast Notifications (shadcn Sonner)
- Success toast when upload starts
- Error toast for upload failures
- Info toast for processing status

### 2. Import Results Summary
- Show count of successful imports
- Show count of failed imports
- Display specific error messages for failed rows

### 3. Better Duplicate Handling
- Detect duplicate SKU errors specifically
- Show user-friendly message ("SKU already exists")
- Option to skip duplicates gracefully

## Implementation Steps

### Step 1: Install Toast Library
```bash
pnpm dlx shadcn@latest add sonner
```

**What this does:**
- Adds Sonner toast component from shadcn
- Sonner is a simple, lightweight toast notification library
- Perfect for showing ephemeral success/error messages

### Step 2: Add Toast Provider to Layout
**File:** `app/layout.tsx`

Add Toaster component to the root layout so toasts work across the entire app.

```typescript
import { Toaster } from "@/components/ui/sonner"

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  )
}
```

### Step 3: Enhance Upload Form with Toasts
**File:** `components/csv-importer/upload-form.tsx`

Add toast notifications for different states:

```typescript
import { toast } from "sonner"

// On upload start
toast.info("Uploading CSV...", { description: fileName })

// On upload success
toast.success("File uploaded!", {
  description: "Processing in background..."
})

// On upload error
toast.error("Upload failed", {
  description: error.message
})
```

### Step 4: Create Import Results API
**New File:** `app/api/import-results/route.ts`

This endpoint will check Inngest for completed function runs and return results.

**Alternative (simpler):** Store import results in memory/localStorage temporarily.

**Challenge:**
- Inngest functions return values but they're not easily accessible from the API
- We need a way to communicate results back to the UI

**Solutions:**
1. **Simple:** Poll the products table, compare counts before/after
2. **Better:** Send a completion event that the UI can listen for
3. **Best:** Add an ImportJob tracking table (but that's plan B)

For this plan, we'll use **Solution 1** (simple polling).

### Step 5: Add Results Display Component
**New File:** `components/csv-importer/import-results.tsx`

Shows a summary card after import completes:

```typescript
<Card>
  <CardHeader>
    <CardTitle>Import Results</CardTitle>
  </CardHeader>
  <CardContent>
    <div className="space-y-2">
      <div className="flex justify-between">
        <span>Total Rows:</span>
        <Badge variant="secondary">{totalRows}</Badge>
      </div>
      <div className="flex justify-between">
        <span>Successful:</span>
        <Badge variant="default">{successCount}</Badge>
      </div>
      <div className="flex justify-between">
        <span>Failed:</span>
        <Badge variant="destructive">{errorCount}</Badge>
      </div>
    </div>

    {errors.length > 0 && (
      <div className="mt-4">
        <h4 className="font-semibold mb-2">Errors:</h4>
        <ul className="text-sm space-y-1">
          {errors.map((err, i) => (
            <li key={i} className="text-red-600">
              Row {err.rowNumber}: {err.message}
            </li>
          ))}
        </ul>
      </div>
    )}
  </CardContent>
</Card>
```

### Step 6: Improve Duplicate SKU Handling
**File:** `lib/inngest/functions.ts`

Enhance the error handling in `import-product` function:

```typescript
catch (error: unknown) {
  const errorMessage = error instanceof Error ? error.message : "Unknown error";

  // Detect Prisma unique constraint errors
  const isDuplicateSKU = errorMessage.includes("Unique constraint failed")
    && errorMessage.includes("Product_sku_key");

  if (isDuplicateSKU) {
    console.warn(`Row ${rowNumber}: SKU ${product.sku} already exists, skipping...`);
    return {
      status: "skipped",
      rowNumber,
      errors: `Duplicate SKU: ${product.sku}`,
    };
  }

  console.error(`Row ${rowNumber} save failed: ${errorMessage}`);
  return {
    status: "error",
    rowNumber,
    errors: errorMessage,
  };
}
```

### Step 7: Add Polling for Import Completion
**File:** `components/csv-importer/upload-form.tsx`

After upload, poll the products API to detect when new products appear:

```typescript
const [importResults, setImportResults] = useState(null)

const pollForResults = async (expectedCount: number) => {
  const startCount = currentProductCount
  let attempts = 0
  const maxAttempts = 10

  const interval = setInterval(async () => {
    attempts++
    const response = await fetch('/api/products')
    const products = await response.json()

    const newCount = products.length - startCount

    if (newCount === expectedCount || attempts >= maxAttempts) {
      clearInterval(interval)

      setImportResults({
        totalRows: expectedCount,
        successCount: newCount,
        errorCount: expectedCount - newCount,
      })

      if (newCount === expectedCount) {
        toast.success("Import complete!", {
          description: `${newCount} products imported`
        })
      } else {
        toast.warning("Import completed with errors", {
          description: `${newCount}/${expectedCount} products imported`
        })
      }
    }
  }, 1000) // Poll every second
}
```

### Step 8: Update Upload Flow
**Complete flow with toasts:**

1. User selects file → Show file name
2. User clicks upload → `toast.info("Uploading...")`
3. Upload succeeds → `toast.success("Processing...")` + start polling
4. Polling detects completion → Show results + final toast
5. Display ImportResults component with success/error breakdown

## Optional Enhancements

### A. Add Inngest Event Listener
Instead of polling, listen for a custom event:

```typescript
// In functions.ts, after all imports complete
await inngest.send({
  name: "import.completed",
  data: { totalRows, successCount, errorCount, errors }
})
```

Then create an API endpoint that subscribes to these events.

### B. Add "Skip Duplicates" Option
Add a checkbox in the upload form:

```typescript
<Checkbox
  checked={skipDuplicates}
  onChange={setSkipDuplicates}
/>
<label>Skip duplicate SKUs</label>
```

Pass this option through the upload and handle in Inngest.

### C. Retry Failed Rows
Add a "Retry Failed" button that re-sends only the failed rows.

## Files to Modify/Create

### New Files
- `components/csv-importer/import-results.tsx`
- `components/ui/sonner.tsx` (added by shadcn)

### Modified Files
- `app/layout.tsx` (add Toaster)
- `components/csv-importer/upload-form.tsx` (add toasts + polling)
- `lib/inngest/functions.ts` (better error handling)
- `app/page.tsx` (add ImportResults component)

## Testing Plan

1. **Test successful import:**
   - Upload valid CSV
   - Should see: Upload toast → Processing toast → Success toast
   - Results should show all rows succeeded

2. **Test duplicate SKUs:**
   - Upload same CSV twice
   - Should see: Some rows succeed, some show "Duplicate SKU"
   - Toast should warn about errors
   - Results should show specific errors

3. **Test validation errors:**
   - Create CSV with negative price
   - Should see: Validation error in results
   - Row should be marked as failed

4. **Test mixed errors:**
   - CSV with valid, duplicate, and invalid rows
   - Should see: Partial success
   - Results should categorize each type of error

## Expected User Experience

### Before (Current)
- User uploads CSV
- Sees "Processing..." message
- Waits... no feedback
- Refreshes table manually
- If errors occurred, has no idea which rows failed

### After (With Toasts)
- User uploads CSV
- Sees toast: "Uploading CSV..."
- Sees toast: "File uploaded! Processing in background..."
- Sees toast: "Import complete! 5 products imported" (or warning if errors)
- Results card appears showing:
  - Total: 5 rows
  - Success: 4 products
  - Failed: 1 product
  - Error details: "Row 3: Duplicate SKU: KEY-003"
- Products table auto-refreshes
- User knows exactly what happened

## Learning Outcomes

By implementing this, you'll learn:

1. **Toast notifications** - Standard UX pattern for ephemeral feedback
2. **Polling patterns** - How to detect async completion
3. **Error categorization** - Different types of errors (validation, constraint, etc.)
4. **User feedback design** - Progressive disclosure of status
5. **Graceful degradation** - Handling partial failures elegantly

## Next Level (Plan B or D)
If you want more robust tracking, see the "Database-Backed Job Tracking" pattern in the original suggestions. That would involve:
- Creating ImportJob and ImportResult tables
- Storing all errors permanently
- Ability to view historical imports
- Retry mechanisms
