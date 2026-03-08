import fs from 'fs/promises';
import path from 'path';
import chalk from 'chalk';

export class StorageEngine {
  private cache: Map<string, any[]> = new Map();
  private writeQueue: Map<string, Promise<void>> = new Map();

  constructor(private config: { path: string; inMemory?: boolean }) {
    if (!config.inMemory) {
      this.initializeStorage();
    }
  }

  private async initializeStorage(): Promise<void> {
    try {
      await fs.mkdir(this.config.path, { recursive: true });
      console.log(chalk.hex('#6366f1')(`📁 Storage initialized at ${this.config.path}`));
    } catch (error) {
      console.error(chalk.hex('#ef4444')(`Failed to initialize storage: ${error}`));
    }
  }

  private getCollectionPath(collection: string): string {
    return path.join(this.config.path, `${collection}.json`);
  }

  async readCollection(collection: string): Promise<any[]> {
    if (this.config.inMemory) {
      return this.cache.get(collection) || [];
    }

    try {
      const data = await fs.readFile(this.getCollectionPath(collection), 'utf-8');
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  async insert(collection: string, document: any): Promise<void> {
    if (this.config.inMemory) {
      const docs = this.cache.get(collection) || [];
      docs.push(document);
      this.cache.set(collection, docs);
      return;
    }

    const documents = await this.readCollection(collection);
    documents.push(document);
    await this.writeCollection(collection, documents);
  }

  async update(collection: string, id: string, document: any): Promise<void> {
    if (this.config.inMemory) {
      const docs = this.cache.get(collection) || [];
      const index = docs.findIndex(d => d.id === id);
      if (index !== -1) {
        docs[index] = document;
        this.cache.set(collection, docs);
      }
      return;
    }

    const documents = await this.readCollection(collection);
    const index = documents.findIndex(d => d.id === id);
    if (index !== -1) {
      documents[index] = document;
      await this.writeCollection(collection, documents);
    }
  }

  async delete(collection: string, id: string): Promise<void> {
    if (this.config.inMemory) {
      const docs = this.cache.get(collection) || [];
      this.cache.set(collection, docs.filter(d => d.id !== id));
      return;
    }

    const documents = await this.readCollection(collection);
    const filtered = documents.filter(d => d.id !== id);
    await this.writeCollection(collection, filtered);
  }

  private async writeCollection(collection: string, documents: any[]): Promise<void> {
    const filePath = this.getCollectionPath(collection);
    
    // Queue writes to prevent race conditions
    if (!this.writeQueue.has(filePath)) {
      const writePromise = fs.writeFile(
        filePath,
        JSON.stringify(documents, null, 2)
      ).finally(() => {
        this.writeQueue.delete(filePath);
      });
      
      this.writeQueue.set(filePath, writePromise);
    }
    
    await this.writeQueue.get(filePath);
  }

  async backup(destination: string): Promise<void> {
    if (this.config.inMemory) {
      const backup = Object.fromEntries(this.cache);
      await fs.writeFile(destination, JSON.stringify(backup, null, 2));
    } else {
      await fs.cp(this.config.path, destination, { recursive: true });
    }
  }

  async restore(source: string): Promise<void> {
    if (this.config.inMemory) {
      const data = JSON.parse(await fs.readFile(source, 'utf-8'));
      this.cache = new Map(Object.entries(data));
    } else {
      await fs.rm(this.config.path, { recursive: true, force: true });
      await fs.cp(source, this.config.path, { recursive: true });
    }
  }
}