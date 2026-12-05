/**
 * Markdown editing commands for a plain `<textarea>` (the statement source). Every command goes
 * through the browser's own editing pipeline, so the native undo history survives and React
 * hears about the change like it hears about typing.
 */

type Range = [start: number, end: number];

/** Replaces the selection with `text`, then selects `select` (offsets into `text`). */
const replaceSelection = (textarea: HTMLTextAreaElement, text: string, select?: Range) => {
    const start = textarea.selectionStart;

    textarea.focus();

    // deprecated, yet still the only edit a textarea can undo; the fallback covers its removal
    if (!document.execCommand?.("insertText", false, text)) {
        textarea.setRangeText(text, start, textarea.selectionEnd, "end");
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (select) textarea.setSelectionRange(start + select[0], start + select[1]);
};

/**
 * Wraps the selection in a pair of markers (`**`, `$`, a backtick…), or removes them when the
 * selection already sits between them. With nothing selected it inserts `placeholder` ready to
 * be typed over.
 */
export const toggleWrap = (
    textarea: HTMLTextAreaElement,
    before: string,
    after: string,
    placeholder: string
) => {
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selected = value.slice(start, end);
    const wrapped =
        value.slice(start - before.length, start) === before &&
        value.slice(end, end + after.length) === after;

    if (wrapped) {
        textarea.setSelectionRange(start - before.length, end + after.length);
        replaceSelection(textarea, selected, [0, selected.length]);

        return;
    }

    const inner = selected || placeholder;

    replaceSelection(textarea, `${before}${inner}${after}`, [
        before.length,
        before.length + inner.length,
    ]);
};

/**
 * Starts every selected line with a prefix (`## `, `- `, `1. `), or strips it when all of them
 * already have it. `prefix` may number the lines.
 */
export const toggleLinePrefix = (
    textarea: HTMLTextAreaElement,
    prefix: string | ((index: number) => string),
    /** Matches the prefix on a line that already has it. */
    pattern: RegExp
) => {
    const { selectionStart, selectionEnd, value } = textarea;
    const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
    const nextBreak = value.indexOf("\n", selectionEnd);
    const end = nextBreak === -1 ? value.length : nextBreak;
    const lines = value.slice(start, end).split("\n");
    const prefixed = lines.every((line) => pattern.test(line));
    const next = lines
        .map((line, index) =>
            prefixed
                ? line.replace(pattern, "")
                : `${typeof prefix === "string" ? prefix : prefix(index)}${line}`
        )
        .join("\n");

    textarea.setSelectionRange(start, end);
    replaceSelection(textarea, next, [0, next.length]);
};

/**
 * Inserts a block (a table, a fenced example, a section) on lines of its own, separated from
 * the text around it by a blank line. `select` is the part of the block to type over first.
 */
export const insertBlock = (textarea: HTMLTextAreaElement, block: string, select?: Range) => {
    const { selectionStart, selectionEnd, value } = textarea;
    const before = value.slice(0, selectionStart);
    const after = value.slice(selectionEnd);
    const lead =
        before.length === 0 || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const trail =
        after.length === 0 || after.startsWith("\n\n")
            ? ""
            : after.startsWith("\n")
            ? "\n"
            : "\n\n";
    const body = block.trim();

    replaceSelection(
        textarea,
        `${lead}${body}${trail}`,
        select
            ? [lead.length + select[0], lead.length + select[1]]
            : [lead.length + body.length, lead.length + body.length]
    );
};
