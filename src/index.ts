#!/usr/bin/env node

import { SprintReviewApp } from './app.js';
import { TerminalUI } from './utils/terminal-ui.js';

async function main(): Promise<void> {
  try {
    const app = new SprintReviewApp();
    await app.run();
  } catch (error) {
    TerminalUI.error(`Fatal error: ${(error as Error).message}`);
    console.error('Stack trace:', (error as Error).stack);
    process.exit(1);
  }
}

// Run main function when this file is executed directly
main().catch((error: Error) => {
  console.error('Unhandled error in main:', error);
  process.exit(1);
});