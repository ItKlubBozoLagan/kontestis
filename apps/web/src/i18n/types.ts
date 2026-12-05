/** Plural forms Croatian has on top of English's `_one`/`_other` (e.g. "2 zadatka"). */
type ExtraPlurals<T> = {
    [K in keyof T as K extends `${infer Base}_other` ? `${Base}_few` : never]?: string;
};

/**
 * Same shape as the English source, with every leaf widened to `string`. Wherever English has a
 * plural (`key_one` / `key_other`), the translation may also provide `key_few`.
 */
export type Translation<T> = {
    [K in keyof T]?: T[K] extends string ? string : Translation<T[K]>;
} & ExtraPlurals<T>;
