const fs = require("fs/promises");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

let pdfParse = null;
try {
  // Optional dependency. If unavailable, PDF extraction will fail gracefully.
  pdfParse = require("pdf-parse");
} catch (_error) {
  pdfParse = null;
}

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const sanitizeText = (value) => {
  return String(value || "")
    .replace(/\r/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const extractTextFromImageWithOcr = async (filePath, _mimeType) => {
  try {
    const { stdout } = await execFileAsync(
      "tesseract",
      [filePath, "stdout", "--oem", "1", "--psm", "6"],
      {
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024
      }
    );

    return {
      text: sanitizeText(stdout),
      extractionMethod: "image-tesseract-ocr"
    };
  } catch (_error) {
    return {
      text: "",
      extractionMethod: "image-ocr-unavailable"
    };
  }
};

const extractTextFromFile = async (file) => {
  if (!file?.path) {
    return { text: "", extractionMethod: "no-file" };
  }

  const extension = path.extname(file.originalname || file.path).toLowerCase();
  const mimeType = file.mimetype || "";

  try {
    if (extension === ".txt" || mimeType === "text/plain") {
      const text = await fs.readFile(file.path, "utf8");
      return { text: sanitizeText(text), extractionMethod: "text-file" };
    }

    if (extension === ".pdf" || mimeType === "application/pdf") {
      if (!pdfParse) {
        return { text: "", extractionMethod: "pdf-parser-missing" };
      }
      const buffer = await fs.readFile(file.path);
      const parsed = await pdfParse(buffer);
      return { text: sanitizeText(parsed.text), extractionMethod: "pdf-text" };
    }

    if (IMAGE_MIME_TYPES.has(mimeType)) {
      return extractTextFromImageWithOcr(file.path, mimeType);
    }

    return { text: "", extractionMethod: "unsupported-file-type" };
  } catch (_error) {
    return { text: "", extractionMethod: "extraction-failed" };
  }
};

module.exports = {
  extractTextFromFile
};
