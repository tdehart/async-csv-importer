import { NextRequest, NextResponse } from "next/server";
import { inngest } from "@/lib/inngest/client";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    // Read file content
    const csvContent = await file.text();

    // Send event to Inngest (non-blocking!)
    await inngest.send({
      name: "csv.uploaded",
      data: {
        csvContent,
        fileName: file.name,
      },
    });

    // Immediately return success
    return NextResponse.json({
      message: "File uploaded successfully! Processing in background...",
      fileName: file.name,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload file" },
      { status: 500 }
    );
  }
}
