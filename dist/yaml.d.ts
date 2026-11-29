/**
 * Strict reader for the small YAML subset used by .trustdiff.yml:
 * block mappings, block sequences (including "- key: value" items),
 * flow sequences of scalars ([a, b]), quoted and plain scalars, booleans,
 * integers, null and # comments.
 *
 * Anything outside that subset (anchors, aliases, tags, block scalars,
 * flow mappings, multiple documents, tabs) is rejected with a line number
 * instead of being guessed at. Policy files should be boring and unambiguous.
 */
export declare class YamlError extends Error {
    readonly line: number;
    constructor(message: string, line: number);
}
export declare function parseYaml(src: string): unknown;
