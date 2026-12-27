// Symbols that Unicode calls punctuation but are read as words, such as "&",
// aren't included.
const PUNCTUATION = /((?:(?![#%&*@])\p{P})+)/u;

export const hasPunctuation = (text: string) => PUNCTUATION.test(text);

// Alternates between other text and punctuation, starting with other text.
export const splitPunctuation = (text: string) => text.split(PUNCTUATION);
