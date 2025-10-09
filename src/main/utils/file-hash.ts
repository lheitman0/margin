import * as crypto from 'crypto';
import * as fs from 'fs';

/**
 * Compute SHA-256 hash of a file
 * Used for duplicate detection
 */
export function hashFile(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (error) => reject(error));
  });
}

/**
 * Validate that a file exists and is readable
 */
export function validateFile(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const stats = fs.statSync(filePath);
  if (!stats.isFile()) {
    throw new Error(`Not a file: ${filePath}`);
  }

  // Check file size (OpenAI limit is 512MB)
  const maxSize = 512 * 1024 * 1024; // 512MB
  if (stats.size > maxSize) {
    throw new Error(
      `File too large: ${filePath} (${(stats.size / 1024 / 1024).toFixed(2)}MB). Maximum size is 512MB.`
    );
  }
}

/**
 * Get file type from extension
 */
export function getFileType(filePath: string): 'pdf' | 'epub' | 'txt' | null {
  const ext = filePath.toLowerCase().split('.').pop();
  
  switch (ext) {
    case 'pdf':
      return 'pdf';
    case 'epub':
      return 'epub';
    case 'txt':
      return 'txt';
    default:
      return null;
  }
}

