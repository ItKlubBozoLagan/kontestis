import type { Generator } from "@kontestis/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, Trash2, Wand2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";

import { problemQueries, useDeleteGenerator } from "@/api/problems";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { CreateGeneratorDialog } from "@/features/management/generators/CreateGeneratorDialog";
import { type GeneratorUse, useGeneratorUsage } from "@/features/management/generators/usage";
import { useStudio } from "@/features/management/problems/studio";
import { StudioHeader } from "@/features/management/problems/StudioHeader";

const GeneratorRow = ({
    generator,
    uses,
}: {
    generator: Generator;
    /** `undefined` while the testcases are still loading. */
    uses: GeneratorUse[] | undefined;
}) => {
    const { t } = useTranslation();
    const { problem, base, canEdit } = useStudio();
    const remove = useDeleteGenerator(problem.id);
    const testcases = uses?.reduce((sum, use) => sum + use.testcases.length, 0);

    return (
        <li className="hover:bg-muted/50 has-[a:focus-visible]:bg-muted/50 group relative flex items-center gap-3 px-4 py-3">
            <span className="bg-secondary text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
                <Wand2 className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Link
                    to={`${base}/generators/${generator.id}`}
                    className="truncate text-[15px] font-medium outline-none after:absolute after:inset-0"
                >
                    {generator.name}
                </Link>
                <span className="text-muted-foreground truncate text-xs">
                    {t(`programmingLanguages.${generator.language}`)}
                    {" · "}
                    {testcases === undefined
                        ? "…"
                        : testcases === 0
                        ? t("managementProblems.generators.unused")
                        : `${t("managementProblems.clusters.testcases", {
                              count: testcases,
                          })} · ${t("managementProblems.clusters.count", {
                              count: uses?.length ?? 0,
                          })}`}
                </span>
            </span>
            {canEdit && (
                <ConfirmDialog
                    trigger={
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-bad relative z-10"
                            aria-label={t("managementProblems.generators.delete")}
                            title={t("managementProblems.generators.delete")}
                        >
                            <Trash2 />
                        </Button>
                    }
                    description={t("managementProblems.generators.deleteDescription")}
                    confirmLabel={t("common.delete")}
                    onConfirm={() =>
                        remove
                            .mutateAsync(generator.id)
                            .then(() => toast.success(t("managementProblems.generators.deleted")))
                    }
                />
            )}
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </li>
    );
};

/**
 * The problem's generators and what each one is used for. A generator nothing uses is as
 * visible here as one feeding half the tests, which is the question an author has before
 * touching or deleting one.
 */
export const GeneratorsPage = () => {
    const { t } = useTranslation();
    const { problem, canEdit } = useStudio();
    const { data: generators } = useSuspenseQuery(problemQueries.generators(problem.id));
    const usage = useGeneratorUsage(problem.id);

    return (
        <div className="flex flex-col gap-4">
            <StudioHeader
                title={t("managementProblems.generators.title")}
                actions={
                    canEdit &&
                    generators.length > 0 && <CreateGeneratorDialog problemId={problem.id} />
                }
            />
            {generators.length === 0 ? (
                <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
                    <Wand2 className="size-8 opacity-60" />
                    <span className="text-foreground text-base font-medium">
                        {t("managementProblems.generators.empty")}
                    </span>
                    <span className="max-w-md text-sm">
                        {t("managementProblems.generators.description")}
                    </span>
                    {canEdit && <CreateGeneratorDialog problemId={problem.id} />}
                </div>
            ) : (
                <>
                    <ol className="panel divide-y overflow-hidden">
                        {generators.map((generator) => (
                            <GeneratorRow
                                key={generator.id.toString()}
                                generator={generator}
                                uses={usage.loading ? undefined : usage.usesOf(generator.id)}
                            />
                        ))}
                    </ol>
                    <p className="text-muted-foreground px-1 text-xs">
                        {t("managementProblems.generators.description")}
                    </p>
                </>
            )}
        </div>
    );
};
