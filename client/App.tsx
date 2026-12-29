import {
  Alert,
  AppBar,
  Container,
  Toolbar,
  Typography,
  type AlertColor,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { healthSchema } from '../shared/health.ts';

type ApiStatus = 'checking' | 'connected' | 'unavailable';

const STATUS_ALERTS: Record<ApiStatus, { severity: AlertColor; text: string }> =
  {
    checking: { severity: 'info', text: 'Checking the recipe API…' },
    connected: { severity: 'success', text: 'Connected to the recipe API' },
    unavailable: {
      severity: 'error',
      text: 'The recipe API is unavailable. Check that the server is running, then refresh the page.',
    },
  };

async function checkHealth(signal: AbortSignal): Promise<void> {
  const res = await fetch('/api/health', { signal });
  if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
  healthSchema.parse(await res.json());
}

export function App() {
  const [status, setStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal).then(
      () => setStatus('connected'),
      () => {
        // Aborted means the component has gone, not that the API failed
        if (!controller.signal.aborted) setStatus('unavailable');
      },
    );
    return () => controller.abort();
  }, []);

  const { severity, text } = STATUS_ALERTS[status];

  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="h1">
            Recipes
          </Typography>
        </Toolbar>
      </AppBar>
      <Container component="main" sx={{ py: 3 }}>
        <Alert severity={severity}>{text}</Alert>
      </Container>
    </>
  );
}
