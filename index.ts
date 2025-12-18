#!/usr/bin/env node
import { Command } from 'commander';
import inquirer from 'inquirer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { WellSkyClient } from './services/wellsky.js';

const program = new Command();
const CONFIG_DIR = path.join(os.homedir(), '.wellsky-cli');
const COOKIE_FILE = path.join(CONFIG_DIR, 'cookies');

function ensureConfigDir() {
    if (!fs.existsSync(CONFIG_DIR)) {
        fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
}

function loadCookies(): string | undefined {
    if (fs.existsSync(COOKIE_FILE)) {
        return fs.readFileSync(COOKIE_FILE, 'utf-8');
    }
    return undefined;
}

function saveCookies(cookies: string) {
    ensureConfigDir();
    fs.writeFileSync(COOKIE_FILE, cookies);
}

// We treat WellSkyClient as our EMRHandler implementation
async function getClient(): Promise<WellSkyClient> {
    const cookies = loadCookies();
    return new WellSkyClient(cookies);
}

program
    .name('wellsky-cli')
    .description('CLI for WellSky Note Operations')
    .version('1.0.0');

program
    .command('login')
    .description('Login to WellSky and save session cookies')
    .action(async () => {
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

        const client = new WellSkyClient();
        try {
            // EMRHandler login takes a record
            await client.login({
                username: answers.username,
                password: answers.password
            });
            saveCookies(client.getCookieString());
            console.log('Login successful. Session saved.');
        } catch (error) {
            console.error('Login failed:', error);
            process.exit(1);
        }
    });

program
    .command('get-bubble')
    .description('Get shift details (Bubble)')
    .argument('<shiftId>', 'Shift ID')
    .argument('[start]', 'Start Date', (val) => val, undefined) // Optional
    .argument('[end]', 'End Date', (val) => val, undefined)     // Optional
    .action(async (shiftId, start, end) => {
        try {
            const client = await getClient();
            // getShiftDetails handles default range if not provided
            const data = await client.getShiftDetails(shiftId, start || end ? { start, end } : undefined);
            console.log(JSON.stringify(data, null, 2));
        } catch (error) {
            console.error('Failed to get bubble:', error);
            process.exit(1);
        }
    });

program
    .command('post-note')
    .description('Post a note to a shift')
    .argument('<shiftId>', 'Shift ID')
    .argument('<date>', 'Date (MM/DD/YYYY)')
    .argument('<note>', 'Note content')
    .option('-t, --tags <tags>', 'Tags', '46')
    .action(async (shiftId, date, note, options) => {
        try {
            const client = await getClient();

            // Allow multiple tags comma-separated in CLI
            const tagList = options.tags ? options.tags.split(',') : ['46'];

            await client.postVisitNote({
                shiftId,
                date, // EMRHandler/WellSky expects format like "MM/DD/YYYY" currently
                noteContent: note,
                tags: tagList
            });

            saveCookies(client.getCookieString());

            console.log('Note posted successfully.');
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
            const client = await getClient();
            // deleteNote is not in generic EMRHandler yet, but WellSkyClient has it.
            // In a real generic CLI we might need 'deleteVisitNote' in interface too.
            // For now, we cast or use specific method since we know it's WellSkyClient.
            await client.deleteNote(noteId);

            saveCookies(client.getCookieString());
            console.log('Note deleted successfully.');
        } catch (error) {
            console.error('Failed to delete note:', error);
            process.exit(1);
        }
    });

program.parse();
