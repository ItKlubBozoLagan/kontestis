// 16px on phones keeps iOS from zooming into a focused field
export const fieldClass = "bg-card h-11 text-[16px] md:text-[15px]";

/** A labelled rule between two ways of doing the same thing. */
export const Divider = ({ children }: { children: string }) => (
    <div className="flex items-center gap-3">
        <span className="bg-border h-px flex-1" />
        <span className="eyebrow">{children}</span>
        <span className="bg-border h-px flex-1" />
    </div>
);
