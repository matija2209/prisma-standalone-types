import { JSONSchema, Property, EnumInfo, InterfaceInfo, PropertyInfo } from './types.js';

export class PrismaTypeConverter {
  private enums = new Set<string>();
  private enumDefinitions: EnumInfo[] = [];

  convert(schema: JSONSchema): string {
    if (!schema.definitions) {
      throw new Error('No definitions found in JSON schema');
    }

    // Extract enums first
    this.extractEnums(schema.definitions);
    
    // Convert models to interfaces
    const interfaces: InterfaceInfo[] = [];
    
    for (const [modelName, definition] of Object.entries(schema.definitions)) {
      if (definition.type === 'object' && definition.properties) {
        const interfaceInfo = this.convertModel(modelName, definition.properties);
        interfaces.push(interfaceInfo);
      }
    }

    // Generate TypeScript output
    return this.generateOutput(this.enumDefinitions, interfaces);
  }

  private extractEnums(definitions: Record<string, any>): void {
    for (const [modelName, definition] of Object.entries(definitions)) {
      if (definition.properties) {
        for (const [propName, property] of Object.entries(definition.properties)) {
          const prop = property as Property;
          if (prop.enum && Array.isArray(prop.enum)) {
            const enumName = this.generateEnumName(modelName, propName);
            if (!this.enums.has(enumName)) {
              this.enums.add(enumName);
              this.enumDefinitions.push({
                name: enumName,
                values: prop.enum
              });
            }
          }
        }
      }
    }
  }

  private generateEnumName(modelName: string, propName: string): string {
    // Convert property names like "storeType" to "StoreType"
    // or "keyType" to "ApiKeyType" based on context
    if (propName === 'storeType') return 'StoreType';
    if (propName === 'keyType') return 'ApiKeyType';
    
    // Fallback: capitalize first letter
    return propName.charAt(0).toUpperCase() + propName.slice(1);
  }

  private convertModel(modelName: string, properties: Record<string, Property>): InterfaceInfo {
    const props: PropertyInfo[] = [];

    for (const [propName, property] of Object.entries(properties)) {
      // Skip relation arrays for now (they create circular references)
      if (this.isRelationArray(property)) {
        continue;
      }

      const propInfo: PropertyInfo = {
        name: propName,
        type: this.convertPropertyType(modelName, propName, property),
        optional: this.isOptional(property) || false
      };
      
      props.push(propInfo);
    }

    return {
      name: modelName,
      properties: props
    };
  }

  private isRelationArray(property: Property): boolean {
    return property.type === 'array' && 
           property.items !== undefined && 
           property.items.$ref !== undefined;
  }

  private convertPropertyType(modelName: string, propName: string, property: Property): string {
    // Handle enums
    if (property.enum) {
      return this.generateEnumName(modelName, propName);
    }

    // Handle references (relations)
    if (property.$ref) {
      return this.extractModelNameFromRef(property.$ref);
    }

    // Handle arrays
    if (property.type === 'array' && property.items) {
      if (property.items.$ref) {
        return `${this.extractModelNameFromRef(property.items.$ref)}[]`;
      }
      if (property.items.type) {
        const itemType = this.convertBasicType(property.items.type);
        return `${itemType}[]`;
      }
    }

    // Handle basic types
    return this.convertBasicType(property.type, property.format);
  }

  private convertBasicType(type: string | string[], format?: string): string {
    // Handle union types like ["string", "null"]
    if (Array.isArray(type)) {
      const types = type.map(t => {
        if (t === 'null') return 'null';
        return this.convertSingleType(t, format);
      });
      return types.join(' | ');
    }

    return this.convertSingleType(type, format);
  }

  private convertSingleType(type: string, format?: string): string {
    // Handle date-time format
    if (format === 'date-time') {
      return 'Date';
    }

    // Handle mixed type (from errors array) - return 'any' for complex mixed types
    if (type === 'object' || type === 'array') {
      return 'any';
    }

    switch (type) {
      case 'string': return 'string';
      case 'integer': return 'number';
      case 'number': return 'number';
      case 'boolean': return 'boolean';
      case 'object': return 'any';
      case 'array': return 'any[]';
      default: return 'any';
    }
  }

  private extractModelNameFromRef(ref: string): string {
    // Extract "Store" from "#/definitions/Store"
    return ref.split('/').pop() || 'unknown';
  }

  private isOptional(property: Property): boolean {
    // Property is optional if it can be null or has a default value
    if (Array.isArray(property.type)) {
      return property.type.includes('null');
    }
    return false;
  }

  private generateOutput(enums: EnumInfo[], interfaces: InterfaceInfo[]): string {
    const lines: string[] = [];
    
    lines.push('// Generated standalone TypeScript interfaces from Prisma schema');
    lines.push('// This file has no dependencies and can be copied to any project');
    lines.push('');

    // Generate enums
    for (const enumInfo of enums) {
      lines.push(`export enum ${enumInfo.name} {`);
      for (const value of enumInfo.values) {
        lines.push(`  ${value} = '${value}',`);
      }
      lines.push('}');
      lines.push('');
    }

    // Generate interfaces
    for (const interfaceInfo of interfaces) {
      lines.push(`export interface ${interfaceInfo.name} {`);
      for (const prop of interfaceInfo.properties) {
        const optional = prop.optional ? '?' : '';
        lines.push(`  ${prop.name}${optional}: ${prop.type};`);
      }
      lines.push('}');
      lines.push('');
    }

    return lines.join('\n');
  }
}