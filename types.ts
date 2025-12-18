export interface VisitNote {
    shiftId: string;
    noteContent: string;
    date: string; // ISO 8601 preferred, or YYYY-MM-DD
    tags?: string[];
}

export interface EMRHandler {
    name: string;

    /**
     * Login to the EMR system.
     * @param credentials Map of field name to value (e.g. { username: '...', password: '...' })
     */
    login(credentials: Record<string, string>): Promise<void>;

    /**
     * Fetch shift details.
     * @param shiftId The ID of the shift
     * @param range Optional time range for context
     */
    getShiftDetails(shiftId: string, range?: { start: string, end: string }): Promise<any>;

    /**
     * Post a visit note to the EMR.
     * @param note Canonical visit note object
     */
    postVisitNote(note: VisitNote): Promise<void>;

    /**
     * Delete a visit note.
     * @param noteId The ID of the note to delete
     */
    deleteVisitNote(noteId: string): Promise<void>;
}
