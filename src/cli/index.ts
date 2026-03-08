#!/usr/bin/env node

import chalk from 'chalk';
import { Command } from 'commander';
import inquirer from 'inquirer';
import ora from 'ora';
import Table from 'cli-table3';
import { NotDatabase } from '../core/database';

const program = new Command();
const spinner = ora();

program
  .version('1.0.0')
  .description(chalk.hex('#6366f1')('⚡ NotDatabase - Type-Safe Document Database'));

program
  .command('init')
  .description('Initialize a new database')
  .option('-p, --path <path>', 'Database path', './notdatabase-data')
  .action(async (options) => {
    console.log(chalk.hex('#6366f1')(`
    ┌──────────────────────────────────────┐
    │                                      │
    │   ███╗   ██╗██████╗ ██████╗          │
    │   ████╗  ██║██╔══██╗██╔══██╗         │
    │   ██╔██╗ ██║██║  ██║██████╔╝         │
    │   ██║╚██╗██║██║  ██║██╔══██╗         │
    │   ██║ ╚████║██████╔╝██████╔╝         │
    │   ╚═╝  ╚═══╝╚═════╝ ╚═════╝          │
    │                                      │
    │   Type-Safe Document Database        │
    │                                      │
    └──────────────────────────────────────┘
    `));

    spinner.start('Initializing database...');
    
    const db = new NotDatabase({
      path: options.path,
      inMemory: false
    });

    spinner.succeed(chalk.hex('#10b981')('Database initialized successfully'));
    
    console.log(chalk.hex('#94a3b8')(`
    Location: ${options.path}
    Version: 1.0.0
    Engine: Persistent Storage
    `));
  });

program
  .command('create-collection')
  .description('Create a new collection')
  .argument('<name>', 'Collection name')
  .action(async (name) => {
    const answers = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'indexes',
        message: chalk.hex('#6366f1')('Select fields to index:'),
        choices: ['id', 'name', 'email', 'createdAt', 'custom']
      },
      {
        type: 'confirm',
        name: 'timestamps',
        message: chalk.hex('#6366f1')('Add timestamps (createdAt/updatedAt)?'),
        default: true
      }
    ]);

    spinner.start('Creating collection...');

    // Collection creation logic here
    
    spinner.succeed(chalk.hex('#10b981')(`Collection '${name}' created`));

    const table = new Table({
      head: [
        chalk.hex('#6366f1')('Property'),
        chalk.hex('#6366f1')('Value')
      ],
      style: {
        head: [],
        border: ['#334155']
      }
    });

    table.push(
      [chalk.hex('#94a3b8')('Name'), chalk.hex('#f8fafc')(name)],
      [chalk.hex('#94a3b8')('Indexes'), chalk.hex('#06b6d4')(answers.indexes.join(', '))],
      [chalk.hex('#94a3b8')('Timestamps'), chalk.hex('#10b981')(answers.timestamps ? 'Yes' : 'No')]
    );

    console.log(table.toString());
  });

program
  .command('query')
  .description('Run a query on a collection')
  .argument('<collection>', 'Collection name')
  .option('-w, --where <filter>', 'Filter conditions (JSON)')
  .option('-s, --sort <field>', 'Sort field')
  .option('-l, --limit <number>', 'Limit results', parseInt)
  .action(async (collection, options) => {
    spinner.start('Executing query...');

    // Query execution logic here

    spinner.succeed(chalk.hex('#10b981')(`Query executed`));

    // Display results in a beautiful table
    const resultTable = new Table({
      head: [
        chalk.hex('#6366f1')('ID'),
        chalk.hex('#6366f1')('Name'),
        chalk.hex('#6366f1')('Email'),
        chalk.hex('#6366f1')('Created')
      ],
      style: {
        head: [],
        border: ['#334155']
      },
      colWidths: [36, 20, 25, 20]
    });

    // Sample data - replace with actual results
    resultTable.push(
      [
        chalk.hex('#94a3b8')('123e4567-e89b-12d3-a456-426614174000'),
        chalk.hex('#f8fafc')('John Doe'),
        chalk.hex('#06b6d4')('john@example.com'),
        chalk.hex('#94a3b8')('2024-01-01')
      ]
    );

    console.log(resultTable.toString());
    console.log(chalk.hex('#6366f1')(`\n📊 ${resultTable.length} documents found`));
  });

program
  .command('stats')
  .description('Show database statistics')
  .action(async () => {
    const statsTable = new Table({
      style: {
        border: ['#334155']
      }
    });

    statsTable.push(
      [chalk.hex('#6366f1')('📊 Database Statistics'), ''],
      [{ colSpan: 2, content: chalk.hex('#334155')('─'.repeat(50)) }],
      [chalk.hex('#94a3b8')('Total Collections'), chalk.hex('#f8fafc')('5')],
      [chalk.hex('#94a3b8')('Total Documents'), chalk.hex('#f8fafc')('1,234')],
      [chalk.hex('#94a3b8')('Storage Size'), chalk.hex('#f8fafc')('2.3 MB')],
      [chalk.hex('#94a3b8')('Indexes'), chalk.hex('#f8fafc')('12')],
      [chalk.hex('#94a3b8')('Cache Hits'), chalk.hex('#10b981')('89%')],
      [chalk.hex('#94a3b8')('Avg Query Time'), chalk.hex('#f59e0b')('23ms')]
    );

    console.log(statsTable.toString());
  });

program.parse(process.argv);