import * as fs from 'fs';
import * as path from 'path';

export interface BrokenLink {
  sourceFile: string;
  lineNumber: number;
  rawLink: string;
  reason: string;
}

const REPO_ROOT = path.resolve(__dirname, '..');
const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage']);

function collectMarkdownFiles(dir: string, files: string[] = []): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectMarkdownFiles(fullPath, files);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(fullPath);
    }
  }
  return files;
}

function extractHeadings(content: string): Set<string> {
  const slugs = new Set<string>();
  const lines = content.split('\n');
  for (const line of lines) {
    const match = line.match(/^#+\s+(.+)$/);
    if (match) {
      const heading = match[1].trim();
      const slug = heading
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_]+/g, '-');
      slugs.add(slug);
    }
  }
  return slugs;
}

export function validateMarkdownLinks(): BrokenLink[] {
  const mdFiles = collectMarkdownFiles(REPO_ROOT);
  const brokenLinks: BrokenLink[] = [];
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;

  for (const filePath of mdFiles) {
    const relSource = path.relative(REPO_ROOT, filePath);
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');

    let inCodeBlock = false;
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        return;
      }
      if (inCodeBlock) {
        return;
      }

      // Strip inline code spans to prevent matching link examples inside backticks
      const sanitizedLine = line.replace(/`[^`]*`/g, '');

      let match: RegExpExecArray | null;
      while ((match = linkRegex.exec(sanitizedLine)) !== null) {
        const rawLink = match[2].trim();
        if (
          rawLink.startsWith('http://') ||
          rawLink.startsWith('https://') ||
          rawLink.startsWith('mailto:') ||
          rawLink.startsWith('#')
        ) {
          continue;
        }

        if (rawLink.startsWith('file:///')) {
          brokenLinks.push({
            sourceFile: relSource,
            lineNumber: index + 1,
            rawLink,
            reason: 'Absolute file:// link forbidden. Use relative Markdown path.',
          });
          continue;
        }

        const [pathPart, anchor] = rawLink.split('#');
        if (!pathPart) {
          continue;
        }

        const resolvedPath = path.normalize(path.join(path.dirname(filePath), pathPart));
        if (!fs.existsSync(resolvedPath)) {
          brokenLinks.push({
            sourceFile: relSource,
            lineNumber: index + 1,
            rawLink,
            reason: `Target file does not exist: ${path.relative(REPO_ROOT, resolvedPath)}`,
          });
        } else if (anchor && resolvedPath.endsWith('.md')) {
          const targetContent = fs.readFileSync(resolvedPath, 'utf-8');
          const slugs = extractHeadings(targetContent);
          const normalizedAnchor = anchor.toLowerCase();
          if (!slugs.has(normalizedAnchor)) {
            if (
              !targetContent.includes(`name="${anchor}"`) &&
              !targetContent.includes(`id="${anchor}"`)
            ) {
              brokenLinks.push({
                sourceFile: relSource,
                lineNumber: index + 1,
                rawLink,
                reason: `Anchor '#${anchor}' not found in ${path.relative(REPO_ROOT, resolvedPath)}`,
              });
            }
          }
        }
      }
    });
  }

  return brokenLinks;
}

if (require.main === module) {
  const broken = validateMarkdownLinks();
  if (broken.length > 0) {
    console.error(`❌ Found ${broken.length} broken markdown link(s):`);
    for (const b of broken) {
      console.error(`  ${b.sourceFile}:${b.lineNumber} -> ${b.rawLink} (${b.reason})`);
    }
    process.exit(1);
  } else {
    console.log('✅ All markdown links validated successfully.');
    process.exit(0);
  }
}
