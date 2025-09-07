#!/usr/bin/env node

import { Command } from 'commander';
import { generateStandaloneTypes } from './index.js';

const program = new Command();

program
  .name('prisma-standalone-types')
  .description('Generate standalone TypeScript interfaces from Prisma schema via JSON Schema')
  .version('1.0.0')
  .option('-s, --schema <path>', 'Prisma schema file path', 'prisma/schema.prisma')
  .option('-i, --input <path>', 'Input JSON schema file path (if already generated)')
  .option('-o, --output <path>', 'Output TypeScript file path', 'types/standalone.ts')
  .option('-r, --relations', 'Include relation types (may cause circular references)', false)
  .action(async (options) => {
    try {
      await generateStandaloneTypes({
        prismaSchema: options.schema,
        input: options.input,
        output: options.output,
        includeRelations: options.relations
      });
    } catch (error) {
      console.error('Failed to generate types:', error);
      process.exit(1);
    }
  });

program.parse();