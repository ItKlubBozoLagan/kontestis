import type { ReactNode } from "react";
import type { Control, FieldPathByValue, FieldValues } from "react-hook-form";

import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Whole-number form field in the mono face, with its unit written inside the box. */
export const NumberField = <T extends FieldValues>({
    control,
    name,
    label,
    unit,
    min,
    max,
    disabled,
    description,
}: {
    control: Control<T>;
    name: FieldPathByValue<T, number>;
    label: ReactNode;
    unit?: string;
    min?: number;
    max?: number;
    disabled?: boolean;
    description?: ReactNode;
}) => (
    <FormField
        control={control}
        name={name}
        render={({ field }) => (
            <FormItem>
                <FormLabel>{label}</FormLabel>
                <div className="relative">
                    <FormControl>
                        <Input
                            type="number"
                            inputMode="numeric"
                            min={min}
                            max={max}
                            disabled={disabled}
                            className={cn("font-mono tabular-nums", unit && "pr-12")}
                            {...field}
                            value={Number.isNaN(field.value as number) ? "" : field.value}
                            onChange={(event) => field.onChange(event.target.valueAsNumber)}
                        />
                    </FormControl>
                    {unit && (
                        <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-xs">
                            {unit}
                        </span>
                    )}
                </div>
                {description && <FormDescription>{description}</FormDescription>}
                <FormMessage />
            </FormItem>
        )}
    />
);
