import { z } from 'zod';
import { randomUUID } from 'crypto';
import chalk from 'chalk';
import { StorageEngine } from '../storage/engine';
import { QueryBuilder } from '../query/builder';
import { IndexManager } from '../index/manager';
import { MiddlewareManager } from '../middleware/manager';

interface CollectionOptions<T extends z.ZodObject<any>> {
  schema: T;
  indexes?: Array<keyof z.infer<T> | Array<keyof z.infer<T>>>;
  timestamps?: boolean;
  references?: Record<string, string>;
}

export class Collection<T extends Record<string, any>> {
  private indexManager: IndexManager<T>;
  private middleware: MiddlewareManager<T>;
  private queryBuilder: QueryBuilder<T>;

  constructor(
    private name: string,
    private options: CollectionOptions<z.ZodObject<any>>,
    private storage: StorageEngine
  ) {
    this.indexManager = new IndexManager(name, options.indexes || []);
    this.middleware = new MiddlewareManager();
    this.queryBuilder = new QueryBuilder(this.indexManager);
    
    this.initializeIndexes();
  }

  private async initializeIndexes(): Promise<void> {
    const documents = await this.storage.readCollection(this.name);
    for (const doc of documents) {
      await this.indexManager.indexDocument(doc);
    }
  }

  async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
    // Run before hooks
    let processedData = await this.middleware.runBefore('create', data);

    // Generate metadata
    const id = randomUUID();
    const timestamp = new Date();
    
    const document = {
      id,
      ...processedData,
      ...(this.options.timestamps && {
        createdAt: timestamp,
        updatedAt: timestamp
      })
    } as T;

    // Validate against schema
    const validated = this.options.schema.parse(document);

    // Store document
    await this.storage.insert(this.name, validated);

    // Update indexes
    await this.indexManager.indexDocument(validated);

    // Run after hooks
    await this.middleware.runAfter('create', validated);

