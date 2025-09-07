export interface JSONSchema {
  $schema?: string;
  definitions?: Record<string, SchemaDefinition>;
  type?: string;
  properties?: Record<string, Property>;
}

export interface SchemaDefinition {
  type: string;
  properties?: Record<string, Property>;
}

export interface Property {
  type: string | string[];
  format?: string;
  enum?: string[];
  default?: any;
  items?: {
    $ref?: string;
    type?: string | string[];
  };
  $ref?: string;
}

export interface EnumInfo {
  name: string;
  values: string[];
}

export interface InterfaceInfo {
  name: string;
  properties: PropertyInfo[];
}

export interface PropertyInfo {
  name: string;
  type: string;
  optional: boolean;
}