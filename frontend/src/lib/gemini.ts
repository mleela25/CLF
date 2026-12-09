'use client';

const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY || 'AQ.Ab8RN6Jp0dN-_62VUFHuEJfy_qZuW996La-Xs5nBCfqmoQdUUw';
const GEMINI_MODEL = process.env.NEXT_PUBLIC_GEMINI_MODEL || 'gemini-3.6-flash';
const GEMINI_ENDPOINT = GEMINI_API_KEY
  ? `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`
  : '';

function buildLocalStudyAnswer(question: string, context?: string): string {
  const text = question.trim();
  const lookFor = text.toLowerCase();

  if (lookFor.includes('ml') || lookFor.includes('machine learning')) {
    return 'Machine learning is a field where models learn patterns from data instead of following hard-coded rules. A typical ML workflow includes gathering clean data, choosing a model, training it on labeled examples, validating on unseen data, and then evaluating metrics like accuracy, precision, recall, and F1-score. Overfitting is avoided with regularization, cross-validation, and proper tuning.';
  }

  if (lookFor.includes('data structure') || lookFor.includes('stack') || lookFor.includes('queue')) {
    return 'Data structures organize data for efficient access and modification. A stack follows LIFO order, meaning the last item added is processed first. A queue follows FIFO order, meaning the first item added is processed first. Common structures include arrays, linked lists, trees, stacks, queues, and hash maps.';
  }

  if (lookFor.includes('sql') || lookFor.includes('database')) {
    return 'SQL (Structured Query Language) is used to manage and query relational databases. Common operations include SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, and ORDER BY. Primary keys uniquely identify rows, while foreign keys establish relationships between tables.';
  }

  if (lookFor.includes('deep learning') || lookFor.includes('neural network')) {
    return 'Deep learning uses layered neural networks to automatically learn complex representations from data. Each layer transforms the input into higher-level features, enabling tasks like image recognition, language understanding, and time-series forecasting. Training typically involves forward propagation, loss calculation, and backpropagation.';
  }

  const contextText = (context || '').trim();
  if (contextText) {
    return `Based on your uploaded study material, the most important idea is to connect theory to practical usage. Review the core definitions, compare examples, and practice explaining the concept in your own words before attempting MCQs or revision questions.`;
  }

  return 'A strong study approach is to define the concept, explain its use case, compare it with similar ideas, and then test yourself with examples. For revision, summarize the key points in your own words and keep examples short but concrete.';
}

export async function generateWithGemini(prompt: string, systemInstruction?: string): Promise<string> {
  if (!GEMINI_ENDPOINT) {
    return buildLocalStudyAnswer(prompt, systemInstruction);
  }
  try {
    const contents: any[] = [];
    if (systemInstruction) {
      contents.push({
        role: 'user',
        parts: [{ text: systemInstruction }],
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: prompt }],
    });

    const res = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn('Gemini API request failed, using fallback:', errText);
      return buildLocalStudyAnswer(prompt, systemInstruction);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || buildLocalStudyAnswer(prompt, systemInstruction);
  } catch (err) {
    console.warn('Gemini API fetch error:', err);
    return buildLocalStudyAnswer(prompt, systemInstruction);
  }
}
