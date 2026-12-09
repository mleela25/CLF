const COMMON_REPLACEMENTS: Record<string, string> = {
  'teh': 'the',
  'recieve': 'receive',
  'seperate': 'separate',
  'occurence': 'occurrence',
  'goverment': 'government',
  'govermentt': 'government',
  'mismatchh': 'mismatch',
  'improvment': 'improvement',
  'langauge': 'language',
  'transaltion': 'translation',
  'sentment': 'sentiment',
  'analysiss': 'analysis',
  'clasroom': 'classroom',
  'acrosss': 'across',
  'comming': 'coming',
  'bengaluru': 'Bengaluru',
  'tamil': 'Tamil',
  'hindi': 'Hindi',
  'telugu': 'Telugu',
  'marathi': 'Marathi',
  'malayalam': 'Malayalam',
  'gujarati': 'Gujarati',
  'punjabi': 'Punjabi',
  'assamese': 'Assamese',
  'odia': 'Odia',
  'muiltilingual': 'multilingual',
  'multilingal': 'multilingual',
  'bais': 'bias',
  'fairnes': 'fairness',
  'factcheck': 'fact-check',
  'factchecking': 'fact-checking',
  'langauge detection': 'language detection',
  'videp': 'video',
  'transcripton': 'transcription',
};

export function improveTextInput(raw: string): { corrected: string; suggestions: string[]; hasIssues: boolean } {
  const text = raw.trim();
  if (!text) return { corrected: '', suggestions: [], hasIssues: false };

  const lower = text.toLowerCase();
  const suggestionSet = new Set<string>();

  const corrected = text
    .replace(/\s+/g, ' ')
    .split(/\s+/)
    .map((word) => {
      const cleaned = word.replace(/[^a-zA-Z0-9'’-]/g, '').toLowerCase();
      const replacement = COMMON_REPLACEMENTS[cleaned];
      if (replacement) {
        suggestionSet.add(replacement);
        return replacement;
      }
      if (/^[A-Z][a-z]+$/.test(word) && /^[a-z]+$/i.test(cleaned)) {
        return word;
      }
      return word;
    })
    .join(' ')
    .replace(/\b([a-z])([A-Za-z]*)\b/g, (_, first, rest) => {
      if (first && rest) return first.toUpperCase() + rest;
      return first;
    });

  const normalized = corrected.trim();
  const suggestions = Array.from(suggestionSet).slice(0, 5);
  const hasIssues = normalized.toLowerCase() !== lower.replace(/\s+/g, ' ');

  return { corrected: normalized, suggestions, hasIssues };
}

export function generateTextSuggestions(base: string): string[] {
  const templates = [
    'The model shows strong multilingual performance across Hindi, Tamil, and Telugu.',
    'The fairness audit highlights a language disparity in sentiment prediction accuracy.',
    'The uploaded document was translated and evaluated for bias, sentiment, and fact-check risk.',
    'This claim should be cross-checked against government and news sources before publication.',
    'The classroom transcript was automatically translated into the selected target language.',
  ];

  const cleaned = base.trim();
  if (!cleaned) return templates.slice(0, 3);

  const searchTerms = cleaned.toLowerCase().split(/\s+/).filter(Boolean);
  const relevant = templates.filter((template) => {
    return searchTerms.some((term) => template.toLowerCase().includes(term));
  });

  return relevant.length ? relevant.slice(0, 3) : templates.slice(0, 3);
}
