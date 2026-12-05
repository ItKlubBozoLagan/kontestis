import { Snowflake } from "@kontestis/models";
import { decode, DEFAULT_EPOCH, generateSunflake, SunflakeConfig } from "sunflake";

const sunflakeConfig: SunflakeConfig<"bigint"> = {
    machineId: process.env.MACHINE_ID ?? 1,
    as: "bigint",
};

export const generateSnowflake: () => Snowflake = (() => {
    const sunflake = generateSunflake(sunflakeConfig);

    return () => sunflake();
})();

export const getSnowflakeTime: (s: Snowflake) => Date = (snowflake: Snowflake) => {
    return new Date(Number(decode(snowflake, sunflakeConfig).time));
};

const TIME_SHIFT = 22n;

/** Inclusive range of snowflakes generated between two timestamps, whatever the machine. */
export const getSnowflakeRange = (from: Date, to: Date): [Snowflake, Snowflake] => [
    (BigInt(from.getTime()) - DEFAULT_EPOCH) << TIME_SHIFT,
    ((BigInt(to.getTime()) - DEFAULT_EPOCH + 1n) << TIME_SHIFT) - 1n,
];
