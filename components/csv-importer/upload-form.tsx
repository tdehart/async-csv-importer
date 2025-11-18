"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type UploadStatus = "idle" | "uploading" | "processing" | "complete" | "error";

export function UploadForm() {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [fileName, setFileName] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      setStatus("idle");
    }
  };

  const handleUpload = async () => {
    const fileInput = fileInputRef.current;
    const file = fileInput?.files?.[0];

    if (!file) {
      setMessage("Please select a file");
      setStatus("error");
      return;
    }

    try {
      setStatus("uploading");
      setMessage("Uploading file...");

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const data = await response.json();

      setStatus("processing");
      setMessage(data.message);

      // Simulate completion after a short delay (in real app, you'd poll or use websockets)
      setTimeout(() => {
        setStatus("complete");
        setMessage("Import complete! Check the products table below.");
      }, 3000);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Upload failed");
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case "idle":
        return <Badge variant="secondary">Ready</Badge>;
      case "uploading":
        return <Badge variant="default">Uploading...</Badge>;
      case "processing":
        return <Badge variant="default">Processing...</Badge>;
      case "complete":
        return <Badge variant="default" className="bg-green-500">Complete</Badge>;
      case "error":
        return <Badge variant="destructive">Error</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>CSV Product Importer</CardTitle>
        <CardDescription>
          Upload a CSV file with columns: Name, Price, SKU
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <Input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            disabled={status === "uploading" || status === "processing"}
          />
          <Button
            onClick={handleUpload}
            disabled={!fileName || status === "uploading" || status === "processing"}
          >
            Upload
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {fileName && `Selected: ${fileName}`}
          </div>
          {getStatusBadge()}
        </div>

        {message && (
          <div
            className={`text-sm ${
              status === "error" ? "text-red-500" : "text-muted-foreground"
            }`}
          >
            {message}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
