import { useEffect, useState } from 'react';
import { errorMessage } from '../api';

const empty = { entries: [], nextBefore: null, loaded: false, error: '' };

function compareEntries(a, b) {
  return typeof a.id === 'number' ? a.id - b.id : a.id.localeCompare(b.id);
}

function mergeEntries(current, incoming) {
  const byId = new Map([...current, ...incoming].map((entry) => [entry.id, entry]));
  return [...byId.values()].sort(compareEntries);
}

export function useMessageHistory(load, revision = 0) {
  const [history, setHistory] = useState(empty);
  const [olderPending, setOlderPending] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(undefined, controller.signal).then(({ entries, nextBefore, summary }) => {
      if (controller.signal.aborted) return;
      setHistory((previous) => {
        const previousLast = previous.entries.at(-1);
        const gap = previousLast && entries.length && nextBefore && compareEntries(previousLast, entries[0]) < 0;
        return {
          entries: gap ? entries : mergeEntries(previous.entries, entries),
          nextBefore: gap || !previous.loaded || !previousLast ? nextBefore : previous.nextBefore,
          loaded: true,
          summary,
          error: ''
        };
      });
    }).catch((failure) => {
      if (!controller.signal.aborted) setHistory((previous) => ({ ...previous, error: errorMessage(failure) }));
    });
    return () => controller.abort();
  }, [load, revision, retry]);

  async function loadOlder() {
    if (olderPending || !history.nextBefore) return false;
    setOlderPending(true);
    try {
      const { entries, nextBefore } = await load(history.nextBefore);
      setHistory((previous) => ({
        ...previous, entries: mergeEntries(previous.entries, entries), nextBefore, error: ''
      }));
      return true;
    } catch (failure) {
      setHistory((previous) => ({ ...previous, error: errorMessage(failure) }));
      return false;
    } finally {
      setOlderPending(false);
    }
  }

  return {
    ...history,
    olderPending,
    loadOlder,
    reload() { setRetry((previous) => previous + 1); },
    add(entry) {
      setHistory((previous) => ({ ...previous, entries: mergeEntries(previous.entries, [entry]) }));
    },
    update(id, values) {
      setHistory((previous) => ({
        ...previous, entries: previous.entries.map((entry) => entry.id === id ? { ...entry, ...values } : entry)
      }));
    }
  };
}
