import EventEmitter from 'events';
import { z } from 'zod';
import chalk from 'chalk';
import { StorageEngine } from '../storage/engine';
import { Collection } from './collection';
import { TransactionManager } from '../transaction/manager';

interface DatabaseConfig {
  path: string;
  inMemory?: boolean;
  prettyPrint?: boolean;
}

export class NotDatabase extends EventEmitter {
  private storage: StorageEngine;
  private collections: Map<string, Collection<any>> = new Map();
  private transactionManager: TransactionManager;

  constructor(private config: DatabaseConfig) {
    super();
    this.storage = new StorageEngine(config);
    this.transactionManager = new TransactionManager(this);
    
    console.log(chalk.hex('#6366f1')(`
    ╔══════════════════════════════════════╗
    ║     NotDatabase Initialized          ║
    ║     Mode: ${config.inMemory ? 'In-Memory' : 'Persistent'}                ║
    ║     Path: ${config.path || 'memory'}                   ║
    ╚══════════════════════════════════════╝
    `));
  }

  collection<T extends z.ZodObject<any>>(
    name: string,
    options: CollectionOptions<T>
  ): Collection<z.infer<T>> {
    if (this.collections.has(name)) {
      return this.collections.get(name)!;
    }

    const collection = new Collection<T>(name, options, this.storage);
    this.collections.set(name, collection);
    
    console.log(chalk.hex('#06b6d4')(`✓ Collection '${name}' created`));
    return collection;
  }

  async transaction<T>(
    callback: (tx: TransactionProxy) => Promise<T>
  ): Promise<T> {
    return this.transactionManager.run(callback);
  }

  async backup(path: string): Promise<void> {
    await this.storage.backup(path);
    console.log(chalk.hex('#10b981')(`✓ Database backed up to ${path}`));
  }

  async restore(path: string): Promise<void> {
    await this.storage.restore(path);
    console.log(chalk.hex('#f59e0b')(`✓ Database restored from ${path}`));
  }
}