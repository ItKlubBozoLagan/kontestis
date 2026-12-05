import { cpp } from "@codemirror/lang-cpp";
import { go } from "@codemirror/lang-go";
import { java } from "@codemirror/lang-java";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { StreamLanguage } from "@codemirror/language";
import { gas } from "@codemirror/legacy-modes/mode/gas";
import { oCaml } from "@codemirror/legacy-modes/mode/mllike";
import type { EvaluationLanguage } from "@kontestis/models";
import CodeMirror, { EditorView, keymap, Prec } from "@uiw/react-codemirror";
import { useMemo, useRef } from "react";

import { useTheme } from "@/components/theme/ThemeProvider";
import { cn } from "@/lib/utils";

const extensionFor = (language: EvaluationLanguage | "plain") => {
    switch (language) {
        case "c":
        case "cpp":
            return [cpp()];
        case "python":
            return [python()];
        case "java":
            return [java()];
        case "go":
            return [go()];
        case "rust":
            return [rust()];
        case "ocaml":
            return [StreamLanguage.define(oCaml)];
        case "gnu_asm_x86_linux":
            return [StreamLanguage.define(gas)];
        default:
            return [];
    }
};

type Props = {
    value: string;
    onChange?: (value: string) => void;
    language: EvaluationLanguage | "plain";
    readOnly?: boolean;
    minHeight?: string;
    maxHeight?: string;
    className?: string;
    placeholder?: string;
    /**
     * Whether Tab indents inside the editor. Turn it off where the editor sits in the middle of
     * a form, so keyboard users can Tab through it to the controls that follow.
     */
    indentWithTab?: boolean;
    /**
     * Called on Ctrl/Cmd+Enter inside the editor. Without it CodeMirror's own binding for that
     * chord (insert a blank line) wins and swallows the key.
     */
    onSubmit?: () => void;
};

export const CodeEditor = ({
    value,
    onChange,
    language,
    readOnly = false,
    minHeight = "240px",
    maxHeight = "70vh",
    className,
    placeholder,
    indentWithTab = true,
    onSubmit,
}: Props) => {
    const { resolvedTheme } = useTheme();
    const submit = useRef(onSubmit);

    submit.current = onSubmit;

    const submits = onSubmit !== undefined;
    const extensions = useMemo(
        () => [
            ...extensionFor(language),
            EditorView.lineWrapping,
            ...(submits
                ? [
                      Prec.highest(
                          keymap.of([
                              {
                                  key: "Mod-Enter",
                                  run: () => {
                                      submit.current?.();

                                      return true;
                                  },
                              },
                          ])
                      ),
                  ]
                : []),
        ],
        [language, submits]
    );

    return (
        <CodeMirror
            value={value}
            onChange={onChange}
            extensions={extensions}
            editable={!readOnly}
            readOnly={readOnly}
            theme={resolvedTheme === "dark" ? "dark" : "light"}
            minHeight={minHeight}
            maxHeight={maxHeight}
            placeholder={placeholder}
            indentWithTab={indentWithTab && !readOnly}
            basicSetup={{ foldGutter: false, highlightActiveLine: !readOnly }}
            className={cn("overflow-hidden rounded-md border font-mono text-sm", className)}
        />
    );
};
