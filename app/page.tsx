"use client"

import type React from "react"

import { useState, useCallback } from "react"
import { Upload, FileSpreadsheet, LinkIcon, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { decodeUrlParameters, processExcelFile, exportToExcel } from "@/lib/decoder"

interface ProcessedResult {
  originalUrl: string
  decodedValue: string
  error?: string
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null)
  const [singleUrl, setSingleUrl] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [results, setResults] = useState<ProcessedResult[]>([])
  const [error, setError] = useState<string | null>(null)

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      if (!selectedFile.name.endsWith(".xlsx") && !selectedFile.name.endsWith(".xls")) {
        setError("Please select a valid Excel file (.xlsx or .xls)")
        return
      }
      setFile(selectedFile)
      setError(null)
      setSingleUrl("")
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && (droppedFile.name.endsWith(".xlsx") || droppedFile.name.endsWith(".xls"))) {
      setFile(droppedFile)
      setError(null)
      setSingleUrl("")
    } else {
      setError("Please drop a valid Excel file (.xlsx or .xls)")
    }
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }, [])

  const processUrls = async () => {
    setIsProcessing(true)
    setError(null)
    setResults([])

    try {
      if (file) {
        const processedResults = await processExcelFile(file)
        setResults(processedResults)
      } else if (singleUrl.trim()) {
        const decoded = decodeUrlParameters(singleUrl.trim())
        setResults([decoded])
      } else {
        setError("Please provide either an Excel file or a single URL")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred while processing")
    } finally {
      setIsProcessing(false)
    }
  }

  const handleExport = () => {
    if (results.length > 0) {
      exportToExcel(results)
    }
  }

  return (
    <main className="min-h-screen bg-background py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-foreground">Bulk EmoSignature URL Decoder</h1>
          <p className="text-muted-foreground text-lg">
            Decode base64-encoded emoSignature parameters from Excel files or single URLs
          </p>
        </div>

        {/* Upload Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Step 1: Upload Excel File
            </CardTitle>
            <CardDescription>Upload an Excel file containing URLs with encoded emoSignature parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="border-2 border-dashed border-border rounded-lg p-8 text-center space-y-4 hover:border-accent transition-colors cursor-pointer"
            >
              <Upload className="h-12 w-12 mx-auto text-muted-foreground" />
              <div className="space-y-2">
                <Label htmlFor="file-upload" className="cursor-pointer block text-center">
                  <span className="text-primary font-medium hover:underline">Upload file</span> or drag & drop
                </Label>
                <Input
                  id="file-upload"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <p className="text-sm text-muted-foreground">Excel files (.xlsx, .xls) - up to 5000 rows supported</p>
              </div>
              {file && (
                <div className="flex items-center justify-center gap-2 text-sm font-medium text-foreground">
                  <FileSpreadsheet className="h-4 w-4" />
                  {file.name}
                </div>
              )}
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="single-url" className="flex items-center gap-2">
                <LinkIcon className="h-4 w-4" />
                Decode a Single URL
              </Label>
              <Input
                id="single-url"
                type="text"
                placeholder="https://emojot.com/sampathbranchv2?emoSignature=..."
                value={singleUrl}
                onChange={(e) => {
                  setSingleUrl(e.target.value)
                  setFile(null)
                }}
                disabled={!!file}
              />
            </div>
          </CardContent>
        </Card>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Process Button */}
        <div className="flex justify-center">
          <Button
            size="lg"
            onClick={processUrls}
            disabled={isProcessing || (!file && !singleUrl.trim())}
            className="min-w-[200px]"
          >
            {isProcessing ? "Processing..." : "Decode URLs"}
          </Button>
        </div>

        {/* Results Section */}
        {results.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Results</CardTitle>
                <CardDescription>
                  Successfully processed {results.length} URL{results.length !== 1 ? "s" : ""}
                </CardDescription>
              </div>
              <Button onClick={handleExport} variant="outline" className="gap-2 bg-transparent">
                <Download className="h-4 w-4" />
                Export to Excel
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-[500px] overflow-y-auto">
                {results.map((result, index) => (
                  <div key={index} className="border border-border rounded-lg p-4 space-y-2 bg-card">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Original URL</Label>
                      <p className="text-sm font-mono break-all">{result.originalUrl}</p>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Decoded Value</Label>
                      {result.error ? (
                        <p className="text-sm text-destructive">{result.error}</p>
                      ) : (
                        <p className="text-sm font-medium">{result.decodedValue}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}
