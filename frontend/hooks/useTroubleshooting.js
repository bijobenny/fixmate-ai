import { useCallback, useState } from 'react';
import { apiService, extractApiError } from '../services/api';

export function useTroubleshooting() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const askQuestion = useCallback(
    async ({
      question,
      category = null,
      conversationId = null,
      language = 'en',
      isErrorExplanation = false,
      searchMode = 'internal_first',
      useHybrid = true,
    }) => {
      setLoading(true);
      setError(null);
      try {
        if (useHybrid && !isErrorExplanation) {
          const res = await apiService.sendHybridChat({
            question,
            category,
            conversation_id: conversationId,
            language,
            search_mode: searchMode,
          });
          return res;
        }
        const res = await apiService.sendChat({
          question,
          category,
          conversation_id: conversationId,
          language,
          is_error_explanation: isErrorExplanation,
        });
        return res;
      } catch (err) {
        const msg = extractApiError(err);
        setError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { loading, error, setError, askQuestion };
}
