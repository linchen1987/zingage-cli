import axios, { AxiosInstance, AxiosResponse } from 'axios';
import * as cheerio from 'cheerio';

export interface Note {
    id: string;
    date: string;
    content: string;
    creator: string;
    createdAt: string;
}

export interface ShiftDetails {
    shiftId: number;
    patientId: number;
    caregiverId: number;
    patientName: string;
    caregiverName: string;
    start: string;
    end: string;
    notes: Note[];
}

import { EMRHandler, VisitNote } from '../types.js';

export class WellSkyClient implements EMRHandler {
    name = 'WellSky';
    private client: AxiosInstance;
    private cookies: Map<string, string> = new Map();

    constructor(initialCookies?: string) {
        if (initialCookies) {
            this.parseCookieString(initialCookies);
        }

        this.client = axios.create({
            baseURL: 'https://avasandbox.clearcareonline.com',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7',
            },
        });

        // Request interceptor to add cookies and CSRF token
        this.client.interceptors.request.use((config) => {
            const cookieHeader = this.getCookieString();
            if (cookieHeader) {
                config.headers.Cookie = cookieHeader;
            }

            // Auto-inject CSRF token if present in cookies (WellSky uses cc_csrftokenator cookie)
            const csrfCookie = this.cookies.get('cc_csrftokenator');
            if (csrfCookie) {
                config.headers['X-CSRFToken'] = csrfCookie;
            }

            return config;
        });

