/**
 * Plain one-line preview of a question's markdown text (quiz rail, result breakdown).
 * Only real markdown is stripped: heading and quote markers at the start of a line, links,
 * emphasis pairs and backticks. A `#` or `>` inside a line is content (`#!/bin/bash`,
 * `a > b`) and stays.
 */
export function questionPreview(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' code ')
    .replace(/^[ \t]{0,3}(?:#{1,6}[ \t]+|>[ \t]?)/gm, '')
    .replace(/\[([^\]\n]+)\]\((?:[^)\n]*)\)/g, '$1')
    .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
