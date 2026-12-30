import { Box, Tooltip } from '@mui/material';
import { useEffect, useState } from 'react';
import { checkHealth } from './api.ts';

const CHECK_EVERY_MS = 30_000;
const TIMEOUT_MS = 5_000;

type Status = 'checking' | 'online' | 'offline';

const LABELS: Record<Status, string> = {
  checking: 'Checking the API',
  online: 'API online',
  offline: 'API offline',
};

/** A small icon showing whether the page can reach the API. */
export function ApiStatus() {
  const status = useApiStatus();

  return (
    <Tooltip title={LABELS[status]}>
      <Box
        component="svg"
        role="img"
        viewBox="0 0 16 16"
        sx={{ width: 16, height: 16, mr: 1.5, flexShrink: 0 }}
      >
        {/* Green and red are hard to see directly on the banner colour */}
        <Box
          component="circle"
          cx="8"
          cy="8"
          r="8"
          fill="currentColor"
          sx={{ color: 'background.paper' }}
        />
        {status === 'offline' ? (
          <Box
            component="path"
            d="M5 5l6 6M11 5l-6 6"
            sx={{ color: 'error.main' }}
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ) : (
          <Box
            component="circle"
            cx="8"
            cy="8"
            r="5"
            fill="currentColor"
            sx={{
              color: status === 'online' ? 'success.main' : 'grey.500',
              '@keyframes api-pulse': { '50%': { opacity: 0.35 } },
              '@media (prefers-reduced-motion: no-preference)': {
                animation:
                  status === 'online'
                    ? 'api-pulse 3s ease-in-out infinite'
                    : 'none',
              },
            }}
          />
        )}
      </Box>
    </Tooltip>
  );
}

function useApiStatus(): Status {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    let latest = new AbortController();

    function check() {
      latest.abort();
      const current = new AbortController();
      latest = current;

      // Aborted means a newer check has started or the component has gone. A
      // timeout doesn't abort `current`, so it counts as offline.
      const update = (result: Status) => {
        if (!current.signal.aborted) setStatus(result);
      };
      checkHealth(
        AbortSignal.any([current.signal, AbortSignal.timeout(TIMEOUT_MS)]),
      ).then(
        () => update('online'),
        () => update('offline'),
      );
    }

    function checkIfVisible() {
      if (document.visibilityState === 'visible') check();
    }

    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', checkIfVisible);
    return () => {
      latest.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkIfVisible);
    };
  }, []);

  return status;
}
