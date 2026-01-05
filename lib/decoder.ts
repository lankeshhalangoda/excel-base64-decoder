import * as XLSX from "xlsx"

interface ProcessedResult {
  originalUrl: string
  decodedValue: string
  error?: string
}

/**
 * Decodes base64-encoded parameters from a URL
 * Extracts the emoSignature parameter and decodes it
 */
export function decodeUrlParameters(url: string): ProcessedResult {
  try {
    // Parse the URL to extract query parameters
    const urlObj = new URL(url)
    const emoSignature = urlObj.searchParams.get("emoSignature")

    if (!emoSignature) {
      return {
        originalUrl: url,
        decodedValue: "",
        error: "No emoSignature parameter found in URL",
      }
    }

    let base64String = decodeURIComponent(emoSignature)

    // Convert URL-safe base64 to standard base64
    // Replace - with + and _ with /
    base64String = base64String.replace(/-/g, "+").replace(/_/g, "/")

    // Add padding if necessary
    while (base64String.length % 4 !== 0) {
      base64String += "="
    }

    // Decode base64
    const decodedValue = atob(base64String)

    return {
      originalUrl: url,
      decodedValue,
    }
  } catch (error) {
    return {
      originalUrl: url,
      decodedValue: "",
      error: error instanceof Error ? error.message : "Failed to decode URL",
    }
  }
}

/**
 * Processes an Excel file and decodes all URLs found
 * Supports both .xlsx and .xls formats
 */
export async function processExcelFile(file: File): Promise<ProcessedResult[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = e.target?.result
        const workbook = XLSX.read(data, { type: "binary" })

        // Get the first sheet
        const firstSheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[firstSheetName]

        // Convert to JSON
        const jsonData = XLSX.utils.sheet_to_json<{ [key: string]: any }>(worksheet, {
          header: 1,
          defval: "",
        })

        const results: ProcessedResult[] = []

        // Process each row (skip header if exists)
        for (let i = 0; i < jsonData.length; i++) {
          const row = jsonData[i] as any[]

          // Try to find a URL in the row (check all columns)
          for (const cell of row) {
            const cellValue = String(cell).trim()

            // Check if cell contains a URL with emoSignature
            if (cellValue.includes("http") && cellValue.includes("emoSignature=")) {
              const decoded = decodeUrlParameters(cellValue)
              results.push(decoded)
              break // Only process first URL found in row
            }
          }
        }

        if (results.length === 0) {
          reject(new Error("No URLs with emoSignature parameter found in the Excel file"))
        } else {
          resolve(results)
        }
      } catch (error) {
        reject(new Error("Failed to parse Excel file. Please ensure it is a valid Excel file."))
      }
    }

    reader.onerror = () => {
      reject(new Error("Failed to read file"))
    }

    reader.readAsBinaryString(file)
  })
}

/**
 * Exports processed results to an Excel file
 */
export function exportToExcel(results: ProcessedResult[]) {
  const exportData = results.map((result) => {
    const row: { [key: string]: string } = {
      "Original URL": result.originalUrl,
    }

    // If decoded value exists and contains delimiters, split it into columns
    if (result.decodedValue && !result.error) {
      // Split by __ to get key~~value pairs
      const pairs = result.decodedValue.split("__")

      pairs.forEach((pair) => {
        // Split each pair by ~~ to get key and value
        const delimiterIndex = pair.indexOf("~~")
        if (delimiterIndex !== -1) {
          const key = pair.substring(0, delimiterIndex).trim()
          const value = pair.substring(delimiterIndex + 2).trim()
          if (key && value) {
            row[key] = value
          }
        }
      })
    } else if (result.error) {
      row["Error"] = result.error
    }

    return row
  })

  // Create workbook and worksheet
  const worksheet = XLSX.utils.json_to_sheet(exportData)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Decoded URLs")

  // Auto-size columns
  const maxWidth = 50
  const columnWidths = Object.keys(exportData[0] || {}).map((key) => ({
    wch: Math.min(Math.max(key.length, ...exportData.map((row) => String(row[key] || "").length)), maxWidth),
  }))
  worksheet["!cols"] = columnWidths

  const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" })
  const blob = new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })

  // Create download link and trigger download
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  const timestamp = new Date().toISOString().split("T")[0]
  link.download = `decoded-urls-${timestamp}.xlsx`
  document.body.appendChild(link)
  link.click()

  // Cleanup
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
