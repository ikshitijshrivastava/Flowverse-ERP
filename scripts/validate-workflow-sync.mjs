#!/usr/bin/env node
/**
 * FlowVerse Workflow Auto-Sync Validator (v4 Hardened)
 * Validates staged .github/workflows/*.yml|*.yaml files from an uploaded ZIP
 * BEFORE applying them to the repository:
 *   1. Rejects tabs, missing top-level keys, and deprecated Node 20 actions (@v4)
 *   2. Validates YAML block-scalar indentation (catches broken column-0 lines inside `run: |`)
 *   3. Runs `bash -n` syntax validation on every extracted `run: |` script block
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const REQUIRED_FLOWVERSE_MARKERS = [
  'assemble-and-publish:',
  'backup_extract',
  'validate-workflow-sync.mjs',
  'verify-flowverse.mjs',
  'deploy-firestore-rules.mjs',
  'scripts/assemble.mjs',
  'live-site'
];

const VALID_YAML_KEY_RE =
  /^(?:-\s+)?[A-Za-z_][A-Za-z0-9_-]*\s*:/;

export function extractAndValidateRunBlocks(fileName, content) {
  const errors = [];
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  let blockIndex = 0;

  while (i < lines.length) {
    const m = lines[i].match(/^(\s*)run:\s*\|[+-]?\s*$/);
    if (!m) {
      i += 1;
      continue;
    }

    blockIndex += 1;
    const keyIndent = m[1].length;
    const startLine = i + 2;
    const blockLines = [];
    let contentIndent = null;
    i += 1;

    while (i < lines.length) {
      const line = lines[i];
      if (line.trim() === '') {
        blockLines.push('');
        i += 1;
        continue;
      }
      const indent = line.length - line.trimStart().length;
      if (indent <= keyIndent) {
        // Leaving block scalar: the next line MUST be a valid YAML mapping/sequence key, never stray shell text!
        const trimmed = line.trimStart();
        if (!trimmed.startsWith('#') && !VALID_YAML_KEY_RE.test(trimmed)) {
          errors.push(
            `${fileName}#L${i + 1}: broken YAML block indentation (line has indent ${indent} <= ${keyIndent} and is not a valid YAML key): ${trimmed.slice(0, 60)}`
          );
        }
        break;
      }
      if (contentIndent === null) contentIndent = indent;
      if (indent < contentIndent) {
        errors.push(
          `${fileName}#L${i + 1}: inconsistent indentation inside run block #${blockIndex} (expected >= ${contentIndent}, got ${indent}).`
        );
      }
      blockLines.push(line.slice(Math.min(contentIndent, indent)));
      i += 1;
    }

    if (blockLines.join('').trim().length === 0) {
      errors.push(`${fileName}#L${startLine}: empty run: | block #${blockIndex}.`);
      continue;
    }

    // Validate shell syntax using `bash -n` when bash is available
    const scriptBody = blockLines.join('\n') + '\n';
    const check = spawnSync('bash', ['-n'], { input: scriptBody, encoding: 'utf-8' });
    if (!check.error && check.status !== 0) {
      const errDetail = (check.stderr || '').trim().split('\n')[0] || 'syntax error';
      errors.push(
        `${fileName} (run block #${blockIndex} starting L${startLine}): bash -n failed — ${errDetail}`
      );
    }
  }

  return errors;
}

export function validateWorkflowYamlContent(fileName, content) {
  const errors = [];
  if (typeof content !== 'string' || content.trim().length < 150) {
    errors.push(`${fileName}: workflow content is empty or unexpectedly short.`);
    return { ok: false, errors };
  }
  if (content.includes('\t')) {
    errors.push(`${fileName}: contains tab characters (YAML requires spaces).`);
  }
  if (!/^name:\s+\S+/m.test(content)) {
    errors.push(`${fileName}: missing top-level "name:" key.`);
  }
  if (!/^on:\s*$/m.test(content) && !/^on:\s+\S+/m.test(content)) {
    errors.push(`${fileName}: missing top-level "on:" trigger key.`);
  }
  if (!/^jobs:\s*$/m.test(content)) {
    errors.push(`${fileName}: missing top-level "jobs:" key.`);
  }

  errors.push(...extractAndValidateRunBlocks(fileName, content));

  if (fileName === 'assemble-flowverse.yml') {
    for (const marker of REQUIRED_FLOWVERSE_MARKERS) {
      if (!content.includes(marker)) {
        errors.push(`${fileName}: missing required FlowVerse pipeline marker "${marker}".`);
      }
    }
    if (content.includes('actions/checkout@v4') || content.includes('actions/setup-node@v4')) {
      errors.push(`${fileName}: uses deprecated Node 20 action version (@v4); must use @v6.`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function compareAndStageWorkflowUpdates(options) {
  const stageDir = resolve(options.stageDir);
  const targetDir = resolve(options.targetDir);
  const apply = Boolean(options.apply);

  const changedFiles = [];
  const unchangedFiles = [];
  const errors = [];

  if (!existsSync(stageDir)) {
    return { ok: true, changedFiles, unchangedFiles, errors };
  }

  const candidates = readdirSync(stageDir)
    .filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))
    .sort();

  const validatedPairs = [];
  for (const fileName of candidates) {
    const srcPath = join(stageDir, fileName);
    const dstPath = join(targetDir, fileName);
    const nextContent = readFileSync(srcPath, 'utf-8');
    const check = validateWorkflowYamlContent(fileName, nextContent);
    if (!check.ok) {
      errors.push(...check.errors);
      continue;
    }
    const prevContent = existsSync(dstPath) ? readFileSync(dstPath, 'utf-8') : null;
    if (prevContent !== nextContent) {
      changedFiles.push(fileName);
      validatedPairs.push({ srcPath, dstPath, fileName });
    } else {
      unchangedFiles.push(fileName);
    }
  }

  if (errors.length > 0) {
    return { ok: false, changedFiles: [], unchangedFiles, errors };
  }

  if (apply && validatedPairs.length > 0) {
    mkdirSync(targetDir, { recursive: true });
    for (const pair of validatedPairs) {
      copyFileSync(pair.srcPath, pair.dstPath);
    }
  }

  return { ok: true, changedFiles, unchangedFiles, errors: [] };
}

function runCli() {
  const args = process.argv.slice(2);
  let stageDir = '';
  let targetDir = '.github/workflows';
  let apply = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--stage-dir' && args[i + 1]) {
      stageDir = args[++i];
    } else if (args[i] === '--target-dir' && args[i + 1]) {
      targetDir = args[++i];
    } else if (args[i] === '--apply') {
      apply = true;
    }
  }

  if (!stageDir) {
    console.error('Usage: node scripts/validate-workflow-sync.mjs --stage-dir <dir> [--target-dir .github/workflows] [--apply]');
    process.exit(1);
  }

  const result = compareAndStageWorkflowUpdates({ stageDir, targetDir, apply });
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (!result.ok) {
    for (const err of result.errors) {
      console.error(`::error::Workflow auto-sync validation failed: ${err}`);
    }
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runCli();
}
