#!/usr/bin/env node

/**
 * Automora Source File Size Governance Checker
 *
 * Enforces the architectural invariant:
 * No implementation source file may exceed 250 lines of code (LOC).
 * Target optimal range: 50 - 200 lines.
 *
 * Excludes: Markdown (.md), JSON, lockfiles, generated files, vendor code.
 */

const fs = require('fs');
const path = require('path');

const MAX_LINES = 250;
const WARNING_THRESHOLD = 200;

// Extensions subject to the source size limit
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);

// Ignored directories
const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  '.next',
  '.turbo',
  'coverage',
  '.git',
  '.github',
]);

function getAllSourceFiles(dirPath, arrayOfFiles = []) {
  if (!fs.existsSync(dirPath)) {
    return arrayOfFiles;
  }

  const files = fs.readdirSync(dirPath);

  for (const file of files) {
    if (IGNORED_DIRS.has(file)) {
      continue;
    }

    const fullPath = path.join(dirPath, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      getAllSourceFiles(fullPath, arrayOfFiles);
    } else {
      const ext = path.extname(file).toLowerCase();
      if (SOURCE_EXTENSIONS.has(ext)) {
        arrayOfFiles.push(fullPath);
      }
    }
  }

  return arrayOfFiles;
}

function countLines(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  if (!content) {
    return 0;
  }
  return content.split('\n').length;
}

function runCheck() {
  console.log('====================================================');
  console.log(' Automora Source File Size Governance Check (Max 250 LOC)');
  console.log('====================================================\n');

  const rootDir = process.cwd();
  const searchDirs = ['src', 'scripts'].map((d) => path.join(rootDir, d));

  let allFiles = [];
  for (const dir of searchDirs) {
    allFiles = allFiles.concat(getAllSourceFiles(dir));
  }

  if (allFiles.length === 0) {
    console.log('ℹ️  No source files found in src/ or scripts/ yet.');
    console.log('✅ Baseline check passed: 0 violations.\n');
    process.exit(0);
  }

  const violations = [];
  const warnings = [];
  const fileReports = [];

  for (const file of allFiles) {
    const lines = countLines(file);
    const relPath = path.relative(rootDir, file);
    fileReports.push({ path: relPath, lines });

    if (lines > MAX_LINES) {
      violations.push({ path: relPath, lines });
    } else if (lines > WARNING_THRESHOLD) {
      warnings.push({ path: relPath, lines });
    }
  }

  // Sort by line count descending
  fileReports.sort((a, b) => b.lines - a.lines);

  console.log(`Audited ${allFiles.length} source file(s):\n`);
  for (const item of fileReports.slice(0, 10)) {
    const status =
      item.lines > MAX_LINES
        ? '❌ VIOLATION'
        : item.lines > WARNING_THRESHOLD
          ? '⚠️ WARNING'
          : '✅ OK';
    console.log(`  [${status}] ${item.path} - ${item.lines} lines`);
  }

  console.log('\n----------------------------------------------------');

  if (warnings.length > 0) {
    console.log(
      `\n⚠️  WARNING: ${warnings.length} file(s) are between ${WARNING_THRESHOLD} and ${MAX_LINES} lines.`,
    );
    console.log('Consider refactoring before they exceed the 250 LOC threshold.');
  }

  if (violations.length > 0) {
    console.error(`\n❌ ERROR: ${violations.length} file(s) exceed the strict 250 LOC limit:`);
    for (const v of violations) {
      console.error(`  - ${v.path}: ${v.lines} lines (Exceeds by ${v.lines - MAX_LINES})`);
    }
    console.error(
      '\nPlease refactor these files into smaller, cohesive units (single responsibility).',
    );
    process.exit(1);
  }

  console.log(
    `\n✅ Governance Check Passed: All source files conform to <= ${MAX_LINES} LOC limit.\n`,
  );
  process.exit(0);
}

runCheck();
