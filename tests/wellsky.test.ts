import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import nock from 'nock';
import { WellSkyClient } from '../emrs/wellsky.js';
import { VisitNote } from '../types.js';

describe('WellSkyClient', () => {
    let client: WellSkyClient;

    beforeAll(() => {
        client = new WellSkyClient();
        // Mock cookies including CSRF
        (client as any).cookies.set('cc_csrftokenator', 'test-csrf-token');
    });

    afterAll(() => {
        nock.cleanAll();
    });

    it('should post a visit note with correct request shape', async () => {
        const shiftId = '266477302';
        const noteDate = '12/18/2025';
        const noteContent = 'Test Content';
        const tags = ['46'];

        const note: VisitNote = {
            shiftId,
            date: noteDate,
            noteContent,
            tags
        };

        const scope = nock('https://avasandbox.clearcareonline.com')
            .post('/scheduling/note/add/', (body: any) => {
                // Verify body params
                // Note: body will be parsed form data if content-type is correct, 
                // but nock might give it as string depending on config.
                // Axios sends string for form-urlencoded.
                return body.shift === shiftId &&
                    body.date === noteDate &&
                    body.note === noteContent &&
                    body.tags === '46' &&
                    body.show_with_billing === 'on' &&
                    body.show_with_payroll === 'on' &&
                    body.carelog === '' &&
                    body.unavailability === '';
            })
            .matchHeader('content-type', 'application/x-www-form-urlencoded; charset=UTF-8')
            .matchHeader('x-requested-with', 'XMLHttpRequest')
            .matchHeader('x-csrftoken', 'test-csrf-token') // From our mock cookie
            .reply(200, { success: true });

        await client.postVisitNote(note);

        expect(scope.isDone()).toBe(true);
    });

    it('should default tags to 46 if not provided', async () => {
        const scope = nock('https://avasandbox.clearcareonline.com')
            .post('/scheduling/note/add/', (body: any) => {
                return body.tags === '46';
            })
            .reply(200, {});

        await client.postVisitNote({
            shiftId: '123',
            date: '01/01/2025',
            noteContent: 'foo'
        });

        expect(scope.isDone()).toBe(true);
    });

    it('should throw error for invalid date format', async () => {
        const invalidNote: VisitNote = {
            shiftId: '123',
            date: '2025-01-01', // Invalid format
            noteContent: 'content'
        };

        await expect(client.postVisitNote(invalidNote))
            .rejects
            .toThrow(/Invalid date format/);
    });

    it('should throw error for empty note content', async () => {
        const invalidNote: VisitNote = {
            shiftId: '123',
            date: '01/01/2025',
            noteContent: '   ' // Empty content
        };

        await expect(client.postVisitNote(invalidNote))
            .rejects
            .toThrow(/Note content cannot be empty/);
    });

    it('should throw error for too long note content', async () => {
        const longNote: VisitNote = {
            shiftId: '123',
            date: '01/01/2025',
            noteContent: 'a'.repeat(5001)
        };

        await expect(client.postVisitNote(longNote))
            .rejects
            .toThrow(/Note content exceeds maximum length/);
    });
});
