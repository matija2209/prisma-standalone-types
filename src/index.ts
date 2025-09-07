import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { PrismaTypeConverter } from './converter.js';
import { JSONSchema } from './types.js';

const execAsync = promisify(exec);

export interface GenerateOptions {
  prismaSchema?: string;
  input?: string;
  output?: string;
  includeRelations?: boolean;
}

export async function generateStandaloneTypes(options: GenerateOptions = {}): Promise<void> {
  const {
    prismaSchema = 'prisma/schema.prisma',
    input,
    output = 'types/standalone.ts',
    includeRelations = false
  } = options;

  try {
    let jsonSchemaPath: string;

    if (input) {
      // Use provided JSON schema file
      jsonSchemaPath = path.resolve(input);
      if (!fs.existsSync(jsonSchemaPath)) {
        throw new Error(`JSON schema file not found: ${jsonSchemaPath}`);
      }
    } else {
      // Generate JSON schema from Prisma first
      console.log('🔄 Generating JSON schema from Prisma...');
      
      const prismaSchemaPath = path.resolve(prismaSchema);
      if (!fs.existsSync(prismaSchemaPath)) {
        throw new Error(`Prisma schema file not found: ${prismaSchemaPath}`);
      }

      // Generate Prisma client and JSON schema
      await execAsync('npx prisma generate');
      
      // Look for the generated JSON schema
      const possiblePaths = [
        'types/json-schema.json',
        'schema.json',
        'prisma/json-schema.json'
      ];
      
      jsonSchemaPath = '';
      for (const possiblePath of possiblePaths) {
        const fullPath = path.resolve(possiblePath);
        if (fs.existsSync(fullPath)) {
          jsonSchemaPath = fullPath;
          break;
        }
      }
      
      if (!jsonSchemaPath) {
        throw new Error('Could not find generated JSON schema. Make sure prisma-json-schema-generator is configured in your schema.prisma');
      }
    }

    console.log(`📖 Reading JSON schema: ${jsonSchemaPath}`);
    const schemaContent = fs.readFileSync(jsonSchemaPath, 'utf-8');
    const schema: JSONSchema = JSON.parse(schemaContent);

    // Convert to TypeScript
    console.log('🔄 Converting to TypeScript interfaces...');
    const converter = new PrismaTypeConverter();
    const typescriptCode = converter.convert(schema);

    // Ensure output directory exists
    const outputPath = path.resolve(output);
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Write TypeScript file
    fs.writeFileSync(outputPath, typescriptCode, 'utf-8');
    
    console.log(`✅ Generated standalone types: ${outputPath}`);
  } catch (error) {
    console.error('❌ Error generating types:', error);
    throw error;
  }
}

export { PrismaTypeConverter } from './converter.js';
export * from './types.js';