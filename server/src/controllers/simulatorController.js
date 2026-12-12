const DEFAULT_RESTART_FAILURES = 2;
const SIMULATED_TIMEOUT_MS = 5000;

const simulatorState = {
  mode: 'ONLINE',
  restartingFailuresLeft: DEFAULT_RESTART_FAILURES,
  subscriptionStatus: 'LOCKED',
  lastOrder: null,
};

/**
 * Returns the current in-memory fault simulator state.
 */
export function getSimulatorState(req, res) {
  return res.status(200).json({ ...simulatorState });
}

/**
 * Updates the simulator fault mode and/or resets the mock merchant subscription state.
 */
export function updateSimulatorMode(req, res) {
  const { mode, subscriptionStatus, reset } = req.body;

  if (mode !== undefined) {
    simulatorState.mode = mode;
    if (mode === 'RESTARTING') {
      simulatorState.restartingFailuresLeft = DEFAULT_RESTART_FAILURES;
    }
  }

  if (reset) {
    simulatorState.subscriptionStatus = 'LOCKED';
    simulatorState.lastOrder = null;
  }

  if (subscriptionStatus !== undefined) {
    simulatorState.subscriptionStatus = subscriptionStatus;
  }

  return res.status(200).json({ ...simulatorState });
}

/**
 * Public mock merchant webhook target that simulates 5 production failure/success modes.
 */
export async function handleMockTarget(req, res) {
  switch (simulatorState.mode) {
    case 'ONLINE': {
      simulatorState.subscriptionStatus = 'ACTIVE';
      simulatorState.lastOrder = req.body;
      return res.status(200).json({
        received: true,
        mode: 'ONLINE',
        subscriptionStatus: simulatorState.subscriptionStatus,
      });
    }

    case 'DOWN': {
      return res.status(503).json({
        error: 'Service Unavailable (simulated outage)',
      });
    }

    case 'RESTARTING': {
      if (simulatorState.restartingFailuresLeft > 0) {
        simulatorState.restartingFailuresLeft -= 1;
        return res.status(503).json({
          error: 'Service restarting, please retry',
          restartingFailuresLeft: simulatorState.restartingFailuresLeft,
        });
      }

      simulatorState.subscriptionStatus = 'ACTIVE';
      simulatorState.lastOrder = req.body;
      return res.status(200).json({
        received: true,
        mode: 'RESTARTING',
        subscriptionStatus: simulatorState.subscriptionStatus,
      });
    }

    case 'BAD_REQUEST': {
      return res.status(400).json({
        error: 'Invalid payload schema',
      });
    }

    case 'TIMEOUT': {
      await new Promise((resolve) => setTimeout(resolve, SIMULATED_TIMEOUT_MS));
      if (!res.headersSent && !res.writableEnded && !req.destroyed) {
        return res.status(200).json({
          received: true,
          mode: 'TIMEOUT',
          delayedMs: SIMULATED_TIMEOUT_MS,
        });
      }
      return undefined;
    }

    default: {
      return res.status(500).json({ error: 'Unknown simulator mode' });
    }
  }
}