    console.log(chalk.hex('#10b981')(`✓ Document created in '${this.name}'`));
    return validated;
  }

  async find(query: Query<T>): Promise<T[]> {
    const startTime = Date.now();
    
    // Use indexes for efficient querying
    const documents = await this.queryBuilder.execute(
      query,
      () => this.storage.readCollection(this.name)
    );

    // Apply in-memory filtering for complex queries
    const filtered = this.applyFilters(documents, query.where || {});
    
    // Apply sorting
    const sorted = this.applySorting(filtered, query.sort);
    
    // Apply pagination
    const paginated = this.applyPagination(sorted, query.limit, query.skip);

    const duration = Date.now() - startTime;
    console.log(chalk.hex('#6366f1')(`📊 Query executed in ${duration}ms`));

    return paginated;
  }

  async findOne(
    filter: Filter<T>,
    options?: { populate?: string[] }
  ): Promise<T | null> {
    const results = await this.find({ where: filter, limit: 1 });
    const result = results[0] || null;

    if (result && options?.populate) {
      return this.populateReferences(result, options.populate);
    }

    return result;
  }

  async update(
    filter: Filter<T>,
    updates: UpdateOperation<T>
  ): Promise<T[]> {
    const documents = await this.find({ where: filter });
    
    const updated = await Promise.all(
      documents.map(async (doc) => {
        const beforeHook = await this.middleware.runBefore('update', doc);
        const updatedDoc = this.applyUpdates(beforeHook, updates);
        
        if (this.options.timestamps) {
          updatedDoc.updatedAt = new Date();
        }

        const validated = this.options.schema.parse(updatedDoc);
        await this.storage.update(this.name, doc.id, validated);
        await this.indexManager.updateIndex(doc, validated);
        
        await this.middleware.runAfter('update', validated);
        
        return validated;
      })
    );

    console.log(chalk.hex('#f59e0b')(`✎ Updated ${updated.length} documents`));
    return updated;
  }

  async delete(filter: Filter<T>): Promise<number> {
    const documents = await this.find({ where: filter });
    
    for (const doc of documents) {
      await this.middleware.runBefore('delete', doc);
      await this.storage.delete(this.name, doc.id);
      await this.indexManager.removeFromIndex(doc);
      await this.middleware.runAfter('delete', doc);
    }

    console.log(chalk.hex('#ef4444')(`🗑 Deleted ${documents.length} documents`));
    return documents.length;
  }

  private async populateReferences(
    document: T,
    paths: string[]
  ): Promise<T> {
    const populated = { ...document };
    
    for (const path of paths) {
      const [field, subField] = path.split('.');
      const reference = this.options.references?.[field];
      
      if (reference && populated[field]) {
        const refCollection = global.db.collection(reference);
        
        if (subField) {
          // Handle nested population
          const array = populated[field];
          if (Array.isArray(array)) {
            populated[field] = await Promise.all(
              array.map(async (item) => ({
                ...item,
                [subField]: await refCollection.findOne({ 
                  id: item[subField] 
                })
              }))
            );
          }
        } else {
          // Simple population
          populated[field] = await refCollection.findOne({ 
            id: populated[field] 
          });
        }
      }
    }
    
    return populated;
  }

  private applyFilters(documents: T[], filter: Filter<T>): T[] {
    return documents.filter(doc => {
      for (const [key, condition] of Object.entries(filter)) {
        if (!this.matchesCondition(doc[key], condition)) {
          return false;
        }
      }
      return true;
    });
  }

  private matchesCondition(value: any, condition: any): boolean {
    if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
      for (const [op, val] of Object.entries(condition)) {
        switch (op) {
          case '$eq': return value === val;
          case '$ne': return value !== val;
          case '$gt': return value > val;
          case '$gte': return value >= val;
          case '$lt': return value < val;
          case '$lte': return value <= val;
          case '$in': return Array.isArray(val) && val.includes(value);
          case '$nin': return Array.isArray(val) && !val.includes(value);
          case '$regex': return new RegExp(val as string).test(value);
          case '$exists': return (val ? value !== undefined : value === undefined);
          default: return false;
        }
      }
    }
    return value === condition;
  }

  private applySorting(
    documents: T[],
    sort?: Partial<Record<keyof T, 1 | -1>>
  ): T[] {
    if (!sort) return documents;

    return [...documents].sort((a, b) => {
      for (const [key, order] of Object.entries(sort)) {
        if (a[key] < b[key]) return -1 * order;
        if (a[key] > b[key]) return 1 * order;
      }
      return 0;
    });
  }

  private applyPagination(
    documents: T[],
    limit?: number,
    skip?: number
  ): T[] {
    let result = documents;
    if (skip) result = result.slice(skip);
    if (limit) result = result.slice(0, limit);
    return result;
  }

  private applyUpdates(
    document: T,
    updates: UpdateOperation<T>
  ): T {
    const updated = { ...document };

    for (const [op, value] of Object.entries(updates)) {
      switch (op) {
        case '$set':
          Object.assign(updated, value);
          break;
        case '$unset':
          Object.keys(value as object).forEach(key => delete updated[key]);
          break;
        case '$inc':
          Object.entries(value as object).forEach(([key, inc]) => {
            updated[key] = (updated[key] || 0) + inc;
          });
          break;
        case '$push':
          Object.entries(value as object).forEach(([key, val]) => {
            if (!Array.isArray(updated[key])) updated[key] = [];
            updated[key].push(val);
          });
          break;
        case '$pull':
          Object.entries(value as object).forEach(([key, val]) => {
            if (Array.isArray(updated[key])) {
              updated[key] = updated[key].filter(item => item !== val);
            }
          });
          break;
      }
    }

    return updated;
  }

  // Hooks
  before(event: 'create' | 'update' | 'delete', handler: Hook<T>) {
    this.middleware.register('before', event, handler);
  }

  after(event: 'create' | 'update' | 'delete', handler: Hook<T>) {
    this.middleware.register('after', event, handler);
  }
}