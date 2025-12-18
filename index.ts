#!/usr/bin/env node
import { Command } from 'commander';
import inquirer from 'inquirer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { EMRHandler } from './types.js';
import { createEMRHandler } from './emrs/factory.js';

const program = new Command();
const BASE_CONFIG_DIR = path.join(os.homedir(), '.zingage-cli');

function ensureConfigDir(emrType: string): string {
    const dir = path.join(BASE_CONFIG_DIR, emrType);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
}

function getCookiePath(emrType: string): string {
    return path.join(ensureConfigDir(emrType), 'cookies');
}

function loadCookies(emrType: string): string | undefined {
    const cookieFile = getCookiePath(emrType);
    if (fs.existsSync(cookieFile)) {
        return fs.readFileSync(cookieFile, 'utf-8');
    }
    return undefined;
}

function saveCookies(emrType: string, cookies: string) {
    const cookieFile = getCookiePath(emrType);
    fs.writeFileSync(cookieFile, cookies);
}

// Helper to get client based on global options
function getClient(emrType: string): EMRHandler {
    const cookies = loadCookies(emrType);
    return createEMRHandler(emrType, cookies);
}

program
    .name('zingage-cli')
    .description('CLI for Generalized EMR Operations')
    .version('1.0.0')
    .option('-e, --emr <type>', 'EMR type', 'wellsky');

program
    .command('login')
    .description('Login to EMR and save session cookies')
    .action(async () => {
        const opts = program.opts();
        const emrType = opts.emr;

        console.log(`Logging into ${emrType}...`);

        const answers = await inquirer.prompt([
            {
                type: 'input',
                name: 'username',
                message: 'Username:',
                validate: (input) => input ? true : 'Username is required'
            },
            {
                type: 'password',
                name: 'password',
                message: 'Password:',
                mask: '*',
                validate: (input) => input ? true : 'Password is required'
            }
        ]);

        try {
            // Create client without cookies initially
            const client = createEMRHandler(emrType);
            await client.login({
                username: answers.username,
                password: answers.password
            });

            // We need to cast or know how to extract cookies from the generic handler if it's not in the interface.
            // However, our factory assumes the specific client might have updated its state.
            // Ideally EMRHandler should have a way to export state, OR the client saves internally.
            // For now, we know WellSkyClient has getCookieString, but EMRHandler doesn't enforce it.
            // Let's assume for this exercise we cast or add it to interface later if needed.
            // But to keep it clean, let's type check or just use 'any' for the specific method for now.

            if ('getCookieString' in client && typeof (client as any).getCookieString === 'function') {
                saveCookies(emrType, (client as any).getCookieString());
            }

            console.log(`Login successful. Session saved to ~/.zingage-cli/${emrType}/cookies.`);
        } catch (error) {
            console.error('Login failed:', error);
            process.exit(1);
        }
    });

program
    .command('get-bubble')
    .description('Get shift details')
    .argument('<bubbleId>', 'Bubble ID')
    .argument('[start]', 'Start Date', (val) => val, undefined)
    .argument('[end]', 'End Date', (val) => val, undefined)
    .action(async (bubbleId, start, end) => {
        try {
            const opts = program.opts();
            const client = getClient(opts.emr);

            const data = await client.getShiftDetails(bubbleId, start || end ? { start, end } : undefined);
            console.log(JSON.stringify(data, null, 2));
        } catch (error) {
            console.error('Failed to get shift details:', error);
            process.exit(1);
        }
    });

program
    .command('post-note')
    .description('Post a note to a shift')
    .argument('<bubbleId>', 'Bubble ID')
    .argument('<note>', 'Note content')
    .option('-t, --tags <tags>', 'Tags', '46')
    .action(async (bubbleId, note, options) => {
        try {
            const opts = program.opts();
            const emrType = opts.emr;
            const client = getClient(emrType);

            const tagList = options.tags ? options.tags.split(',') : ['46'];

            // Always use today's date
            const now = new Date();
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const dd = String(now.getDate()).padStart(2, '0');
            const yyyy = now.getFullYear();
            const targetDate = `${mm}/${dd}/${yyyy}`;

            await client.postVisitNote({
                shiftId: bubbleId,
                date: targetDate, // Enforced to today
                noteContent: note,
                tags: tagList
            });

            // Persist cookies if they updated
            if ('getCookieString' in client) {
                saveCookies(emrType, (client as any).getCookieString());
            }

            console.log(`Note posted successfully to bubble ${bubbleId} on ${targetDate}.`);
        } catch (error) {
            console.error('Failed to post note:', error);
            process.exit(1);
        }
    });

program
    .command('delete-note')
    .description('Delete a note')
    .argument('<noteId>', 'Note ID')
    .action(async (noteId) => {
        try {
            const opts = program.opts();
            const emrType = opts.emr;
            const client = getClient(emrType);

            // Now part of EMRHandler interface
            await client.deleteVisitNote(noteId);

            if ('getCookieString' in client) {
                saveCookies(emrType, (client as any).getCookieString());
            }
            console.log('Note deleted successfully.');
        } catch (error) {
            console.error('Failed to delete note:', error);
            process.exit(1);
        }
    });

program.parse();