        // Response interceptor to save cookies
        this.client.interceptors.response.use((response) => {
            this.extractCookies(response);
            return response;
        }, (error) => {
            if (error.response) {
                this.extractCookies(error.response);
            }
            return Promise.reject(error);
        });
    }

    private parseCookieString(cookieString: string) {
        cookieString.split(';').forEach(pair => {
            const [key, value] = pair.split('=').map(s => s.trim());
            if (key && value) {
                this.cookies.set(key, value);
            }
        });
    }

    getCookieString(): string {
        return Array.from(this.cookies.entries())
            .map(([key, value]) => `${key}=${value}`)
            .join('; ');
    }

    private extractCookies(response: AxiosResponse) {
        const setCookie = response.headers['set-cookie'];
        if (setCookie) {
            setCookie.forEach((cookieStr) => {
                const parts = cookieStr.split(';');
                const [name, value] = parts[0].split('=');
                if (name && value) {
                    this.cookies.set(name.trim(), value.trim());
                }
            });
        }
    }

    // EMRHandler Implementation: login
    async login(credentials: Record<string, string>): Promise<void> {
        return this.doLogin(credentials['username'], credentials['password']);
    }

    // EMRHandler Implementation: getShiftDetails
    async getShiftDetails(shiftId: string, range?: { start: string, end: string }): Promise<ShiftDetails> {
        let start = range?.start;
        let end = range?.end;

        // Default to -1 day and +1 day from now if not provided
        if (!start) {
            const d = new Date();
            d.setDate(d.getDate() - 1);
            start = d.toISOString();
        }
        if (!end) {
            const d = new Date();
            d.setDate(d.getDate() + 1);
            end = d.toISOString();
        }

        return this.getBubble(shiftId, start, end);
    }

    // EMRHandler Implementation: postVisitNote
    async postVisitNote(note: VisitNote): Promise<void> {
        // Validation (Fail Fast)
        if (!note.noteContent || note.noteContent.trim() === '') {
            throw new Error('Note content cannot be empty');
        }

        if (note.noteContent.length > 5000) {
            throw new Error('Note content exceeds maximum length of 5000 characters');
        }

        const dateRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/\d{4}$/;
        if (!dateRegex.test(note.date)) {
            throw new Error(`Invalid date format: ${note.date}. Expected MM/DD/YYYY.`);
        }

        // Map VisitNote to WellSky's expected params
        const tags = note.tags?.join(',') || '46';
        await this.postNote(note.shiftId, note.date, note.noteContent, tags);
    }

    // EMRHandler Implementation: deleteVisitNote
    async deleteVisitNote(noteId: string): Promise<void> {
        await this.deleteNote(noteId);
    }

    // --- Original Methods (Internal or Specific usage) ---

    async doLogin(username: string, password: string): Promise<void> {
        console.log('[WellSkyClient] Fetching login page...');
        const loginPageRes = await this.client.get('/login/');

        const $ = cheerio.load(loginPageRes.data);
        const csrfToken = $('input[name="csrfmiddlewaretoken"]').val();

        if (!csrfToken) {
            throw new Error('Could not find csrfmiddlewaretoken in login page');
        }

        console.log('[WellskyClient] Got CSRF token, attempting login...');

        const params = new URLSearchParams();
        params.append('csrfmiddlewaretoken', csrfToken as string);
        params.append('username', username);
        params.append('password', password);
        params.append('next', '');

        const loginRes = await this.client.post('/login/', params.toString(), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Referer': 'https://avasandbox.clearcareonline.com/login/',
                'Origin': 'https://avasandbox.clearcareonline.com',
            },
            maxRedirects: 0,
            validateStatus: (status) => status >= 200 && status < 400,
        });

        if (loginRes.status === 302) {
            console.log('[WellSkyClient] Login redirected, assuming success. Location:', loginRes.headers['location']);
        } else if (loginRes.status === 200) {
            // Check if we are still on the login page (failure) or dashboard
            if (loginRes.data.includes('Log in')) {
                console.warn('[WellSkyClient] Login page returned 200, might have failed.');
            }
        }

        // Check for critical session cookies
        if (this.cookies.has('cc_session_id')) {
            console.log('[WellSkyClient] Login successful (cc_session_id present).');
        } else {
            console.warn('[WellSkyClient] Warning: cc_session_id cookie not found after login.');
        }
    }

    // Helper to make other requests
    async get(url: string, config?: any) {
        return this.client.get(url, config);
    }

    async post(url: string, data?: any, config?: any) {
        return this.client.post(url, data, config);
    }

    async getBubble(shiftId: string, start: string, end: string): Promise<ShiftDetails> {
        // Example logic from trace: 
        // /dashboard/bubble/?id=266477302&type=shift&start=2025-12-10+20%3A00%3A00-06%3A00&end=2025-12-11+18%3A00%3A00-06%3A00&view_by=caregiver&_=1765417241249
        const params = new URLSearchParams({
            id: shiftId,
            type: 'shift',
            start: start,
            end: end,
            view_by: 'caregiver',
            _: Date.now().toString(),
        });

        const res = await this.client.get('/dashboard/bubble/', {
            params,
        });

        const rawData = res.data;
        const bubbleHtml = rawData.bubble_html || '';
        const $ = cheerio.load(bubbleHtml);

        const notes: Note[] = [];
        $('li.note').each((i, el) => {
            const $el = $(el);
            // Extract Note ID from delete link: /scheduling/note/delete/149685407/
            const deleteHref = $el.find('a.delete_note').attr('href') || '';
            const idMatch = deleteHref.match(/\/delete\/(\d+)\//);
            const id = idMatch ? idMatch[1] : '';

            // Date: <span class="ndate">11/13/25 - </span>
            const noteDate = $el.find('span.ndate').text().replace(' - ', '').trim();

            // Content: <q>Text</q>
            const content = $el.find('q').text();

            // Creator info
            // The text content of "note" LI includes all text. We scan for ", created by: "
            const fullText = $el.text();
            const createdBySplit = fullText.split(', created by: ');

            let creator = '';
            let createdAt = '';

            if (createdBySplit.length > 1) {
                // Example: "Daniel Tian, 11/13/25, 09:35 a.m."
                const creatorInfo = createdBySplit[1].trim();
                const parts = creatorInfo.split(',');
                if (parts.length >= 3) {
                    // Last two parts are date and time
                    const time = parts.pop()?.trim();
                    const date = parts.pop()?.trim();
                    creator = parts.join(',').trim();
                    createdAt = `${date} ${time}`;
                } else {
                    creator = creatorInfo;
                }
            }

            if (id) {
                notes.push({
                    id,
                    date: noteDate,
                    content,
                    creator,
                    createdAt
                });
            }
        });

        return {
            shiftId: rawData.shift_id,
            patientId: rawData.shift_patient,
            caregiverId: rawData.shift_caregiver,
            patientName: rawData.patient, // "Vanderbilt, Cornelius"
            caregiverName: rawData.caregiver, // "Hada, Bartek"
            start: rawData.start,
            end: rawData.end,
            notes
        };
    }

    async postNote(shiftId: string, date: string, note: string, tags: string = '46') {
        // trace.json and doc.md show POST /scheduling/note/add/
        const params = new URLSearchParams();
        params.append('carelog', '');
        params.append('shift', shiftId);
        params.append('unavailability', '');
        params.append('date', date);
        params.append('tags', tags);
        params.append('note', note);
        params.append('show_with_billing', 'on');
        params.append('show_with_payroll', 'on');

        const res = await this.client.post('/scheduling/note/add/', params.toString(), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest',
                'Referer': 'https://avasandbox.clearcareonline.com/dashboard/live/',
                'Origin': 'https://avasandbox.clearcareonline.com',
            }
        });

        return res.data;
    }

    async deleteNote(noteId: string) {
        // trace.json/doc.md: POST /scheduling/note/delete/<id>/
        const res = await this.client.post(`/scheduling/note/delete/${noteId}/`, null, {
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Referer': 'https://avasandbox.clearcareonline.com/dashboard/live/',
                'Origin': 'https://avasandbox.clearcareonline.com',
            }
        });
        return res.data;
    }
}
