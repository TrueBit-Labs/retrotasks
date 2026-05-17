import React from 'react';

/**
 * Simple regex-based Markdown link parser.
 * Supports [text](url) format.
 */
export function renderMarkdown(text: string) {
  const parts = [];
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(text)) !== null) {
    // Add plain text before the link
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }

    const linkText = match[1];
    const linkUrl = match[2];

    parts.push(
      <a
        key={match.index}
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-500 hover:underline cursor-pointer"
        onClick={(e) => e.stopPropagation()} // Prevent focus trigger if desired, or allow it
      >
        {linkText}
      </a>
    );

    lastIndex = linkRegex.lastIndex;
  }

  // Add remaining plain text
  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}
