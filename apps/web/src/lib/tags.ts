const RATING = /^\*(\d+)$/;

/** `*1400` style tags carry the problem's rating. */
export const isRatingTag = (tag: string) => RATING.test(tag);

export const ratingOf = (tags: string[]) => {
    const rating = tags.find(isRatingTag)?.slice(1);

    return rating === undefined ? undefined : Number(rating);
};

/** The tags worth filtering by; anything starred is a rating or a mistyped one. */
export const topicsOf = (tags: string[]) => tags.filter((tag) => !tag.startsWith("*"));
