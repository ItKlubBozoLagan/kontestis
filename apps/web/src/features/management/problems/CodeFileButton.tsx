import type { EvaluationLanguage } from "@kontestis/models";
import { FileUp } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { languageFromFilename } from "@/components/code/languages";
import { Button } from "@/components/ui/button";

/**
 * Loads a source file from disk into a code field. Solutions, checkers and generators are
 * written and tested in the author's own editor, so "open the file" beats copy and paste.
 */
export const CodeFileButton = ({
    onLoad,
}: {
    /** The file's text and, when its extension is recognised, its language. */
    onLoad: (code: string, language: EvaluationLanguage | undefined) => void;
}) => {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => input.current?.click()}
            >
                <FileUp />
                {t("managementProblems.code.openFile")}
            </Button>
            <input
                ref={input}
                type="file"
                className="hidden"
                aria-hidden
                tabIndex={-1}
                onChange={async (event) => {
                    const [file] = event.target.files ?? [];

                    event.target.value = "";

                    if (file) onLoad(await file.text(), languageFromFilename(file.name));
                }}
            />
        </>
    );
};
