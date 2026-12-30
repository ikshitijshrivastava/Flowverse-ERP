#!/usr/bin/env node
/**
 * Assembles standalone `dist_pharmadist/` for Cloudflare Pages (`https://pharmadistflow-erp.pages.dev`).
 * Uses the EXACT same FlowVerse-ERP Firebase project (`flowverse-erp`), Auth & shared SSO assets.
 */
import { execSync } from "node:child_process";
execSync("node scripts/assemble-standalone.mjs --app pharmadist", { stdio: "inherit" });
